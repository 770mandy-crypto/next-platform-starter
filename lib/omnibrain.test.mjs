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
