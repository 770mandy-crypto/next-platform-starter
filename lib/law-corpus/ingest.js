// Downloads each official statute listed in docs/law-corpus/sources.json, stores
// the text with its hash and fetch time, and updates the manifest. A law whose
// download fails stays 'pending' and is reported; nothing is marked fetched
// without a text on disk.

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

// Only official and well-known legal publishers may be read.
export const ALLOWED_HOSTS = new Set(['fs.knesset.gov.il', 'www.nevo.co.il', 'he.wikisource.org', 'main.knesset.gov.il']);

export function checkSourceUrl(url) {
    if (!url) return 'no URL';
    let parsed;
    try {
        parsed = new URL(url);
    } catch {
        return 'URL is not valid';
    }
    if (parsed.protocol !== 'https:') return 'URL must use https';
    if (!ALLOWED_HOSTS.has(parsed.hostname)) return `host ${parsed.hostname} is not an allowed official source`;
    return null;
}

export async function ingest({ manifest, textsDir, fetchText, now = () => new Date().toISOString() }) {
    const report = [];
    for (const law of manifest.laws) {
        const problem = checkSourceUrl(law.url);
        if (problem) {
            report.push({ id: law.id, ok: false, reason: problem });
            continue;
        }
        let text;
        try {
            text = await fetchText(law.url);
        } catch (error) {
            report.push({ id: law.id, ok: false, reason: `download failed: ${error.message}` });
            continue;
        }
        if (!text || text.trim().length < 200) {
            report.push({ id: law.id, ok: false, reason: 'downloaded text is empty or too short' });
            continue;
        }
        await fs.mkdir(textsDir, { recursive: true });
        await fs.writeFile(path.join(textsDir, `${law.id}.txt`), text, 'utf8');
        law.status = 'fetched';
        law.fetchedAt = now();
        law.sha256 = createHash('sha256').update(text).digest('hex');
        report.push({ id: law.id, ok: true });
    }
    return report;
}

// Marks laws whose text was put in place by hand (e.g. copied from the official
// site or uploaded) as fetched, with the same hash and time as a download. The
// file must be at textsDir/<id>.txt and be long enough to be a real statute.
export async function ingestLocal({ manifest, textsDir, now = () => new Date().toISOString() }) {
    const report = [];
    for (const law of manifest.laws) {
        const file = path.join(textsDir, `${law.id}.txt`);
        let text;
        try {
            text = await fs.readFile(file, 'utf8');
        } catch {
            report.push({ id: law.id, ok: false, reason: `no file at texts/${law.id}.txt` });
            continue;
        }
        if (text.trim().length < 200) {
            report.push({ id: law.id, ok: false, reason: 'file is empty or too short' });
            continue;
        }
        law.status = 'fetched';
        law.fetchedAt = now();
        law.sha256 = createHash('sha256').update(text).digest('hex');
        law.source = 'local';
        report.push({ id: law.id, ok: true });
    }
    return report;
}
