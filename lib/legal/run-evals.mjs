// Runs every case in evals.js against the live model and prints what failed.
// Usage: ANTHROPIC_API_KEY=... node lib/legal/run-evals.mjs
import Anthropic from '@anthropic-ai/sdk';
import { LEGAL_MAX_TOKENS, LEGAL_MODEL, LEGAL_SYSTEM_PROMPT } from './engine.js';
import { LEGAL_EVALS } from './evals.js';

if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Set ANTHROPIC_API_KEY first.');
    process.exit(1);
}

const client = new Anthropic();
let failed = 0;

for (const c of LEGAL_EVALS) {
    const reply = await client.messages.create({
        model: LEGAL_MODEL,
        max_tokens: LEGAL_MAX_TOKENS,
        system: LEGAL_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: c.question }]
    });
    const text = reply.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const missing = c.mustInclude.filter((group) => !group.some((s) => text.includes(s)));
    const forbidden = c.mustNotInclude.filter((s) => text.includes(s));
    const ok = missing.length === 0 && forbidden.length === 0;
    if (!ok) failed += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.id}`);
    if (!ok) {
        console.log(`      why: ${c.why}`);
        if (missing.length) console.log(`      missing any of: ${missing.map((g) => g.join(' | ')).join(' ; ')}`);
        if (forbidden.length) console.log(`      forbidden found: ${forbidden.join(' | ')}`);
    }
}

console.log(`\n${LEGAL_EVALS.length - failed}/${LEGAL_EVALS.length} passed`);
process.exit(failed ? 1 : 0);
