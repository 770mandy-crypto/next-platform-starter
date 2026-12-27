// "Wheelie Express": the pure simulation. No DOM and no three.js here, so it
// runs the same on every device and can be tested with node.
import { farSpot, roadSpot } from './spots.js';
import { COUNTER, EXIT, PLACES, roomWall } from './places.js';
import { GEARS, gearFor, gearLimit, JOBS, newOrder, newPack, ROLES, SIDE } from './jobs.js';
import { kitchenHeat, newKitchen } from './kitchen.js';
import { busAt, CELL, GIVERS, GRID, HALF_ROAD, HUB, isWall, LINES, PARKS, SHOP, SIZE } from './world.js';

export * from './world.js';
export * from './places.js';
export * from './jobs.js';

// Everything in the shop is free.
export const VEHICLES = [
    { id: 'cruiser', type: 'bike', name: 'כבד קרוזר', top: 34, accel: 20, color: 0x111827, model: 'bike_cruiser', sound: 48 },
    { id: 'chopper', type: 'bike', name: 'צ׳ופר', top: 46, accel: 21, color: 0x7f1d1d, model: 'bike_chopper', sound: 42 },
    { id: 'adventure', type: 'bike', name: 'כבד שטח', top: 47, accel: 27, color: 0x166534, model: 'bike_adventure', sound: 58 },
    { id: 'cafe', type: 'bike', name: 'קפה רייסר', top: 52, accel: 29, color: 0xd97706, model: 'bike_cafe', sound: 72 },
    { id: 'sport', type: 'bike', name: 'כבד ספורט', top: 42, accel: 27, color: 0xdc2626, model: 'bike_super', sound: 80 },
    { id: 'turbo', type: 'bike', name: 'כבד טורינג', top: 37, accel: 22, color: 0x1d4ed8, model: 'bike_touring', sound: 60 },
    { id: 'scooter', type: 'bike', name: 'קטנוע', top: 24, accel: 14, color: 0xfacc15, model: 'bike', sound: 110 },
    { id: 'hatch', type: 'car', name: 'מיני', top: 23, accel: 12, color: 0x10b981, model: 'car_hatch', sound: 75 },
    { id: 'suv', type: 'car', name: 'ג׳יפ', top: 28, accel: 14, color: 0x334155, model: 'car_suv', sound: 45 },
    { id: 'coupe', type: 'car', name: 'קופה ספורט', top: 35, accel: 20, color: 0x7c3aed, model: 'car_sport', sound: 70 },
    { id: 'super', type: 'car', name: 'סופרקאר', top: 44, accel: 27, color: 0xf97316, model: 'car_super', sound: 90 },
    { id: 'taxi', type: 'car', name: 'מונית', top: 30, accel: 16, color: 0xfacc15, model: 'car_taxi', sound: 65 },
    { id: 'pickup', type: 'car', name: 'טנדר', top: 27, accel: 13, color: 0xb91c1c, model: 'car_pickup', sound: 42 },
    { id: 'limo', type: 'car', name: 'לימוזינה', top: 30, accel: 12, color: 0x0f172a, model: 'car_limo', sound: 55 },
    { id: 'classic', type: 'car', name: 'קלאסית', top: 26, accel: 13, color: 0x38bdf8, model: 'car_classic', sound: 68 }
];

const COP_SPEED = [0, 19, 23, 28];
export const WHEELIE_FLIP = 1.15; // radians: past this the bike flips over
export const FINE = 60;
export const FARE = 5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pickOne = (rand, list) => list[Math.floor(rand() * list.length)];

// The nearest spot a vehicle can stand, for one left on a pavement.
function onRoad({ x, z }) {
    if (!isWall(x, z, -1.5)) return { x, z };
    const rx = Math.round(x / CELL) * CELL;
    const rz = Math.round(z / CELL) * CELL;
    return Math.abs(x - rx) < Math.abs(z - rz)
        ? { x: clamp(x, rx - 4, rx + 4), z }
        : { x, z: clamp(z, rz - 4, rz + 4) };
}

// Traffic cars drive along one road, in the right-hand lane, and turn around at the edge.
function newCar(rand, i) {
    const axis = i % 2 ? 'x' : 'z';
    const dir = rand() < 0.5 ? 1 : -1;
    const road = Math.floor(rand() * (GRID + 1)) * CELL;
    const car = { axis, dir, road, x: 0, z: 0, speed: 7 + rand() * 6, hit: 0 };
    car[axis] = (Math.floor(rand() * GRID) + 0.5) * CELL;
    placeInLane(car);
    return car;
}
function placeInLane(car) {
    if (car.axis === 'x') car.z = car.road + car.dir * 3;
    else car.x = car.road - car.dir * 3;
}

function newCop(rand, player) {
    const spot = farSpot(rand, player, CELL * 3);
    const node = { x: Math.round(spot.x / CELL) * CELL, z: Math.round(spot.z / CELL) * CELL };
    return { x: spot.x, z: spot.z, heading: 0, node };
}

export function newGame({ vehicle = 'cruiser', money = 0, courier = false, manual = false, role = 'all', rand = Math.random } = {}) {
    const chosen = VEHICLES.find((v) => v.id === vehicle) || VEHICLES[0];
    const player = {
        x: CELL * 3, z: CELL * 3.5, heading: 0, speed: 0, wheelie: 0, wheelieTime: 0, crashed: 0, safe: 0,
        mode: chosen.type, // bike | car | foot | bus
        gear: 1,
        line: null // the bus line being ridden
    };
    const game = {
        rand,
        courier, // on shift: orders come in
        stars: [],
        found: 0,
        manual, // the player shifts gears
        inside: null, // { place, x, z, heading, speed } while in a building
        offers: [],
        packing: null, // the box being filled at a counter
        role,
        kitchen: null, // the dish being made
        cooked: 0,
        arrest: 0, // seconds left of being arrested
        vehicle: chosen,
        parked: null, // where the vehicle was left while walking or riding
        money,
        delivered: 0,
        missions: 0,
        busted: 0,
        player,
        order: newOrder(rand, player, 'parcel'),
        mission: null,
        rest: {}, // mission givers that need a moment before asking again
        cars: Array.from({ length: 48 }, (_, i) => newCar(rand, i)).filter((c) => dist(c, player) > 20),
        buses: LINES.map((l) => busAt(l, 0)),
        // Two patrols are always on the road; more join as the wanted level rises.
        cops: [newCop(rand, player), newCop(rand, player)],
        wanted: 0,
        hidden: 0,
        caughtFor: 0,
        messages: [],
        time: 0
    };
    game.stars = Array.from({ length: 60 }, () => roadSpot(rand));
    game.offers = makeOffers(game);
    return game;
}

// Three orders waiting, of the kinds this courier takes.
function makeOffers(game) {
    const any = (list) => pickOne(game.rand, list);
    const kinds = {
        all: ['food', any(['docs', 'shopping']), any(['express', 'cargo', 'parcel'])],
        pizza: ['food', 'food', 'food'],
        parcel: [any(['parcel', 'express']), any(['shopping', 'docs']), any(['cargo', 'parcel', 'shopping'])]
    }[game.role];
    return kinds.map((type) => newOrder(game.rand, game.player, type, game.role === 'pizza' ? 'pizza' : null));
}
const nextOrder = (game, type = pickOne(game.rand, ROLES[game.role].types)) =>
    newOrder(game.rand, game.player, type, game.role === 'pizza' ? 'pizza' : null);

export function setRole(game, role) {
    if (game.role === role || game.order.carrying) return false;
    game.role = role;
    game.order = nextOrder(game);
    game.offers = makeOffers(game);
    say(game, `${ROLES[role].icon} ${ROLES[role].name}`);
    return true;
}

// Takes one of the three waiting orders instead of the current one.
export function chooseOrder(game, index) {
    if (game.order.carrying || !game.offers[index]) return;
    game.order = game.offers[index];
    game.offers = makeOffers(game);
    say(game, `📋 ${JOBS[game.order.type].name}: ${game.order.item}`);
}

export const STAR_VALUE = 10;

export function setCourier(game, on) {
    if (game.courier === on) return;
    game.courier = on;
    game.order = nextOrder(game, game.role === 'pizza' ? 'food' : 'parcel');
    game.offers = makeOffers(game);
    say(game, on ? '📦 התחלת משמרת! יש לך הזמנה' : '👋 סיימת משמרת');
}

function collect(game) {
    const p = game.player;
    if (p.mode === 'bus') return;
    const i = game.stars.findIndex((s) => dist(s, p) < 3);
    if (i < 0) return;
    game.stars[i] = farSpot(game.rand, p, CELL * 2);
    game.found += 1;
    game.money += STAR_VALUE;
}

function say(game, text) {
    game.messages.push({ text, at: game.time });
    if (game.messages.length > 3) game.messages.shift();
}

function raiseWanted(game, level, why) {
    game.hidden = 0;
    if (game.wanted >= level) return;
    game.wanted = level;
    while (game.cops.length < level + 2) game.cops.push(newCop(game.rand, game.player));
    say(game, `🚨 ${why}`);
}

function crash(game, why) {
    const p = game.player;
    if (p.crashed > 0 || p.safe > 0 || p.mode === 'bus') return;
    p.crashed = p.mode === 'car' ? 0.7 : 1.4;
    p.speed = 0;
    p.wheelie = 0;
    p.wheelieTime = 0;
    const o = game.order;
    if (o.carrying) {
        o.condition = Math.max(0.2, o.condition - 0.25);
        o.tip = 0;
    }
    if (game.mission?.type === 'taxi' && game.mission.step === 1) game.mission.reward = Math.round(game.mission.reward * 0.7);
    say(game, `💥 ${why}`);
}

// What the action button would do right now, or null.
export function action(game) {
    const p = game.player;
    if (game.inside) {
        const room = game.inside;
        if (dist(room, EXIT) < 2.5) return { kind: 'exit', label: 'לצאת החוצה' };
        if (room.place.dish && dist(room, COUNTER) < 3.5) return { kind: 'cook', label: '👨‍🍳 לעבוד במטבח' };
        return null;
    }
    if (p.crashed > 0) return null;
    if (p.mode === 'bus') {
        const bus = game.buses.find((b) => b.line === p.line);
        return bus.stop ? { kind: 'alight', label: 'לרדת מהאוטובוס', stop: bus.stop } : null;
    }
    if (p.mode === 'foot') {
        const place = PLACES.find((x) => dist(p, x.door) < 2.8);
        if (place) return { kind: 'enter', label: `להיכנס: ${place.name}`, place };
        const bus = game.buses.find((b) => b.stop && dist(p, b.stop.shelter) < 6);
        if (bus) return { kind: 'board', label: 'לעלות לאוטובוס', bus };
        if (game.parked && dist(p, game.parked) < 4.5) return { kind: 'mount', label: 'לעלות על הרכב' };
        return { kind: 'call', label: 'להזעיק את הרכב' };
    }
    return Math.abs(p.speed) < 5 ? { kind: 'dismount', label: 'לרדת מהרכב' } : null;
}

function act(game) {
    const what = action(game);
    const p = game.player;
    if (!what) return;
    if (what.kind === 'enter') {
        game.inside = { place: what.place, x: EXIT.x, z: EXIT.z, heading: 0, speed: 0 };
        p.speed = 0;
        return say(game, `🚪 ${what.place.name}`);
    }
    if (what.kind === 'cook') {
        game.kitchen = newKitchen(game.rand, game.inside.place.dish, 'job');
        return;
    }
    if (what.kind === 'exit') {
        const { door, facing } = game.inside.place;
        Object.assign(p, { x: door.x, z: door.z, heading: facing, speed: 0 });
        game.inside = null;
        return;
    }
    p.speed = 0;
    p.wheelie = 0;
    p.wheelieTime = 0;
    if (what.kind === 'dismount') {
        game.parked = { x: p.x, z: p.z, heading: p.heading };
        // Step off to the side if there is room.
        const side = { x: p.x + Math.cos(p.heading) * 2, z: p.z - Math.sin(p.heading) * 2 };
        if (!isWall(side.x, side.z)) Object.assign(p, side);
        p.mode = 'foot';
    } else if (what.kind === 'mount') {
        Object.assign(p, game.parked, { mode: game.vehicle.type, safe: 1 });
        game.parked = null;
    } else if (what.kind === 'call') {
        const beside = { x: p.x + Math.cos(p.heading) * 2, z: p.z - Math.sin(p.heading) * 2 };
        game.parked = { ...onRoad(beside), heading: p.heading };
        say(game, `🔑 ${game.vehicle.name} הגיע אליך`);
    } else if (what.kind === 'board') {
        p.mode = 'bus';
        p.line = what.bus.line;
        game.money -= Math.min(game.money, FARE);
        say(game, `🚌 עלית לקו ${p.line}`);
    } else {
        Object.assign(p, what.stop.shelter, { mode: 'foot', line: null, heading: what.stop.heading });
    }
}

// Switches to another vehicle (the shop). It appears where the player is.
export function useVehicle(game, id) {
    const next = VEHICLES.find((v) => v.id === id);
    if (!next) return;
    game.vehicle = next;
    const p = game.player;
    if (p.mode === 'bike' || p.mode === 'car') {
        Object.assign(p, onRoad(p));
        p.mode = next.type;
        p.speed = 0;
        p.wheelie = 0;
        p.safe = 1;
    }
}

// A car is wider than a bike, so it checks its corners too.
function blockedAt(p, x, z) {
    if (p.mode !== 'car') return isWall(x, z, p.mode === 'foot' ? 2 : 0);
    return [
        [1.2, 1.2],
        [-1.2, 1.2],
        [1.2, -1.2],
        [-1.2, -1.2]
    ].some(([dx, dz]) => isWall(x + dx, z + dz));
}

function movePlayer(game, input, dt) {
    const p = game.player;
    p.safe = Math.max(0, p.safe - dt);
    if (p.crashed > 0) {
        p.crashed = Math.max(0, p.crashed - dt);
        if (p.crashed === 0) p.safe = 1.5;
        return;
    }
    if (p.mode === 'bus') {
        const bus = game.buses.find((b) => b.line === p.line);
        Object.assign(p, { x: bus.x, z: bus.z, heading: bus.heading, speed: bus.stop ? 0 : 10 });
        return;
    }
    const walking = p.mode === 'foot';
    const vehicle = walking ? { top: 8, accel: 40 } : game.vehicle;
    let { top, accel } = vehicle;
    if (!walking) {
        const gears = GEARS[p.mode];
        if (game.manual) {
            if (input.shiftUp) p.gear = Math.min(gears, p.gear + 1);
            if (input.shiftDown) p.gear = Math.max(1, p.gear - 1);
            const limit = gearLimit(vehicle, p.mode, p.gear);
            top = limit.top;
            accel = limit.accel;
            // Too high a gear for the speed: the engine struggles.
            if (p.gear > 1 && p.speed < limit.floor) accel *= 0.35;
        } else p.gear = gearFor(vehicle, p.mode, p.speed);
    }
    // Shifting down at speed brakes with the engine instead of stopping dead.
    if (p.speed > top) p.speed = Math.max(top, p.speed - vehicle.accel * 1.5 * dt);
    else if (input.gas) p.speed = Math.min(top, p.speed + accel * dt * (p.speed < 0 ? 2.5 : 1));
    else if (input.brake) p.speed -= vehicle.accel * dt * (p.speed > 0 ? 2.2 : 0.6);
    else p.speed -= p.speed * (walking ? 8 : 0.9) * dt;
    p.speed = clamp(p.speed, walking ? -4 : -6, vehicle.top);

    // Steering needs some speed (not on foot), and is weak while the front wheel is in the air.
    const grip = walking ? 1.2 : clamp(Math.abs(p.speed) / 8, 0, 1) * (p.wheelie > 0.1 ? 0.55 : 1);
    p.heading += (input.steer || 0) * 2.3 * grip * (walking ? 1 : Math.sign(p.speed || 1)) * dt;

    // Wheelie: holding the button lifts the front, letting go drops it.
    // The player has to feather it; too high and the bike flips.
    if (p.mode === 'bike' && input.wheelie && p.speed > 6) p.wheelie += (0.35 + p.wheelie * 0.35) * dt;
    else p.wheelie = Math.max(0, p.wheelie - 1.6 * dt);
    if (p.wheelie > WHEELIE_FLIP) return crash(game, 'התהפכת! שחררו את הווילי בזמן');
    if (p.wheelie > 0.25) p.wheelieTime += dt;
    else if (p.wheelieTime > 0) {
        if (p.wheelieTime > 1) {
            const bonus = Math.round(p.wheelieTime * 5);
            if (game.order.carrying) game.order.tip += bonus;
            else game.money += bonus;
            say(game, `🤸 ווילי ${p.wheelieTime.toFixed(1)} שניות: +${bonus}₪`);
        }
        p.wheelieTime = 0;
    }

    // Move one axis at a time so the player slides along a wall instead of sticking.
    const dx = Math.sin(p.heading) * p.speed * dt;
    const dz = Math.cos(p.heading) * p.speed * dt;
    let blocked = false;
    if (!blockedAt(p, p.x + dx, p.z)) p.x += dx;
    else blocked = true;
    if (!blockedAt(p, p.x, p.z + dz)) p.z += dz;
    else blocked = true;
    if (blocked) {
        if (Math.abs(p.speed) > 17) crash(game, 'התנגשת בקיר');
        else p.speed *= 1 - Math.min(1, 3 * dt);
    }
}

function moveCars(game, dt) {
    const p = game.player;
    const reach = p.mode === 'car' ? 3.2 : 2.3;
    for (const car of game.cars) {
        car.hit = Math.max(0, car.hit - dt);
        if (car.hit === 0) car[car.axis] += car.dir * car.speed * dt;
        if (car[car.axis] > SIZE || car[car.axis] < 0) {
            car[car.axis] = clamp(car[car.axis], 0, SIZE);
            car.dir *= -1;
            placeInLane(car);
        }
        if (p.mode !== 'bus' && dist(car, p) < reach && p.safe === 0 && p.crashed === 0) {
            const fast = Math.abs(p.speed) > 10;
            car.hit = 2;
            crash(game, p.mode === 'foot' ? 'מכונית פגעה בך! הביטו לצדדים' : 'התנגשת ברכב');
            if (fast && game.cops.some((c) => dist(c, p) < CELL * 1.5)) raiseWanted(game, 1, 'המשטרה ראתה את התאונה!');
        }
    }
}

function moveBuses(game) {
    const p = game.player;
    game.buses = LINES.map((l) => busAt(l, game.time));
    if (p.mode === 'bus') return;
    for (const bus of game.buses) {
        const along = (p.x - bus.x) * Math.sin(bus.heading) + (p.z - bus.z) * Math.cos(bus.heading);
        const across = (p.x - bus.x) * Math.cos(bus.heading) - (p.z - bus.z) * Math.sin(bus.heading);
        if (!bus.stop && Math.abs(along) < 5.5 && Math.abs(across) < 2) crash(game, 'נתקעת באוטובוס');
    }
}

// Far away a cop follows the road grid, choosing at each junction the exit that
// gets closest to its target. Up close it drives straight at the player.
function moveCop(game, cop, dt) {
    const p = game.player;
    const chasing = game.wanted > 0;
    const speed = chasing ? COP_SPEED[game.wanted] : 9;
    let target = cop.node;
    const direct = chasing && dist(cop, p) < CELL * 0.6;
    if (direct) target = p;

    const d = dist(cop, target);
    const stepLen = Math.min(d, speed * dt);
    if (d > 0.001) {
        const dx = ((target.x - cop.x) / d) * stepLen;
        const dz = ((target.z - cop.z) / d) * stepLen;
        if (!isWall(cop.x + dx, cop.z)) cop.x += dx;
        if (!isWall(cop.x, cop.z + dz)) cop.z += dz;
        cop.heading = Math.atan2(dx, dz);
    }
    if (direct) {
        cop.node = { x: Math.round(cop.x / CELL) * CELL, z: Math.round(cop.z / CELL) * CELL };
    } else if (dist(cop, cop.node) < 1) {
        const exits = [
            [CELL, 0],
            [-CELL, 0],
            [0, CELL],
            [0, -CELL]
        ]
            .map(([x, z]) => ({ x: cop.node.x + x, z: cop.node.z + z }))
            .filter((n) => n.x >= 0 && n.z >= 0 && n.x <= SIZE && n.z <= SIZE);
        cop.node = chasing
            ? exits.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a))
            : exits[Math.floor(game.rand() * exits.length)];
    } else if (isWall((cop.x + cop.node.x) / 2, (cop.z + cop.node.z) / 2)) {
        // Cut off by a building: go back to the nearest junction first.
        cop.node = { x: Math.round(cop.x / CELL) * CELL, z: Math.round(cop.z / CELL) * CELL };
    }
}

function police(game, dt) {
    const p = game.player;
    for (const cop of game.cops) moveCop(game, cop, dt);
    const nearest = Math.min(...game.cops.map((c) => dist(c, p)));

    if (nearest < CELL * 0.8 && p.mode !== 'bus') {
        if (p.wheelie > 0.3) raiseWanted(game, Math.max(1, game.wanted), 'שוטר ראה אותך עושה ווילי!');
        else if (Math.abs(p.speed) > 27) raiseWanted(game, 1, 'מהירות מופרזת!');
    }
    if (nearest < 3 && Math.abs(p.speed) > 12 && game.wanted > 0 && game.wanted < 3) {
        raiseWanted(game, game.wanted + 1, 'נגעת בניידת!');
    }
    if (game.wanted === 0) {
        game.caughtFor = 0;
        return;
    }

    // Riding a bus hides you.
    game.hidden = nearest > CELL * 1.8 || p.mode === 'bus' ? game.hidden + dt : 0;
    if (game.hidden > 5) {
        game.wanted = 0;
        game.cops = game.cops.slice(0, 2);
        say(game, '😎 התחמקת מהמשטרה');
        return;
    }

    game.caughtFor = p.mode !== 'bus' && nearest < 3.5 && Math.abs(p.speed) < 6 ? game.caughtFor + dt : 0;
    if (game.caughtFor > 1) {
        const fine = Math.min(game.money, FINE * game.wanted);
        game.money -= fine;
        game.wanted = 0;
        game.caughtFor = 0;
        game.busted += 1;
        game.arrest = 4;
        game.cops = [newCop(game.rand, p), newCop(game.rand, p)];
        game.order = nextOrder(game);
        game.offers = makeOffers(game);
        game.mission = null;
        p.speed = 0;
        say(game, `👮 נתפסת! קנס ${fine}₪ והמשימה בוטלה`);
    }
}

export function reward(order) {
    const base = 40 + Math.round(dist(order.pickup, order.drop) / 4);
    const speedBonus = Math.max(0, Math.round((order.limit - order.time) * 1.5));
    return Math.round((base + speedBonus) * order.condition * JOBS[order.type].pay) + order.tip;
}

// Is the player at this end of the order, on the street or inside its building?
function reached(game, spot) {
    if (spot.place) return game.inside?.place === spot.place && dist(game.inside, COUNTER) < 2.2;
    return !game.inside && dist(game.player, spot) <= 4.5;
}

function deliveries(game, dt) {
    const o = game.order;
    const p = game.player;
    if (o.carrying) o.time += dt;
    if (!game.courier || game.mission || p.mode === 'bus' || p.crashed > 0) return;
    if (!reached(game, o.carrying ? o.drop : o.pickup)) return;
    const job = JOBS[o.type];
    if (job.car && game.vehicle.type !== 'car') {
        if (game.time - (game.warned || 0) > 5) say(game, '📦 ארגז כבד: צריך מכונית (בחרו בתפריט)');
        game.warned = game.time;
        return;
    }
    if (!o.carrying) {
        // Food is cooked to order; other things from a building are packed by hand.
        if (o.pickup.place?.dish) game.kitchen = newKitchen(game.rand, o.pickup.place.dish, 'order');
        else if (o.pickup.place) game.packing = newPack(game.rand, o.type);
        else collectOrder(game);
    } else {
        const pay = reward(o);
        game.money += pay;
        game.delivered += 1;
        game.order = nextOrder(game);
        game.offers = makeOffers(game);
        say(game, `✅ נמסר! קיבלת ${pay}₪`);
    }
}

// Walking around a room.
function moveInside(game, input, dt) {
    const room = game.inside;
    if (input.gas) room.speed = Math.min(6, room.speed + 30 * dt);
    else if (input.brake) room.speed = Math.max(-3, room.speed - 30 * dt);
    else room.speed -= room.speed * 10 * dt;
    room.heading += (input.steer || 0) * 2.8 * dt;
    const dx = Math.sin(room.heading) * room.speed * dt;
    const dz = Math.cos(room.heading) * room.speed * dt;
    if (!roomWall(room.place.kind, room.x + dx, room.z)) room.x += dx;
    if (!roomWall(room.place.kind, room.x, room.z + dz)) room.z += dz;
}

function startMission(game, giver) {
    game.mission = { type: giver.id, giver, step: 0, time: 0, ...SIDE[giver.id].plan(game.rand, giver) };
    say(game, `${giver.icon} ${giver.name}`);
    if (giver.id === 'getaway') raiseWanted(game, 2, 'המשטרה בעקבותיך!');
}

function finishMission(game) {
    const m = game.mission;
    game.money += m.reward;
    game.missions += 1;
    game.mission = null;
    game.rest[m.giver.id] = 30;
    say(game, `🏆 משימה הושלמה: +${m.reward}₪`);
}

// Puts an item in the box; the wrong one is refused.
export function pack(game, item) {
    const box = game.packing;
    if (!box || box.packed.includes(item)) return false;
    if (!box.need.includes(item)) {
        say(game, `🙅 ${item} לא בהזמנה`);
        return false;
    }
    box.packed.push(item);
    return true;
}
// Closes a full box, which is when the order is really collected.
export function seal(game) {
    const box = game.packing;
    if (!box || box.packed.length < box.need.length) return;
    game.packing = null;
    collectOrder(game);
}
export function cancelPack(game) {
    if (!game.packing) return;
    game.packing = null;
    if (game.inside) game.inside.z = COUNTER.z - 3.5;
}

// Hands over a finished dish: to the courier's order, or to a customer at the counter.
export function serve(game) {
    const k = game.kitchen;
    if (!k?.result) return;
    const { stars } = k.result;
    if (k.purpose === 'order') {
        game.kitchen = null;
        collectOrder(game);
        game.order.tip += stars * 15;
        return say(game, `${'⭐'.repeat(stars)} ${k.customer} ישמח: טיפ ${stars * 15}₪ במסירה`);
    }
    const pay = 20 + stars * 20;
    game.money += pay;
    game.cooked += 1;
    say(game, `${'⭐'.repeat(stars)} ${k.customer} קיבל את המנה: +${pay}₪`);
    if (game.cooked % 3 === 0) {
        game.money += 100;
        game.missions += 1;
        say(game, '🏆 משמרת מטבח: 3 מנות, בונוס 100₪');
    }
    game.kitchen = newKitchen(game.rand, k.dish, 'job');
}
export function leaveKitchen(game) {
    if (!game.kitchen) return;
    game.kitchen = null;
    if (game.inside) game.inside.z = COUNTER.z - 4;
}

function collectOrder(game) {
    const o = game.order;
    o.carrying = true;
    o.limit = (12 + dist(o.pickup, o.drop) / 9 + (o.pickup.place ? 10 : 0) + (o.drop.place ? 10 : 0)) * JOBS[o.type].time;
    say(game, `📦 אספת ${o.item}. קדימה!`);
}

// The sentence shown to the player, and where the arrow points.
export function objective(game) {
    const m = game.mission;
    if (m) return { text: SIDE[m.type].text(m), target: m.points[m.step], left: m.limit - m.time, color: m.giver.color };
    if (!game.courier) return { text: 'רוצים לעבוד? היכנסו לחנות המשלוחים', target: HUB, left: null, color: 0xfb923c };
    const o = game.order;
    const spot = o.carrying ? o.drop : o.pickup;
    const where = spot.place ? ` ב${spot.place.name}` : '';
    const inside = spot.place && game.inside?.place === spot.place;
    return {
        text: o.carrying ? `מסרו ${o.item}${where || ' ללקוח'}` : `אספו ${o.item}${where}`,
        target: spot,
        hint: inside ? 'גשו לדלפק' : spot.place ? 'רדו מהרכב והיכנסו בדלת' : null,
        left: o.carrying ? o.limit - o.time : null,
        color: o.carrying ? 0xf43f5e : 0x22c55e
    };
}

function missions(game, dt) {
    const p = game.player;
    for (const id of Object.keys(game.rest)) game.rest[id] = Math.max(0, game.rest[id] - dt);
    const m = game.mission;
    if (!m) {
        if (game.order.carrying) return;
        const giver = GIVERS.find((g) => dist(p, g) < 4 && !game.rest[g.id]);
        if (!giver) return;
        if (SIDE[giver.id].modes.includes(p.mode)) startMission(game, giver);
        else {
            game.rest[giver.id] = 6;
            say(game, `${giver.icon} ${SIDE[giver.id].need}`);
        }
        return;
    }
    m.time += dt;
    if (m.time > m.limit) {
        game.mission = null;
        game.rest[m.giver.id] = 20;
        say(game, '⏰ נגמר הזמן, נסו שוב');
        return;
    }
    if (m.type === 'getaway') {
        // Done when the police give up; being caught cancels the mission.
        if (game.wanted === 0) finishMission(game);
        return;
    }
    if (m.type === 'stunt') {
        if (p.wheelie > 0.25) m.progress += dt;
        if (m.progress >= m.goal) finishMission(game);
        return;
    }
    if (p.crashed > 0 || !SIDE[m.type].modes.includes(p.mode) || dist(p, m.points[m.step]) > 5) return;
    m.step += 1;
    if (m.step < m.points.length) return say(game, `✔️ ${m.step} מתוך ${m.points.length}`);
    m.step -= 1;
    finishMission(game);
}

export const atShop = (game) => !game.inside && game.player.mode !== 'bus' && dist(game.player, SHOP) < HALF_ROAD + 3;
export const atHub = (game) => !game.inside && game.player.mode !== 'bus' && dist(game.player, HUB) < HALF_ROAD + 4;

// After the arrest the player is let go outside the police station.
function release(game) {
    const { door, facing } = PLACES.find((x) => x.kind === 'police');
    const p = game.player;
    game.inside = null;
    Object.assign(p, { x: door.x, z: door.z, heading: facing, mode: 'foot', line: null, wheelie: 0, safe: 2, crashed: 0 });
    game.parked = { ...onRoad({ x: door.x, z: door.z }), heading: facing };
    say(game, '🔓 שוחררת. הרכב מחכה ליד התחנה');
}

// input: { gas, brake, wheelie, action: boolean, steer: -1..1 } where +1 turns left.
// `action` is true for a single step each time the button is pressed.
export function step(game, input, dt) {
    const h = Math.min(dt, 0.05);
    game.time += h;
    moveBuses(game);
    if (game.arrest > 0) {
        game.arrest = Math.max(0, game.arrest - h);
        game.player.speed = 0;
        if (game.arrest === 0) release(game);
        game.messages = game.messages.filter((m) => game.time - m.at < 3.5);
        return game;
    }
    if (game.packing || game.kitchen) {
        // Busy at the counter: only the oven and the messages move on.
        if (game.kitchen) kitchenHeat(game.kitchen, h);
        game.messages = game.messages.filter((m) => game.time - m.at < 3.5);
        return game;
    }
    if (input.action) act(game);
    if (game.inside) {
        // Indoors the street carries on without you, and the police lose you.
        moveInside(game, input, h);
        game.wanted = 0;
        game.cops = game.cops.slice(0, 2);
        deliveries(game, h);
        game.messages = game.messages.filter((m) => game.time - m.at < 3.5);
        return game;
    }
    movePlayer(game, input, h);
    moveCars(game, h);
    police(game, h);
    missions(game, h);
    deliveries(game, h);
    collect(game);
    game.messages = game.messages.filter((m) => game.time - m.at < 3.5);
    return game;
}
