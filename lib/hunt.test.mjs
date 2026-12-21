// Checks for "ציד": the scan cycle, what each side is allowed to see, and
// catching.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    addPlayer,
    authenticate,
    catchPlayer,
    cleanSettings,
    createRoom,
    distanceMeters,
    finishIfOver,
    fuzzPoint,
    phaseAt,
    resetRoom,
    startGame,
    viewFor
} from './hunt/engine.js';

const T0 = 1_700_000_000_000;

// A deterministic "random" so drawn roles are the same in every run.
function seeded(seed = 1) {
    let state = seed;
    return () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
}

function roomWith(names, { settings, now = T0 } = {}) {
    const rand = seeded(7); // one sequence, so no two players draw the same id
    let room = createRoom({ hostName: names[0], settings, now, rand });
    for (const name of names.slice(1)) {
        const result = addPlayer(room, { name, now, rand });
        assert.ok(!result.error, result.error);
        room = result.room;
    }
    return room;
}

// Puts a player at a place, as of `now`.
const at = (lat, lng, ts = T0) => ({ lat, lng, accuracy: 8, ts });

test('a room opens in the lobby with the host inside and a four-digit code', () => {
    const room = createRoom({ hostName: '  מנדי  ', rand: seeded(3) });
    assert.match(room.code, /^\d{4}$/);
    assert.equal(room.status, 'lobby');
    assert.equal(room.players.length, 1);
    assert.equal(room.players[0].name, 'מנדי');
    assert.equal(room.hostId, room.players[0].id);
});

test('settings are clamped, and a scan can never fill the whole cycle', () => {
    const settings = cleanSettings({ scanIntervalSec: 60, scanDurationSec: 900, hunters: 99, gameMinutes: 0 });
    assert.equal(settings.scanDurationSec, 50);
    assert.equal(settings.hunters, 5);
    assert.equal(settings.gameMinutes, 2);
    // Anything unknown keeps its default.
    assert.equal(settings.catchRadiusM, 25);
});

test('joining needs a free name, and stops once the game is running', () => {
    let room = roomWith(['מנדי', 'דנה']);
    assert.equal(addPlayer(room, { name: ' דנה ' }).error, 'השם הזה כבר תפוס בחדר. בחרו שם אחר.');
    assert.equal(addPlayer(room, { name: '   ' }).error, 'צריך שם כדי להצטרף.');
    room = startGame(room, { now: T0, rand: seeded(2) }).room;
    assert.match(addPlayer(room, { name: 'יואב' }).error, /כבר התחיל/);
});

test('only the right secret identifies a player', () => {
    const room = roomWith(['מנדי', 'דנה']);
    const [host] = room.players;
    assert.equal(authenticate(room, host.id, host.token)?.name, 'מנדי');
    assert.equal(authenticate(room, host.id, 'guess'), null);
    assert.equal(authenticate(room, 'nobody', host.token), null);
});

test('the start draws the roles: as many hunters as asked, the rest hide', () => {
    const room = roomWith(['מנדי', 'דנה', 'יואב', 'נועה'], { settings: { hunters: 2 } });
    const started = startGame(room, { now: T0, rand: seeded(11), area: { lat: 32.08, lng: 34.78 } }).room;
    assert.equal(started.status, 'running');
    assert.equal(started.players.filter((p) => p.role === 'hunter').length, 2);
    assert.equal(started.players.filter((p) => p.role === 'hider').length, 2);
    assert.deepEqual(started.area, { lat: 32.08, lng: 34.78 });
    assert.equal(startGame(roomWith(['לבד']), {}).error, 'צריך לפחות שני שחקנים.');
});

test('the cycle: a head start, then a scan in the last thirty seconds of every two minutes', () => {
    const room = startGame(roomWith(['מנדי', 'דנה']), { now: T0, rand: seeded(5) }).room;
    const phaseAfter = (seconds) => phaseAt(room, T0 + seconds * 1000);

    assert.equal(phaseAfter(10).phase, 'headstart');
    assert.equal(phaseAfter(10).huntStartsInSec, 50);
    // Head start is 60s; the first cycle then runs 90s hidden, 30s of scan.
    assert.equal(phaseAfter(70).phase, 'hidden');
    assert.equal(phaseAfter(70).nextScanInSec, 80);
    assert.equal(phaseAfter(155).phase, 'scan');
    assert.equal(phaseAfter(155).scanSecondsLeft, 25);
    assert.equal(phaseAfter(179).phase, 'scan'); // the last second of the scan
    assert.equal(phaseAfter(180).phase, 'hidden'); // and out again, on the cycle line
    assert.equal(phaseAfter(275).phase, 'scan'); // two minutes later, the next one
    assert.equal(phaseAfter(70).gameSecondsLeft, 20 * 60 - 70);
});

test('an approximate circle holds still inside a cycle and moves to a new place in the next', () => {
    const real = { lat: 32.0853, lng: 34.7818 };
    const a = fuzzPoint(real, 'room:player:3', 120);
    assert.deepEqual(fuzzPoint(real, 'room:player:3', 120), a); // same seed, same circle
    const b = fuzzPoint(real, 'room:player:4', 120);
    assert.notDeepEqual(a, b);
    // The offset stays within the radius it was given.
    for (const point of [a, b]) {
        const away = distanceMeters(real, point);
        assert.ok(away > 0 && away <= 120, `offset out of range: ${away}`);
    }
});

test('between scans a hunter gets only the hider\'s approximate circle, and in a scan the real dot', () => {
    let room = roomWith(['צייד', 'נמלט']);
    room = startGame(room, { now: T0, rand: seeded(1) }).room;
    // Make the roles certain whatever the draw did.
    room = { ...room, players: room.players.map((p, i) => ({ ...p, role: i === 0 ? 'hunter' : 'hider' })) };
    const [hunter, hider] = room.players;

    const hidden = T0 + 70_000; // after the head start, before the first scan
    const positions = { [hunter.id]: at(32.08, 34.78, hidden), [hider.id]: at(32.0815, 34.7805, hidden) };

    const hunterSees = viewFor(room, positions, hunter.id, hidden);
    const hiderMark = hunterSees.marks.find((mark) => mark.id === hider.id);
    assert.equal(hiderMark.exact, false);
    assert.equal(hiderMark.radius, 120);
    assert.notEqual(hiderMark.lat, 32.0815); // the real coordinate never left the server
    assert.equal(hunterSees.marks.find((mark) => mark.isMe).exact, true);

    // The hider sees the hunter the same way, plus how far away they are.
    const hiderSees = viewFor(room, positions, hider.id, hidden);
    assert.equal(hiderSees.marks.find((mark) => mark.id === hunter.id).exact, false);
    assert.ok(hiderSees.nearestHunterM > 100 && hiderSees.nearestHunterM < 220, hiderSees.nearestHunterM);

    // Thirty seconds of scan: both dots are real.
    const scanning = T0 + 155_000;
    const scanPositions = { [hunter.id]: at(32.08, 34.78, scanning), [hider.id]: at(32.0815, 34.7805, scanning) };
    const inScan = viewFor(room, scanPositions, hunter.id, scanning);
    assert.equal(inScan.phase.scanActive, true);
    const exactMark = inScan.marks.find((mark) => mark.id === hider.id);
    assert.equal(exactMark.exact, true);
    assert.equal(exactMark.lat, 32.0815);
});

test('a phone that stopped reporting drops off the map', () => {
    let room = roomWith(['צייד', 'נמלט']);
    room = startGame(room, { now: T0, rand: seeded(1) }).room;
    room = { ...room, players: room.players.map((p, i) => ({ ...p, role: i === 0 ? 'hunter' : 'hider' })) };
    const [hunter, hider] = room.players;
    const now = T0 + 155_000;
    const stale = { [hunter.id]: at(32.08, 34.78, now), [hider.id]: at(32.0815, 34.7805, now - 60_000) };
    const view = viewFor(room, stale, hunter.id, now);
    assert.equal(view.marks.some((mark) => mark.id === hider.id), false);
    assert.equal(view.players.find((p) => p.id === hider.id).online, false);
});

test('catching needs a hunter, a nearby hider and fresh positions — and turns the caught into a hunter', () => {
    let room = roomWith(['צייד', 'נמלט', 'נמלטת']);
    room = startGame(room, { now: T0, rand: seeded(1) }).room;
    room = { ...room, players: room.players.map((p, i) => ({ ...p, role: i === 0 ? 'hunter' : 'hider' })) };
    const [hunter, near, far] = room.players;
    const now = T0 + 100_000;
    const positions = {
        [hunter.id]: at(32.08, 34.78, now),
        [near.id]: at(32.08009, 34.78, now), // ~10 m
        [far.id]: at(32.0815, 34.7805, now) // ~180 m
    };

    assert.match(catchPlayer(room, positions, hunter.id, far.id, now).error, /רחוק מדי/);
    assert.match(catchPlayer(room, positions, near.id, far.id, now).error, /רק צייד/);
    assert.match(catchPlayer(room, { ...positions, [near.id]: at(32.08009, 34.78, now - 90_000) }, hunter.id, near.id, now).error, /מיקום עדכני/);

    const caught = catchPlayer(room, positions, hunter.id, near.id, now);
    assert.equal(caught.caughtName, 'נמלט');
    const changed = caught.room.players.find((p) => p.id === near.id);
    assert.equal(changed.caught, true);
    assert.equal(changed.role, 'hunter'); // the caught join the hunt
    assert.equal(caught.room.status, 'running'); // one hider is still free
    assert.match(caught.room.events.at(-1).text, /תפס/);
});

test('the game ends when the last hider is caught, and when the clock runs out', () => {
    let room = roomWith(['צייד', 'נמלט']);
    room = startGame(room, { now: T0, rand: seeded(1) }).room;
    room = { ...room, players: room.players.map((p, i) => ({ ...p, role: i === 0 ? 'hunter' : 'hider' })) };
    const [hunter, hider] = room.players;
    const now = T0 + 100_000;
    const positions = { [hunter.id]: at(32.08, 34.78, now), [hider.id]: at(32.08009, 34.78, now) };

    const over = catchPlayer(room, positions, hunter.id, hider.id, now).room;
    assert.equal(over.status, 'ended');
    assert.equal(over.winner, 'hunters');
    assert.equal(catchPlayer(over, positions, hunter.id, hider.id, now).error, 'המשחק לא רץ.');

    const timedOut = finishIfOver(room, T0 + 21 * 60_000);
    assert.equal(timedOut.status, 'ended');
    assert.equal(timedOut.winner, 'hiders');
    assert.match(timedOut.events.at(-1).text, /שרדו/);
});

test('another round puts everyone back in the lobby with a clean slate', () => {
    let room = roomWith(['צייד', 'נמלט']);
    room = startGame(room, { now: T0, rand: seeded(1) }).room;
    room = { ...room, players: room.players.map((p) => ({ ...p, role: 'hunter', caught: true })) };
    const again = resetRoom(room, T0 + 1000);
    assert.equal(again.status, 'lobby');
    assert.equal(again.startedAt, null);
    assert.ok(again.players.every((p) => p.role === 'hider' && !p.caught));
    assert.equal(again.players.length, 2); // the same friends stay in the room
});

test('a player in the lobby is told nothing about the roles yet', () => {
    const room = roomWith(['מנדי', 'דנה']);
    const view = viewFor(room, {}, room.players[1].id, T0);
    assert.equal(view.status, 'lobby');
    assert.equal(view.me.role, null);
    assert.ok(view.players.every((p) => p.role === null));
    assert.equal(view.marks.length, 0);
});
