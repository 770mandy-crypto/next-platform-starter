// Code writer: Claude writes the backend and the page for a verified spec.
//
// The model returns two files through a forced tool call. They are accepted
// only if they pass static rules (self-contained, no access to the host
// environment, no external scripts), and then the normal checks run on them.
// Failed checks are sent back to the model with the code that failed.
//
// Safety note: the generated backend is loaded in-process to be checked. The
// static rules keep it away from the host environment, but they are not a
// sandbox. Generated code should be run isolated (its own process or
// container) before it serves real users.

import Anthropic from '@anthropic-ai/sdk';

export const MAX_CODE_CHARS = 60_000;

const model = () => process.env.CREATOR_MODEL || 'claude-sonnet-5-5';

const SUBMIT_CODE = {
    name: 'submit_code',
    description: 'Submit the complete backend module and the page. Call this exactly once.',
    input_schema: {
        type: 'object',
        properties: {
            backend_js: { type: 'string', description: 'The full contents of backend.js.' },
            index_html: { type: 'string', description: 'The full contents of index.html.' },
        },
        required: ['backend_js', 'index_html'],
    },
};

const SYSTEM = `You write the code of a small business web app from a verified product spec.

backend.js contract:
- An ES module with no imports and no requires. Use only plain JavaScript built-ins.
- export function createApp(options). options.users is an array of { name, role, token }.
  options.repo is optional: an async repository with list(name), get(name, id), insert(name, data),
  update(name, id, data) and remove(name, id). If options.repo is missing, implement an in-memory one inside the module.
- createApp returns { handle }. handle(req) is async and takes { method, path, headers, body }
  and resolves to { status, body }. headers.authorization is "Bearer <token>".
- Routes: GET /api/<entity> (list), POST /api/<entity> (create), GET|PUT|DELETE /api/<entity>/<id>.
- Status codes: 401 when the token is missing or unknown; 403 when the user's role lacks the action
  (role.can in the spec lists each role's actions); 404 for an unknown entity or row; 400 with
  { errors: [...] } for a missing required field or a non-number in a number field; 201 on create
  with the row; 200 on read or update with the row; 204 on delete.
- Only the fields in the spec are stored. Dates are strings "YYYY-MM-DD". Ids are integers.

index.html contract:
- One self-contained page in Hebrew, right to left. Inline script and style only.
- A token field, a tab per entity, a table of rows, and a form to create a row.
- Call the relative /api/ paths with the header authorization: "Bearer " + token.
- Build the DOM with createElement and textContent. Do not use innerHTML, eval, or external URLs.

Follow the spec exactly: its entities, fields, required fields, and roles.
When you are given failed checks, fix every one of them and return both complete files.`;

// Static rules. A file that breaks one is refused before it is loaded.
const BACKEND_RULES = [
    [/\bimport\b/, 'imports are not allowed; the module must be self-contained'],
    [/\brequire\b/, 'require is not allowed'],
    [/\bprocess\b|\bglobalThis\b|\bglobal\b|\bBuffer\b/, 'host globals are not allowed'],
    [/\beval\b|\bFunction\b/, 'dynamic code is not allowed'],
    [/\bfetch\b|\bsetTimeout\b|\bsetInterval\b/, 'network and timers are not allowed'],
    [/\bconstructor\b|__proto__|\bprototype\b/, 'prototype access is not allowed'],
];

const PAGE_RULES = [
    [/<script[^>]*\bsrc\s*=/i, 'external scripts are not allowed'],
    [/<link\b/i, 'external stylesheets are not allowed'],
    [/@import\b/, 'external stylesheets are not allowed'],
    [/\binnerHTML\b|\beval\b|new Function/, 'dynamic HTML and code are not allowed'],
];

// Turns the tool input into two files, or throws the reason it refuses them.
export function validateCode(input) {
    const backend = String(input?.backend_js || '');
    const page = String(input?.index_html || '');
    if (!backend.trim() || !page.trim()) throw new Error('the model returned an empty file');
    if (backend.length + page.length > MAX_CODE_CHARS) throw new Error('the code is too large');
    if (!/export function createApp\b/.test(backend)) throw new Error('backend.js does not export createApp');
    if (!page.includes('/api/')) throw new Error('index.html does not call the API');
    for (const [pattern, why] of BACKEND_RULES) {
        if (pattern.test(backend)) throw new Error(`backend.js: ${why}`);
    }
    for (const [pattern, why] of PAGE_RULES) {
        if (pattern.test(page)) throw new Error(`index.html: ${why}`);
    }
    return { 'backend.js': backend, 'index.html': page };
}

// Asks Claude for the code. `previous` and `failures` are given on a repair.
export async function writeWithModel(spec, { previous = null, failures = [], client } = {}) {
    const anthropic = client || new Anthropic();
    const parts = [`Verified product spec (JSON):\n${JSON.stringify(spec, null, 2)}`];
    if (previous) {
        const list = failures.slice(0, 20).map((f) => `- ${f.message}`).join('\n');
        parts.push(`The previous attempt failed these checks:\n${list}`);
        parts.push(`Previous backend.js:\n${previous['backend.js']}`);
        parts.push(`Previous index.html:\n${previous['index.html']}`);
    } else {
        parts.push('Write the first version of both files.');
    }
    const response = await anthropic.messages.create({
        model: model(),
        max_tokens: 16000,
        system: SYSTEM,
        tools: [SUBMIT_CODE],
        tool_choice: { type: 'tool', name: 'submit_code' },
        messages: [{ role: 'user', content: parts.join('\n\n') }],
    });
    const call = response.content.find((block) => block.type === 'tool_use' && block.name === 'submit_code');
    if (!call) throw new Error('the model did not return code');
    return validateCode(call.input);
}
