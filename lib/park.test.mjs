import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPlayer, syncRoom } from './park/room.js';
import { WALKWAYS, breakdownAt, BREAK_WINDOW_MS, changeSpeed, constrain, DEFAULT_RIDE, phaseAt, RIDES, STALLS, TRASH_RESPAWN_MS, TRASH_SPOTS, trashVisible } from './park/world.js';

function memoryStore() {
    const data = new Map();
    return {
        data,
        get: async (k) => data.get(k) ?? null,
        set: async (k, v) => void data.set(k, v),
        delete: async (k) => void data.delete(k),
        list: async (p) => [...data.keys()].filter((k) => k.startsWith(p))
    };
}
const join = (store, id, extra = {}, now = 1000) => syncRoom(store, { room: 'ABCDE', id, player: { name: id }, ...extra }, now);

test('the park has ten rides', () => assert.equal(RIDES.length, 10));

test('changing speed keeps the ride where it was', () => {
    const fast = changeSpeed({ speed: 1, phase: 0, at: 0 }, 3, 10_000);
    assert.equal(phaseAt(fast, 10_000), 10);
    assert.equal(phaseAt(fast, 11_000), 13);
    assert.equal(phaseAt(changeSpeed(fast, 0, 11_000), 99_000), 13);
    assert.equal(phaseAt(DEFAULT_RIDE, 2000), 2);
});

test('friends in a room see each other and shared changes', async () => {
    const store = memoryStore();
    await join(store, 'player0001', { ops: [{ type: 'speed', ride: 'ferris', speed: 3 }, { type: 'clean', spot: 2 }] });
    const seen = await join(store, 'player0002');
    assert.deepEqual(seen.players.map((p) => p.id), ['player0001']);
    assert.equal(seen.rides.ferris.speed, 3);
    assert.equal(seen.cleaned['2'], 1000);
});

test('players who left are removed, and a room holds eight', async () => {
    const store = memoryStore();
    for (let i = 0; i < 8; i++) await join(store, `player000${i}`);
    await assert.rejects(join(store, 'latecomer1'), { status: 409 });
    const later = await join(store, 'latecomer1', {}, 60_000);
    assert.equal(later.players.length, 0);
    assert.equal(store.data.size, 1);
});

test('bad input is rejected or cleaned', async () => {
    await assert.rejects(syncRoom(memoryStore(), { room: '../x', id: 'player0001' }, 0), { status: 400 });
    const p = cleanPlayer({ name: 'x'.repeat(50), look: 'dragon', x: 1e9, ride: 'nope', role: 'boss' });
    assert.deepEqual([p.name.length, p.look, p.x, p.ride, p.role], [16, 'boy', 200, null, 'visitor']);
});

test('the gate needs a ticket and rides are solid', () => {
    assert.ok(constrain(0, 60, false).z > 80);
    assert.equal(constrain(0, 60, true).z, 60);
    const carousel = RIDES.find((r) => r.id === 'carousel');
    const at = constrain(carousel.x + 1, carousel.z, true);
    assert.equal(at.x, carousel.x + carousel.block);
});

test('litter comes back and breakdowns start after the first window', () => {
    assert.equal(trashVisible(1000, 2000), false);
    assert.equal(trashVisible(1000, 1001 + TRASH_RESPAWN_MS), true);
    assert.equal(breakdownAt('ABCDE', 100, 50), null);
    assert.ok(breakdownAt('ABCDE', BREAK_WINDOW_MS * 2, 50).ride);
});

test('every entry, stall and litter spot can be walked to', () => {
    for (const p of [...RIDES.map((r) => r.entry), ...STALLS, ...TRASH_SPOTS]) {
        assert.deepEqual(constrain(p.x, p.z, true), { x: p.x, z: p.z }, JSON.stringify(p));
    }
});

test('the visitors can walk every route', () => {
    for (const [name, [x, z, next]] of Object.entries(WALKWAYS)) {
        assert.ok(next.length, `${name} leads nowhere`);
        for (const to of next) {
            const [tx, tz] = WALKWAYS[to];
            for (let t = 0; t <= 1; t += 0.05) {
                const p = { x: x + (tx - x) * t, z: z + (tz - z) * t };
                assert.deepEqual(constrain(p.x, p.z, true), p, `${name} -> ${to} is blocked`);
            }
        }
    }
});

test('a friend sees what I bought, and only real items', () => {
    assert.equal(cleanPlayer({ holding: 'coffee' }).holding, 'coffee');
    assert.equal(cleanPlayer({ holding: 'gold' }).holding, null);
});
