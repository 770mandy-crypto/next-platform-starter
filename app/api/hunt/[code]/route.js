import { NextResponse } from 'next/server';
import {
    addPlayer,
    authenticate,
    catchPlayer,
    cleanName,
    endGame,
    finishIfOver,
    resetRoom,
    startGame,
    viewFor
} from 'lib/hunt/engine.js';
import { clearPositions, getPositions, getRoom, normalizeCode, savePosition, updateRoom } from 'lib/hunt/rooms.js';

export const dynamic = 'force-dynamic';

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

async function viewResponse(room, playerId, extra = {}) {
    const positions = await getPositions(room.code, room.players.map((player) => player.id));
    const view = viewFor(room, positions, playerId);
    if (!view) return fail('השחקן לא נמצא בחדר.', 404);
    return NextResponse.json({ ...extra, view });
}

// GET /api/hunt/1234?playerId=…&token=… — the player's view of the room, which
// the phone asks for every couple of seconds. Without credentials it answers
// only whether the room exists, for the join screen.
export async function GET(request, { params }) {
    const { code } = await params;
    const room = await getRoom(code);
    if (!room) return fail('לא נמצא חדר עם הקוד הזה.', 404);

    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');
    const token = url.searchParams.get('token');
    if (!playerId || !token) {
        return NextResponse.json({ room: { code: room.code, status: room.status, players: room.players.length, host: room.players.find((p) => p.id === room.hostId)?.name ?? null } });
    }
    if (!authenticate(room, playerId, token)) return fail('ההזדהות נכשלה — הצטרפו שוב לחדר.', 401);

    // The clock can end the game even when nobody pressed anything.
    const closed = finishIfOver(room, Date.now());
    if (closed !== room) {
        const result = await updateRoom(room.code, (current) => ({ room: finishIfOver(current, Date.now()) }));
        return viewResponse(result.room ?? closed, playerId);
    }
    return viewResponse(room, playerId);
}

// POST /api/hunt/1234 — every action in the game, named by `action`.
export async function POST(request, { params }) {
    const { code } = await params;
    let body = {};
    try {
        body = await request.json();
    } catch {
        return fail('הבקשה אינה תקינה.');
    }

    const clean = normalizeCode(code);
    const { action, playerId, token } = body;

    if (action === 'join') {
        const result = await updateRoom(clean, (room) => addPlayer(room, { name: cleanName(body.name) }));
        if (result.error) return fail(result.error, result.status ?? 400);
        const { room, player } = result;
        return NextResponse.json({ playerId: player.id, token: player.token, view: viewFor(room, {}, player.id) }, { status: 201 });
    }

    const room = await getRoom(clean);
    if (!room) return fail('לא נמצא חדר עם הקוד הזה.', 404);
    const player = authenticate(room, playerId, token);
    if (!player) return fail('ההזדהות נכשלה — הצטרפו שוב לחדר.', 401);
    const isHost = player.id === room.hostId;

    switch (action) {
        // The phone reports where it is and gets the fresh view back, so one
        // request a tick keeps the map moving.
        case 'position': {
            const lat = Number(body.lat);
            const lng = Number(body.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
                return fail('מיקום לא תקין.');
            }
            await savePosition(clean, player.id, { lat, lng, accuracy: body.accuracy });
            const closed = finishIfOver(room, Date.now());
            if (closed !== room) {
                const result = await updateRoom(clean, (current) => ({ room: finishIfOver(current, Date.now()) }));
                return viewResponse(result.room ?? closed, player.id);
            }
            return viewResponse(room, player.id);
        }

        case 'start': {
            if (!isHost) return fail('רק המארח מתחיל את המשחק.', 403);
            const area = Number.isFinite(Number(body.lat)) && Number.isFinite(Number(body.lng)) ? { lat: Number(body.lat), lng: Number(body.lng) } : null;
            const result = await updateRoom(clean, (current) => startGame(current, { area }));
            if (result.error) return fail(result.error, result.status ?? 400);
            return viewResponse(result.room, player.id);
        }

        case 'catch': {
            const result = await updateRoom(clean, async (current) => {
                const positions = await getPositions(clean, current.players.map((p) => p.id));
                return catchPlayer(current, positions, player.id, String(body.targetId ?? ''));
            });
            if (result.error) return fail(result.error, result.status ?? 400);
            return viewResponse(result.room, player.id, { caught: result.caughtName });
        }

        case 'end': {
            if (!isHost) return fail('רק המארח עוצר את המשחק.', 403);
            const result = await updateRoom(clean, (current) => ({ room: endGame(current) }));
            if (result.error) return fail(result.error, result.status ?? 400);
            return viewResponse(result.room, player.id);
        }

        // Another round with the same friends: roles are drawn again and the
        // old trail of positions is thrown away.
        case 'again': {
            if (!isHost) return fail('רק המארח פותח סיבוב חדש.', 403);
            const result = await updateRoom(clean, (current) => ({ room: resetRoom(current) }));
            if (result.error) return fail(result.error, result.status ?? 400);
            await clearPositions(clean, result.room.players.map((p) => p.id));
            return viewResponse(result.room, player.id);
        }

        default:
            return fail('פעולה לא מוכרת.');
    }
}
