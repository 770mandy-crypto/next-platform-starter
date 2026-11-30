import { NextResponse } from 'next/server';
import { store, cleanId, cleanName, cleanChar, cleanInt } from 'lib/girbutz/store';

export const dynamic = 'force-dynamic';

const FRESH_MS = 6000;     // a player who has not pinged for this long has left the lounge
const MAX_PEERS = 4;

// Who else is in the shared lounge right now.
export async function GET(request) {
    const me = cleanId(new URL(request.url).searchParams.get('me'));
    try {
        const s = store();
        const { blobs } = await s.list({ prefix: 'presence/' });
        const now = Date.now();
        const rows = await Promise.all(blobs.slice(0, 200).map(({ key }) => s.get(key, { type: 'json' }).catch(() => null)));
        const peers = [];
        for (const row of rows) {
            if (!row) continue;
            if (now - row.ts > FRESH_MS) continue;
            if (row.id !== me && peers.length < MAX_PEERS) {
                peers.push({ id: row.id, name: row.name, char: row.char, score: row.score, s: row.s });
            }
        }
        return NextResponse.json({ peers });
    } catch (error) {
        console.error('Girbutz presence unavailable:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}

// Pings every second or so while in the lounge; {active: false} leaves.
export async function POST(request) {
    const body = await request.json().catch(() => null);
    const id = cleanId(body?.id);
    if (!id) return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    try {
        const s = store();
        if (body.active === false) {
            await s.delete(`presence/${id}`);
            return NextResponse.json({ ok: true });
        }
        await s.setJSON(`presence/${id}`, {
            id,
            name: cleanName(body.name) || 'מישהו',
            char: cleanChar(body.char),
            score: cleanInt(body.score),
            s: cleanInt(body.s, 1e9),
            ts: Date.now(),
        });
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error('Girbutz presence write failed:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}
