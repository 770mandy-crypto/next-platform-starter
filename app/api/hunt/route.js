import { NextResponse } from 'next/server';
import { createRoom } from 'lib/hunt/rooms.js';
import { cleanName, viewFor } from 'lib/hunt/engine.js';

export const dynamic = 'force-dynamic';

// POST /api/hunt — open a room. The answer carries the code to share and the
// host's own id and secret, which the phone keeps in its local storage.
export async function POST(request) {
    let body = {};
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'הבקשה אינה תקינה.' }, { status: 400 });
    }

    const hostName = cleanName(body.name);
    if (!hostName) return NextResponse.json({ error: 'צריך שם כדי לפתוח חדר.' }, { status: 400 });

    try {
        const room = await createRoom({ hostName, settings: body.settings });
        const host = room.players[0];
        return NextResponse.json({ code: room.code, playerId: host.id, token: host.token, view: viewFor(room, {}, host.id) }, { status: 201 });
    } catch (error) {
        console.error('[hunt] could not create a room', error);
        return NextResponse.json({ error: error.message ?? 'פתיחת החדר נכשלה.' }, { status: error.status ?? 500 });
    }
}
