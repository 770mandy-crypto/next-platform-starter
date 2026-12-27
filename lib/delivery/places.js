// Buildings you can walk into. Each has a door on the pavement and one room inside.
import { CELL, GRID, PARKS } from './world.js';

export const ROOM = { halfX: 15, halfZ: 12 };
export const COUNTER = { x: 0, z: 6 }; // where you stand to collect or hand over
export const EXIT = { x: 0, z: -10.5 };

// Furniture as [model, x, z, turn, halfX, halfZ]; the half sizes are what you bump into.
const row = (model, xs, z, hx, hz, turn = 0) => xs.map((x) => [model, x, z, turn, hx, hz]);
export const LAYOUTS = {
    office: [
        ...row('desk', [-10, -5, 5, 10], -3, 1.4, 1), ...row('desk', [-10, -5, 5, 10], 2.5, 1.4, 1),
        ['reception', 0, 8, 0, 2.4, 0.9], ...row('shelf', [-12, -7, 7, 12], 11.2, 1.6, 0.6),
        ...row('plant', [-14, 14], -11, 0.6, 0.6), ...row('cooler', [13.8], 7, 0.5, 0.5),
        ['sofa', -11, 8, 0, 2.2, 1]
    ],
    restaurant: [
        ...row('table', [-10, -4.5, 4.5, 10], -4, 1.3, 1.3), ...row('table', [-10, -4.5, 4.5, 10], 2, 1.3, 1.3),
        ['counter', 0, 8, 0, 3.2, 0.9], ...row('oven', [-5, -2], 11, 1.2, 0.7), ...row('shelf', [4, 9], 11.2, 1.6, 0.6),
        ...row('plant', [-14, 14], -11, 0.6, 0.6)
    ],
    shop: [
        ...row('rack', [-11, -6.5, 6.5, 11], -4, 1.2, 2.4), ...row('rack', [-11, -6.5, 6.5, 11], 4, 1.2, 2.4),
        ['counter', 0, 8, 0, 3.2, 0.9], ...row('shelf', [-11, -7, 7, 11], 11.2, 1.6, 0.6),
        ...row('plant', [-14, 14], -11, 0.6, 0.6)
    ],
    home: [
        ['sofa', -9, 1, Math.PI / 2, 1, 2.2], ['tv', -14, 1, Math.PI / 2, 0.5, 1.6], ['table', 8, -2, 0, 1.3, 1.3],
        ['bed', 10, 8, 0, 2, 2.2], ['bed', -10, 8.5, 0, 2, 2.2], ['shelf', -4, 11.2, 0, 1.6, 0.6], ['shelf', 4, 11.2, 0, 1.6, 0.6],
        ['oven', 13.6, -5, -Math.PI / 2, 0.7, 1.2], ...row('plant', [-14, 14], -11, 0.6, 0.6)
    ]
};
LAYOUTS.police = LAYOUTS.office;

const FACES = [
    { dx: 0, dz: -1 },
    { dx: 0, dz: 1 },
    { dx: -1, dz: 0 },
    { dx: 1, dz: 0 }
];
// Block, face of the building the door is on, kind and name.
const list = [
    [2, 2, 0, 'restaurant', 'פיצה נאפולי'],
    [3, 3, 1, 'office', 'משרדי הייטק'],
    [1, 3, 3, 'home', 'משפחת כהן'],
    [4, 2, 2, 'restaurant', 'סושי בר'],
    [3, 5, 3, 'office', 'משרד עורכי דין'],
    [5, 3, 0, 'home', 'דירה 12'],
    [2, 5, 1, 'restaurant', 'המבורגר של משה'],
    [5, 5, 2, 'office', 'אולפן עיצוב'],
    [6, 4, 0, 'home', 'דירת הגג'],
    [1, 1, 1, 'office', 'בנק העיר'],
    [7, 7, 0, 'restaurant', 'מאפיית הבוקר'],
    [4, 6, 3, 'home', 'סבתא רחל'],
    [3, 2, 0, 'shop', 'סופר העיר'],
    [5, 2, 1, 'shop', 'חנות צעצועים'],
    [2, 4, 3, 'shop', 'אלקטרוניקה פלוס'],
    [6, 3, 2, 'shop', 'בית המרקחת'],
    [8, 2, 0, 'shop', 'חנות ספרים'],
    [8, 8, 1, 'restaurant', 'גלידריה'],
    [9, 6, 3, 'office', 'תחנת רדיו'],
    [7, 9, 0, 'home', 'וילה 7'],
    [2, 8, 2, 'shop', 'חנות פרחים'],
    [10, 5, 3, 'home', 'דירת הגן'],
    [6, 5, 1, 'police', 'תחנת המשטרה']
];

// Every other block gets a door too, so any building can be entered.
const MORE = {
    home: ['בית משפחת לוי', 'דירת הסטודנטים', 'בית משפחת פרץ', 'הפנטהאוז', 'דירת גג', 'בית משפחת מזרחי'],
    shop: ['מכולת השכונה', 'חנות בגדים', 'חנות ספורט', 'חנות חיות', 'טמבוריה', 'חנות נעליים'],
    office: ['משרד רואי חשבון', 'משרד אדריכלים', 'חברת ביטוח', 'מרפאה', 'משרד פרסום', 'ועד השכונה'],
    restaurant: ['פיצה רומא', 'בורגר בר', 'סושי טוקיו', 'גלידת הפינה', 'פיצה של אמא', 'בורגר המלך']
};
const KINDS = ['home', 'shop', 'home', 'office', 'restaurant', 'home', 'shop', 'office'];
const taken = new Set([...list.map(([i, j]) => `${i},${j}`), ...PARKS.map(([i, j]) => `${i},${j}`)]);
const counts = {};
let next = 0;
for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
        if (taken.has(`${i},${j}`)) continue;
        const kind = KINDS[next++ % KINDS.length];
        const n = (counts[kind] = (counts[kind] || 0) + 1) - 1;
        const names = MORE[kind];
        const name = n < names.length ? names[n] : `${names[n % names.length]} ${Math.floor(n / names.length) + 1}`;
        list.push([i, j, (i + j) % 4, kind, name]);
    }
}

// What a restaurant cooks, told by its name.
const dishOf = (name) => (name.includes('סושי') ? 'sushi' : /המבורגר|בורגר/.test(name) ? 'burger' : /גליד/.test(name) ? 'icecream' : 'pizza');

export const PLACES = list.map(([i, j, face, kind, name], id) => {
    const { dx, dz } = FACES[face];
    const x = (i + 0.5) * CELL + dx * 10.3;
    const z = (j + 0.5) * CELL + dz * 10.3;
    const dish = kind === 'restaurant' ? dishOf(name) : null;
    return { id, kind, name, dish, block: [i, j], door: { x, z }, facing: Math.atan2(dx, dz) };
});

export function roomWall(kind, x, z) {
    if (Math.abs(x) > ROOM.halfX - 0.5 || Math.abs(z) > ROOM.halfZ - 0.5) return true;
    return LAYOUTS[kind].some(([, fx, fz, , hx, hz]) => Math.abs(x - fx) < hx + 0.35 && Math.abs(z - fz) < hz + 0.35);
}
