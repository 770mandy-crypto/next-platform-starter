// Storage for ציד. Rooms and positions sit in the same key-value store the
// rest of the site uses (Netlify Blobs in production, files locally).
//
// The split matters: the room — who joined, who is a hunter, who was caught —
// changes rarely and is written with a compare-and-set retry, so two phones
// tagging at once cannot overwrite each other. Positions change every few
// seconds and each phone owns its own key, so those writes never collide.

import { getDb } from '../pilot/db.js';
import { createRoom as buildRoom, newCode } from './engine.js';

const roomKey = (code) => `hunt/room/${code}`;
const positionKey = (code, playerId) => `hunt/pos/${code}/${playerId}`;

export const normalizeCode = (code) => String(code ?? '').replace(/\D/g, '').slice(0, 4);

export async function getRoom(code) {
    const db = await getDb();
    return db.get(roomKey(normalizeCode(code)));
}

export async function createRoom({ hostName, settings, now = Date.now() } = {}) {
    const db = await getDb();
    // Four digits give ten thousand codes; on the rare clash, draw again.
    for (let attempt = 0; attempt < 12; attempt += 1) {
        const code = newCode();
        const room = buildRoom({ hostName, settings, now, code });
        if (await db.create(roomKey(code), room)) return room;
    }
    const error = new Error('לא הצלחנו לפתוח חדר חדש. נסו שוב.');
    error.status = 503;
    throw error;
}

// Read, apply, write — and if someone else wrote in between, read again.
// `change` returns the new room, or { error } to stop without writing.
export async function updateRoom(code, change) {
    const db = await getDb();
    const key = roomKey(normalizeCode(code));
    for (let attempt = 0; attempt < 6; attempt += 1) {
        const { value: room, etag } = await db.getVersioned(key);
        if (!room) return { error: 'החדר לא נמצא.', status: 404 };
        const result = await change(room);
        if (result?.error) return result;
        const next = result?.room ?? result;
        if (!next) return { error: 'לא בוצע שינוי.', status: 400 };
        if (await db.setIfUnchanged(key, next, etag)) return { ...result, room: next };
    }
    return { error: 'החדר עמוס כרגע, נסו שוב.', status: 503 };
}

export async function savePosition(code, playerId, { lat, lng, accuracy, ts = Date.now() }) {
    const db = await getDb();
    await db.set(positionKey(normalizeCode(code), playerId), {
        lat: Number(lat),
        lng: Number(lng),
        accuracy: Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : null,
        ts
    });
}

export async function getPositions(code, playerIds) {
    const db = await getDb();
    const clean = normalizeCode(code);
    const entries = await Promise.all(
        playerIds.map(async (id) => {
            try {
                return [id, await db.get(positionKey(clean, id))];
            } catch {
                return [id, null];
            }
        })
    );
    return Object.fromEntries(entries.filter(([, position]) => position));
}

export async function clearPositions(code, playerIds) {
    const db = await getDb();
    const clean = normalizeCode(code);
    await Promise.all(playerIds.map((id) => db.delete(positionKey(clean, id)).catch(() => {})));
}
