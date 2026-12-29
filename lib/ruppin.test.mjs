import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS, HALF_Z, SPAWN } from './ruppin/campus.js';
import { blocked, step } from './ruppin/walk.js';

const run = (player, input, yaw, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) player = step(player, input, yaw, 1 / 60);
    return player;
};

test('the walker starts in the open', () => {
    assert.equal(blocked(SPAWN.x, SPAWN.z), false);
});

test('walking north from the gate moves north, and right is east', () => {
    const north = run(SPAWN, { forward: 1 }, Math.PI, 1);
    assert.ok(north.z < SPAWN.z - 6 && Math.abs(north.x - SPAWN.x) < 0.01);
    const east = run(SPAWN, { right: 1 }, Math.PI, 0.5);
    assert.ok(east.x > SPAWN.x + 3);
});

test('buildings and the fence stop the walker', () => {
    for (const b of BUILDINGS) assert.equal(blocked(...b.points[0]), true, `building ${b.id}`);
    const far = run(SPAWN, { forward: -1, run: true }, Math.PI, 30);
    assert.ok(far.z < HALF_Z);
});
