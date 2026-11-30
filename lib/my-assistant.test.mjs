// Offline checks for the /my assistant and the reminder push sender.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';
const { runMyTool, chatWithList } = await import('./my/assistant.js');
const push = await import('./my/push.js');
const my = await import('./my/store.js');

const USER = 'chat-user';
const NOW = Date.parse('2026-11-30T10:00:00+02:00');

test('the assistant adds a reminder at the Israel local time it was given', async () => {
    const result = await runMyTool(USER, 'add_item', { kind: 'reminder', text: 'לשלם ארנונה', due_at: '2026-12-01T09:00' }, NOW);
    assert.equal(result.ok, true);
    assert.equal(result.item.due, '2026-12-01T09:00');
});

test('a reminder in the past or without a time is refused', async () => {
    assert.match((await runMyTool(USER, 'add_item', { kind: 'reminder', text: 'x', due_at: '2026-11-30T08:00' }, NOW)).error, /passed/);
    assert.match((await runMyTool(USER, 'add_item', { kind: 'reminder', text: 'x' }, NOW)).error, /due_at/);
});

test('the assistant lists and marks items, and cannot touch another person’s', async () => {
    const added = await runMyTool(USER, 'add_item', { kind: 'task', text: 'לבדוק חשבון' }, NOW);
    const list = await runMyTool(USER, 'list_items', {}, NOW);
    assert.ok(list.items.some((i) => i.text === 'לבדוק חשבון'));
    assert.deepEqual(await runMyTool(USER, 'set_done', { id: added.item.id, done: true }, NOW), { ok: true });
    assert.deepEqual(await runMyTool('someone-else', 'set_done', { id: added.item.id, done: true }, NOW), { ok: false });
});

test('the chat runs a tool, then answers with the result', async () => {
    const calls = [];
    const client = {
        messages: {
            create: async ({ messages }) => {
                calls.push(messages.length);
                if (messages.length === 1) {
                    return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'add_item', input: { kind: 'task', text: 'לקנות סוללה' } }] };
                }
                return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'הוספתי משימה: לקנות סוללה.' }] };
            }
        }
    };
    const reply = await chatWithList('chat-user-2', [], 'תוסיף לקנות סוללה', { now: NOW, client });
    assert.equal(reply, 'הוספתי משימה: לקנות סוללה.');
    assert.deepEqual(calls, [1, 3]);
    assert.equal((await my.listItems('chat-user-2')).length, 1);
});

test('push subscriptions must be https with keys', async () => {
    await assert.rejects(push.saveSubscription(USER, { endpoint: 'http://x', keys: { p256dh: 'a', auth: 'b' } }), /אינה תקינה/);
    await assert.rejects(push.saveSubscription(USER, { endpoint: 'https://push.example/1' }), /אינה תקינה/);
    await push.saveSubscription(USER, { endpoint: 'https://push.example/1', keys: { p256dh: 'a', auth: 'b' } });
});

test('the sender refuses to run without VAPID keys', async () => {
    delete process.env.MY_VAPID_PUBLIC;
    delete process.env.MY_VAPID_PRIVATE;
    assert.equal(push.isPushConfigured(), false);
    await assert.rejects(push.sendDueReminders(), /MY_VAPID/);
});
