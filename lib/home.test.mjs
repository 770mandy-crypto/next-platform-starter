// Offline checks for the home record (items and warranties, faults,
// professionals) as the WhatsApp agent uses it.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';
const { runTool, warrantyStatus } = await import('./whatsapp/brain.js');
const store = await import('./whatsapp/store.js');

const PHONE = '972500000001';
const NOW = Date.parse('2026-11-30T10:00:00+02:00');

test('warranty status is computed from today, not guessed', () => {
    assert.deepEqual(warrantyStatus(null, NOW), { warranty_until: null, warranty: 'unknown' });
    assert.equal(warrantyStatus('2027-06-01', NOW).warranty, 'valid');
    assert.equal(warrantyStatus('2027-01-15', NOW).warranty, 'expires_soon');
    const ended = warrantyStatus('2026-11-01', NOW);
    assert.equal(ended.warranty, 'ended');
    assert.equal(ended.days_left, -29);
});

test('an item with a warranty is stored and reported with its status', async () => {
    const added = await runTool(PHONE, 'add_home_item', { name: 'מקרר', brand: 'Bosch', place: 'מטבח', bought_on: '2025-12-01', warranty_until: '2026-12-10' }, NOW);
    assert.equal(added.ok, true);
    const home = await runTool(PHONE, 'show_home', {}, NOW);
    assert.equal(home.items.length, 1);
    assert.equal(home.items[0].warranty, 'expires_soon');
    assert.equal(home.items[0].days_left, 10);
});

test('an invalid warranty date is dropped instead of stored', async () => {
    const item = await store.addHomeItem(PHONE, { name: 'תנור', warrantyUntil: '2 שנים' });
    assert.equal(item.warrantyUntil, null);
});

test('faults are logged, shown while open, and closed with a note', async () => {
    const logged = await runTool(PHONE, 'log_fault', { item: 'מזגן סלון', description: 'לא מקרר' }, NOW);
    assert.equal(logged.ok, true);
    let home = await runTool(PHONE, 'show_home', {}, NOW);
    assert.equal(home.open_faults.length, 1);
    assert.deepEqual(await runTool(PHONE, 'close_fault', { id: logged.fault.id, resolution: 'החלפת גז' }, NOW), { ok: true });
    home = await runTool(PHONE, 'show_home', {}, NOW);
    assert.equal(home.open_faults.length, 0);
    assert.deepEqual(await runTool(PHONE, 'close_fault', { id: logged.fault.id }, NOW), { ok: false });
});

test('a professional saved twice by name is updated, not duplicated', async () => {
    await runTool(PHONE, 'save_professional', { name: 'יוסי', trade: 'חשמלאי', contact: '050-0000000' }, NOW);
    await runTool(PHONE, 'save_professional', { name: 'יוסי', notes: 'מגיע בערבים' }, NOW);
    const home = await runTool(PHONE, 'show_home', {}, NOW);
    assert.equal(home.professionals.length, 1);
    assert.equal(home.professionals[0].contact, '050-0000000');
    assert.equal(home.professionals[0].notes, 'מגיע בערבים');
});

test('records can be deleted by kind and id, and unknown kinds are refused', async () => {
    const home = await runTool(PHONE, 'show_home', {}, NOW);
    const fridge = home.items.find((i) => i.name === 'מקרר');
    assert.equal(home.items.length, 2);
    assert.equal((await runTool(PHONE, 'delete_home_record', { kind: 'bogus', id: fridge.id }, NOW)).ok, false);
    assert.equal((await runTool(PHONE, 'delete_home_record', { kind: 'item', id: fridge.id }, NOW)).ok, true);
    const after = await runTool(PHONE, 'show_home', {}, NOW);
    assert.deepEqual(after.items.map((i) => i.name), ['תנור']);
});

test('an item without a name is refused', async () => {
    await assert.rejects(store.addHomeItem(PHONE, { name: '  ' }), /needs a name/);
});
