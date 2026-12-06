// The whole loop: describe → plan → build → check → repair → package.
//
// The first build is the "writer" output, which may contain mistakes. The
// checks run against it. While they fail, the repair step regenerates the
// project from the spec (the verified source of truth) and checks again, up to
// maxRepairs times. The result says whether the product passed and what each
// round found, so nothing is reported as working unless the checks said so.

import { buildProject } from './build.js';
import { runChecks, runDatabaseChecks } from './checks.js';
import { planProduct, validateSpec } from './plan.js';
import { isPlannerConfigured, planWithModel } from './llm.js';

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
    if (draft) files = draft(files);
    log.push({ stage: 'build', ok: true, detail: `${Object.keys(files).length} files written` });

    let result = null;
    let rounds = 0;
    for (let attempt = 0; attempt <= maxRepairs; attempt += 1) {
        rounds = attempt + 1;
        result = await runChecks(spec, files);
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
                ? `${result.checked.length} checks passed`
                : `${result.failures.length} failed: ${result.failures.slice(0, 5).map((f) => f.message).join('; ')}`,
        });
        if (result.passed) break;
        // Without a reachable database there is nothing to repair; stop now.
        if (result.failures.every((f) => f.id === 'database:unavailable')) break;
        if (attempt === maxRepairs) break;
        files = buildProject(spec);
        log.push({ stage: 'repair', round: rounds, ok: true, detail: 'regenerated from the verified spec' });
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
