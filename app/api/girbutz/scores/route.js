import { NextResponse } from 'next/server';
import { store, cleanId, cleanName, cleanInt } from 'lib/girbutz/store';

export const dynamic = 'force-dynamic';

const TOP = 25;

// Top players by best score. The public row for each player is scores/<id>.
export async function GET() {
    try {
        const s = store();
        const { blobs } = await s.list({ prefix: 'scores/' });
        const rows = await Promise.all(
            blobs.slice(0, 500).map(({ key }) => s.get(key, { type: 'json' }).catch(() => null))
        );
        const scores = rows.filter(Boolean).sort((a, b) => b.best - a.best).slice(0, TOP);
        return NextResponse.json({ scores });
    } catch (error) {
        console.error('Girbutz scores unavailable:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}

// Creates or updates a player's row. The stored best never goes down.
export async function PUT(request) {
    const body = await request.json().catch(() => null);
    const id = cleanId(body?.id);
    const name = cleanName(body?.name);
    if (!id || !name) return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    try {
        const s = store();
        const prev = await s.get(`scores/${id}`, { type: 'json' }).catch(() => null);
        const row = {
            id,
            name,
            best: Math.max(cleanInt(body.best), prev?.best || 0),
            lastSeen: cleanInt(body.lastSeen) || Date.now(),
        };
        await s.setJSON(`scores/${id}`, row);
        return NextResponse.json({ ok: true, best: row.best });
    } catch (error) {
        console.error('Girbutz score write failed:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}
