// The fixed layout of the open world: roads, parks, the shop, bus lines and mission givers.
export const CELL = 36; // distance between two parallel roads
export const HALF_ROAD = 6;
export const GRID = 11; // blocks per side; roads run at 0..GRID
export const SIZE = CELL * GRID;

// Blocks without a building: open ground you can walk and drive across.
export const PARKS = [
    [4, 4],
    [2, 3], // the delivery hub
    [1, 6],
    [7, 2],
    [6, 7],
    [9, 4],
    [5, 9],
    [9, 9]
];
const parkSet = new Set(PARKS.map(([i, j]) => `${i},${j}`));
export const isPark = (i, j) => parkSet.has(`${i},${j}`);
const centre = (i, j) => ({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL });

export const SHOP = centre(4, 4);
export const HUB = centre(2, 3); // where couriers sign up
// The hub's building stands at the back of its park and is solid.
export const HUB_HOUSE = { x: HUB.x - 8, z: HUB.z, halfX: 3, halfZ: 6 };

const mod = (v, m) => ((v % m) + m) % m;

// `pavement` is how far past the kerb one may go (walkers can use the pavements).
export function isWall(x, z, pavement = 0) {
    if (Math.abs(x - HUB_HOUSE.x) < HUB_HOUSE.halfX && Math.abs(z - HUB_HOUSE.z) < HUB_HOUSE.halfZ) return true;
    if (x < -HALF_ROAD || z < -HALF_ROAD || x > SIZE + HALF_ROAD || z > SIZE + HALF_ROAD) return true;
    const mx = mod(x, CELL);
    const mz = mod(z, CELL);
    const edge = HALF_ROAD + pavement;
    if (!(mx > edge && mx < CELL - edge && mz > edge && mz < CELL - edge)) return false;
    return !isPark(Math.floor(x / CELL), Math.floor(z / CELL));
}

export const BUS_SPEED = 10;
export const BUS_DWELL = 8; // seconds at each stop
const LANE = 3;

// A bus line loops around a rectangle of roads, keeping to the right.
function line(id, color, [x0, z0, x1, z1], stopNames) {
    const a = x0 * CELL - LANE;
    const b = z0 * CELL - LANE;
    const c = x1 * CELL + LANE;
    const d = z1 * CELL + LANE;
    const corners = [
        { x: a, z: b },
        { x: a, z: d },
        { x: c, z: d },
        { x: c, z: b }
    ];
    const legs = corners.map((from, i) => {
        const to = corners[(i + 1) % 4];
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        return { from, dx: (to.x - from.x) / length, dz: (to.z - from.z) / length, length };
    });
    const length = legs.reduce((sum, l) => sum + l.length, 0);
    const stops = [];
    let before = 0;
    for (const leg of legs) {
        // Long sides of the loop get two stops, short ones get one.
        const blocks = Math.floor(leg.length / CELL);
        for (const part of blocks >= 3 ? [0.15, 0.75] : [0.5]) {
            const at = (Math.floor(blocks * part) + 0.5) * CELL + LANE;
            const x = leg.from.x + leg.dx * at;
            const z = leg.from.z + leg.dz * at;
            // The shelter stands on the pavement to the right of the bus.
            const shelter = { x: x - leg.dz * 4.6, z: z + leg.dx * 4.6 };
            stops.push({ line: id, name: stopNames[stops.length], s: before + at, x, z, shelter, heading: Math.atan2(leg.dx, leg.dz) });
        }
        before += leg.length;
    }
    const cycle = length / BUS_SPEED + stops.length * BUS_DWELL;
    return { id, color, legs, length, stops, cycle };
}

export const LINES = [
    line(1, 0xef4444, [1, 1, 10, 10], ['הכיכר', 'התיאטרון', 'הנמל', 'החוף', 'השוק', 'המוזיאון', 'האצטדיון', 'הספרייה']),
    line(2, 0x2563eb, [3, 2, 6, 7], ['התחנה המרכזית', 'בית החולים', 'הגן', 'האוניברסיטה', 'בית הספר', 'העירייה', 'הקניון', 'הבריכה']),
    line(3, 0x16a34a, [2, 4, 7, 6], ['המשלוחים', 'המאפייה', 'הפארק', 'הקולנוע', 'המגדל', 'הגשר'])
];
export const STOPS = LINES.flatMap((l) => l.stops);

function pointAt(l, s) {
    let left = mod(s, l.length);
    for (const leg of l.legs) {
        if (left <= leg.length) {
            return { x: leg.from.x + leg.dx * left, z: leg.from.z + leg.dz * left, heading: Math.atan2(leg.dx, leg.dz) };
        }
        left -= leg.length;
    }
    return { ...l.legs[0].from, heading: 0 };
}

// Buses keep a timetable, so where one is depends only on the clock.
export function busAt(l, time) {
    let t = mod(time, l.cycle);
    let s = 0;
    for (const stop of l.stops) {
        const drive = (stop.s - s) / BUS_SPEED;
        if (t < drive) return { ...pointAt(l, s + t * BUS_SPEED), line: l.id, stop: null };
        t -= drive;
        s = stop.s;
        if (t < BUS_DWELL) return { ...pointAt(l, s), line: l.id, stop };
        t -= BUS_DWELL;
    }
    return { ...pointAt(l, s + t * BUS_SPEED), line: l.id, stop: null };
}

// Seconds until the bus next pulls in at this stop (0 while it is standing there).
export function arrivalIn(stop, time) {
    const l = LINES.find((x) => x.id === stop.line);
    const index = l.stops.indexOf(stop);
    const arrives = stop.s / BUS_SPEED + index * BUS_DWELL;
    const t = mod(time, l.cycle);
    if (t >= arrives && t < arrives + BUS_DWELL) return 0;
    return mod(arrives - t, l.cycle);
}

// Side missions, each handed out at a marker in the street.
export const GIVERS = [
    { id: 'taxi', name: 'נוסע מחכה למונית', icon: '🚕', x: CELL * 4, z: CELL * 2.5, color: 0xfacc15 },
    { id: 'race', name: 'מרוץ רחובות', icon: '🏁', x: CELL * 2.5, z: CELL * 5, color: 0xa855f7 },
    { id: 'dog', name: 'הכלב שלי ברח!', icon: '🐶', x: CELL * 2, z: CELL * 6.5, color: 0x38bdf8 },
    { id: 'clean', name: 'לנקות את הפארק', icon: '🧹', x: CELL * 7, z: CELL * 3.5, color: 0x84cc16 },
    { id: 'photo', name: 'תייר רוצה תמונות', icon: '📸', x: CELL * 5, z: CELL * 2.5, color: 0xf472b6 },
    { id: 'fire', name: 'שריפה בעיר!', icon: '🚒', x: CELL * 3.5, z: CELL * 2, color: 0xef4444 },
    { id: 'getaway', name: 'בריחה מהמשטרה', icon: '🚓', x: CELL * 8, z: CELL * 5.5, color: 0x3b82f6 },
    { id: 'stunt', name: 'אלוף הווילי', icon: '🤸', x: CELL * 6, z: CELL * 8.5, color: 0xf59e0b },
    { id: 'shift', name: 'משמרת מונית', icon: '🚖', x: CELL * 8.5, z: CELL * 3, color: 0xfde047 },
    { id: 'gifts', name: 'מתנות אבודות', icon: '🎁', x: CELL * 3.5, z: CELL * 9, color: 0xec4899 },
    { id: 'rush', name: 'לחץ בפיצרייה', icon: '🍕', x: CELL * 9, z: CELL * 7.5, color: 0xfb7185 },
    { id: 'paper', name: 'חלוקת עיתונים', icon: '📰', x: CELL * 3, z: CELL * 4.5, color: 0xe2e8f0 }
];
