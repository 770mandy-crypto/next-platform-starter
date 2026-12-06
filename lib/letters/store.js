// Each signed-in user's letters, kept in the account's storage (lib/pilot/db.js).
// Stored: the request as typed, the finished letter, and when it was written.
// The sender block (name, ID, address) is never sent to the server, so it is
// not stored either. Account deletion removes every key under the prefix.

import { randomUUID } from 'node:crypto';
import { getDb } from '../pilot/db.js';

export const lettersPrefix = (userId) => `letters/${userId}/`;

export async function saveLetter(userId, { kind, situation, recipientHint, letter }) {
    const db = await getDb();
    const at = new Date().toISOString();
    const record = {
        id: randomUUID(),
        createdAt: at,
        kind,
        situation,
        recipientHint,
        subject: letter.subject,
        recipient: letter.recipient.name,
        letter
    };
    // Keys sort by time, so listing reads back in order.
    await db.set(`${lettersPrefix(userId)}${at}_${record.id}`, record);
    return record;
}

export async function listLetters(userId, limit = 50) {
    const db = await getDb();
    const keys = (await db.list(lettersPrefix(userId))).slice(-limit).reverse();
    const records = await Promise.all(keys.map((key) => db.get(key)));
    return records.filter(Boolean).map(({ letter, ...summary }) => summary);
}
