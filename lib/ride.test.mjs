import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildMap, collide, lightIsGreen, newBike, newJob, RIDER_RADIUS, stepBike, streetName } from './ride/sim.js';

const city = JSON.parse(readFileSync(new URL('../public/ride/city.json', import.meta.url)));
const map = buildMap(city);
const square = { bounds: [-100, -100, 100, 100], buildings: [{ h: 10, b: 0, p: [-5, 10, 5, 10, 5, 20, -5, 20] }], roads: [], names: [], parks: [] };

test('the city has buildings, streets, names and lights', () => {
    assert.ok(city.buildings.length > 1000);
    assert.ok(map.segments.length > 300);
    assert.ok(map.lights.length > 30);
    assert.ok(city.names.some((r) => r.n === 'Broadway'));
});

test('a wall stops the bike', () => {
    const m = buildMap(square);
    const bike = newBike(0, 0);
    for (let i = 0; i < 600; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60);
    assert.ok(bike.y <= 10 - RIDER_RADIUS + 0.05, `went through the wall: ${bike.y}`);
    assert.ok(collide(m, 0, 9.8).y <= 10 - RIDER_RADIUS + 1e-6);
});

test('pedalling moves, braking stops, turning right turns right', () => {
    const m = buildMap({ ...square, buildings: [] });
    const bike = newBike(0, 0);
    for (let i = 0; i < 120; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60);
    assert.ok(bike.speed > 5 && bike.y > 5);
    for (let i = 0; i < 30; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 1 }, m, 1 / 60);
    assert.ok(bike.heading > 0 && bike.x > 0);
    for (let i = 0; i < 48; i += 1) stepBike(bike, { pedal: 0, brake: 1, turn: 0 }, m, 1 / 60);
    assert.ok(Math.abs(bike.speed) < 0.5);
});

test('crossing directions are never both green', () => {
    const light = { dx: 0, dy: 1, offset: 0 };
    for (let t = 0; t < 48; t += 0.5) assert.ok(!(lightIsGreen(light, 0, 1, t) && lightIsGreen(light, 1, 0, t)));
});

test('the start is on a named street and jobs land in reach', () => {
    const bike = newBike();
    assert.equal(collide(map, bike.x, bike.y).hit, false);
    assert.ok(streetName(map, bike.x, bike.y));
    const job = newJob(map, bike, 0, () => 0.5);
    const d = Math.hypot(job.x - bike.x, job.y - bike.y);
    assert.ok(d > 160 && d < 500 && job.time > 40);
});
