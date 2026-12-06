// Live check of the Creator Engine with the real model. Not part of `npm test`
// (it costs money). Run it by hand once ANTHROPIC_API_KEY is set:
//   node lib/creator-live.check.mjs
// It builds a few products through the real planner and code writer and prints
// each round of the log. Exits 1 if any build fails.
import { runCreator } from './creator/pipeline.js';
import { isPlannerConfigured } from './creator/llm.js';

if (!isPlannerConfigured()) {
    console.error('ANTHROPIC_API_KEY is not set: nothing was run.');
    process.exit(2);
}

const DESCRIPTIONS = [
    'תבנה לי מערכת לניהול חנות פרחים',
    'מערכת הזמנת תורים למספרה עם שירותים ומחירים',
    'CRM for a small design agency: clients and projects',
];

let failed = 0;
for (const description of DESCRIPTIONS) {
    const started = Date.now();
    const result = await runCreator({ description });
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(`\n${result.passed ? 'PASS' : 'FAIL'} (${seconds}s, ${result.rounds} round(s)): ${description}`);
    for (const step of result.log) {
        console.log(`  ${step.stage}${step.round ? ` #${step.round}` : ''} ${step.ok ? 'ok ' : 'ERR'} ${step.detail}`);
    }
    if (!result.passed) failed += 1;
}
console.log(`\n${DESCRIPTIONS.length - failed}/${DESCRIPTIONS.length} builds passed`);
process.exit(failed ? 1 : 0);
