// Buildings you can walk into. Each has a door on the pavement and one room inside.
import { CELL } from './world.js';

export const ROOM = { halfX: 10, halfZ: 8 };
export const COUNTER = { x: 0, z: 3 }; // where you stand to collect or hand over
export const EXIT = { x: 0, z: -6.5 };

// Furniture as [model, x, z, turn, halfX, halfZ]; the half sizes are what you bump into.
export const LAYOUTS = {
    office: [
        ['desk', -6, -1, 0, 1.4, 1], ['desk', -6, 3, 0, 1.4, 1], ['desk', 6, -1, 0, 1.4, 1], ['desk', 6, 3, 0, 1.4, 1],
        ['reception', 0, 5, 0, 2.2, 0.8], ['shelf', -8, 7.2, 0, 1.6, 0.6], ['shelf', 8, 7.2, 0, 1.6, 0.6],
        ['plant', -9, -7, 0, 0.6, 0.6], ['plant', 9, -7, 0, 0.6, 0.6], ['cooler', 9.2, 0.8, 0, 0.5, 0.5]
    ],
    restaurant: [
        ['table', -6, -2, 0, 1.3, 1.3], ['table', 6, -2, 0, 1.3, 1.3], ['table', -6, 3, 0, 1.3, 1.3], ['table', 6, 3, 0, 1.3, 1.3],
        ['counter', 0, 5, 0, 3, 0.8], ['oven', -3, 7.2, 0, 1.2, 0.7], ['shelf', 3, 7.2, 0, 1.6, 0.6], ['plant', 9, -7, 0, 0.6, 0.6]
    ],
    home: [
        ['sofa', -6, 1, Math.PI / 2, 1, 2.2], ['tv', -9.3, 1, Math.PI / 2, 0.5, 1.6], ['table', 5.5, -1, 0, 1.3, 1.3],
        ['bed', 6.5, 5.5, 0, 2, 2.2], ['shelf', -5, 7.2, 0, 1.6, 0.6], ['plant', -9, -7, 0, 0.6, 0.6]
    ]
};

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
    [4, 6, 3, 'home', 'סבתא רחל']
];

export const PLACES = list.map(([i, j, face, kind, name], id) => {
    const { dx, dz } = FACES[face];
    const x = (i + 0.5) * CELL + dx * 10.3;
    const z = (j + 0.5) * CELL + dz * 10.3;
    return { id, kind, name, block: [i, j], door: { x, z }, facing: Math.atan2(dx, dz) };
});

export function roomWall(kind, x, z) {
    if (Math.abs(x) > ROOM.halfX - 0.5 || Math.abs(z) > ROOM.halfZ - 0.5) return true;
    return LAYOUTS[kind].some(([, fx, fz, , hx, hz]) => Math.abs(x - fx) < hx + 0.35 && Math.abs(z - fz) < hz + 0.35);
}
