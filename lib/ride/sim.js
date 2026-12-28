// Pure game logic for the New York bike ride: map queries, bike physics,
// traffic lights and delivery jobs. No DOM and no three.js, so node can test it.
// Coordinates are metres: x across town (east), y uptown.

export const ROAD_WIDTH = [10, 15, 19];
const CELL = 40;
export const RIDER_RADIUS = 0.55;
// What you can ride. Speeds in metres a second.
export const VEHICLES = {
    city: { max: 8.5, sprint: 13, accel: 3, sprintAccel: 4.5, coast: 0.7, grip: 1.9 },
    bmx: { max: 7.5, sprint: 11.5, accel: 4.4, sprintAccel: 5.8, coast: 0.9, grip: 2.6 },
    classic: { max: 6.5, sprint: 9.5, accel: 3.8, sprintAccel: 4.8, coast: 1.1, grip: 2.3 },
    offroad: { max: 10, sprint: 14.5, accel: 4.2, sprintAccel: 5.5, coast: 1, grip: 1.8 },
    stunt: { max: 6, sprint: 9, accel: 4.6, sprintAccel: 5.6, coast: 1.2, grip: 3 }
};
export const WHEELIE_ANGLE = 0.6; // radians the front wheel lifts to

// Real places, in the game's metres.
export const LANDMARKS = [
    ['Flatiron Building', 'בניין פלטאיירון', -6, -112],
    ['Madison Square Park', 'פארק מדיסון סקוור', 89, 66],
    ['Empire State Building', 'בניין האמפייר סטייט', -100, 764],
    ['Times Square', 'טיימס סקוור', -607, 1706],
    ['Herald Square', 'הראלד סקוור', -328, 809],
    ['Bryant Park', 'פארק ברייאנט', -189, 1401],
    ['Union Square', 'יוניון סקוור', 213, -620],
    ['Washington Square', 'כיכר וושינגטון', -4, -1426]
].map(([name, title, x, y]) => ({ name, title, x, y }));

export function nearLandmark(x, y, reach = 75) {
    return LANDMARKS.find((l) => Math.hypot(l.x - x, l.y - y) < reach) ?? null;
}

export function pairs(flat) {
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
    return out;
}

function hash() {
    const cells = new Map();
    const key = (i, j) => `${i},${j}`;
    return {
        add(item, x0, y0, x1, y1) {
            for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1) {
                for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j += 1) {
                    const k = key(i, j);
                    if (!cells.has(k)) cells.set(k, []);
                    cells.get(k).push(item);
                }
            }
        },
        near(x, y) {
            return cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) ?? [];
        }
    };
}

export function buildMap(city) {
    const walls = hash();
    for (const b of city.buildings) {
        if (b.b > 3) continue; // upper parts of a tower do not block the street
        const ring = pairs(b.p);
        ring.forEach((a, i) => {
            const c = ring[(i + 1) % ring.length];
            walls.add([a, c, ring], Math.min(a[0], c[0]) - 2, Math.min(a[1], c[1]) - 2, Math.max(a[0], c[0]) + 2, Math.max(a[1], c[1]) + 2);
        });
    }

    const segments = [];
    for (const road of city.roads) {
        const pts = pairs(road.p);
        for (let i = 1; i < pts.length; i += 1) {
            const [a, b] = [pts[i - 1], pts[i]];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (len < 0.5) continue;
            segments.push({ a, b, len, dx: (b[0] - a[0]) / len, dy: (b[1] - a[1]) / len, c: road.c, o: road.o, w: ROAD_WIDTH[road.c] });
        }
    }

    const named = hash();
    for (const road of city.names ?? []) {
        const pts = pairs(road.p);
        for (let i = 1; i < pts.length; i += 1) {
            const [a, b] = [pts[i - 1], pts[i]];
            named.add([a, b, road.n], Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.max(a[0], b[0]) + 20, Math.max(a[1], b[1]) + 20);
        }
    }

    return { bounds: city.bounds, walls, named, segments, lights: findCrossings(segments) };
}

// Where two streets of clearly different directions meet, and at least one of
// them is a through road, there is a traffic light.
export function findCrossings(segments) {
    const found = [];
    const big = segments.filter((s) => s.c > 0);
    for (const s of big) {
        for (const t of segments) {
            if (Math.abs(s.dx * t.dx + s.dy * t.dy) > 0.5) continue;
            const den = s.dx * t.dy - s.dy * t.dx;
            const ex = t.a[0] - s.a[0];
            const ey = t.a[1] - s.a[1];
            const u = (ex * t.dy - ey * t.dx) / den;
            const v = (ex * s.dy - ey * s.dx) / den;
            if (u < -1 || u > s.len + 1 || v < -1 || v > t.len + 1) continue;
            const x = s.a[0] + s.dx * u;
            const y = s.a[1] + s.dy * u;
            if (found.some((f) => Math.hypot(f.x - x, f.y - y) < 24)) continue;
            found.push({ x, y, dx: s.dx, dy: s.dy, w: s.w, cross: t.w, offset: (Math.abs(Math.round(y / 80)) % 4) * 3 });
        }
    }
    return found;
}

export const LIGHT_CYCLE = 24;
// Is traffic heading (dx, dy) allowed through this crossing right now?
export function lightIsGreen(light, dx, dy, time) {
    return lightColour(light, dx, dy, time) !== 'red';
}

export function lightColour(light, dx, dy, time) {
    const along = Math.abs(dx * light.dx + dy * light.dy) > 0.7;
    const t = (time + light.offset) % LIGHT_CYCLE;
    const from = along ? 0 : 12;
    if (t < from || t >= from + 11) return 'red';
    return t < from + 9 ? 'green' : 'yellow';
}

// Push a circle out of building walls. Returns the free position and how hard it hit.
export function collide(map, x, y, radius = RIDER_RADIUS) {
    let hit = false;
    for (let pass = 0; pass < 3; pass += 1) {
        for (const [a, b] of map.walls.near(x, y)) {
            const vx = b[0] - a[0];
            const vy = b[1] - a[1];
            const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)));
            const px = x - a[0] - vx * t;
            const py = y - a[1] - vy * t;
            const d = Math.hypot(px, py);
            if (d >= radius || d < 1e-6) continue;
            x += (px / d) * (radius - d);
            y += (py / d) * (radius - d);
            hit = true;
        }
    }
    const [x0, y0, x1, y1] = map.bounds;
    return { x: Math.max(x0, Math.min(x1, x)), y: Math.max(y0, Math.min(y1, y)), hit };
}

export function streetName(map, x, y) {
    let best = null;
    let bestD = 18;
    for (const [a, b, n] of map.named.near(x, y)) {
        const vx = b[0] - a[0];
        const vy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)));
        const d = Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t);
        if (d < bestD) [best, bestD] = [n, d];
    }
    return best;
}

export function newBike(x = -4, y = -150, kind = 'city', rider = 'roi') {
    return { kind, rider, x, y, heading: 0, speed: 0, steer: 0, lean: 0, pedal: 0, distance: 0, bumps: 0, wheelie: 0, wheelieRun: 0, wheelieBest: 0 };
}

// The front wheel lifts while the button is held and the vehicle is rolling.
// Returns the length of a wheelie in the frame it touches down, otherwise 0.
function stepWheelie(bike, held, dt) {
    const up = held && bike.speed > 1.5;
    bike.wheelie = up ? Math.min(WHEELIE_ANGLE, bike.wheelie + 1.8 * dt) : Math.max(0, bike.wheelie - 2.6 * dt);
    if (bike.wheelie > 0.2) {
        bike.wheelieRun += Math.abs(bike.speed) * dt;
        bike.wheelieBest = Math.max(bike.wheelieBest, bike.wheelieRun);
        return 0;
    }
    const landed = bike.wheelieRun;
    bike.wheelieRun = 0;
    return landed;
}

// heading 0 is uptown; positive turns right. input: {pedal, brake, turn, sprint, wheelie}
export function stepBike(bike, input, map, dt) {
    const ride = VEHICLES[bike.kind];
    const top = input.sprint ? ride.sprint : ride.max;
    if (input.pedal > 0 && bike.speed < top) bike.speed = Math.min(top, bike.speed + (input.sprint ? ride.sprintAccel : ride.accel) * input.pedal * dt);
    else bike.speed = Math.max(0, bike.speed - (bike.speed > top ? 3 : ride.coast) * dt);
    if (input.brake > 0) bike.speed = bike.speed > 0.05 ? Math.max(0, bike.speed - 9 * input.brake * dt) : Math.max(-1.5, bike.speed - 2 * dt);
    else if (bike.speed < 0) bike.speed = Math.min(0, bike.speed + 6 * dt);

    bike.steer += (input.turn - bike.steer) * Math.min(1, dt * 7);
    const landed = stepWheelie(bike, input.wheelie && !input.brake, dt);
    // With the front wheel in the air there is little to steer with.
    const grip = (ride.grip / (1 + Math.abs(bike.speed) * 0.09)) * (1 - (0.7 * bike.wheelie) / WHEELIE_ANGLE);
    bike.heading += bike.steer * grip * Math.min(1, Math.abs(bike.speed) / 2) * Math.sign(bike.speed || 1) * dt;
    bike.lean = bike.steer * Math.min(1, Math.abs(bike.speed) / ride.max) * 0.28;
    if (input.pedal > 0) bike.pedal += dt * (2.5 + bike.speed * 0.55);

    const move = bike.speed * dt;
    const next = collide(map, bike.x + Math.sin(bike.heading) * move, bike.y + Math.cos(bike.heading) * move);
    if (next.hit && Math.abs(bike.speed) > 3) {
        bike.bumps += 1;
        bike.speed *= 0.4;
        bike.wheelie = 0;
    }
    bike.distance += Math.hypot(next.x - bike.x, next.y - bike.y);
    bike.x = next.x;
    bike.y = next.y;
    return { hit: next.hit, landed };
}

// Delivery jobs. The customers are this game's own characters.
export const CUSTOMERS = [
    { name: 'סבתא דליה', item: 'מרק חם', line: 'תביאו לפני שיתקרר, מתוק.' },
    { name: 'יוסי מהגג', item: 'זרעים לגינה', line: 'העגבניות מחכות!' },
    { name: 'נועם המתופף', item: 'זוג מקלות', line: 'ההופעה מתחילה עוד רגע.' },
    { name: 'ד״ר אורן', item: 'קפה כפול', line: 'משמרת לילה. בבקשה.' },
    { name: 'תמר הציירת', item: 'צבע תכלת', line: 'נגמר לי בדיוק באמצע השמיים.' },
    { name: 'אבי הספר', item: 'מספריים חדשות', line: 'יש לי לקוח עם חצי תספורת.' }
];

export function newJob(map, bike, index, random = Math.random) {
    const spots = map.segments.filter((s) => {
        const d = Math.hypot((s.a[0] + s.b[0]) / 2 - bike.x, (s.a[1] + s.b[1]) / 2 - bike.y);
        return s.len > 12 && d > 180 && d < 480;
    });
    const s = spots[Math.floor(random() * spots.length)] ?? map.segments[0];
    const x = (s.a[0] + s.b[0]) / 2 - s.dy * (s.w / 2 - 1.5);
    const y = (s.a[1] + s.b[1]) / 2 + s.dx * (s.w / 2 - 1.5);
    const distance = Math.hypot(x - bike.x, y - bike.y);
    return { ...CUSTOMERS[index % CUSTOMERS.length], x, y, time: Math.round(25 + distance / 5), pay: Math.round(8 + distance / 20) };
}
