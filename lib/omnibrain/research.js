// Research goal: the model plans, then the run searches, writes and reports.
//
//   planGoal(goal)   Claude returns the steps (search, write, report) and their order.
//   search           finds sources for the goal.
//   write            Claude writes sections from those sources only.
//   report           builds the Markdown report from what write produced.
//
// Each step must pass its own check, so a plan that searches and finds nothing
// never reaches the report. The planner's output is checked like any other plan.

import Anthropic from '@anthropic-ai/sdk';
import { runGoal, validatePlan } from './run.js';
import { claudeSearch, createSearchTool, reportTool, verifySearch } from './tools.js';

export const REQUIRED_TOOLS = ['search', 'write', 'report'];
const model = () => process.env.OMNIBRAIN_MODEL || 'claude-sonnet-5-5';

const SUBMIT_PLAN = {
    name: 'submit_plan',
    description: 'Submit the steps for the goal. Call this exactly once.',
    input_schema: {
        type: 'object',
        properties: {
            steps: {
                type: 'array',
                minItems: 1,
                maxItems: 6,
                items: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', description: 'short id, lowercase letters' },
                        title: { type: 'string' },
                        tool: { type: 'string', enum: REQUIRED_TOOLS },
                        needs: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['id', 'title', 'tool', 'needs'],
                },
            },
        },
        required: ['steps'],
    },
};

const PLAN_SYSTEM = `You plan a research task. Return the steps with submit_plan.
The steps are exactly: search (find sources), write (write sections from the sources), report (the final report).
Each step's needs lists the ids of the steps before it. report must come last and need write; write must need search.`;

// Asks Claude for the steps. Throws when the plan is not usable.
export async function planGoal(goal, { client = new Anthropic() } = {}) {
    const response = await client.messages.create({
        model: model(),
        max_tokens: 1000,
        system: PLAN_SYSTEM,
        tools: [SUBMIT_PLAN],
        tool_choice: { type: 'tool', name: 'submit_plan' },
        messages: [{ role: 'user', content: goal }],
    });
    const call = response.content.find((b) => b.type === 'tool_use' && b.name === 'submit_plan');
    if (!call) throw new Error('the model did not return a plan');
    const steps = (call.input?.steps || []).map((s) => ({ id: s.id, title: s.title, tool: s.tool, needs: s.needs || [], input: {} }));
    const names = new Set(steps.map((s) => s.tool));
    const missing = REQUIRED_TOOLS.filter((t) => !names.has(t));
    if (missing.length) throw new Error(`the plan has no ${missing.join(', ')} step`);
    const problems = validatePlan(steps, Object.fromEntries(REQUIRED_TOOLS.map((t) => [t, true])));
    if (problems.length) throw new Error(`the plan is not usable: ${problems.join('; ')}`);
    return steps;
}

const SUBMIT_SECTIONS = {
    name: 'submit_sections',
    description: 'Submit the written sections. Call this exactly once.',
    input_schema: {
        type: 'object',
        properties: {
            title: { type: 'string' },
            sections: {
                type: 'array',
                minItems: 1,
                items: {
                    type: 'object',
                    properties: { heading: { type: 'string' }, body: { type: 'string' } },
                    required: ['heading', 'body'],
                },
            },
        },
        required: ['title', 'sections'],
    },
};

const WRITE_SYSTEM = `You write a short report for the user, in the user's language.
Use only the sources given to you; do not add facts from elsewhere. Say when the sources do not answer something.`;

// The write tool. Needs the search step's sources; returns sections for the report.
export function createWriteTool({ client = new Anthropic() } = {}) {
    return async (_input, { goal, outputs }) => {
        const sources = outputs.search?.results || [];
        if (sources.length === 0) throw new Error('nothing to write from: no sources');
        const list = sources.map((s, i) => `${i + 1}. ${s.title} (${s.url})`).join('\n');
        const response = await client.messages.create({
            model: model(),
            max_tokens: 4000,
            system: WRITE_SYSTEM,
            tools: [SUBMIT_SECTIONS],
            tool_choice: { type: 'tool', name: 'submit_sections' },
            messages: [{ role: 'user', content: `Goal: ${goal}\n\nSources:\n${list}` }],
        });
        const call = response.content.find((b) => b.type === 'tool_use' && b.name === 'submit_sections');
        if (!call) throw new Error('the model did not write the sections');
        return { title: call.input.title, sections: call.input.sections, sources };
    };
}

export const verifyWritten = (out) => {
    if (!out?.sections?.length) return 'the written report has no sections';
    const empty = out.sections.find((s) => !String(s.body || '').trim());
    return empty ? `section "${empty.heading}" is empty` : true;
};

// Runs a research goal end to end. Options: client (model), search (provider),
// planner (replaces planGoal, for tests).
export async function researchGoal(goal, { client, search, planner = planGoal } = {}) {
    let steps;
    try {
        steps = await planner(goal, { client });
    } catch (error) {
        return { status: 'failed', goal, log: [{ step: 'plan', ok: false, detail: error.message }], outputs: {} };
    }
    const checks = {
        search: { input: () => ({ query: goal }), verify: verifySearch },
        write: { input: () => ({}), verify: verifyWritten },
        report: { input: () => ({}), verify: () => true },
    };
    const tools = {
        search: createSearchTool(search || ((q) => claudeSearch(q, { client }))),
        write: createWriteTool({ client }),
        report: async (_input, { outputs }) => reportTool(outputs.write),
    };
    const planned = steps.map((s) => ({ ...s, input: checks[s.tool].input, verify: checks[s.tool].verify }));
    return runGoal({ goal, steps: planned, tools });
}
