// ציד — the rules of the game, with no storage and no network in sight.
//
// A room lives through three states: 'lobby' (friends join by code),
// 'running' (one or more hunters chase the rest) and 'ended'.
//
// While the game runs, time is sliced into cycles of `scanIntervalSec`
// seconds. The last `scanDurationSec` seconds of every cycle are a *scan*:
// for those seconds every player's exact position is shown to everyone, as a
// red dot moving in real time. The rest of the time nobody sees an exact
// position — only a fuzzy circle, the "approximate area", which is derived
// from the real position but pushed aside by a fixed offset that stays the
// same for the whole cycle, so it cannot be averaged away by watching.
//
// Every function here is pure: it takes the room, the positions and `now`
// (a timestamp in milliseconds), and returns new values. That keeps the rules
// testable without Blobs, a browser or a phone.

const CODE_ALPHABET = '0123456789';

export const DEFAULT_SETTINGS = {
    hunters: 1, // how many players are drawn as hunters at the start
    scanIntervalSec: 120, // a scan every two minutes...
    scanDurationSec: 30, // ...lasting thirty seconds
    headStartSec: 60, // the hiders' head start before the hunt opens
    catchRadiusM: 25, // how close a hunter must be to tag someone
    approxRadiusM: 120, // the size of the "approximate area" circle
    areaRadiusM: 500, // the play zone, measured from where the host stood
    gameMinutes: 20 // the whole game ends after this
};

const SETTING_LIMITS = {
    hunters: [1, 5],
    scanIntervalSec: [30, 600],
    scanDurationSec: [5, 120],
    headStartSec: [0, 600],
    catchRadiusM: [5, 200],
    approxRadiusM: [20, 1000],
    areaRadiusM: [50, 5000],
    gameMinutes: [2, 180]
};

// A position is only worth showing for a short while: a phone that stopped
// reporting (screen off, no signal) should not leave a ghost on the map.
export const POSITION_FRESH_SEC = 45;

export function cleanSettings(given = {}) {
    const settings = { ...DEFAULT_SETTINGS };
    for (const [key, [min, max]] of Object.entries(SETTING_LIMITS)) {
        const value = Number(given[key]);
        if (!Number.isFinite(value)) continue;
        settings[key] = Math.min(max, Math.max(min, Math.round(value)));
    }
    // A scan cannot fill the whole cycle, or the game is just a live map.
    settings.scanDurationSec = Math.min(settings.scanDurationSec, settings.scanIntervalSec - 10);
    return settings;
}

export function cleanName(name) {
    return String(name ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 20);
}

const randomInt = (rand, max) => Math.floor(rand() * max);

export function newCode(rand = Math.random) {
    let code = '';
    for (let i = 0; i < 4; i += 1) code += CODE_ALPHABET[randomInt(rand, CODE_ALPHABET.length)];
    return code;
}

export function newId(rand = Math.random) {
    return Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(rand, 36)]).join('');
}

export function createRoom({ hostName, settings, now = Date.now(), rand = Math.random, code = newCode(rand) } = {}) {
    const host = newPlayer({ name: cleanName(hostName) || 'המארח', now, rand });
    return {
        code,
        createdAt: now,
        startedAt: null,
        endedAt: null,
        status: 'lobby',
        winner: null,
        hostId: host.id,
        settings: cleanSettings(settings),
        area: null, // {lat, lng} — set from the host's phone when the game starts
        players: [host],
        events: []
    };
}

function newPlayer({ name, now, rand }) {
    return {
        id: newId(rand),
        token: newId(rand),
        name,
        role: 'hider',
        caught: false,
        caughtAt: null,
        caughtBy: null,
        joinedAt: now
    };
}

export function addPlayer(room, { name, now = Date.now(), rand = Math.random } = {}) {
    if (room.status !== 'lobby') return { error: 'המשחק כבר התחיל — בקשו מהמארח לפתוח חדר חדש.', status: 409 };
    if (room.players.length >= 20) return { error: 'החדר מלא (20 שחקנים).', status: 409 };
    const clean = cleanName(name);
    if (!clean) return { error: 'צריך שם כדי להצטרף.', status: 400 };
    if (room.players.some((player) => player.name.toLowerCase() === clean.toLowerCase())) {
        return { error: 'השם הזה כבר תפוס בחדר. בחרו שם אחר.', status: 409 };
    }
    const player = newPlayer({ name: clean, now, rand });
    return { room: { ...room, players: [...room.players, player] }, player };
}

export function findPlayer(room, playerId) {
    return room.players.find((player) => player.id === playerId) ?? null;
}

// Every request from a phone carries the player's id and the secret it got
// when it joined, so one player cannot move or tag on behalf of another.
export function authenticate(room, playerId, token) {
    const player = findPlayer(room, playerId);
    if (!player || !token || player.token !== token) return null;
    return player;
}

export function startGame(room, { now = Date.now(), rand = Math.random, area = null } = {}) {
    if (room.status !== 'lobby') return { error: 'המשחק כבר רץ.', status: 409 };
    if (room.players.length < 2) return { error: 'צריך לפחות שני שחקנים.', status: 400 };

    // The phone draws the roles, exactly like the video: a shuffle, then the
    // first few names come out as hunters.
    const order = shuffle(room.players, rand);
    const hunterCount = Math.min(room.settings.hunters, room.players.length - 1);
    const hunterIds = new Set(order.slice(0, hunterCount).map((player) => player.id));

    const players = room.players.map((player) => ({
        ...player,
        role: hunterIds.has(player.id) ? 'hunter' : 'hider',
        caught: false,
        caughtAt: null,
        caughtBy: null
    }));

    return {
        room: {
            ...room,
            status: 'running',
            startedAt: now,
            endedAt: null,
            winner: null,
            area: area && Number.isFinite(area.lat) && Number.isFinite(area.lng) ? { lat: area.lat, lng: area.lng } : null,
            players,
            events: [{ t: now, text: 'המשחק התחיל. הציידים ממתינים, הנמלטים רצים.' }]
        }
    };
}

function shuffle(list, rand) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = randomInt(rand, i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Where the game stands right now: which part of the cycle, how long until
// the next scan, how much is left of the game.
export function phaseAt(room, now = Date.now()) {
    const { scanIntervalSec, scanDurationSec, headStartSec, gameMinutes } = room.settings;
    if (room.status === 'lobby') return { phase: 'lobby', scanActive: false, scanSecondsLeft: 0, nextScanInSec: null, gameSecondsLeft: null, elapsedSec: 0 };
    if (room.status === 'ended') return { phase: 'ended', scanActive: false, scanSecondsLeft: 0, nextScanInSec: null, gameSecondsLeft: 0, elapsedSec: Math.max(0, Math.round(((room.endedAt ?? now) - room.startedAt) / 1000)) };

    const elapsedSec = Math.max(0, (now - room.startedAt) / 1000);
    const gameSecondsLeft = Math.max(0, Math.round(gameMinutes * 60 - elapsedSec));

    if (elapsedSec < headStartSec) {
        const toHunt = headStartSec - elapsedSec;
        return {
            phase: 'headstart',
            scanActive: false,
            scanSecondsLeft: 0,
            huntStartsInSec: Math.ceil(toHunt),
            nextScanInSec: Math.ceil(toHunt + (scanIntervalSec - scanDurationSec)),
            gameSecondsLeft,
            elapsedSec: Math.round(elapsedSec)
        };
    }

    const intoCycle = (elapsedSec - headStartSec) % scanIntervalSec;
    const scanStartsAt = scanIntervalSec - scanDurationSec;
    const scanActive = intoCycle >= scanStartsAt;
    return {
        phase: scanActive ? 'scan' : 'hidden',
        scanActive,
        scanSecondsLeft: scanActive ? Math.ceil(scanIntervalSec - intoCycle) : 0,
        nextScanInSec: scanActive ? 0 : Math.ceil(scanStartsAt - intoCycle),
        gameSecondsLeft,
        elapsedSec: Math.round(elapsedSec),
        cycle: Math.floor((elapsedSec - headStartSec) / scanIntervalSec)
    };
}

export function distanceMeters(a, b) {
    if (!a || !b) return null;
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// A small, stable hash: the same seed always gives the same two numbers in
// [0,1), so an approximate circle stays put for a whole cycle instead of
// jittering around the real position every few seconds.
function hashPair(seed) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < seed.length; i += 1) {
        h1 = Math.imul(h1 ^ seed.charCodeAt(i), 0x01000193) >>> 0;
        h2 = Math.imul(h2 + seed.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
    }
    return [h1 / 0x100000000, h2 / 0x100000000];
}

export function fuzzPoint({ lat, lng }, seed, radiusM) {
    const [a, b] = hashPair(seed);
    const bearing = a * 2 * Math.PI;
    const distance = (0.3 + 0.55 * b) * radiusM;
    const dLat = (distance * Math.cos(bearing)) / 111320;
    const dLng = (distance * Math.sin(bearing)) / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
    return { lat: lat + dLat, lng: lng + dLng };
}

const isFresh = (position, now) => Boolean(position) && (now - position.ts) / 1000 <= POSITION_FRESH_SEC;

// What one player is allowed to see. The server never sends a coordinate the
// viewer has not earned: outside a scan only the fuzzed circle leaves the
// server, so no amount of poking at the page reveals where someone really is.
export function viewFor(room, positions, viewerId, now = Date.now()) {
    const viewer = findPlayer(room, viewerId);
    if (!viewer) return null;
    const phase = phaseAt(room, now);
    const mine = positions[viewerId] ?? null;

    const marks = [];
    const addMark = (player, position, exact) => {
        const ageSec = Math.round((now - position.ts) / 1000);
        if (exact) {
            // The distance travels only with a position the viewer may see
            // anyway; attaching it to a fuzzy mark would give away, over a few
            // cycles, exactly where its owner stands.
            const away = mine && player.id !== viewerId ? Math.round(distanceMeters(mine, position)) : null;
            marks.push({ id: player.id, name: player.name, role: player.role, caught: player.caught, exact: true, lat: position.lat, lng: position.lng, accuracy: position.accuracy ?? null, distanceM: away, ageSec, isMe: player.id === viewerId });
            return;
        }
        const cycleSeed = `${room.code}:${player.id}:${phase.cycle ?? 0}`;
        const point = fuzzPoint(position, cycleSeed, room.settings.approxRadiusM);
        marks.push({ id: player.id, name: player.name, role: player.role, caught: player.caught, exact: false, lat: point.lat, lng: point.lng, radius: room.settings.approxRadiusM, ageSec, isMe: false });
    };

    if (isFresh(mine, now)) addMark(viewer, mine, true);

    let nearestHunterM = null;
    for (const player of room.players) {
        if (player.id === viewerId) continue;
        const position = positions[player.id] ?? null;
        if (!isFresh(position, now) || room.status !== 'running') continue;

        const sameSide = player.role === viewer.role;
        const distance = isFresh(mine, now) ? distanceMeters(mine, position) : null;
        if (player.role === 'hunter' && distance !== null && (nearestHunterM === null || distance < nearestHunterM)) {
            nearestHunterM = distance;
        }

        // During a scan the whole map opens up: hunters see every hider and
        // hiders see every hunter, all as live dots. Between scans each side
        // sees only the other's approximate area — and teammates see each
        // other exactly, so a pair of hunters can split the ground.
        if (phase.scanActive || sameSide) addMark(player, position, true);
        else addMark(player, position, false);
    }

    const players = room.players.map((player) => ({
        id: player.id,
        name: player.name,
        role: room.status === 'lobby' ? null : player.role,
        caught: player.caught,
        isHost: player.id === room.hostId,
        online: isFresh(positions[player.id] ?? null, now),
        isMe: player.id === viewerId
    }));

    const hiders = room.players.filter((player) => player.role === 'hider');
    return {
        code: room.code,
        status: room.status,
        winner: room.winner,
        now,
        settings: room.settings,
        area: room.area ? { ...room.area, radius: room.settings.areaRadiusM } : null,
        phase,
        me: { id: viewer.id, name: viewer.name, role: room.status === 'lobby' ? null : viewer.role, caught: viewer.caught, isHost: viewer.id === room.hostId, hasPosition: isFresh(mine, now) },
        players,
        marks,
        nearestHunterM: viewer.role === 'hider' && nearestHunterM !== null ? Math.round(nearestHunterM) : null,
        outsideAreaM: room.area && isFresh(mine, now) ? Math.max(0, Math.round(distanceMeters(mine, room.area) - room.settings.areaRadiusM)) : null,
        remaining: { hiders: hiders.filter((player) => !player.caught).length, total: hiders.length },
        events: room.events.slice(-8)
    };
}

// A hunter tags someone: allowed only while the game runs, only on a hider,
// and only when both phones have reported a position close enough to each
// other a moment ago. A caught hider joins the hunt — the circle grows.
export function catchPlayer(room, positions, hunterId, targetId, now = Date.now()) {
    if (room.status !== 'running') return { error: 'המשחק לא רץ.', status: 409 };
    const hunter = findPlayer(room, hunterId);
    const target = findPlayer(room, targetId);
    if (!hunter || hunter.role !== 'hunter') return { error: 'רק צייד יכול לתפוס.', status: 403 };
    if (!target || target.role !== 'hider' || target.caught) return { error: 'השחקן הזה כבר לא נמלט.', status: 409 };

    const here = positions[hunterId];
    const there = positions[targetId];
    if (!isFresh(here, now) || !isFresh(there, now)) return { error: 'אין מיקום עדכני לשניכם — חכו רגע ונסו שוב.', status: 409 };
    const distance = distanceMeters(here, there);
    if (distance > room.settings.catchRadiusM) {
        return { error: `רחוק מדי: ${Math.round(distance)} מ׳. צריך להתקרב ל-${room.settings.catchRadiusM} מ׳.`, status: 409 };
    }

    const players = room.players.map((player) =>
        player.id === targetId ? { ...player, role: 'hunter', caught: true, caughtAt: now, caughtBy: hunter.name } : player
    );
    const next = {
        ...room,
        players,
        events: [...room.events, { t: now, text: `${hunter.name} תפס/ה את ${target.name}!` }]
    };
    return { room: finishIfOver(next, now), caughtName: target.name };
}

// The hunt is over when no free hider is left, or when the clock runs out.
export function finishIfOver(room, now = Date.now()) {
    if (room.status !== 'running') return room;
    const free = room.players.filter((player) => player.role === 'hider' && !player.caught);
    if (free.length === 0) {
        return { ...room, status: 'ended', endedAt: now, winner: 'hunters', events: [...room.events, { t: now, text: 'כולם נתפסו — הציידים ניצחו.' }] };
    }
    if ((now - room.startedAt) / 1000 >= room.settings.gameMinutes * 60) {
        const names = free.map((player) => player.name).join(', ');
        return { ...room, status: 'ended', endedAt: now, winner: 'hiders', events: [...room.events, { t: now, text: `הזמן נגמר. שרדו: ${names}.` }] };
    }
    return room;
}

export function endGame(room, now = Date.now()) {
    if (room.status === 'ended') return room;
    return { ...room, status: 'ended', endedAt: now, winner: 'stopped', events: [...room.events, { t: now, text: 'המארח עצר את המשחק.' }] };
}

// Back to the lobby with the same friends, for another round.
export function resetRoom(room, now = Date.now()) {
    return {
        ...room,
        status: 'lobby',
        startedAt: null,
        endedAt: null,
        winner: null,
        area: null,
        players: room.players.map((player) => ({ ...player, role: 'hider', caught: false, caughtAt: null, caughtBy: null })),
        events: [{ t: now, text: 'סיבוב חדש — כולם בחדר ההמתנה.' }]
    };
}
