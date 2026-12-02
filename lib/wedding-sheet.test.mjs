// Checks that each RSVP is sent to the sheet webhook, and that a failing or
// missing webhook never throws (the guest's answer is already saved).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { publishToSheet } from './wedding/sheet.js';

const record = { id: 'abc12345', name: 'רבקה', attending: true, guests: 2, createdAt: '2026-12-02T10:00:00.000Z' };

test('posts the record as JSON to the webhook', async () => {
    let received = null;
    const server = createServer((req, res) => {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
            received = { method: req.method, body: JSON.parse(body) };
            res.end('ok');
        });
    });
    await new Promise((r) => server.listen(0, r));
    const url = `http://127.0.0.1:${server.address().port}/exec?secret=s`;
    const result = await publishToSheet(record, { url });
    server.close();
    assert.deepEqual(result, { ok: true });
    assert.equal(received.method, 'POST');
    assert.deepEqual(received.body, record);
});

test('does nothing when no webhook is configured', async () => {
    assert.deepEqual(await publishToSheet(record, { url: undefined, fetchImpl: () => assert.fail('should not call') }), { skipped: true });
});

test('a failing webhook is reported, not thrown', async () => {
    const result = await publishToSheet(record, {
        url: 'http://sheet.test/exec',
        fetchImpl: async () => {
            throw new Error('network down');
        }
    });
    assert.deepEqual(result, { ok: false });
});
