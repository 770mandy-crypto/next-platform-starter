// The whole loop: describe → plan → build → check → repair → package.
//
// The first build is the "writer" output, which may contain mistakes. The
// checks run against it. While they fail, the repair step regenerates the
// project from the spec (the verified source of truth) and checks again, up to
// maxRepairs times. The result says whether the product passed and what each
// round found, so nothing is reported as working unless the checks said so.

import { buildProject } from './build.js';
import { runChecks, runDatabaseChecks } from './checks.js';
import { runSandboxedChecks } from './sandbox.js';
import { planProduct, validateSpec } from './plan.js';
import { isPlannerConfigured, planWithModel } from './llm.js';
import { writeWithModel } from './writer.js';

export const MAX_REPAIRS = 3;

// Returns the files that will be shipped. Lists the intent and the entry point
// so someone can deploy the result without reading the engine.
export function packageProject(spec, files) {
    const names = Object.keys(files).sort();
    return {
        name: spec.slug,
        entry: 'server.js',
        start: 'node server.js',
        port: 3000,
        files: names,
        env: spec.roles.map((r) => `CREATOR_TOKEN_${r.name.toUpperCase()}`),
    };
}

// Repairs one round. With a writer, the model sees the failed checks and the
// code that failed; if it cannot answer, the project is regenerated from the spec.
async function repairFiles(spec, files, failures, writer) {
    if (writer) {
        try {
            const code = await writer(spec, { previous: files, failures });
            return { files: { ...buildProject(spec), ...code }, ok: true, detail: 'the model rewrote backend.js and index.html from the failed checks' };
        } catch (error) {
            return { files: buildProject(spec), ok: false, detail: `the model could not repair the code (${error.message}); regenerated from the spec` };
        }
    }
    return { files: buildProject(spec), ok: true, detail: 'regenerated from the verified spec' };
}

// `draft(files)` lets a caller change the first build before it is checked; it
// stands in for an imperfect writer. Repairs always rebuild from the spec.
// `database` is an optional pg Pool; when given, the build is also checked
// against Postgres in a throwaway schema.
// `planner(description)` returns a spec. By default Claude plans when an API key
// is set; otherwise, or if its plan is unusable, the rule-based planner is used.
export async function runCreator({
    description,
    draft = null,
    maxRepairs = MAX_REPAIRS,
    planner = isPlannerConfigured() ? planWithModel : null,
    database = null,
    writer = isPlannerConfigured() ? writeWithModel : null,
    sandbox = true,
} = {}) {
    const log = [];
    let spec = null;
    if (planner) {
        try {
            spec = await planner(description);
        } catch (error) {
            log.push({ stage: 'plan', ok: false, detail: `the model could not plan, using the rules: ${error.message}` });
        }
    }
    if (!spec) spec = planProduct(description);
    const problems = validateSpec(spec);
    log.push({
        stage: 'plan',
        ok: problems.length === 0,
        detail: `${spec.entities.length} entities, ${spec.roles.length} roles (${spec.template})`,
    });
    if (problems.length) return { passed: false, spec, files: {}, log, rounds: 0, problems };

    let files = buildProject(spec);
    if (writer) {
        try {
            files = { ...files, ...(await writer(spec, { previous: null, failures: [] })) };
            log.push({ stage: 'build', ok: true, detail: 'the model wrote backend.js and index.html' });
        } catch (error) {
            log.push({ stage: 'build', ok: false, detail: `the model could not write the code, using templates: ${error.message}` });
        }
    }
    if (draft) files = draft(files);
    log.push({ stage: 'build', ok: true, detail: `${Object.keys(files).length} files ready` });

    let result = null;
    let rounds = 0;
    for (let attempt = 0; attempt <= maxRepairs; attempt += 1) {
        rounds = attempt + 1;
        // Generated code runs in the sandbox (a separate process) unless turned off.
        result = sandbox ? await runSandboxedChecks(spec, files) : await runChecks(spec, files);
        const isolation = result.sandbox ? ` (sandbox, network ${result.sandbox.network})` : '';
        // The database is checked only once the in-memory build is sound.
        if (result.passed && database) {
            const dbResult = await runDatabaseChecks(spec, files, database);
            result = { passed: dbResult.passed, failures: dbResult.failures, checked: [...result.checked, ...dbResult.checked] };
        }
        log.push({
            stage: 'check',
            round: rounds,
            ok: result.passed,
            detail: result.passed
                ? `${result.checked.length} checks passed${isolation}`
                : `${result.failures.length} failed: ${result.failures.slice(0, 5).map((f) => f.message).join('; ')}`,
        });
        if (result.passed) break;
        // Without a reachable database there is nothing to repair; stop now.
        if (result.failures.every((f) => f.id === 'database:unavailable')) break;
        if (attempt === maxRepairs) break;
        const repaired = await repairFiles(spec, files, result.failures, writer);
        files = repaired.files;
        log.push({ stage: 'repair', round: rounds, ok: repaired.ok, detail: repaired.detail });
    }

    const passed = result.passed;
    return {
        passed,
        spec,
        files,
        log,
        rounds,
        failures: passed ? [] : result.failures,
        deploy: passed ? packageProject(spec, files) : null,
    };
}
