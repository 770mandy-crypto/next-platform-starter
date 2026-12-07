// OMNIBRAIN core: takes a goal, runs a plan of steps with tools, checks each
// step's result, asks for approval before risky steps, and reports whether the
// goal was really reached.
//
// A step: { id, title, tool, input, needs?: [stepIds], approval?: boolean,
//           verify?: (output, context) => true | string }
//   - verify returns true when the output is good, or a string saying what is wrong.
//   - approval: true means the step waits for approve(step) before it runs.
//
// The planner is injected, so a language model can produce the plan later.
// Nothing here calls the network by itself.

export const MAX_ATTEMPTS = 2;

// Steps run in plan order; a step runs only after the steps it needs are done.
function orderSteps(steps) {
    const byId = new Map(steps.map((s) => [s.id, s]));
    for (const step of steps) {
        for (const dep of step.needs || []) {
            if (!byId.has(dep)) throw new Error(`step "${step.id}" needs unknown step "${dep}"`);
        }
    }
    const done = new Set();
    const ordered = [];
    let progressed = true;
    while (ordered.length < steps.length && progressed) {
        progressed = false;
        for (const step of steps) {
            if (done.has(step.id)) continue;
            if ((step.needs || []).every((dep) => done.has(dep))) {
                ordered.push(step);
                done.add(step.id);
                progressed = true;
            }
        }
    }
    if (ordered.length !== steps.length) throw new Error('the plan has a cycle');
    return ordered;
}

export function validatePlan(steps, tools) {
    const problems = [];
    if (!Array.isArray(steps) || steps.length === 0) return ['the plan has no steps'];
    const ids = new Set();
    for (const step of steps) {
        if (!step.id || ids.has(step.id)) problems.push(`step id "${step.id}" is missing or repeated`);
        ids.add(step.id);
        if (!tools[step.tool]) problems.push(`step "${step.id}" uses unknown tool "${step.tool}"`);
    }
    try {
        orderSteps(steps);
    } catch (error) {
        problems.push(error.message);
    }
    return problems;
}

// Runs one goal. Returns { status, goal, log, outputs }.
//   status: 'done' (every step verified), 'stopped' (an approval was refused), 'failed'.
export async function runGoal({ goal, steps, tools, approve = async () => false }) {
    const problems = validatePlan(steps, tools);
    if (problems.length) return { status: 'failed', goal, log: [{ step: null, ok: false, detail: problems.join('; ') }], outputs: {} };

    const outputs = {};
    const log = [];
    for (const step of orderSteps(steps)) {
        if (step.approval) {
            const approved = await approve(step);
            if (!approved) {
                log.push({ step: step.id, ok: false, detail: 'approval refused; nothing after this ran' });
                return { status: 'stopped', goal, log, outputs };
            }
        }
        let verdict = null;
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
            try {
                const input = typeof step.input === 'function' ? step.input(outputs) : step.input;
                const output = await tools[step.tool](input, { outputs, goal });
                verdict = step.verify ? step.verify(output, { outputs, goal }) : true;
                if (verdict === true) {
                    outputs[step.id] = output;
                    log.push({ step: step.id, ok: true, attempt, detail: step.title });
                    break;
                }
                verdict = String(verdict);
            } catch (error) {
                verdict = `the tool failed: ${error.message}`;
            }
            if (attempt === MAX_ATTEMPTS) {
                log.push({ step: step.id, ok: false, attempt, detail: `${step.title}: ${verdict}` });
            }
        }
        if (verdict !== true) return { status: 'failed', goal, log, outputs };
    }
    return { status: 'done', goal, log, outputs };
}
