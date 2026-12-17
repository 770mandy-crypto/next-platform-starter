// Cases for legal accounts: a title and free notes per matter. Stored under the
// user's account only, and removed when the user deletes the case or the
// account. Documents are never stored here; the user keeps those.

import { getDb } from '../pilot/db.js';

export const CASES_MAX = 50;
export const CASE_TITLE_MAX = 100;
export const CASE_NOTES_MAX = 2000;

const keyFor = (userId) => `legal/cases/${userId}`;

// Checks a full list of cases. Returns { ok, cases } or { ok: false, error }.
export function validateCases(input) {
    if (!Array.isArray(input)) return { ok: false, error: 'bad_cases' };
    if (input.length > CASES_MAX) return { ok: false, error: 'too_many_cases' };
    const seen = new Set();
    const cases = [];
    for (const c of input) {
        if (!c || typeof c !== 'object') return { ok: false, error: 'bad_cases' };
        const id = typeof c.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(c.id) ? c.id : null;
        const title = typeof c.title === 'string' ? c.title.trim() : '';
        const notes = typeof c.notes === 'string' ? c.notes.trim() : '';
        if (!id || seen.has(id) || !title) return { ok: false, error: 'bad_cases' };
        if (title.length > CASE_TITLE_MAX) return { ok: false, error: 'case_too_long' };
        if (notes.length > CASE_NOTES_MAX) return { ok: false, error: 'case_too_long' };
        if (c.status !== 'open' && c.status !== 'closed') return { ok: false, error: 'bad_cases' };
        seen.add(id);
        cases.push({
            id,
            title,
            notes,
            status: c.status,
            createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });
    }
    return { ok: true, cases };
}

export async function readCases(userId) {
    const db = await getDb();
    const stored = await db.get(keyFor(userId));
    return Array.isArray(stored?.cases) ? stored.cases : [];
}

// Replaces the user's cases with the given list after validating it.
export async function saveCases(userId, input) {
    const clean = validateCases(input);
    if (!clean.ok) return clean;
    const db = await getDb();
    if (clean.cases.length === 0) {
        await db.delete(keyFor(userId));
    } else {
        await db.set(keyFor(userId), { cases: clean.cases });
    }
    return clean;
}

export async function deleteCases(userId) {
    const db = await getDb();
    await db.delete(keyFor(userId));
}
