// The campus layout, in metres: x grows east, z grows south, (0, 0) is the middle.
// DRAFT: this is a placeholder layout, not the real school. Replace these lists
// once there is a satellite view and photos to measure from.
export const DRAFT = true;
export const HALF = 100; // the fence runs at +-HALF
export const SPAWN = { x: 0, z: 82, heading: Math.PI }; // by the gate, facing north

// x/z are the centre, w/d the footprint, h the height.
export const BUILDINGS = [
    { name: 'מנהלה', x: -34, z: 48, w: 26, d: 14, h: 7, color: '#e8dcc2', roof: '#a8503c' },
    { name: 'כיתות א׳', x: -48, z: 4, w: 16, d: 46, h: 10, color: '#f1ead9', roof: '#8d5a45' },
    { name: 'כיתות ב׳', x: -12, z: -34, w: 44, d: 15, h: 10, color: '#f1ead9', roof: '#8d5a45' },
    { name: 'ספרייה', x: 38, z: 40, w: 22, d: 18, h: 8, color: '#d9c3a0', roof: '#6f7f8c' },
    { name: 'אולם ספורט', x: 52, z: -48, w: 34, d: 28, h: 13, color: '#cfd6da', roof: '#4f6d8a' },
    { name: 'קפיטריה', x: 4, z: 16, w: 16, d: 12, h: 5, color: '#f4d9a8', roof: '#b5622f' }
];

// Flat areas you can walk over.
export const GROUNDS = [
    { name: 'מגרש כדורגל', x: -30, z: -73, w: 64, d: 38, color: '#3f8f46', lines: true },
    { name: 'מגרש כדורסל', x: 46, z: -6, w: 28, d: 18, color: '#c2673f', lines: true },
    { name: 'רחבה מרכזית', x: 2, z: 2, w: 46, d: 44, color: '#cfc5b0' },
    { name: 'שביל הכניסה', x: 0, z: 62, w: 10, d: 76, color: '#b9b0a0' }
];

export const TREES = [
    [-12, 88], [12, 88], [-12, 72], [12, 72], [-12, 56], [12, 56], [-12, 40], [14, 34],
    [-68, 34], [-72, 14], [-68, -8], [-72, -30], [-80, 60], [-64, 74], [-46, 72],
    [24, 70], [44, 66], [62, 56], [70, 32], [74, 8], [78, -18], [20, -62], [20, -82],
    [-22, 16], [26, 14], [-22, -14], [24, -16]
];
