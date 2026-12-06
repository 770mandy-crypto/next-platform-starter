// Offline checks for the statute corpus: the manifest, the URL rules, and the
// ingest step (with a stubbed download, so no network is needed).
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkSourceUrl, ingest, ingestLocal } from './law-corpus/ingest.js';

const manifest = JSON.parse(await fs.readFile(new URL('../docs/law-corpus/sources.json', import.meta.url), 'utf8'));
const LONG = 'סעיף 1. '.repeat(60);

test('the manifest lists unique laws, each pending, fetched, or waiting for a URL', () => {
    const ids = manifest.laws.map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length, 'ids are unique');
    for (const law of manifest.laws) {
        assert.ok(['pending', 'fetched', 'needs_url'].includes(law.status), law.id);
        if (law.url) assert.equal(checkSourceUrl(law.url), null, `${law.id} points at an allowed source`);
    }
});

test('only official or well-known legal hosts are accepted', () => {
    assert.equal(checkSourceUrl('https://fs.knesset.gov.il/25/law/x.pdf'), null);
    assert.match(checkSourceUrl('http://fs.knesset.gov.il/x'), /https/);
    assert.match(checkSourceUrl('https://example.com/law'), /not an allowed/);
    assert.match(checkSourceUrl(null), /no URL/);
});

test('ingest stores the text, its hash and time, and marks only what downloaded', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'laws-'));
    const m = {
        laws: [
            { id: 'ok', url: 'https://fs.knesset.gov.il/a.pdf', status: 'pending' },
            { id: 'broken', url: 'https://www.nevo.co.il/b.htm', status: 'pending' },
            { id: 'short', url: 'https://he.wikisource.org/wiki/c', status: 'pending' },
            { id: 'nourl', url: null, status: 'needs_url' }
        ]
    };
    const report = await ingest({
        manifest: m,
        textsDir: dir,
        now: () => '2026-12-07T00:00:00.000Z',
        fetchText: async (url) => {
            if (url.endsWith('a.pdf')) return LONG;
            if (url.endsWith('b.htm')) throw new Error('HTTP 403');
            return 'קצר';
        }
    });
    const byId = Object.fromEntries(report.map((r) => [r.id, r]));
    assert.equal(byId.ok.ok, true);
    assert.match(byId.broken.reason, /HTTP 403/);
    assert.match(byId.short.reason, /too short/);
    assert.equal(byId.nourl.ok, false);

    const [ok, broken] = m.laws;
    assert.equal(ok.status, 'fetched');
    assert.equal(ok.fetchedAt, '2026-12-07T00:00:00.000Z');
    assert.equal(ok.sha256.length, 64);
    assert.equal(await fs.readFile(path.join(dir, 'ok.txt'), 'utf8'), LONG);
    assert.equal(broken.status, 'pending', 'a failed download is not marked fetched');
    await assert.rejects(fs.access(path.join(dir, 'broken.txt')));
});

test('local ingest marks a hand-placed text as fetched and skips missing ones', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'laws-local-'));
    await fs.writeFile(path.join(dir, 'present.txt'), LONG, 'utf8');
    const m = { laws: [{ id: 'present', status: 'pending' }, { id: 'missing', status: 'pending' }] };
    const report = await ingestLocal({ manifest: m, textsDir: dir, now: () => '2026-12-07T00:00:00.000Z' });
    assert.equal(report.find((r) => r.id === 'present').ok, true);
    assert.match(report.find((r) => r.id === 'missing').reason, /no file/);
    assert.equal(m.laws[0].status, 'fetched');
    assert.equal(m.laws[0].source, 'local');
    assert.equal(m.laws[1].status, 'pending');
});
