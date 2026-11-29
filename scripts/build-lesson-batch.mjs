// Drafts lessons for the whole outline with Claude. Run locally with a key:
//
//   ANTHROPIC_API_KEY=... node scripts/build-lesson-batch.mjs \
//     --outline lib/tutor/outline.json --out content/drafts
//
// Reruns skip lessons already in the output folder. Drafts are reviewed by a
// teacher before they are promoted to students.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { draftBatch } from '../lib/tutor/batch.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
    return acc;
}, []));
const outlinePath = args.outline ?? 'lib/tutor/outline.json';
const outDir = args.out ?? 'content/drafts';

if (!process.env.ANTHROPIC_API_KEY) {
    console.error('ANTHROPIC_API_KEY is not set. Drafting needs a key.');
    process.exit(1);
}

const { default: Anthropic } = await import('@anthropic-ai/sdk');
const client = new Anthropic();
const outline = JSON.parse(await fs.readFile(outlinePath, 'utf8'));
await fs.mkdir(outDir, { recursive: true });
const existing = new Set((await fs.readdir(outDir)).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));

const report = await draftBatch({
    client,
    outline,
    existing,
    write: (id, draft) => fs.writeFile(path.join(outDir, `${id}.json`), JSON.stringify(draft, null, 2), 'utf8'),
    log: (line) => console.log(line)
});
console.log(`\ndrafted ${report.drafted.length}, skipped ${report.skipped.length}, failed ${report.failed.length}`);
if (report.failed.length) console.log(JSON.stringify(report.failed, null, 2));
