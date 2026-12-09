// Optional chat history for legal accounts. Off by default. When a user turns it
// on, their questions and the answers are stored under their account. Attached
// documents are never stored, only the question text and the reply.

import { getDb } from '../pilot/db.js';

export const HISTORY_MAX_MESSAGES = 30;
export const HISTORY_MAX_CHARS = 4000;

const keyFor = (userId) => `legal/history/${userId}`;

// Checks a saved history: alternating-free, but only user/assistant roles,
// with size caps. Returns { ok, messages } or { ok: false, error }.
export function validateHistory(input) {
    if (!Array.isArray(input)) return { ok: false, error: 'bad_history' };
    if (input.length > HISTORY_MAX_MESSAGES) return { ok: false, error: 'history_too_long' };
    const messages = [];
    for (const m of input) {
        if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') {
            return { ok: false, error: 'bad_history' };
        }
        const content = m.content.trim();
        if (!content) return { ok: false, error: 'bad_history' };
        if (content.length > HISTORY_MAX_CHARS) return { ok: false, error: 'history_too_long' };
        messages.push({ role: m.role, content });
    }
    return { ok: true, messages };
}

// { enabled, messages } for this user. Disabled means nothing is stored.
export async function readHistory(userId) {
    const db = await getDb();
    const stored = await db.get(keyFor(userId));
    if (!stored?.enabled) return { enabled: false, messages: [] };
    return { enabled: true, messages: stored.messages ?? [] };
}

// Turns history on (and saves messages) or off (and deletes everything stored).
export async function saveHistory(userId, { enabled, messages }) {
    const db = await getDb();
    if (!enabled) {
        await db.delete(keyFor(userId));
        return { ok: true, enabled: false, messages: [] };
    }
    const clean = validateHistory(messages);
    if (!clean.ok) return clean;
    await db.set(keyFor(userId), { enabled: true, messages: clean.messages });
    return { ok: true, enabled: true, messages: clean.messages };
}

export async function deleteHistory(userId) {
    const db = await getDb();
    await db.delete(keyFor(userId));
}
