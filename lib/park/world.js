// The rules of the park that the browser and the server must agree on. Pure
// code only: no three.js, no DOM, no storage.

export const PARK_HALF = 80;
export const SPAWN = { x: 0, z: 108 };
export const GATE_Z = 80;
export const GATE_WIDTH = 32;
export const BOOTHS = [{ x: -12.8, z: 82 }, { x: 12.8, z: 82 }];
export const STALLS = [{ id: 'food-a', x: -10, z: 52 }, { id: 'food-b', x: 10, z: 52 }];
// The characters from the artwork. `worker` is who you become on the job.
export const LOOKS = [
    { id: 'boy', name: 'הנער', color: '#eab308' },
    { id: 'girl', name: 'הילדה עם הבלון', color: '#8b5cf6' },
    { id: 'grandpa', name: 'סבא', color: '#f97316' },
    { id: 'candy', name: 'עם שערות סבתא', color: '#14b8a6' }
];
export const LOOK_IDS = LOOKS.map((l) => l.id);
export const MENU = [
    { id: 'popcorn', icon: '🍿', name: 'פופקורן' },
    { id: 'icecream', icon: '🍦', name: 'גלידה' },
    { id: 'drink', icon: '🥤', name: 'שתייה' },
    { id: 'candy', icon: '🍭', name: 'סוכריה' }
];

// `entry` is where a visitor boards and where the control panel stands.
// `block` is the radius nobody can walk into (0: walk under it). `width` is how
// wide the ride's artwork stands in the park.
export const RIDES = [
    { id: 'dragon', name: 'רכבת ההרים', icon: '🎢', x: -50, z: -52, entry: { x: -50, z: -30 }, block: 0, seats: 12, width: 44 },
    { id: 'ferris', name: 'הגלגל הענק', icon: '🎡', x: 0, z: -60, entry: { x: 0, z: -46 }, block: 8, seats: 12, width: 32 },
    { id: 'flume', name: 'מזחלות המים', icon: '🌊', x: 50, z: -52, entry: { x: 50, z: -30 }, block: 0, seats: 12, width: 44 },
    { id: 'swings', name: 'נדנדות השרשרת', icon: '🌀', x: -56, z: -6, entry: { x: -56, z: 8 }, block: 9, seats: 10, width: 32 },
    { id: 'pendulum', name: 'המטוטלת', icon: '☄️', x: -22, z: -28, entry: { x: -22, z: -16 }, block: 8, seats: 12, width: 28 },
    { id: 'pirate', name: 'ספינת הפיראטים', icon: '🏴‍☠️', x: 22, z: -28, entry: { x: 22, z: -16 }, block: 8, seats: 12, width: 28 },
    { id: 'tower', name: 'מגדל הנפילה', icon: '🗼', x: 58, z: -4, entry: { x: 50, z: 6 }, block: 6, seats: 8, width: 28 },
    { id: 'carousel', name: 'קרוסלת הסוסים', icon: '🎠', x: -30, z: 21, entry: { x: -30, z: 33 }, block: 9, seats: 10, width: 28 },
    { id: 'bumper', name: 'מכוניות מתנגשות', icon: '🚗', x: 32, z: 20, entry: { x: 32, z: 34 }, block: 10, seats: 8, width: 30 },
    { id: 'teacups', name: 'כוסות התה', icon: '🫖', x: -50, z: 54, entry: { x: -36, z: 57 }, block: 10, seats: 12, width: 30 }
];

export const RIDE_IDS = RIDES.map((r) => r.id);

export const SPEEDS = [
    { value: 0, label: '⏹ עצור' },
    { value: 0.4, label: '🐢 לאט' },
    { value: 1, label: '▶ רגיל' },
    { value: 1.8, label: '⏩ מהר' },
    { value: 3, label: '🚀 טורבו' }
];

export const ROLES = [
    { id: 'visitor', icon: '🎟️', name: 'מבקר', hint: 'מסתובבים ועולים על מתקנים' },
    { id: 'cleaner', icon: '🧹', name: 'מנקה', hint: 'אוספים לכלוך מהשבילים' },
    { id: 'operator', icon: '🎛️', name: 'מפעיל', hint: 'שולטים במהירות של המתקנים' },
    { id: 'vendor', icon: '🍿', name: 'מוכר', hint: 'מגישים הזמנות בדוכנים' },
    { id: 'mechanic', icon: '🔧', name: 'טכנאי', hint: 'מתקנים מתקנים שהתקלקלו' }
];
export const ROLE_IDS = ROLES.map((r) => r.id);

// A ride's clock runs at `speed` seconds of motion per real second. Storing the
// phase at the moment of the last change lets every player compute the same pose.
export const DEFAULT_RIDE = { speed: 1, phase: 0, at: 0 };

export function phaseAt(state = DEFAULT_RIDE, now) {
    return state.phase + (state.speed * (now - state.at)) / 1000;
}

export function changeSpeed(state, speed, now) {
    return { speed, phase: phaseAt(state, now) % 1e6, at: now };
}

export function isSpeed(value) {
    return SPEEDS.some((s) => s.value === value);
}

// --- Litter: fixed spots that fill up again a while after being cleaned.
export const TRASH_RESPAWN_MS = 60_000;
export const TRASH_SPOTS = Array.from({ length: 40 }, (_, i) => {
    // Along the main avenue and the two cross paths, scattered by a fixed pattern.
    const jitter = ((i * 37) % 11) - 5;
    if (i < 16) return { x: jitter * 0.9, z: 10 + i * 4.2 };
    if (i < 28) return { x: -40 + (i - 16) * 7.2, z: 37 + jitter * 0.5 };
    return { x: -44 + (i - 28) * 8, z: -12 + jitter * 0.6 };
});

export function trashVisible(cleanedAt, now) {
    return !cleanedAt || now - cleanedAt > TRASH_RESPAWN_MS;
}

// --- Breakdowns: in each window one ride, picked from the room code, is broken
// until a mechanic fixes it. The first window is always calm.
export const BREAK_WINDOW_MS = 90_000;

export function breakdownAt(room, now, startedAt = 0) {
    const window = Math.floor(now / BREAK_WINDOW_MS);
    if (window <= Math.floor(startedAt / BREAK_WINDOW_MS)) return null;
    let hash = window % 100_000;
    for (const ch of room) hash = (hash * 31 + ch.charCodeAt(0)) % 100_003;
    return { window, ride: RIDE_IDS[hash % RIDE_IDS.length] };
}

// Keeps a walker inside the park, out of the rides, and behind the gate until
// they hold a ticket.
export function constrain(x, z, hasTicket) {
    x = Math.max(-PARK_HALF + 1, Math.min(PARK_HALF - 1, x));
    z = Math.max(-PARK_HALF + 1, Math.min(PARK_HALF + 34, z));
    if (!hasTicket) z = Math.max(z, GATE_Z + 1);
    else if (Math.abs(x) > 8 && Math.abs(z - GATE_Z) < 1) z = z > GATE_Z ? GATE_Z + 1 : GATE_Z - 1;
    for (const ride of RIDES) {
        if (!ride.block) continue;
        const dx = x - ride.x;
        const dz = z - ride.z;
        const d = Math.hypot(dx, dz);
        if (d < ride.block && d > 0) {
            x = ride.x + (dx / d) * ride.block;
            z = ride.z + (dz / d) * ride.block;
        }
    }
    return { x, z };
}

export function nearest(list, x, z, radius, pointOf = (item) => item) {
    let best = null;
    let bestDistance = radius;
    for (const item of list) {
        const p = pointOf(item);
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bestDistance) {
            best = item;
            bestDistance = d;
        }
    }
    return best;
}
