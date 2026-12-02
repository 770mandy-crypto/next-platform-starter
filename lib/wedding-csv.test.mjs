// The Excel export: Hebrew-safe encoding, quoting, and formula protection.
import assert from 'node:assert/strict';
import test from 'node:test';
import { rsvpCsv } from './wedding/csv.js';

const people = [
    { id: '1', name: 'רבקה "רבי" לוי', attending: true, guests: 3, createdAt: '2026-12-02T10:00:00.000Z' },
    { id: '2', name: '=HYPERLINK("x")', attending: false, guests: 0, createdAt: '2026-12-02T11:00:00.000Z' }
];

test('starts with a byte-order mark so Excel reads Hebrew', () => {
    assert.ok(rsvpCsv(people).startsWith('﻿'));
});

test('has the header row and one row per person', () => {
    const lines = rsvpCsv(people).slice(1).trim().split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], '"שם","מגיע/ה?","כמה מגיעים","עודכן"');
    assert.ok(lines[1].startsWith('"רבקה ""רבי"" לוי","מגיע/ה","3",'));
});

test('a name that looks like a formula is not run by Excel', () => {
    const lines = rsvpCsv(people).slice(1).trim().split('\r\n');
    assert.ok(lines[2].startsWith(`"'=HYPERLINK(""x"")","לא מגיע/ה","0",`));
});

test('shows the time in Israel time', () => {
    assert.ok(rsvpCsv(people).includes('12:00'), 'UTC 10:00 is 12:00 in Jerusalem in December');
});
