// The fixed layout of the open world: roads, parks, the shop, bus lines and mission givers.
export const CELL = 36; // distance between two parallel roads
export const HALF_ROAD = 6;
export const GRID = 9; // blocks per side; roads run at 0..GRID
export const SIZE = CELL * GRID;

// Blocks without a building: open ground you can walk and drive across.
export const PARKS = [
    [4, 4],
    [1, 6],
    [7, 2],
    [6, 7]
];
const parkSet = new Set(PARKS.map(([i, j]) => `${i},${j}`));
export const isPark = (i, j) => parkSet.has(`${i},${j}`);
const centre = (i, j) => ({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL });

export const SHOP = centre(4, 4);

const mod = (v, m) => ((v % m) + m) % m;

// `pavement` is how far past the kerb one may go (walkers can use the pavements).
export function isWall(x, z, pavement = 0) {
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
    let before = 0;
    const stops = legs.map((leg, i) => {
        // Half way along the leg, snapped to the middle of a block.
        const at = (Math.floor(leg.length / CELL / 2) + 0.5) * CELL;
        const s = before + at;
        before += leg.length;
        const x = leg.from.x + leg.dx * at;
        const z = leg.from.z + leg.dz * at;
        // The shelter stands on the pavement to the right of the bus.
        const shelter = { x: x - leg.dz * 4.6, z: z + leg.dx * 4.6 };
        return { line: id, name: stopNames[i], s, x, z, shelter, heading: Math.atan2(leg.dx, leg.dz) };
    });
    const cycle = length / BUS_SPEED + stops.length * BUS_DWELL;
    return { id, color, legs, length, stops, cycle };
}

export const LINES = [
    line(1, 0xef4444, [1, 1, 8, 8], ['הכיכר', 'הנמל', 'השוק', 'האצטדיון']),
    line(2, 0x2563eb, [3, 2, 6, 7], ['התחנה המרכזית', 'הגן', 'בית הספר', 'הקניון'])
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
    { id: 'dog', name: 'הכלב שלי ברח!', icon: '🐶', x: CELL * 2, z: CELL * 6.5, color: 0x38bdf8 }
];
