// A shared park for friends. Each player, ride and cleaned spot has its own key,
// so two players writing at once never overwrite each other's data.
import { changeSpeed, DEFAULT_RIDE, isSpeed, ITEM_IDS, LOOK_IDS, RIDE_IDS, ROLE_IDS, TRASH_SPOTS } from './world.js';

export const MAX_PLAYERS = 8;
export const PLAYER_TIMEOUT_MS = 8000;

const ROOM = /^[A-Z0-9]{5}$/;
const ID = /^[a-z0-9]{8,24}$/;

const bad = (error, status = 400) => Object.assign(new Error(error), { status });
const num = (v, limit) => (Number.isFinite(v) ? Math.max(-limit, Math.min(limit, v)) : 0);

export function cleanPlayer(raw = {}) {
    const ride = RIDE_IDS.includes(raw.ride) ? raw.ride : null;
    return {
        name: String(raw.name ?? '').trim().slice(0, 16) || 'אורח',
        look: LOOK_IDS.includes(raw.look) ? raw.look : LOOK_IDS[0],
        role: ROLE_IDS.includes(raw.role) ? raw.role : 'visitor',
        x: num(raw.x, 200),
        z: num(raw.z, 200),
        ry: num(raw.ry, 10),
        holding: ITEM_IDS.includes(raw.holding) ? raw.holding : null,
        ride,
        seat: ride ? Math.max(0, Math.floor(num(raw.seat, 31))) : 0
    };
}

// `store` needs get(key) -> object|null, set(key, object), delete(key) and
// list(prefix) -> keys.
export async function syncRoom(store, body, now) {
    const { room, id } = body ?? {};
    if (!ROOM.test(room ?? '')) throw bad('קוד חדר לא תקין.');
    if (!ID.test(id ?? '')) throw bad('מזהה שחקן לא תקין.');

    const readAll = async (prefix) => {
        const keys = await store.list(prefix);
        return Promise.all(keys.map(async (key) => [key, key.slice(prefix.length), await store.get(key)]));
    };

    const players = [];
    for (const [key, playerId, value] of await readAll(`${room}/p/`)) {
        if (playerId === id) continue;
        if (!value || now - value.seen > PLAYER_TIMEOUT_MS) await store.delete(key);
        else players.push({ ...value, id: playerId });
    }
    if (players.length >= MAX_PLAYERS) throw bad('החדר מלא (עד 8 שחקנים).', 409);
    await store.set(`${room}/p/${id}`, { ...cleanPlayer(body.player), seen: now });

    for (const op of Array.isArray(body.ops) ? body.ops.slice(0, 10) : []) {
        if (op?.type === 'speed' && RIDE_IDS.includes(op.ride) && isSpeed(op.speed)) {
            const key = `${room}/r/${op.ride}`;
            await store.set(key, changeSpeed((await store.get(key)) ?? DEFAULT_RIDE, op.speed, now));
        } else if (op?.type === 'clean' && Number.isInteger(op.spot) && TRASH_SPOTS[op.spot]) {
            await store.set(`${room}/t/${op.spot}`, { at: now });
        } else if (op?.type === 'fix' && Number.isInteger(op.window)) {
            await store.set(`${room}/f/last`, { window: op.window });
        }
    }

    const rides = Object.fromEntries((await readAll(`${room}/r/`)).map(([, ride, value]) => [ride, value]));
    const cleaned = Object.fromEntries((await readAll(`${room}/t/`)).map(([, spot, value]) => [spot, value?.at]));
    const fixed = (await store.get(`${room}/f/last`))?.window ?? null;
    return { now, players, rides, cleaned, fixed };
}
