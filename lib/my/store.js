// A signed-in person's own list of things to do: tasks, reminders with a time,
// and shopping items, each optionally carrying the cheapest price found for it.
// One record per user on the site's key-value storage (see lib/pilot/db.js).

import { randomBytes } from 'node:crypto';
import { getDb } from '../pilot/db.js';

export const MAX_ITEMS = 500;
export const KINDS = ['task', 'reminder', 'shop'];
const key = (userId) => `my/${userId}`;
const newId = () => randomBytes(6).toString('hex');
const clip = (value, max) => String(value ?? '').trim().slice(0, max);
const blank = () => ({ items: [] });

async function update(userId, change) {
    const db = await getDb();
    for (let attempt = 0; attempt < 8; attempt += 1) {
        const { value, etag } = await db.getVersioned(key(userId));
        const { next, result } = change(value ?? blank());
        if (next === undefined) return result;
        if (await db.setIfUnchanged(key(userId), next, etag)) return result;
    }
    throw new Error('Too many concurrent writes; try again.');
}

export async function listItems(userId) {
    const record = (await (await getDb()).get(key(userId))) ?? blank();
    return [...record.items].sort((a, b) => (a.done - b.done) || (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || b.createdAt - a.createdAt);
}

// dueAt is an ISO instant (the browser sends it with the user's offset); empty for tasks and shopping.
export async function addItem(userId, { kind, text, dueAt }, now = Date.now()) {
    if (!KINDS.includes(kind)) throw new Error('סוג לא מוכר.');
    const title = clip(text, 300);
    if (!title) throw new Error('כתבו מה לזכור.');
    let due = null;
    if (kind === 'reminder') {
        due = Date.parse(dueAt);
        if (Number.isNaN(due)) throw new Error('תזכורת צריכה תאריך ושעה.');
    }
    const item = { id: newId(), kind, text: title, dueAt: due, done: false, price: null, createdAt: now };
    return update(userId, (record) => {
        if (record.items.length >= MAX_ITEMS) throw new Error(`עד ${MAX_ITEMS} פריטים. מחקו כמה קודם.`);
        return { next: { ...record, items: [...record.items, item] }, result: item };
    });
}

export async function setDone(userId, id, done) {
    return update(userId, (record) => {
        if (!record.items.some((i) => i.id === id)) return { next: undefined, result: false };
        const items = record.items.map((i) => (i.id === id ? { ...i, done: Boolean(done) } : i));
        return { next: { ...record, items }, result: true };
    });
}

export async function deleteItem(userId, id) {
    return update(userId, (record) => {
        if (!record.items.some((i) => i.id === id)) return { next: undefined, result: false };
        return { next: { ...record, items: record.items.filter((i) => i.id !== id) }, result: true };
    });
}

// Stores the cheapest price found for a shopping item. `price` is validated by the caller.
export async function setPrice(userId, id, price) {
    return update(userId, (record) => {
        const target = record.items.find((i) => i.id === id && i.kind === 'shop');
        if (!target) return { next: undefined, result: null };
        const items = record.items.map((i) => (i.id === id ? { ...i, price: { ...price, checkedAt: Date.now() } } : i));
        return { next: { ...record, items }, result: items.find((i) => i.id === id) };
    });
}

export async function getItem(userId, id) {
    return (await listItems(userId)).find((i) => i.id === id) ?? null;
}

// Marks a reminder as announced by the push sender so it is sent once.
export async function markNotified(userId, id, at = Date.now()) {
    return update(userId, (record) => {
        if (!record.items.some((i) => i.id === id)) return { next: undefined, result: false };
        const items = record.items.map((i) => (i.id === id ? { ...i, notifiedAt: at } : i));
        return { next: { ...record, items }, result: true };
    });
}

// Due reminders not yet pushed, for one user.
export async function dueUnnotified(userId, now = Date.now()) {
    return (await listItems(userId)).filter((i) => i.kind === 'reminder' && !i.done && i.dueAt && i.dueAt <= now && !i.notifiedAt);
}
