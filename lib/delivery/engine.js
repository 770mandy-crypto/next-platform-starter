// "Wheelie Express": the pure simulation. No DOM and no three.js here, so it
// runs the same on every device and can be tested with node.
export const CELL = 36; // distance between two parallel roads
export const HALF_ROAD = 6;
export const GRID = 7; // blocks per side; roads run at 0..GRID
export const SIZE = CELL * GRID;

export const BIKES = [
    { id: 'scooter', name: 'קטנוע', price: 0, top: 24, accel: 14, color: 0xef4444 },
    { id: 'sport', name: 'ספורט', price: 400, top: 31, accel: 19, color: 0x3b82f6 },
    { id: 'turbo', name: 'טורבו', price: 1200, top: 39, accel: 25, color: 0xfacc15 }
];

const FOODS = ['פיצה', 'סושי', 'המבורגר', 'פלאפל', 'עוגה', 'חבילה', 'פרחים', 'שווארמה'];
const COP_SPEED = [0, 19, 23, 28];
export const WHEELIE_FLIP = 1.15; // radians: past this the bike flips over
export const FINE = 60;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (v, m) => ((v % m) + m) % m;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function isWall(x, z) {
    if (x < -HALF_ROAD || z < -HALF_ROAD || x > SIZE + HALF_ROAD || z > SIZE + HALF_ROAD) return true;
    const mx = mod(x, CELL);
    const mz = mod(z, CELL);
    return mx > HALF_ROAD && mx < CELL - HALF_ROAD && mz > HALF_ROAD && mz < CELL - HALF_ROAD;
}

// A random spot in the middle of a road segment.
function roadSpot(rand) {
    const road = Math.floor(rand() * (GRID + 1)) * CELL;
    const along = (Math.floor(rand() * GRID) + 0.5) * CELL;
    return rand() < 0.5 ? { x: road, z: along } : { x: along, z: road };
}

function farSpot(rand, from, min) {
    let best = roadSpot(rand);
    for (let i = 0; i < 20 && dist(best, from) < min; i++) best = roadSpot(rand);
    return best;
}

function newOrder(rand, from) {
    const pickup = farSpot(rand, from, CELL * 1.5);
    const drop = farSpot(rand, pickup, CELL * 3);
    return { food: FOODS[Math.floor(rand() * FOODS.length)], pickup, drop, carrying: false, time: 0, condition: 1, tip: 0 };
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

export function newGame({ bike = 'scooter', money = 0, rand = Math.random } = {}) {
    const player = { x: CELL * 3, z: CELL * 3.5, heading: 0, speed: 0, wheelie: 0, wheelieTime: 0, crashed: 0, safe: 0 };
    return {
        rand,
        bike: BIKES.find((b) => b.id === bike) || BIKES[0],
        money,
        delivered: 0,
        busted: 0,
        player,
        order: newOrder(rand, player),
        cars: Array.from({ length: 18 }, (_, i) => newCar(rand, i)).filter((c) => dist(c, player) > 20),
        // Two patrols are always on the road; more join as the wanted level rises.
        cops: [newCop(rand, player), newCop(rand, player)],
        wanted: 0,
        hidden: 0,
        caughtFor: 0,
        messages: [],
        time: 0
    };
}

function say(game, text) {
    game.messages.push({ text, at: game.time });
    if (game.messages.length > 3) game.messages.shift();
}

function raiseWanted(game, level, why) {
    game.hidden = 0;
    if (game.wanted >= level) return;
    game.wanted = level;
    while (game.cops.length < level + 1) game.cops.push(newCop(game.rand, game.player));
    say(game, `🚨 ${why}`);
}

function crash(game, why) {
    const p = game.player;
    if (p.crashed > 0 || p.safe > 0) return;
    p.crashed = 1.4;
    p.speed = 0;
    p.wheelie = 0;
    p.wheelieTime = 0;
    const o = game.order;
    if (o.carrying) {
        o.condition = Math.max(0.2, o.condition - 0.25);
        o.tip = 0;
    }
    say(game, `💥 ${why}`);
}

function movePlayer(game, input, dt) {
    const p = game.player;
    const bike = game.bike;
    p.safe = Math.max(0, p.safe - dt);
    if (p.crashed > 0) {
        p.crashed = Math.max(0, p.crashed - dt);
        if (p.crashed === 0) p.safe = 1.5;
        return;
    }
    if (input.gas) p.speed += bike.accel * dt * (p.speed < 0 ? 2.5 : 1);
    else if (input.brake) p.speed -= bike.accel * dt * (p.speed > 0 ? 2.2 : 0.6);
    else p.speed -= p.speed * 0.9 * dt;
    p.speed = clamp(p.speed, -6, bike.top);

    // Steering needs some speed, and is weak while the front wheel is in the air.
    const grip = clamp(Math.abs(p.speed) / 8, 0, 1) * (p.wheelie > 0.1 ? 0.55 : 1);
    p.heading += (input.steer || 0) * 2.3 * grip * Math.sign(p.speed || 1) * dt;

    // Wheelie: holding the button lifts the front, letting go drops it.
    // The player has to feather it; too high and the bike flips.
    if (input.wheelie && p.speed > 6) p.wheelie += (0.35 + p.wheelie * 0.35) * dt;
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

    // Move one axis at a time so the bike slides along a wall instead of sticking.
    const dx = Math.sin(p.heading) * p.speed * dt;
    const dz = Math.cos(p.heading) * p.speed * dt;
    let blocked = false;
    if (!isWall(p.x + dx, p.z)) p.x += dx;
    else blocked = true;
    if (!isWall(p.x, p.z + dz)) p.z += dz;
    else blocked = true;
    if (blocked) {
        if (Math.abs(p.speed) > 17) crash(game, 'התנגשת בקיר');
        else p.speed *= 1 - Math.min(1, 3 * dt);
    }
}

function moveCars(game, dt) {
    const p = game.player;
    for (const car of game.cars) {
        car.hit = Math.max(0, car.hit - dt);
        if (car.hit === 0) car[car.axis] += car.dir * car.speed * dt;
        if (car[car.axis] > SIZE || car[car.axis] < 0) {
            car[car.axis] = clamp(car[car.axis], 0, SIZE);
            car.dir *= -1;
            placeInLane(car);
        }
        if (dist(car, p) < 2.3 && p.safe === 0 && p.crashed === 0) {
            const fast = Math.abs(p.speed) > 10;
            car.hit = 2;
            crash(game, 'התנגשת ברכב');
            if (fast && game.cops.some((c) => dist(c, p) < CELL * 1.5)) raiseWanted(game, 1, 'המשטרה ראתה את התאונה!');
        }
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

    if (nearest < CELL * 0.8) {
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

    game.hidden = nearest > CELL * 1.8 ? game.hidden + dt : 0;
    if (game.hidden > 5) {
        game.wanted = 0;
        game.cops.length = 2;
        say(game, '😎 התחמקת מהמשטרה');
        return;
    }

    game.caughtFor = nearest < 3.5 && Math.abs(p.speed) < 6 ? game.caughtFor + dt : 0;
    if (game.caughtFor > 1) {
        const fine = Math.min(game.money, FINE * game.wanted);
        game.money -= fine;
        game.wanted = 0;
        game.caughtFor = 0;
        game.busted += 1;
        game.cops = [newCop(game.rand, p), newCop(game.rand, p)];
        game.order = newOrder(game.rand, p);
        p.speed = 0;
        say(game, `👮 נתפסת! קנס ${fine}₪ והמשלוח בוטל`);
    }
}

export function reward(order) {
    const base = 40 + Math.round(dist(order.pickup, order.drop) / 4);
    const speedBonus = Math.max(0, Math.round((order.limit - order.time) * 1.5));
    return Math.round((base + speedBonus) * order.condition) + order.tip;
}

function deliveries(game, dt) {
    const o = game.order;
    const p = game.player;
    if (o.carrying) o.time += dt;
    const target = o.carrying ? o.drop : o.pickup;
    if (dist(p, target) > 4.5 || p.crashed > 0) return;
    if (!o.carrying) {
        o.carrying = true;
        o.limit = 12 + dist(o.pickup, o.drop) / 9;
        say(game, `📦 אספת ${o.food}. קדימה ללקוח!`);
    } else {
        const pay = reward(o);
        game.money += pay;
        game.delivered += 1;
        game.order = newOrder(game.rand, p);
        say(game, `✅ נמסר! קיבלת ${pay}₪`);
    }
}

// input: { gas, brake, wheelie: boolean, steer: -1..1 } where +1 turns left.
export function step(game, input, dt) {
    const h = Math.min(dt, 0.05);
    game.time += h;
    movePlayer(game, input, h);
    moveCars(game, h);
    police(game, h);
    deliveries(game, h);
    game.messages = game.messages.filter((m) => game.time - m.at < 3.5);
    return game;
}
