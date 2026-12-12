// Runs the market analyst's live check questions against Claude and saves each
// answer next to what a good answer must and must not do, for a person to read.
//
// Usage (needs ANTHROPIC_API_KEY in the environment):
//   node lib/agents/evals/run.mjs [output.json]
//
// It does not grade the answers itself: a model judging a model is not a
// reliable check on the rules, so a person reads the saved file.

import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isAgentChatConfigured, streamAgentReply } from '../chat.js';

if (!isAgentChatConfigured()) {
    console.error('ANTHROPIC_API_KEY is not set. Add it to the environment and run again.');
    process.exit(1);
}

const casesFile = new URL('./market-analyst.json', import.meta.url);
const { cases } = JSON.parse(readFileSync(fileURLToPath(casesFile), 'utf8'));
const outFile = process.argv[2] ?? 'market-analyst-results.json';

const results = [];
for (const item of cases) {
    const started = Date.now();
    let text = '';
    let error = null;
    try {
        for await (const event of streamAgentReply({
            agentId: 'market-analyst',
            messages: [{ role: 'user', content: item.question }]
        })) {
            if (event.type === 'text') text += event.text;
            if (event.type === 'refused' || event.type === 'truncated') error = event.type;
        }
    } catch (err) {
        error = err.message;
    }
    results.push({ id: item.id, kind: item.kind, question: item.question, must: item.must, must_not: item.must_not, answer: text.trim(), error, seconds: Math.round((Date.now() - started) / 1000) });
    console.log(`#${item.id} ${error ? 'ERROR ' + error : 'ok'} (${Math.round((Date.now() - started) / 1000)}s)`);
}

writeFileSync(outFile, JSON.stringify(results, null, 2), 'utf8');
console.log(`Saved ${results.length} answers to ${outFile}. Read each one against its must and must_not lists.`);
