// Run: node scripts/ingest-laws.mjs
// Downloads the statutes listed in docs/law-corpus/sources.json and updates the manifest.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ingest, ingestLocal } from '../lib/law-corpus/ingest.js';

const root = path.resolve(import.meta.dirname, '..', 'docs', 'law-corpus');
const manifestPath = path.join(root, 'sources.json');
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

const fetchText = async (url) => {
    const response = await fetch(url, { headers: { 'user-agent': 'law-corpus-ingest' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
};

const textsDir = path.join(root, 'texts');
// --local: use texts placed by hand in texts/<id>.txt instead of downloading.
const report = process.argv.includes('--local')
    ? await ingestLocal({ manifest, textsDir })
    : await ingest({ manifest, textsDir, fetchText });
await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
for (const line of report) console.log(line.ok ? `fetched  ${line.id}` : `pending  ${line.id}: ${line.reason}`);
