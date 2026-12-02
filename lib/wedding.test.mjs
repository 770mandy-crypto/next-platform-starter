// Offline checks for the wedding RSVP: validation, storage, and the summary
// the host reads. Storage runs in memory, so nothing is written to disk.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';

const { validateRsvp, saveRsvp, listRsvps, summarize, MAX_GUESTS } = await import('./wedding/rsvp.js');

test('accepts an attending guest with a party size', () => {
    const { value, error } = validateRsvp({ name: '  דנה   לוי ', attending: true, guests: '3' });
    assert.equal(error, undefined);
    assert.deepEqual(value, { name: 'דנה לוי', attending: true, guests: 3 });
});

test('a declined RSVP always counts zero guests, whatever was sent', () => {
    const { value } = validateRsvp({ name: 'יוסי כהן', attending: false, guests: 5 });
    assert.deepEqual(value, { name: 'יוסי כהן', attending: false, guests: 0 });
});

test('rejects a missing or too-short name', () => {
    assert.ok(validateRsvp({ name: '', attending: true, guests: 1 }).error);
    assert.ok(validateRsvp({ name: 'א', attending: true, guests: 1 }).error);
    assert.ok(validateRsvp({ name: 'א'.repeat(61), attending: false }).error);
});

test('requires a yes/no answer', () => {
    assert.ok(validateRsvp({ name: 'רחל', attending: null, guests: 1 }).error);
    assert.ok(validateRsvp({ name: 'רחל' }).error);
});

test('attending guests must be a whole number from 1 to the maximum', () => {
    assert.ok(validateRsvp({ name: 'רחל', attending: true, guests: 0 }).error);
    assert.ok(validateRsvp({ name: 'רחל', attending: true, guests: MAX_GUESTS + 1 }).error);
    assert.ok(validateRsvp({ name: 'רחל', attending: true, guests: 2.5 }).error);
    assert.ok(validateRsvp({ name: 'רחל', attending: true, guests: 'many' }).error);
    assert.equal(validateRsvp({ name: 'רחל', attending: true, guests: MAX_GUESTS }).error, undefined);
});

test('rejects a body that is not an object', () => {
    assert.ok(validateRsvp(null).error);
    assert.ok(validateRsvp('hello').error);
});

test('summary counts the latest answer per name, not every submission', async () => {
    await saveRsvp({ name: 'משה לוי', attending: true, guests: 2 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await saveRsvp({ name: 'שרה כהן', attending: false, guests: 0 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    // Changes his answer: only this one should count.
    await saveRsvp({ name: 'משה לוי', attending: true, guests: 4 });

    const summary = summarize(await listRsvps());
    assert.equal(summary.responses, 2);
    assert.equal(summary.attendingParties, 1);
    assert.equal(summary.attendingGuests, 4);
    assert.equal(summary.declined, 1);
    assert.deepEqual(
        summary.people.map((p) => [p.name, p.attending, p.guests]),
        [
            ['משה לוי', true, 4],
            ['שרה כהן', false, 0]
        ]
    );
});

test('names are matched ignoring case and extra spaces', () => {
    const rows = [
        { name: 'John Doe', attending: true, guests: 1, createdAt: '2026-01-01T00:00:00.000Z' },
        { name: 'john  doe', attending: true, guests: 3, createdAt: '2026-01-02T00:00:00.000Z' }
    ];
    const summary = summarize(rows);
    assert.equal(summary.responses, 1);
    assert.equal(summary.attendingGuests, 3);
});
