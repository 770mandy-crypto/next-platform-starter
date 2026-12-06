import { randomBytes } from 'node:crypto';

// Checking: runs the generated project and compares it with its spec.
//
// The checks load backend.js exactly as it will be deployed and call it, so a
// bug in the generated code shows up here, not in production. Each failure has
// an id and a message the repair step and the log can show.

// Loads a generated ES module from its source text, without touching disk.
// The import sits behind new Function so the bundler does not try to resolve
// a runtime data URL at build time.
const importModule = new Function('url', 'return import(url);');

export async function loadModule(source) {
    const url = `data:text/javascript;base64,${Buffer.from(source, 'utf8').toString('base64')}`;
    return importModule(url);
}

// A sample value that satisfies a field's type, for the create/update checks.
function sampleValue(field) {
    if (field.type === 'number') return 3;
    if (field.type === 'date') return '2026-01-15';
    return `sample ${field.name}`;
}

function sampleBody(entity) {
    return Object.fromEntries(entity.fields.map((f) => [f.name, sampleValue(f)]));
}

// Statuses an allowed request may return. Row-level actions may legitimately
// report "not found" (the test row id may not exist) or "bad input".
const EXPECTED_WHEN_ALLOWED = {
    create: [201, 400],
    read: [200, 404],
    update: [200, 400, 404],
    delete: [204, 404],
};

export async function runChecks(spec, files, { repo, prefix = '' } = {}) {
    const failures = [];
    const fail = (id, message) => failures.push({ id: prefix + id, message });
    const checked = [];

    // 1. Static files mention every entity.
    for (const entity of spec.entities) {
        if (!new RegExp(`CREATE TABLE (IF NOT EXISTS )?${entity.name} \\(`).test(files['schema.sql'] || '')) {
            fail(`schema:${entity.name}`, `schema.sql has no table for ${entity.name}`);
        }
        if (!(files['index.html'] || '').includes(`'/api/' + entity.name`) && !(files['index.html'] || '').includes(`"name":"${entity.name}"`)) {
            fail(`ui:${entity.name}`, `index.html does not show ${entity.name}`);
        }
    }

    // 2. Backend behaviour, using one token per role.
    let app;
    try {
        const mod = await loadModule(files['backend.js'] || '');
        const users = spec.roles.map((role) => ({ name: role.name, role: role.name, token: `test-${role.name}` }));
        app = mod.createApp({ users, repo });
    } catch (error) {
        fail('backend:load', `backend.js failed to load: ${error.message}`);
        return { passed: false, failures, checked };
    }
    const call = (method, path, { role, body } = {}) =>
        app.handle({
            method,
            path,
            headers: role ? { authorization: `Bearer test-${role}` } : {},
            body,
        });

    // Anonymous requests are refused everywhere.
    for (const entity of spec.entities) {
        const res = await call('GET', `/api/${entity.name}`);
        checked.push(`anonymous read ${entity.name}`);
        if (res.status !== 401) fail(`auth:anonymous:${entity.name}`, `anonymous read of ${entity.name} returned ${res.status}, expected 401`);
    }

    // The permission matrix: every role, every action, every entity.
    const actions = ['create', 'read', 'update', 'delete'];
    const methodFor = { create: 'POST', read: 'GET', update: 'PUT', delete: 'DELETE' };
    for (const role of spec.roles) {
        for (const entity of spec.entities) {
            for (const action of actions) {
                const allowedBySpec = role.can.includes(action);
                // Use a real row id for update/delete so a 404 cannot hide a 403.
                const path = action === 'create' || action === 'read' ? `/api/${entity.name}` : `/api/${entity.name}/1`;
                const body = action === 'create' || action === 'update' ? sampleBody(entity) : undefined;
                const res = await call(methodFor[action], path, { role: role.name, body });
                checked.push(`${role.name} ${action} ${entity.name}`);
                const denied = res.status === 403;
                if (allowedBySpec && denied) {
                    fail(`perm:${role.name}:${action}:${entity.name}`, `${role.name} should be allowed to ${action} ${entity.name} but got 403`);
                }
                // An allowed action must also succeed (or give a normal "not found" / "bad input").
                const listing = action === 'read' && path.split('/').length === 3;
                const okStatus = listing ? res.status === 200 : EXPECTED_WHEN_ALLOWED[action].includes(res.status);
                if (allowedBySpec && !denied && !okStatus) {
                    fail(`status:${role.name}:${action}:${entity.name}`, `${role.name} ${action} ${entity.name} returned ${res.status}, expected one of ${EXPECTED_WHEN_ALLOWED[action].join('/')}`);
                }
                if (!allowedBySpec && !denied) {
                    fail(`perm:${role.name}:${action}:${entity.name}`, `${role.name} should NOT be allowed to ${action} ${entity.name} but got ${res.status}`);
                }
            }
        }
    }

    // Full life cycle for the first role that may write, on every entity.
    const writer = spec.roles.find((r) => r.can.includes('create') && r.can.includes('delete'))
        || spec.roles.find((r) => r.can.includes('create'));
    if (writer) {
        for (const entity of spec.entities) {
            const sent = sampleBody(entity);
            const created = await call('POST', `/api/${entity.name}`, { role: writer.name, body: sent });
            if (created.status !== 201 || typeof created.body?.id !== 'number') {
                fail(`crud:create:${entity.name}`, `create ${entity.name} returned ${created.status}, expected 201 with an id`);
                continue;
            }
            const id = created.body.id;
            const read = await call('GET', `/api/${entity.name}/${id}`, { role: writer.name });
            if (read.status !== 200 || read.body.id !== id) fail(`crud:read:${entity.name}`, `read of new ${entity.name} failed`);
            // What comes back must equal what was sent: catches type and storage bugs.
            for (const f of entity.fields) {
                if (read.body && read.body[f.name] !== sent[f.name]) {
                    fail(`crud:roundtrip:${entity.name}.${f.name}`, `${entity.name}.${f.name} read back as ${JSON.stringify(read.body?.[f.name])}, expected ${JSON.stringify(sent[f.name])}`);
                }
            }
            const changed = await call('PUT', `/api/${entity.name}/${id}`, { role: writer.name, body: sampleBody(entity) });
            if (changed.status !== 200) fail(`crud:update:${entity.name}`, `update of ${entity.name} returned ${changed.status}`);
            const gone = await call('DELETE', `/api/${entity.name}/${id}`, { role: writer.name });
            if (gone.status !== 204) fail(`crud:delete:${entity.name}`, `delete of ${entity.name} returned ${gone.status}`);
            const after = await call('GET', `/api/${entity.name}/${id}`, { role: writer.name });
            if (after.status !== 404) fail(`crud:gone:${entity.name}`, `${entity.name} still readable after delete`);
        }
    }

    // Validation: a create with no required fields is refused with 400.
    if (writer) {
        for (const entity of spec.entities) {
            if (!entity.fields.some((f) => f.required)) continue;
            const res = await call('POST', `/api/${entity.name}`, { role: writer.name, body: {} });
            if (res.status !== 400) fail(`validation:${entity.name}`, `empty create of ${entity.name} returned ${res.status}, expected 400`);
        }
    }

    return { passed: failures.length === 0, failures, checked };
}

// Runs the same checks against the generated Postgres repository. Everything
// happens in a fresh schema that is dropped afterwards, so a real database is
// never written to by the checks.
export async function runDatabaseChecks(spec, files, pool) {
    let client;
    try {
        client = await pool.connect();
    } catch (error) {
        return { passed: false, failures: [{ id: 'database:unavailable', message: `could not connect to the database: ${error.message}` }], checked: [] };
    }
    const schema = `creator_check_${randomBytes(4).toString('hex')}`;
    try {
        await client.query(`CREATE SCHEMA ${schema}`);
        await client.query(`SET search_path TO ${schema}`);
        await client.query(files['schema.sql']);
        const mod = await loadModule(files['db.js']);
        const repo = mod.createPostgresRepo(client, spec);
        return await runChecks(spec, files, { repo, prefix: 'database:' });
    } catch (error) {
        return { passed: false, failures: [{ id: 'database:error', message: `database checks failed: ${error.message}` }], checked: [] };
    } finally {
        await client.query('SET search_path TO DEFAULT').catch(() => {});
        await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
        client.release();
    }
}
