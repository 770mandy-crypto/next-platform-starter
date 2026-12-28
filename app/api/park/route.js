import { NextResponse } from 'next/server';
import { syncRoom } from 'lib/park/room.js';

export const dynamic = 'force-dynamic';

// Outside Netlify (plain `next dev`) rooms live in this process's memory, which
// is enough to play between tabs on one computer.
const memory = new Map();
const memoryStore = {
    get: async (key) => memory.get(key) ?? null,
    set: async (key, value) => void memory.set(key, value),
    delete: async (key) => void memory.delete(key),
    list: async (prefix) => [...memory.keys()].filter((k) => k.startsWith(prefix))
};

async function openStore() {
    if (!process.env.NETLIFY && !process.env.NETLIFY_BLOBS_CONTEXT) return memoryStore;
    const { getStore } = await import('@netlify/blobs');
    const blobs = getStore({ name: 'luna-park', consistency: 'strong' });
    return {
        get: (key) => blobs.get(key, { type: 'json' }),
        set: (key, value) => blobs.setJSON(key, value),
        delete: (key) => blobs.delete(key),
        list: async (prefix) => (await blobs.list({ prefix })).blobs.map((b) => b.key)
    };
}

export async function POST(request) {
    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'הבקשה אינה תקינה.' }, { status: 400 });
    }
    try {
        return NextResponse.json(await syncRoom(await openStore(), body, Date.now()));
    } catch (err) {
        if (!err.status) console.error('[park] sync failed', err);
        const error = err.status ? err.message : 'החיבור לחדר נכשל.';
        return NextResponse.json({ error }, { status: err.status ?? 500 });
    }
}
