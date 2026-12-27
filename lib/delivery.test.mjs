// Checks for "Wheelie Express": the delivery game simulation.
import assert from 'node:assert/strict';
import test from 'node:test';
import { action, arrivalIn, busAt, CELL, GIVERS, isWall, LINES, newGame, PARKS, STOPS, step, useVehicle } from './delivery/engine.js';

// A fixed random sequence, so every run sees the same city.
const seeded = () => {
    let s = 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const idle = { gas: false, brake: false, wheelie: false, steer: 0 };
const quiet = () => {
    const game = newGame({ rand: seeded() });
    game.cars = [];
    game.cops = [{ x: 0, z: 0, heading: 0, node: { x: 0, z: 0 } }];
    return game;
};
const run = (game, input, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) step(game, input, 1 / 60);
    return game;
};

test('roads are open and blocks are solid', () => {
    assert.equal(isWall(0, CELL / 2), false);
    assert.equal(isWall(CELL / 2, CELL / 2), true);
    assert.equal(isWall(-20, 0), true);
});

test('gas moves the bike forward', () => {
    const game = quiet();
    const z = game.player.z;
    run(game, { ...idle, gas: true }, 1);
    assert.ok(game.player.z > z + 3);
});

test('holding a wheelie too long flips the bike', () => {
    const game = quiet();
    game.player.speed = 20;
    game.player.wheelie = 1.14;
    step(game, { ...idle, wheelie: true, gas: true }, 0.05);
    assert.ok(game.player.crashed > 0);
    assert.equal(game.player.wheelie, 0);
});

test('a short wheelie pays a bonus', () => {
    const game = quiet();
    game.player.speed = 20;
    run(game, { ...idle, wheelie: true, gas: true }, 1.5);
    run(game, idle, 1);
    assert.ok(game.money > 0);
});

test('pick up, drop off and get paid', () => {
    const game = quiet();
    Object.assign(game.player, game.order.pickup);
    step(game, idle, 0.02);
    assert.equal(game.order.carrying, true);
    Object.assign(game.player, game.order.drop);
    step(game, idle, 0.02);
    assert.equal(game.delivered, 1);
    assert.ok(game.money > 0);
});

test('a wheelie near a patrol starts a chase, and distance ends it', () => {
    const game = quiet();
    const p = game.player;
    Object.assign(p, { speed: 15, wheelie: 0.6 });
    game.cops = [{ x: p.x, z: p.z - 10, heading: 0, node: { x: p.x, z: p.z - 10 } }];
    step(game, { ...idle, wheelie: true }, 0.02);
    assert.equal(game.wanted, 1);
    for (let i = 0; i < 300; i++) {
        game.cops.forEach((c) => Object.assign(c, { x: 0, z: 0, node: { x: 0, z: 0 } }));
        step(game, idle, 0.02);
    }
    assert.equal(game.wanted, 0);
});

test('getting caught costs a fine and the order', () => {
    const game = quiet();
    game.money = 500;
    game.wanted = 1;
    const order = game.order;
    for (let i = 0; i < 80; i++) {
        game.cops[0] = { x: game.player.x + 2, z: game.player.z, heading: 0, node: { x: 0, z: 0 } };
        step(game, idle, 0.02);
    }
    assert.equal(game.money, 440);
    assert.equal(game.busted, 1);
    assert.equal(game.wanted, 0);
    assert.notEqual(game.order, order);
});

test('parks are open ground', () => {
    const [i, j] = PARKS[0];
    assert.equal(isWall((i + 0.5) * CELL, (j + 0.5) * CELL), false);
});

test('a bus pulls in at every stop, again and again, every few minutes', () => {
    for (const line of LINES) {
        assert.ok(line.cycle > 60 && line.cycle < 300);
        for (const stop of line.stops) {
            const wait = arrivalIn(stop, 0);
            const bus = busAt(line, wait + 1);
            assert.equal(bus.stop, stop);
            assert.equal(busAt(line, wait + 1 + line.cycle).stop, stop);
            assert.equal(isWall(stop.shelter.x, stop.shelter.z), true, 'the shelter is on the pavement');
        }
    }
});

test('get off, walk to a stop, ride the bus and get off again', () => {
    const game = quiet();
    step(game, { ...idle, action: true }, 0.02);
    assert.equal(game.player.mode, 'foot');
    const stop = STOPS[0];
    game.time = arrivalIn(stop, 0) + 1;
    Object.assign(game.player, { x: stop.x, z: stop.z });
    step(game, idle, 0.02);
    assert.equal(action(game).kind, 'board');
    step(game, { ...idle, action: true }, 0.02);
    assert.equal(game.player.mode, 'bus');
    run(game, idle, 12);
    assert.ok(Math.hypot(game.player.x - stop.x, game.player.z - stop.z) > 10);
    const next = LINES[0].stops[1];
    game.time = LINES[0].cycle * 3 + arrivalIn(next, 0) + 1;
    step(game, idle, 0.02);
    step(game, { ...idle, action: true }, 0.02);
    assert.equal(game.player.mode, 'foot');
});

test('the shop switches vehicles, and only bikes do wheelies', () => {
    const game = quiet();
    useVehicle(game, 'super');
    assert.equal(game.player.mode, 'car');
    game.player.speed = 20;
    step(game, { ...idle, wheelie: true, gas: true }, 0.05);
    assert.equal(game.player.wheelie, 0);
});

test('the taxi mission needs a car and pays on arrival', () => {
    const game = quiet();
    const taxi = GIVERS.find((g) => g.id === 'taxi');
    Object.assign(game.player, { x: taxi.x, z: taxi.z });
    step(game, idle, 0.02);
    assert.equal(game.mission, null);
    useVehicle(game, 'hatch');
    game.rest = {};
    step(game, idle, 0.02);
    assert.equal(game.mission.type, 'taxi');
    Object.assign(game.player, game.mission.points[1]);
    step(game, idle, 0.02);
    assert.equal(game.missions, 1);
    assert.ok(game.money >= 90);
});
