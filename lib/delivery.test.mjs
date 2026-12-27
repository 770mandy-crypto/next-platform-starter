import { newPack } from './delivery/jobs.js';
import { BAKE_SECONDS, currentStep, judge, kitchenChoose, kitchenHeat, kitchenNext, kitchenOven, kitchenTap, newKitchen } from './delivery/kitchen.js';
// Checks for "Wheelie Express": the delivery game simulation.
import assert from 'node:assert/strict';
import test from 'node:test';
import { action, arrivalIn, busAt, CELL, GIVERS, isWall, LINES, chooseOrder, pack, seal, serve, setRole, COUNTER, EXIT, newGame, objective, PARKS, PLACES, roomWall, SIDE, setCourier, STOPS, step, useVehicle, VEHICLES } from './delivery/engine.js';

// A fixed random sequence, so every run sees the same city.
const seeded = () => {
    let s = 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const idle = { gas: false, brake: false, wheelie: false, steer: 0 };
const quiet = () => {
    const game = newGame({ rand: seeded(), courier: true });
    game.stars = [];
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
            const off = [stop.shelter.x, stop.shelter.z].map((v) => Math.abs(v - Math.round(v / CELL) * CELL));
            assert.ok(Math.max(...off) > 6 && Math.min(...off) !== undefined, 'the shelter is off the road');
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

test('orders only come to a courier on shift, in a car too', () => {
    const game = quiet();
    setCourier(game, false);
    Object.assign(game.player, game.order.pickup);
    step(game, idle, 0.02);
    assert.equal(game.order.carrying, false);
    setCourier(game, true);
    useVehicle(game, 'hatch');
    Object.assign(game.player, game.order.pickup);
    step(game, idle, 0.02);
    assert.equal(game.order.carrying, true);
    assert.match(objective(game).text, /ללקוח/);
});

test('there are three lines with many stops, and heavy bikes to ride', () => {
    assert.equal(LINES.length, 3);
    assert.ok(STOPS.length >= 20);
    assert.ok(VEHICLES.filter((v) => v.type === 'bike').length >= 4);
    assert.ok(VEHICLES.every((v) => !v.price));
});

test('coins in the street are picked up', () => {
    const game = quiet();
    game.stars = [{ x: game.player.x, z: game.player.z }];
    step(game, idle, 0.02);
    assert.equal(game.found, 1);
    assert.equal(game.money, 10);
});

test('every door is reachable on foot, and every room can be crossed', () => {
    for (const place of PLACES) {
        assert.equal(isWall(place.door.x, place.door.z, 2), false, place.name);
        assert.equal(roomWall(place.kind, EXIT.x, EXIT.z), false);
        assert.equal(roomWall(place.kind, COUNTER.x, COUNTER.z), false);
        for (let z = EXIT.z; z <= COUNTER.z; z += 0.25) assert.equal(roomWall(place.kind, 0, z), false, place.kind);
    }
});

test('collect inside a building and deliver inside another', () => {
    const game = quiet();
    chooseOrder(game, 0);
    const order = game.order;
    assert.equal(order.type, 'food');
    const visit = (spot) => {
        Object.assign(game.player, { mode: 'foot', ...spot.place.door });
        step(game, { ...idle, action: true }, 0.02);
        assert.equal(game.inside.place, spot.place);
        run(game, { ...idle, gas: true }, 3.2);
        step(game, idle, 0.02);
    };
    visit(order.pickup);
    assert.equal(order.carrying, false);
    assert.equal(game.kitchen.purpose, 'order');
    game.kitchen.result = { stars: 2, mistakes: [] };
    serve(game);
    assert.equal(order.carrying, true);
    assert.equal(order.tip, 30);
    Object.assign(game.inside, EXIT);
    step(game, { ...idle, action: true }, 0.02);
    assert.equal(game.inside, null);
    visit(order.drop);
    assert.equal(game.delivered, 1);
});

test('a manual gearbox limits the speed until you shift up', () => {
    const game = quiet();
    game.manual = true;
    run(game, { ...idle, gas: true }, 1.5);
    const first = game.player.speed;
    assert.ok(first < game.vehicle.top * 0.25);
    step(game, { ...idle, gas: true, shiftUp: true }, 0.02);
    run(game, { ...idle, gas: true }, 1);
    assert.equal(game.player.gear, 2);
    assert.ok(game.player.speed > first + 2);
});

test('every mission giver has a mission', () => {
    for (const giver of GIVERS) {
        const plan = SIDE[giver.id].plan(seeded(), giver);
        assert.ok(plan.points.length && plan.reward > 0 && plan.limit > 0, giver.id);
    }
});

test('after an arrest you are released at the police station', () => {
    const game = quiet();
    game.arrest = 4;
    run(game, { ...idle, gas: true }, 4.5);
    assert.equal(game.player.mode, 'foot');
    assert.ok(game.parked);
});

test('the getaway mission starts a chase and pays when the police give up', () => {
    const game = quiet();
    const giver = GIVERS.find((g) => g.id === 'getaway');
    Object.assign(game.player, { x: giver.x, z: giver.z });
    step(game, idle, 0.02);
    assert.ok(game.wanted >= 2);
    game.wanted = 0;
    step(game, idle, 0.02);
    assert.equal(game.missions, 1);
});

test('a pizza made as ordered earns three stars, a wrong topping earns fewer', () => {
    const k = newKitchen(() => 0.3, 'pizza', 'job');
    const make = (kitchen) => {
        while (!kitchen.result) {
            const s = currentStep(kitchen);
            if (s.type === 'tap') for (let i = 0; i < s.count; i++) kitchenTap(kitchen);
            if (s.type === 'one') kitchenChoose(kitchen, kitchen.ticket[s.id]);
            if (s.type === 'many') kitchen.ticket[s.id].forEach((id) => kitchenChoose(kitchen, id));
            if (s.type === 'oven') {
                kitchenOven(kitchen);
                kitchenHeat(kitchen, BAKE_SECONDS * 0.7);
                kitchenOven(kitchen);
            }
            kitchenNext(kitchen);
        }
    };
    make(k);
    assert.equal(k.result.stars, 3);
    k.made.toppings = k.made.toppings.slice(1);
    assert.equal(judge(k).stars, 2);
});

test('cooking at a pizzeria pays, and a courier order is collected once cooked', () => {
    const game = quiet();
    const place = PLACES.find((x) => x.dish === 'pizza');
    game.courier = false;
    game.inside = { place, x: COUNTER.x, z: COUNTER.z - 1, heading: 0, speed: 0 };
    step(game, { ...idle, action: true }, 0.02);
    assert.equal(game.kitchen.purpose, 'job');
    game.kitchen.result = { stars: 3, mistakes: [] };
    const before = game.money;
    serve(game);
    assert.equal(game.money, before + 80);
});

test('a shop order is packed item by item, and wrong items are refused', () => {
    const game = quiet();
    game.packing = newPack(() => 0.5, 'shopping');
    const box = game.packing;
    assert.equal(pack(game, box.options.find((x) => !box.need.includes(x))), false);
    seal(game);
    assert.equal(game.order.carrying, false);
    box.need.forEach((item) => assert.equal(pack(game, item), true));
    seal(game);
    assert.equal(game.order.carrying, true);
});

test('a pizza courier gets only pizza, a parcel courier never food', () => {
    const game = quiet();
    assert.equal(setRole(game, 'pizza'), true);
    for (const o of [game.order, ...game.offers]) assert.equal(o.pickup.place.dish, 'pizza');
    setRole(game, 'parcel');
    for (const o of [game.order, ...game.offers]) assert.notEqual(o.type, 'food');
});
