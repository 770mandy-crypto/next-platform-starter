// Offline checks for OMNIBRAIN: step order, verification and retries, tool
// errors, approvals, and plans that must not run at all.
import assert from 'node:assert/strict';
import test from 'node:test';

import { runGoal, validatePlan } from './omnibrain/run.js';

const record = () => {
    const calls = [];
    return { calls, tool: (name, result) => async (input, ctx) => { calls.push({ name, input }); return typeof result === 'function' ? result(input, ctx) : result; } };
};

test('steps run in dependency order, whatever order they are listed in', async () => {
    const r = record();
    const tools = { a: r.tool('a', 'A'), b: r.tool('b', 'B'), c: r.tool('c', 'C') };
    const result = await runGoal({
        goal: 'g',
        tools,
        steps: [
            { id: 'c', title: 'c', tool: 'c', needs: ['b'] },
            { id: 'b', title: 'b', tool: 'b', needs: ['a'] },
            { id: 'a', title: 'a', tool: 'a' },
        ],
    });
    assert.equal(result.status, 'done');
    assert.deepEqual(r.calls.map((c) => c.name), ['a', 'b', 'c']);
});

test('a step input can use the outputs of earlier steps', async () => {
    const r = record();
    const tools = { find: r.tool('find', ['x', 'y']), count: r.tool('count', (input) => input.length) };
    const result = await runGoal({
        goal: 'g',
        tools,
        steps: [
            { id: 'find', title: 'find', tool: 'find' },
            { id: 'count', title: 'count', tool: 'count', needs: ['find'], input: (outputs) => outputs.find },
        ],
    });
    assert.equal(result.outputs.count, 2);
});

test('a failed check is retried once, then the goal stops as failed', async () => {
    const r = record();
    const result = await runGoal({
        goal: 'g',
        tools: { write: r.tool('write', 'draft') },
        steps: [{ id: 'w', title: 'write the report', tool: 'write', verify: () => 'the report is empty' }],
    });
    assert.equal(result.status, 'failed');
    assert.equal(r.calls.length, 2);
    assert.match(result.log[0].detail, /the report is empty/);
});

test('a retry that passes its check lets the goal continue', async () => {
    let n = 0;
    const result = await runGoal({
        goal: 'g',
        tools: { write: async () => (n += 1), after: async () => 'ok' },
        steps: [
            { id: 'w', title: 'write', tool: 'write', verify: (out) => (out >= 2 ? true : 'too early') },
            { id: 'after', title: 'after', tool: 'after', needs: ['w'] },
        ],
    });
    assert.equal(result.status, 'done');
    assert.equal(n, 2);
    assert.equal(result.outputs.after, 'ok');
});

test('a tool that throws is recorded as a failed step, not an exception', async () => {
    const result = await runGoal({
        goal: 'g',
        tools: { net: async () => { throw new Error('timeout'); } },
        steps: [{ id: 'n', title: 'fetch', tool: 'net' }],
    });
    assert.equal(result.status, 'failed');
    assert.match(result.log[0].detail, /tool failed: timeout/);
});

test('a refused approval stops the run before the risky step and everything after it', async () => {
    const r = record();
    const result = await runGoal({
        goal: 'g',
        tools: { plan: r.tool('plan', 'p'), send: r.tool('send', 'sent'), tidy: r.tool('tidy', 't') },
        steps: [
            { id: 'plan', title: 'plan', tool: 'plan' },
            { id: 'send', title: 'send the email', tool: 'send', needs: ['plan'], approval: true },
            { id: 'tidy', title: 'tidy', tool: 'tidy', needs: ['send'] },
        ],
        approve: async (step) => step.id !== 'send',
    });
    assert.equal(result.status, 'stopped');
    assert.deepEqual(r.calls.map((c) => c.name), ['plan']);
});

test('an approved risky step runs', async () => {
    const r = record();
    const asked = [];
    const result = await runGoal({
        goal: 'g',
        tools: { send: r.tool('send', 'sent') },
        steps: [{ id: 'send', title: 'send', tool: 'send', approval: true }],
        approve: async (step) => { asked.push(step.id); return true; },
    });
    assert.equal(result.status, 'done');
    assert.deepEqual(asked, ['send']);
});

test('invalid plans are refused before anything runs', async () => {
    const r = record();
    const tools = { a: r.tool('a', 'A') };
    const cases = [
        [[], /no steps/],
        [[{ id: 'a', title: 'a', tool: 'missing' }], /unknown tool/],
        [[{ id: 'a', title: 'a', tool: 'a', needs: ['nope'] }], /needs unknown step/],
        [[{ id: 'a', title: 'a', tool: 'a', needs: ['b'] }, { id: 'b', title: 'b', tool: 'a', needs: ['a'] }], /cycle/],
        [[{ id: 'a', title: 'a', tool: 'a' }, { id: 'a', title: 'again', tool: 'a' }], /repeated/],
    ];
    for (const [steps, why] of cases) {
        const result = await runGoal({ goal: 'g', steps, tools });
        assert.equal(result.status, 'failed');
        assert.match(result.log[0].detail, why);
    }
    assert.equal(r.calls.length, 0);
    assert.deepEqual(validatePlan([{ id: 'a', title: 'a', tool: 'a' }], tools), []);
});

// --- Tools: search and report ----------------------------------------------

const { claudeSearch, createSearchTool, reportTool, verifySearch } = await import('./omnibrain/tools.js');

test('the search tool returns the provider results and fails on an empty query', async () => {
    const search = createSearchTool(async () => [{ title: 'A', url: 'https://a.example' }]);
    const out = await search({ query: 'ישראל' });
    assert.equal(out.query, 'ישראל');
    assert.equal(out.results[0].url, 'https://a.example');
    await assert.rejects(search({ query: '  ' }), /needs a query/);
});

test('a search with no results does not pass its check', () => {
    assert.equal(verifySearch({ query: 'x', results: [] }), 'no results for "x"');
    assert.equal(verifySearch({ query: 'x', results: [{ title: 't', url: 'u' }] }), true);
});

test('claudeSearch reads the result blocks of Claude\'s web search', async () => {
    const client = {
        messages: {
            create: async (request) => {
                assert.equal(request.tools[0].type, 'web_search_20260209');
                return {
                    content: [
                        { type: 'text', text: 'ignored prose' },
                        { type: 'web_search_tool_result', content: [{ type: 'web_search_result', url: 'https://x.example', title: 'X' }, { type: 'web_search_result', url: 'https://y.example' }] },
                    ],
                };
            },
        },
    };
    const results = await claudeSearch('q', { client });
    assert.deepEqual(results, [{ title: 'X', url: 'https://x.example' }, { title: 'https://y.example', url: 'https://y.example' }]);
});

test('the report lists its sections and its sources', () => {
    const md = reportTool({
        title: 'דוח שוק',
        sections: [{ heading: 'ממצאים', body: 'השוק גדל.' }],
        sources: [{ title: 'מקור', url: 'https://m.example' }],
    });
    assert.match(md, /^# דוח שוק/);
    assert.match(md, /## ממצאים\n\nהשוק גדל\./);
    assert.match(md, /## מקורות\n\n- \[מקור\]\(https:\/\/m\.example\)/);
});

test('a report with no title, no sections or an empty section is refused', () => {
    assert.throws(() => reportTool({ sections: [{ heading: 'a', body: 'b' }] }), /no title/);
    assert.throws(() => reportTool({ title: 't', sections: [] }), /no sections/);
    assert.throws(() => reportTool({ title: 't', sections: [{ heading: 'a', body: '  ' }] }), /is empty/);
});

test('end to end: search, then a report built from what was found', async () => {
    const search = createSearchTool(async () => [{ title: 'מקור 1', url: 'https://one.example' }]);
    const result = await runGoal({
        goal: 'דוח על שוק הקפה',
        tools: { search, report: reportTool },
        steps: [
            { id: 'search', title: 'search the market', tool: 'search', input: { query: 'שוק הקפה בישראל' }, verify: verifySearch },
            {
                id: 'report',
                title: 'write the report',
                tool: 'report',
                needs: ['search'],
                input: (outputs) => ({
                    title: 'שוק הקפה',
                    sections: [{ heading: 'מה נמצא', body: `נמצאו ${outputs.search.results.length} מקורות.` }],
                    sources: outputs.search.results,
                }),
                verify: (md) => (md.includes('## מקורות') ? true : 'the report has no sources'),
            },
        ],
    });
    assert.equal(result.status, 'done');
    assert.match(result.outputs.report, /נמצאו 1 מקורות/);
});

test('when the search finds nothing, the report is never written', async () => {
    const search = createSearchTool(async () => []);
    let reports = 0;
    const result = await runGoal({
        goal: 'g',
        tools: { search, report: async () => { reports += 1; return 'x'; } },
        steps: [
            { id: 'search', title: 'search', tool: 'search', input: { query: 'q' }, verify: verifySearch },
            { id: 'report', title: 'report', tool: 'report', needs: ['search'] },
        ],
    });
    assert.equal(result.status, 'failed');
    assert.equal(reports, 0);
    assert.match(result.log[0].detail, /no results/);
});

// --- Research goal: planner and writer (fake model; no network) ------------

const { planGoal, researchGoal, createWriteTool } = await import('./omnibrain/research.js');

// Answers each request by the tool it asks for: submit_plan or submit_sections.
const fakeModel = ({ steps, sections } = {}) => ({
    messages: {
        create: async (request) => {
            const name = request.tool_choice.name;
            if (name === 'submit_plan') {
                return { content: [{ type: 'tool_use', name, input: { steps: steps ?? [
                    { id: 'search', title: 'find sources', tool: 'search', needs: [] },
                    { id: 'write', title: 'write', tool: 'write', needs: ['search'] },
                    { id: 'report', title: 'report', tool: 'report', needs: ['write'] },
                ] } }] };
            }
            return { content: [{ type: 'tool_use', name, input: { title: 'דוח', sections: sections ?? [{ heading: 'מה נמצא', body: 'הקפה עלה.' }] } }] };
        },
    },
});

test('the planner returns steps when the plan has search, write and report', async () => {
    const steps = await planGoal('דוח על קפה', { client: fakeModel() });
    assert.deepEqual(steps.map((s) => s.tool), ['search', 'write', 'report']);
});

test('a plan without a write step, or with an unknown tool, is refused', async () => {
    const noWrite = fakeModel({ steps: [
        { id: 'search', title: 's', tool: 'search', needs: [] },
        { id: 'report', title: 'r', tool: 'report', needs: ['search'] },
    ] });
    await assert.rejects(planGoal('g', { client: noWrite }), /no write step/);
    const unknown = fakeModel({ steps: [
        { id: 'search', title: 's', tool: 'search', needs: [] },
        { id: 'write', title: 'w', tool: 'write', needs: ['search'] },
        { id: 'report', title: 'r', tool: 'report', needs: ['write'] },
        { id: 'x', title: 'x', tool: 'delete_everything', needs: [] },
    ] });
    await assert.rejects(planGoal('g', { client: unknown }), /not usable|enum|unknown/);
});

test('the writer writes only from the search results it was given', async () => {
    const seen = [];
    const client = {
        messages: { create: async (request) => { seen.push(request.messages[0].content); return { content: [{ type: 'tool_use', name: 'submit_sections', input: { title: 't', sections: [{ heading: 'h', body: 'b' }] } }] }; } },
    };
    const write = createWriteTool({ client });
    const out = await write({}, { goal: 'קפה', outputs: { search: { results: [{ title: 'מקור', url: 'https://m.example' }] } } });
    assert.match(seen[0], /https:\/\/m\.example/);
    assert.equal(out.sources.length, 1);
    await assert.rejects(write({}, { goal: 'קפה', outputs: {} }), /nothing to write from/);
});

test('end to end: a model plan, a search, a written report', async () => {
    const result = await researchGoal('דוח על קפה', {
        client: fakeModel(),
        search: async () => [{ title: 'מקור', url: 'https://m.example' }],
    });
    assert.equal(result.status, 'done');
    assert.match(result.outputs.report, /## מה נמצא/);
    assert.match(result.outputs.report, /## מקורות/);
});

test('when the search finds nothing, nothing is written and the run says why', async () => {
    let wrote = false;
    const client = fakeModel();
    const original = client.messages.create;
    client.messages.create = async (request) => {
        if (request.tool_choice.name === 'submit_sections') wrote = true;
        return original(request);
    };
    const result = await researchGoal('דוח על קפה', { client, search: async () => [] });
    assert.equal(result.status, 'failed');
    assert.equal(wrote, false);
    assert.match(result.log.at(-1).detail, /no results/);
});

test('a planner failure ends the goal before any tool runs', async () => {
    const result = await researchGoal('g', { planner: async () => { throw new Error('the model is down'); } });
    assert.equal(result.status, 'failed');
    assert.equal(result.log[0].step, 'plan');
    assert.match(result.log[0].detail, /model is down/);
});

// --- Research jobs (memory store in tests) ----------------------------------

const { createGoalJob, getGoalJob, runGoalJob } = await import('./omnibrain/jobs.js');

test('a research job runs to done and keeps its report', async () => {
    const job = await createGoalJob('דוח על קפה');
    const done = await runGoalJob(job.id, {
        client: fakeModel(),
        search: async () => [{ title: 'מקור', url: 'https://m.example' }],
    });
    assert.equal(done.status, 'done');
    assert.match((await getGoalJob(job.id)).result.outputs.report, /## מקורות/);
});

test('a research job that cannot find sources is recorded as failed', async () => {
    const job = await createGoalJob('דוח על קפה');
    const done = await runGoalJob(job.id, { client: fakeModel(), search: async () => [] });
    assert.equal(done.status, 'failed');
});

test('unknown and malformed research job ids find nothing', async () => {
    assert.equal(await getGoalJob('nope'), null);
    assert.equal(await runGoalJob('00000000-0000-0000-0000-000000000000'), null);
});
