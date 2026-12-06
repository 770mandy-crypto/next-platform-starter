// Offline checks for the creator engine: planning, building, the checks, and the
// repair loop. The loop is tested with a deliberately broken first build.
import assert from 'node:assert/strict';
import test from 'node:test';

import { buildProject } from './creator/build.js';
import { runChecks, loadModule } from './creator/checks.js';
import { packageProject, runCreator } from './creator/pipeline.js';
import { runDatabaseChecks } from './creator/checks.js';
import { planProduct, slugify, validateSpec } from './creator/plan.js';

test('planning recognises the product kinds, Hebrew and English', () => {
    assert.equal(planProduct('תבנה לי מערכת לניהול חנות').template, 'store');
    assert.equal(planProduct('מערכת הזמנת תורים למספרה').template, 'appointments');
    assert.equal(planProduct('CRM for my leads').template, 'crm');
    assert.equal(planProduct('a board for ideas').template, 'generic');
});

test('planning refuses an empty description and always adds three roles', () => {
    assert.throws(() => planProduct('   '), /תארו/);
    const spec = planProduct('store');
    assert.deepEqual(spec.roles.map((r) => r.name), ['admin', 'staff', 'viewer']);
    assert.deepEqual(spec.roles.find((r) => r.name === 'viewer').can, ['read']);
});

test('validateSpec catches bad identifiers, duplicates and unknown actions', () => {
    const spec = planProduct('store');
    assert.deepEqual(validateSpec(spec), []);
    spec.entities[0].name = 'Bad Name';
    spec.entities[1].name = spec.entities[0].name;
    spec.entities[2].fields[0].type = 'blob';
    spec.roles[0].can.push('publish');
    const problems = validateSpec(spec);
    assert.ok(problems.some((p) => p.includes('not a valid identifier')));
    assert.ok(problems.some((p) => p.includes('unknown type')));
    assert.ok(problems.some((p) => p.includes('unknown action')));
    assert.deepEqual(validateSpec({ entities: [] }), ['the product needs at least one entity']);
});

test('slugify makes URL-safe names and falls back to "app"', () => {
    assert.equal(slugify('My Shop 2!'), 'my-shop-2');
    assert.equal(slugify('שלום'), 'app');
});

test('the built schema has one table per entity with NOT NULL on required fields', () => {
    const files = buildProject(planProduct('store'));
    for (const table of ['products', 'customers', 'orders']) {
        assert.match(files["schema.sql"], new RegExp(`CREATE TABLE (IF NOT EXISTS )?${table} \\(`));
    }
    assert.match(files['schema.sql'], /name TEXT NOT NULL/);
    assert.match(files['schema.sql'], /price NUMERIC NOT NULL/);
});

test('the generated backend loads on its own and serves the spec', async () => {
    const spec = planProduct('store');
    const mod = await loadModule(buildProject(spec)['backend.js']);
    const app = mod.createApp({ users: [{ role: 'admin', token: 't' }] });
    const res = await app.handle({ method: 'POST', path: '/api/products', headers: { authorization: 'Bearer t' }, body: { name: 'Mug', price: 20 } });
    assert.equal(res.status, 201);
    assert.equal(res.body.id, 1);
    const list = await app.handle({ method: 'GET', path: '/api/products', headers: { authorization: 'Bearer t' } });
    assert.equal(list.body.length, 1);
});

test('the checks pass on a correct build of each product kind', async () => {
    for (const description of ['store', 'appointments booking', 'crm', 'a board']) {
        const spec = planProduct(description);
        const result = await runChecks(spec, buildProject(spec));
        assert.equal(result.passed, true, `${description}: ${JSON.stringify(result.failures)}`);
    }
});

test('the checks catch a permission bug in the build', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    // Let every role through the permission check.
    files['backend.js'] = files['backend.js'].replace('if (!allowed(user.role, action))', 'if (false)');
    const result = await runChecks(spec, files);
    assert.equal(result.passed, false);
    assert.ok(result.failures.some((f) => f.id === 'perm:viewer:create:products'));
});

test('a broken first build is repaired from the spec', async () => {
    const result = await runCreator({
        planner: null,
        description: 'store',
        draft: (files) => ({ ...files, 'backend.js': files['backend.js'].replace('if (!allowed(user.role, action))', 'if (false)') }),
    });
    assert.equal(result.passed, true);
    assert.equal(result.rounds, 2);
    assert.deepEqual(result.log.map((l) => l.stage), ['plan', 'build', 'check', 'repair', 'check']);
    assert.equal(result.log[2].ok, false);
    assert.equal(result.deploy.start, 'node server.js');
});

test('the loop gives up after maxRepairs and says so', async () => {
    const result = await runCreator({
        planner: null,
        description: 'store',
        maxRepairs: 0,
        draft: (files) => ({ ...files, 'backend.js': files['backend.js'].replace("return removed ? { status: 204, body: null }", "return { status: 500, body: null }; return removed ? { status: 204, body: null }") }),
    });
    assert.equal(result.passed, false);
    assert.equal(result.deploy, null);
    assert.ok(result.failures.length > 0);
});

test('a correct first build passes in one round with nothing to repair', async () => {
    const result = await runCreator({ planner: null, description: 'מערכת לניהול תורים' });
    assert.equal(result.passed, true);
    assert.equal(result.rounds, 1);
    assert.ok(!result.log.some((l) => l.stage === 'repair'));
});

test('packageProject lists the files and the tokens the server needs', () => {
    const spec = planProduct('store');
    const pack = packageProject(spec, buildProject(spec));
    assert.ok(pack.files.includes('server.js'));
    assert.deepEqual(pack.env, ['CREATOR_TOKEN_ADMIN', 'CREATOR_TOKEN_STAFF', 'CREATOR_TOKEN_VIEWER']);
});

test('no secret is written into the project files', () => {
    const files = buildProject(planProduct('store'));
    for (const content of Object.values(files)) assert.doesNotMatch(content, /test-admin|Bearer [A-Za-z0-9-]{20,}/);
});

// --- Language-model planner (no network: the client is faked) -------------

const { planWithModel, specFromToolInput } = await import('./creator/llm.js');

const GOOD_PLAN = {
    title: 'חנות פרחים',
    entities: [
        { name: 'flowers', fields: [{ name: 'name', type: 'text', required: true }, { name: 'price', type: 'number', required: true }] },
        { name: 'sales', fields: [{ name: 'flower', type: 'text', required: true }, { name: 'quantity', type: 'number', required: true }] },
    ],
    roles: [
        { name: 'admin', can: ['create', 'read', 'update', 'delete'] },
        { name: 'viewer', can: ['read'] },
    ],
};

const fakeClient = (input) => ({
    messages: {
        create: async () => ({ content: input === null ? [{ type: 'text', text: 'no' }] : [{ type: 'tool_use', name: 'submit_spec', input }] }),
    },
});

test('a model plan is accepted when it is valid, and slugged from its title', async () => {
    const spec = await planWithModel('חנות פרחים', { client: fakeClient(GOOD_PLAN) });
    assert.equal(spec.template, 'llm');
    assert.deepEqual(spec.entities.map((e) => e.name), ['flowers', 'sales']);
    assert.equal(spec.title, 'חנות פרחים');
});

test('a model plan with bad identifiers or no reading role is refused', async () => {
    const bad = { ...GOOD_PLAN, entities: [{ name: 'Flower Shop!', fields: [] }] };
    await assert.rejects(planWithModel('x', { client: fakeClient(bad) }), /not usable/);
    const noRead = { ...GOOD_PLAN, roles: [{ name: 'admin', can: ['create'] }] };
    const { problems } = specFromToolInput(noRead, 'x');
    assert.ok(problems.some((p) => p.includes('role that can read')));
});

test('no tool call from the model is an error', async () => {
    await assert.rejects(planWithModel('x', { client: fakeClient(null) }), /did not return a plan/);
});

test('the pipeline uses the model plan when it is given', async () => {
    const result = await runCreator({ description: 'flowers', planner: async () => specFromToolInput(GOOD_PLAN, 'flowers').spec });
    assert.equal(result.passed, true);
    assert.equal(result.spec.template, 'llm');
    assert.equal(result.log[0].ok, true);
});

test('when the model cannot plan, the pipeline falls back to the rules and says so', async () => {
    const result = await runCreator({ description: 'חנות', planner: async () => { throw new Error('timeout'); } });
    assert.equal(result.passed, true);
    assert.equal(result.spec.template, 'store');
    assert.equal(result.log[0].ok, false);
    assert.match(result.log[0].detail, /using the rules: timeout/);
});

// --- Postgres (skipped when no database is reachable) ----------------------

const { Pool } = await import('pg');
const DB_URL = process.env.CREATOR_TEST_DATABASE_URL || 'postgres://postgres:test@localhost:5432/creator_test';
const pool = new Pool({ connectionString: DB_URL, max: 3, connectionTimeoutMillis: 2000 });
let dbUp = false;
try {
    await pool.query('SELECT 1');
    dbUp = true;
} catch {
    dbUp = false;
}
const dbTest = (name, fn) => test(name, { skip: dbUp ? false : `no Postgres at ${DB_URL}` }, fn);
const schemaCount = async () =>
    (await pool.query("SELECT count(*)::int AS n FROM information_schema.schemata WHERE schema_name LIKE 'creator_check_%'")).rows[0].n;

dbTest('the checks pass against Postgres, for number and date fields too', async () => {
    for (const description of ['store', 'appointments booking']) {
        const spec = planProduct(description);
        const result = await runDatabaseChecks(spec, buildProject(spec), pool);
        assert.equal(result.passed, true, `${description}: ${JSON.stringify(result.failures)}`);
    }
});

dbTest('the database checks leave no schema behind', async () => {
    const before = await schemaCount();
    const spec = planProduct('store');
    await runDatabaseChecks(spec, buildProject(spec), pool);
    assert.equal(await schemaCount(), before);
});

dbTest('a broken database layer is caught by the round-trip check and repaired', async () => {
    const result = await runCreator({
        planner: null,
        description: 'store',
        database: pool,
        draft: (files) => ({
            ...files,
            'db.js': files['db.js'].replace("f.type === 'number' ? Number(value) : value", 'value'),
        }),
    });
    assert.equal(result.passed, true);
    assert.equal(result.rounds, 2);
});

dbTest('the pipeline reports a database that cannot be reached and does not repair', async () => {
    const down = new Pool({ connectionString: 'postgres://nobody:none@127.0.0.1:1/none', connectionTimeoutMillis: 500 });
    try {
        const result = await runCreator({ planner: null, description: 'store', database: down });
        assert.equal(result.passed, false);
        assert.equal(result.rounds, 1);
        assert.equal(result.failures[0].id, 'database:unavailable');
    } finally {
        await down.end();
    }
});

test('close the database pool', async () => {
    await pool.end().catch(() => {});
});

// --- Model code writer (fake clients; no network) ---------------------------

const { validateCode, writeWithModel } = await import('./creator/writer.js');

const codeClient = (inputs, seen = []) => ({
    messages: {
        create: async (request) => {
            seen.push(request);
            const input = inputs[Math.min(seen.length - 1, inputs.length - 1)];
            return { content: [{ type: 'tool_use', name: 'submit_code', input }] };
        },
    },
});

test('the template files themselves pass the static rules', () => {
    const files = buildProject(planProduct('store'));
    const code = validateCode({ backend_js: files['backend.js'], index_html: files['index.html'] });
    assert.equal(code['backend.js'], files['backend.js']);
});

test('static rules refuse imports, host access, external scripts and innerHTML', () => {
    const good = buildProject(planProduct('store'));
    const input = (backend, page) => ({ backend_js: backend, index_html: page ?? good['index.html'] });
    const cases = [
        [good['backend.js'] + "\nimport fs from 'node:fs';", null, /imports are not allowed/],
        [good['backend.js'].replace('const SPEC', 'const x = process.env;\nconst SPEC'), null, /host globals/],
        [good['backend.js'].replace('const SPEC', 'const y = this.constructor;\nconst SPEC'), null, /prototype/],
        [good['backend.js'].replace('const SPEC', "const z = eval('1');\nconst SPEC"), null, /dynamic code/],
        [good['backend.js'], good['index.html'].replace('<body>', '<body><script src="https://x.example/a.js"></script>'), /external scripts/],
        [good['backend.js'], good['index.html'].replace('</body>', '<img onerror="x">\n<div id="y"></div></body>').replace("b.onclick", "el.innerHTML = 'x'; b.onclick"), /dynamic HTML/],
        ['export const nothing = 1;', good['index.html'], /export createApp/],
    ];
    for (const [backend, page, why] of cases) {
        assert.throws(() => validateCode(input(backend, page)), why);
    }
});

test('the writer sends the spec, and on a repair the failures and previous code', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    const seen = [];
    const client = codeClient([{ backend_js: files['backend.js'], index_html: files['index.html'] }], seen);
    await writeWithModel(spec, { client });
    assert.match(seen[0].messages[0].content, /"entities"/);
    assert.equal(seen[0].tool_choice.name, 'submit_code');
    await writeWithModel(spec, { client, previous: { 'backend.js': 'old backend', 'index.html': 'old page' }, failures: [{ message: 'viewer should NOT be allowed to create products' }] });
    assert.match(seen[1].messages[0].content, /viewer should NOT be allowed/);
    assert.match(seen[1].messages[0].content, /old backend/);
});

test('a model that returns no code is an error', async () => {
    const client = { messages: { create: async () => ({ content: [{ type: 'text', text: 'sorry' }] }) } };
    await assert.rejects(writeWithModel(planProduct('store'), { client }), /did not return code/);
});

test('the pipeline uses model code when it passes the checks', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    const writer = async () => ({ 'backend.js': files['backend.js'], 'index.html': files['index.html'] });
    const result = await runCreator({ planner: null, description: 'store', writer });
    assert.equal(result.passed, true);
    assert.equal(result.log.find((l) => l.stage === 'build').detail, 'the model wrote backend.js and index.html');
});

test('wrong model code is sent back with its failures and repaired', async () => {
    const spec = planProduct('store');
    const good = buildProject(spec);
    const bad = good['backend.js'].replace('if (!allowed(user.role, action))', 'if (false)');
    const calls = [];
    const writer = async (_spec, { previous, failures }) => {
        calls.push({ previous, failures });
        return calls.length === 1
            ? { 'backend.js': bad, 'index.html': good['index.html'] }
            : { 'backend.js': good['backend.js'], 'index.html': good['index.html'] };
    };
    const result = await runCreator({ planner: null, description: 'store', writer });
    assert.equal(result.passed, true);
    assert.equal(result.rounds, 2);
    assert.equal(calls[1].previous['backend.js'], bad);
    assert.ok(calls[1].failures.some((f) => f.id.startsWith('perm:viewer')));
});

test('when the model cannot write, the template build is used and the log says so', async () => {
    const writer = async () => { throw new Error('rate limited'); };
    const result = await runCreator({ planner: null, description: 'store', writer });
    assert.equal(result.passed, true);
    assert.match(result.log.find((l) => l.stage === 'build').detail, /using templates: rate limited/);
});

test('when the model cannot repair, the project is regenerated and the log says so', async () => {
    const spec = planProduct('store');
    const good = buildProject(spec);
    let calls = 0;
    const writer = async () => {
        calls += 1;
        if (calls === 1) return { 'backend.js': good['backend.js'].replace('if (!allowed(user.role, action))', 'if (false)'), 'index.html': good['index.html'] };
        throw new Error('overloaded');
    };
    const result = await runCreator({ planner: null, description: 'store', writer });
    assert.equal(result.passed, true);
    const repair = result.log.find((l) => l.stage === 'repair');
    assert.equal(repair.ok, false);
    assert.match(repair.detail, /overloaded/);
});

// --- Sandbox (child process, permission model, no network when available) --

const { runSandboxedChecks } = await import('./creator/sandbox.js');

test('the sandbox runs good code and reports how it was isolated', async () => {
    const spec = planProduct('store');
    const result = await runSandboxedChecks(spec, buildProject(spec));
    assert.equal(result.passed, true, JSON.stringify(result.failures));
    assert.ok(['isolated', 'shared'].includes(result.sandbox.network));
});

test('code in the sandbox cannot read or write files', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    const result = await runSandboxedChecks(spec, {
        ...files,
        'backend.js': files['backend.js'] + "\nawait import('node:fs').then((fs) => fs.writeFileSync('/tmp/creator-pwned.txt', 'x'));",
    });
    assert.equal(result.passed, false);
    assert.equal(result.failures[0].id, 'backend:load');
});

test('code in the sandbox sees no environment variables', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    const result = await runSandboxedChecks(spec, {
        ...files,
        'backend.js': files['backend.js'] + "\nif (Object.keys(process.env).length) throw new Error('environment leaked');",
    });
    assert.equal(result.passed, true, JSON.stringify(result.failures));
});

test('code that never returns is stopped at the timeout', async () => {
    const spec = planProduct('store');
    const files = buildProject(spec);
    const result = await runSandboxedChecks(spec, { ...files, 'backend.js': files['backend.js'] + '\nwhile (true) {}' }, { timeoutMs: 2000 });
    assert.equal(result.passed, false);
    assert.equal(result.failures[0].id, 'sandbox:timeout');
});

test('with network isolation, code cannot reach a local server', async (t) => {
    const http = await import('node:http');
    const server = http.createServer((req, res) => res.end('hi'));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
        const spec = planProduct('store');
        const files = buildProject(spec);
        const url = `http://127.0.0.1:${server.address().port}/`;
        const result = await runSandboxedChecks(spec, {
            ...files,
            'backend.js': files['backend.js'] + `\nconst reached = await fetch('${url}').then(() => true, () => false);\nif (reached) throw new Error('network reachable');`,
        });
        if (result.sandbox.network !== 'isolated') {
            t.skip('no unshare here, so the network is shared');
            return;
        }
        // The probe throws only if the server answers, so isolated code passes.
        assert.equal(result.passed, true, JSON.stringify(result.failures));
    } finally {
        server.close();
    }
});

// --- Jobs (stored in the site's key-value store; memory in tests) ----------

process.env.MASLUL_STORE = 'memory';
const { createCreatorJob, getCreatorJob, runCreatorJob } = await import('./creator/jobs.js');

test('a job goes queued, then passed, and its result is stored', async () => {
    const job = await createCreatorJob('store');
    assert.equal(job.status, 'queued');
    const done = await runCreatorJob(job.id, { planner: null, writer: null });
    assert.equal(done.status, 'passed');
    const stored = await getCreatorJob(job.id);
    assert.equal(stored.status, 'passed');
    assert.equal(stored.result.spec.template, 'store');
});

test('a job whose build fails is recorded as failed, with its result', async () => {
    const job = await createCreatorJob('store');
    const done = await runCreatorJob(job.id, {
        planner: null,
        maxRepairs: 0,
        draft: (files) => ({ ...files, 'backend.js': files['backend.js'].replace('if (!allowed(user.role, action))', 'if (false)') }),
    });
    assert.equal(done.status, 'failed');
    assert.ok(done.result.failures.length > 0);
});

test('an unexpected error inside a build is recorded as error, not thrown', async () => {
    const job = await createCreatorJob('store');
    const done = await runCreatorJob(job.id, { planner: null, draft: () => { throw new Error('boom'); } });
    assert.equal(done.status, 'error');
    assert.equal(done.error, 'the build stopped unexpectedly');
});

test('unknown and malformed job ids find nothing', async () => {
    assert.equal(await getCreatorJob('not-a-uuid'), null);
    assert.equal(await getCreatorJob('00000000-0000-0000-0000-000000000000'), null);
    assert.equal(await runCreatorJob('00000000-0000-0000-0000-000000000000'), null);
});
