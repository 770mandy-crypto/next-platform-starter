// The rules of the park that the browser and the server must agree on. Pure
// code only: no three.js, no DOM, no storage.

export const PARK_HALF = 80;
export const SPAWN = { x: 0, z: 108 };
export const GATE_Z = 80;
export const GATE_WIDTH = 32;
export const BOOTHS = [{ x: -12.8, z: 82 }, { x: 12.8, z: 82 }];
// Two shops on the avenue. `x`,`z` is the counter, where you buy or serve.
export const STALLS = [
    { id: 'burger', name: 'חנות ההמבורגרים', icon: '🍔', x: -10.5, z: 52, building: -16, items: ['burger', 'fries', 'drink'] },
    { id: 'coffee', name: 'בית הקפה', icon: '☕', x: 10.5, z: 52, building: 16, items: ['coffee', 'icecream', 'candy'] }
];
export const TICKET_COINS = 50;
// The characters from the artwork. `worker` is who you become on the job.
export const LOOKS = [
    { id: 'boy', name: 'הנער', color: '#eab308' },
    { id: 'girl', name: 'הילדה עם הבלון', color: '#8b5cf6' },
    { id: 'grandpa', name: 'סבא', color: '#f97316' },
    { id: 'candy', name: 'עם שערות סבתא', color: '#14b8a6' }
];
export const LOOK_IDS = LOOKS.map((l) => l.id);
export const MENU = [
    { id: 'burger', icon: '🍔', name: 'המבורגר', price: 15 },
    { id: 'fries', icon: '🍟', name: 'צ׳יפס', price: 8 },
    { id: 'drink', icon: '🥤', name: 'שתייה', price: 5 },
    { id: 'coffee', icon: '☕', name: 'קפה', price: 10 },
    { id: 'icecream', icon: '🍦', name: 'גלידה', price: 8 },
    { id: 'candy', icon: '🍭', name: 'סוכריה', price: 4 }
];
export const ITEM_IDS = MENU.map((m) => m.id);

// The waiting line of each ride runs sideways from its entry.
export const QUEUE_LENGTH = 4;
export const queueSpot = (ride, place) => ({ x: ride.entry.x + (ride.id === 'teacups' ? 1 : -1) * (4.2 + place * 1.9), z: ride.entry.z });

// `entry` is where a visitor boards and where the control panel stands.
// `block` is the solid middle nobody can walk into; the rest of a ride can be
// walked into. `clear` is how far the scenery keeps away.
export const RIDES = [
    { id: 'dragon', name: 'רכבת ההרים', icon: '🎢', x: -50, z: -52, entry: { x: -50, z: -30 }, block: 0, seats: 12, clear: 30 },
    { id: 'ferris', name: 'הגלגל הענק', icon: '🎡', x: 0, z: -60, entry: { x: 0, z: -46 }, block: 0, seats: 32, clear: 16 },
    { id: 'flume', name: 'מזחלות המים', icon: '🌊', x: 50, z: -52, entry: { x: 50, z: -30 }, block: 0, seats: 8, clear: 30 },
    { id: 'swings', name: 'נדנדות השרשרת', icon: '🌀', x: -56, z: -6, entry: { x: -56, z: 8 }, block: 3.2, seats: 14, clear: 14 },
    { id: 'pendulum', name: 'המטוטלת', icon: '☄️', x: -22, z: -28, entry: { x: -22, z: -16 }, block: 0, seats: 14, clear: 15 },
    { id: 'pirate', name: 'ספינת הפיראטים', icon: '🏴‍☠️', x: 22, z: -28, entry: { x: 22, z: -16 }, block: 0, seats: 12, clear: 15 },
    { id: 'tower', name: 'מגדל הנפילה', icon: '🗼', x: 58, z: -4, entry: { x: 50, z: 6 }, block: 4.6, seats: 12, clear: 12 },
    { id: 'carousel', name: 'קרוסלת הסוסים', icon: '🎠', x: -30, z: 21, entry: { x: -30, z: 33 }, block: 2.6, seats: 12, clear: 14 },
    { id: 'bumper', name: 'מכוניות מתנגשות', icon: '🚗', x: 32, z: 20, entry: { x: 32, z: 34 }, block: 0, seats: 8, clear: 17 },
    { id: 'teacups', name: 'כוסות התה', icon: '🫖', x: -50, z: 54, entry: { x: -36, z: 57 }, block: 2.6, seats: 12, clear: 15 }
];

// Raised floors that walkers step up onto.
const DECKS = [['carousel', 10, 0.95], ['teacups', 10.2, 0.95], ['swings', 9.8, 0.72]];

export function heightAt(x, z) {
    for (const [id, radius, height] of DECKS) {
        const ride = RIDES.find((r) => r.id === id);
        const d = Math.hypot(x - ride.x, z - ride.z);
        if (d < radius + 1.5) return height * Math.min(1, (radius + 1.5 - d) / 1.5);
    }
    const bumper = RIDES.find((r) => r.id === 'bumper');
    if (Math.abs(x - bumper.x) < 12 && Math.abs(z - bumper.z) < 9.5) return 0.38;
    return 0;
}

// Where the computer visitors walk: spot -> [x, z, neighbouring spots].
export const WALKWAYS = (() => {
    const spots = {
        gate: [0, 70], stalls: [0, 52], cross: [0, 37], middle: [0, 20], north: [0, -14], wheel: [0, -44],
        westA: [-30, 37], westB: [-50, 37], eastA: [32, 37], eastB: [52, 37],
        carousel: [-30, 33], bumper: [32, 34], teacups: [-37, 50],
        nwA: [-22, -14], nwB: [-56, -14], bend: [-46, -6], neA: [22, -14], neB: [50, -14],
        dragon: [-50, -27], flume: [50, -27], swings: [-56, 8], tower: [50, 6]
    };
    const links = [
        ['gate', 'stalls'], ['stalls', 'cross'], ['cross', 'middle'], ['middle', 'north'], ['north', 'wheel'],
        ['cross', 'westA'], ['westA', 'westB'], ['cross', 'eastA'], ['eastA', 'eastB'],
        ['westA', 'carousel'], ['eastA', 'bumper'], ['westB', 'teacups'],
        ['north', 'nwA'], ['nwA', 'nwB'], ['north', 'neA'], ['neA', 'neB'],
        ['nwB', 'dragon'], ['neB', 'flume'], ['nwB', 'bend'], ['bend', 'swings'], ['neB', 'tower']
    ];
    return Object.fromEntries(
        Object.entries(spots).map(([key, [x, z]]) => [key, [x, z, links.filter((l) => l.includes(key)).map((l) => l.find((k) => k !== key))]])
    );
})();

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
    { id: 'operator', icon: '🎛️', name: 'עובד מתקנים', hint: 'מפעילים את כל המתקנים ושולטים במהירות' },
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
    // The shop buildings are solid.
    for (const shop of STALLS) {
        if (Math.abs(x - shop.building) < 4.5 && Math.abs(z - shop.z) < 4.5) x = shop.building - Math.sign(shop.building) * 4.5;
    }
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
