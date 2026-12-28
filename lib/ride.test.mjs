import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildMap, collide, LANDMARKS, lightIsGreen, nearLandmark, newBike, newJob, RIDER_RADIUS, stepBike, stepWalk, dismount, canMount, newWalker, CRASH_TIME, FLIP_ANGLE, pushFromCars, streetName, VEHICLES, WHEELIE_ANGLE } from './ride/sim.js';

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

test('a wheelie lifts while held, is measured, and lands', () => {
    const m = buildMap({ ...square, buildings: [] });
    for (const kind of Object.keys(VEHICLES)) {
        const bike = newBike(0, -90, kind);
        for (let i = 0; i < 90; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60);
        for (let i = 0; i < 72; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0, wheelie: true }, m, 1 / 60);
        assert.ok(bike.wheelie > WHEELIE_ANGLE && bike.wheelie < FLIP_ANGLE, `${bike.wheelie}`);
        let landed = 0;
        for (let i = 0; i < 60; i += 1) landed += stepBike(bike, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60).landed;
        assert.equal(bike.wheelie, 0);
        assert.ok(landed > 5, `${kind}: ${landed}`);
    }
    const still = newBike(0, 0);
    stepBike(still, { pedal: 0, brake: 0, turn: 0, wheelie: true }, m, 1 / 60);
    assert.equal(still.wheelie, 0);
});

test('a wheelie held too long flips the rider, who gets up again', () => {
    const m = buildMap({ ...square, buildings: [] });
    const bike = newBike(0, -90);
    for (let i = 0; i < 90; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60);
    for (let i = 0; i < 180 && !bike.crash; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0, wheelie: true }, m, 1 / 60);
    assert.equal(bike.crash?.kind, 'flip');
    for (let i = 0; i < CRASH_TIME * 60 + 2; i += 1) stepBike(bike, { pedal: 1, brake: 0, turn: 0, wheelie: true }, m, 1 / 60);
    assert.equal(bike.crash, null);
});

test('corners are tight, and braking tightens them', () => {
    const m = buildMap({ ...square, buildings: [] });
    const turned = (brake) => {
        const bike = newBike(0, 0);
        bike.speed = 8;
        for (let i = 0; i < 30; i += 1) stepBike(bike, { pedal: 0, brake, turn: 1 }, m, 1 / 60);
        return bike.heading;
    };
    assert.ok(turned(0) > 0.75, `${turned(0)}`);
    assert.ok(turned(0.3) > turned(0));
});

test('the rider can step off, walk, jump and get back on', () => {
    const m = buildMap({ ...square, buildings: [] });
    const bike = newBike(0, 0);
    const walker = newWalker();
    bike.speed = 8;
    assert.equal(dismount(bike, walker, m), false);
    bike.speed = 2;
    assert.equal(dismount(bike, walker, m), true);
    assert.ok(canMount(bike, walker));
    stepWalk(walker, { pedal: 0, brake: 0, turn: 0, jump: true }, m, 1 / 60);
    assert.ok(walker.height > 0);
    for (let i = 0; i < 300; i += 1) stepWalk(walker, { pedal: 1, brake: 0, turn: 0 }, m, 1 / 60);
    assert.equal(walker.height, 0);
    assert.ok(walker.y > 8 && !canMount(bike, walker));
});

test('cars are solid', () => {
    const car = { x: 0, y: 0, dx: 0, dy: 1, length: 4.5, width: 2 };
    const side = pushFromCars([car], 1.1, 0, 0.4);
    assert.ok(side.hit && Math.abs(side.x - 1.4) < 1e-9 && side.y === 0);
    const nose = pushFromCars([car], 0, 2.5, 0.4);
    assert.ok(nose.hit && Math.abs(nose.y - 2.65) < 1e-9);
    assert.equal(pushFromCars([car], 3, 0, 0.4).hit, false);
});

test('landmarks sit inside the map', () => {
    const [x0, y0, x1, y1] = city.bounds;
    for (const l of LANDMARKS) assert.ok(l.x > x0 && l.x < x1 && l.y > y0 && l.y < y1, l.name);
    assert.equal(nearLandmark(-6, -112).name, 'Flatiron Building');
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
