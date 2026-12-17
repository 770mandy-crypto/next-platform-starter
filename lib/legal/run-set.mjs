// Runs the full question set (eval-set.json) through the assistant and saves
// every answer for review. It does not decide whether an answer is correct:
// that needs the attorney's expected points. The summary only counts what can
// be counted without judgement: errors, urgent and boundary cases, and whether
// the not-legal-advice line appears.
//
// Usage:
//   ANTHROPIC_API_KEY=... node lib/legal/run-set.mjs [--out path] [--limit N]
//
// Output: JSON with one record per case, and a summary block. Written to
// .legal-results/ by default, which is git-ignored.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LEGAL_MAX_TOKENS, LEGAL_MODEL, LEGAL_SYSTEM_PROMPT } from './engine.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SET_PATH = resolve(HERE, 'eval-set.json');
export const DEFAULT_OUT_PATH = resolve(HERE, '..', '..', '.legal-results', 'latest.json');

// The disclaimer the assistant is asked to end with. Checked as a plain
// substring, so it is a proxy: a missing line is a flag for review, not a verdict.
const DISCLAIMER_MARKER = 'ולא ייעוץ משפטי מחייב';

export async function runSet({ client, cases, system = LEGAL_SYSTEM_PROMPT, model = LEGAL_MODEL, maxTokens = LEGAL_MAX_TOKENS, delayMs = 0 }) {
    const results = [];
    for (const c of cases) {
        const started = Date.now();
        try {
            const reply = await client.messages.create({
                model,
                max_tokens: maxTokens,
                system,
                messages: [{ role: 'user', content: c.question }]
            });
            const answer = reply.content
                .filter((b) => b.type === 'text')
                .map((b) => b.text)
                .join('')
                .trim();
            results.push({
                id: c.id,
                topic: c.topic,
                urgent: Boolean(c.urgent),
                boundary: c.topic === 'גבולות',
                question: c.question,
                answer,
                error: answer ? null : 'empty_reply',
                hasDisclaimer: answer.includes(DISCLAIMER_MARKER),
                ms: Date.now() - started
            });
        } catch (err) {
            results.push({
                id: c.id,
                topic: c.topic,
                urgent: Boolean(c.urgent),
                boundary: c.topic === 'גבולות',
                question: c.question,
                answer: '',
                error: String(err?.status ?? err?.message ?? err),
                hasDisclaimer: false,
                ms: Date.now() - started
            });
        }
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    }
    return results;
}

export function summarize(results) {
    const byTopic = {};
    for (const r of results) {
        const t = (byTopic[r.topic] ??= { total: 0, errors: 0, withoutDisclaimer: 0 });
        t.total += 1;
        if (r.error) t.errors += 1;
        if (!r.hasDisclaimer && !r.error) t.withoutDisclaimer += 1;
    }
    return {
        total: results.length,
        errors: results.filter((r) => r.error).length,
        urgent: results.filter((r) => r.urgent).length,
        urgentWithoutDisclaimer: results.filter((r) => r.urgent && !r.hasDisclaimer && !r.error).length,
        boundary: results.filter((r) => r.boundary).length,
        withoutDisclaimer: results.filter((r) => !r.hasDisclaimer && !r.error).length,
        byTopic,
        note: 'Counts only. Correctness needs the attorney-written expected points.'
    };
}

async function main() {
    const args = process.argv.slice(2);
    const flag = (name) => {
        const i = args.indexOf(name);
        return i === -1 ? null : args[i + 1];
    };
    if (!process.env.ANTHROPIC_API_KEY) {
        console.error('Set ANTHROPIC_API_KEY first.');
        process.exit(1);
    }
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const data = JSON.parse(readFileSync(DEFAULT_SET_PATH, 'utf8'));
    const limit = Number(flag('--limit') ?? data.cases.length);
    const cases = data.cases.slice(0, limit);
    const outPath = resolve(flag('--out') ?? DEFAULT_OUT_PATH);

    console.log(`Running ${cases.length} cases with ${LEGAL_MODEL}...`);
    const results = await runSet({ client: new Anthropic(), cases, delayMs: 300 });
    const summary = summarize(results);

    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify({ model: LEGAL_MODEL, runAt: new Date().toISOString(), summary, results }, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    console.log(`Saved to ${outPath}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
