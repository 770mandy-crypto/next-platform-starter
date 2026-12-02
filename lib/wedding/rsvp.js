// Wedding RSVPs ("אישור הגעה"), on the same key-value storage as the rest of
// the app: Netlify Blobs in production, a local file store in development.
//
// Every submission is stored as its own record, keyed by time, so nothing is
// overwritten. When the list is summarised, only the latest answer per name
// is counted, so someone who changes their answer is not counted twice.

import { randomBytes } from 'node:crypto';
import { getDb } from '../pilot/db.js';

const PREFIX = 'wedding/rsvp/';
export const MAX_GUESTS = 10;

const normalizeName = (name) => name.trim().replace(/\s+/g, ' ');
const nameKey = (name) => normalizeName(name).toLowerCase();

// Checks one submitted form. Returns { value } or { error } with a Hebrew
// message for the guest. Guests are only meaningful when attending.
export function validateRsvp(input) {
    if (!input || typeof input !== 'object') return { error: 'הבקשה אינה תקינה.' };

    const name = typeof input.name === 'string' ? normalizeName(input.name) : '';
    if (name.length < 2 || name.length > 60) return { error: 'נא למלא שם מלא (2 עד 60 תווים).' };

    if (typeof input.attending !== 'boolean') return { error: 'נא לבחור אם אתם מגיעים או לא.' };

    let guests = 0;
    if (input.attending) {
        guests = Number(input.guests);
        if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) {
            return { error: `מספר המגיעים חייב להיות בין 1 ל-${MAX_GUESTS} (כולל אתם).` };
        }
    }

    return { value: { name, attending: input.attending, guests } };
}

export async function saveRsvp(rsvp) {
    const db = await getDb();
    const record = {
        id: randomBytes(8).toString('hex'),
        ...rsvp,
        createdAt: new Date().toISOString()
    };
    await db.set(`${PREFIX}${record.createdAt}-${record.id}`, record);
    return record;
}

export async function listRsvps() {
    const db = await getDb();
    const keys = await db.list(PREFIX);
    const rows = await Promise.all(keys.map((key) => db.get(key)));
    return rows.filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// Totals over the latest answer per name. `people` lists those answers,
// newest first, so the host sees who confirmed and who declined.
export function summarize(rows) {
    const latest = new Map();
    for (const row of rows) latest.set(nameKey(row.name), row);

    const people = [...latest.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const attending = people.filter((person) => person.attending);

    return {
        responses: people.length,
        attendingParties: attending.length,
        attendingGuests: attending.reduce((sum, person) => sum + person.guests, 0),
        declined: people.length - attending.length,
        people
    };
}
