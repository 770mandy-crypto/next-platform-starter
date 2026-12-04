// Offline checks for the personal list: storage rules and the price answer parser.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';
const my = await import('./my/store.js');
const { parsePriceAnswer } = await import('./my/price.js');

const USER = 'user-1';

test('tasks, reminders and shopping items are stored per user', async () => {
    await my.addItem(USER, { kind: 'task', text: 'לשלם ארנונה' });
    await my.addItem(USER, { kind: 'reminder', text: 'לחדש ביטוח', dueAt: '2026-12-05T08:00:00+02:00' });
    await my.addItem(USER, { kind: 'shop', text: 'מתנה לאמא' });
    assert.equal((await my.listItems(USER)).length, 3);
    assert.equal((await my.listItems('someone-else')).length, 0);
});

test('a reminder needs a valid time; a task does not', async () => {
    await assert.rejects(my.addItem(USER, { kind: 'reminder', text: 'בלי שעה' }), /תאריך/);
    const task = await my.addItem(USER, { kind: 'task', text: 'בלי זמן' });
    assert.equal(task.dueAt, null);
});

test('empty text and unknown kinds are refused', async () => {
    await assert.rejects(my.addItem(USER, { kind: 'task', text: '   ' }), /מה לזכור/);
    await assert.rejects(my.addItem(USER, { kind: 'note', text: 'x' }), /סוג/);
});

test('done and delete only touch the owner’s items', async () => {
    const item = await my.addItem(USER, { kind: 'task', text: 'לסיים דוח' });
    assert.equal(await my.setDone('intruder', item.id, true), false);
    assert.equal(await my.setDone(USER, item.id, true), true);
    assert.equal((await my.listItems(USER)).find((i) => i.id === item.id).done, true);
    assert.equal(await my.deleteItem(USER, item.id), true);
    assert.equal(await my.deleteItem(USER, item.id), false);
});

test('a cheapest price is only attached to a shopping item', async () => {
    const shop = await my.addItem(USER, { kind: 'shop', text: 'מטען לאייפון' });
    const task = await my.addItem(USER, { kind: 'task', text: 'משימה' });
    const found = { price: 89.9, store: 'חנות', url: 'https://example.com/p', note: '' };
    assert.equal((await my.setPrice(USER, task.id, found)), null);
    const updated = await my.setPrice(USER, shop.id, found);
    assert.equal(updated.price.price, 89.9);
});

test('price answers without a valid https link or positive price are rejected', () => {
    const good = '{"price_ils": 89.9, "store": "חנות", "url": "https://shop.example/p/1", "note": "מקורי"}';
    assert.equal(parsePriceAnswer(`הנה: ${good}`).price, 89.9);
    assert.equal(parsePriceAnswer('{"price_ils": 0, "store": "", "url": "", "note": "לא נמצא"}'), null);
    assert.equal(parsePriceAnswer('{"price_ils": 50, "store": "x", "url": "http://insecure.example", "note": ""}'), null);
    assert.equal(parsePriceAnswer('{"price_ils": 50, "store": "x", "url": "https://u:p@x.example", "note": ""}'), null);
    assert.equal(parsePriceAnswer('no json here'), null);
});
