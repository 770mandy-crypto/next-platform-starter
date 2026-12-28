// Shopfronts, apartment entrances and bus stops, built against the real walls.
import * as THREE from 'three';
import { CHARACTERS } from './characters';
import { geo, glossy, Kit, matte, v } from './lowpoly';
import { scatter, sitter } from './scenery';
import { rng, texture } from './textures';
import { collide, pairs } from './sim';

const NEAR = 160;
const IRON = '#2a2830';
const STONE = '#ead3b4';
const WOOD = '#8a5a30';

// A painted name board; the plane faces -Z like the rest of each front.
function board(scene, spots, text, back, width, height, y, z, { to = NEAR } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.round((1024 * height) / width);
    const g = canvas.getContext('2d');
    g.fillStyle = back;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#fff6e4';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.round(canvas.height * 0.62)}px Georgia, serif`;
    g.fillText(text, canvas.width / 2, canvas.height * 0.54, canvas.width * 0.9);
    const map = texture(canvas, { repeat: false });
    const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.18, roughness: 0.6 });
    scatter(scene, new THREE.PlaneGeometry(width, height).rotateY(Math.PI).translate(0, y, z), material, spots, { cast: false, to });
}

// Columns, window frames and lamps shared by the three shops.
function shell(paint) {
    const k = new Kit();
    for (const x of [-4.1, -1.3, 1.3, 4.1]) k.add(geo.box(0.26, 3.5, 0.34), paint, { at: v(x, 1.75, -0.3) });
    for (const x of [-2.7, 2.7]) {
        k.add(geo.box(2.6, 0.75, 0.3), paint, { at: v(x, 0.38, -0.3) });
        k.add(geo.box(2.6, 0.12, 0.3), paint, { at: v(x, 3.3, -0.3) });
    }
    k.add(geo.box(8.6, 1.0, 0.5), paint, { at: v(0, 4.0, -0.26), shade: 0.03 });
    k.add(geo.box(8.8, 0.16, 0.7), paint, { at: v(0, 4.58, -0.34) });
    for (const x of [-3, 0, 3]) {
        k.rod(IRON, 0.03, v(x, 4.75, -0.2), v(x, 4.95, -0.75), { sides: 4 });
        k.add(geo.cone(0.26, 0.24, 7), '#55525e', { at: v(x, 4.83, -0.8) });
        k.add(geo.ico(0.08, 0), '#ffd27a', { at: v(x, 4.7, -0.8) });
    }
    return k;
}

function awning(k, colour, width, y) {
    const stripes = 14;
    for (let i = 0; i < stripes; i += 1) {
        const x = -width / 2 + ((i + 0.5) * width) / stripes;
        const paint = i % 2 ? '#fbf1dc' : colour;
        k.add(geo.box(width / stripes, 0.06, 1.15), paint, { at: v(x, y, -0.95), turn: [-0.45, 0, 0], shade: 0.02 });
        k.add(geo.cyl(width / stripes / 2, width / stripes / 2, 0.05, 3), paint, { at: v(x, y - 0.34, -1.47), turn: [Math.PI / 2, 0, 0], shade: 0.02 });
    }
}

function miniBike(k, at, paint, scale = 1) {
    const p = (x, y) => v(at.x + x * scale, at.y + y * scale, at.z);
    for (const x of [-0.45, 0.45]) {
        k.add(geo.torus(0.3 * scale, 0.035 * scale, 4, 16), '#1d1c20', { at: p(x, 0.33) });
        k.add(geo.torus(0.25 * scale, 0.012 * scale, 3, 16), '#c9ced6', { at: p(x, 0.33) });
    }
    k.path(paint, 0.028 * scale, [p(-0.45, 0.33), p(-0.05, 0.3), p(-0.18, 0.72), p(-0.45, 0.33)], { sides: 4 });
    k.path(paint, 0.028 * scale, [p(-0.18, 0.72), p(0.3, 0.72), p(-0.05, 0.3)], { sides: 4 });
    k.path(paint, 0.028 * scale, [p(0.25, 0.86), p(0.45, 0.33)], { sides: 4 });
    k.add(geo.box(0.22 * scale, 0.06 * scale, 0.09 * scale), '#5a3420', { at: p(-0.2, 0.78) });
    k.path(IRON, 0.02 * scale, [p(0.25, 0.86), p(0.24, 0.95), p(0.36, 0.95)], { sides: 4 });
}

function pot(k, at, blooms, size = 1) {
    k.add(geo.cyl(0.16 * size, 0.12 * size, 0.34 * size, 8), '#aab2bb', { at: v(at.x, at.y + 0.17 * size, at.z), shade: 0.2 });
    for (let i = 0; i < 7; i += 1) {
        const a = i * 0.9;
        const r = i ? 0.14 * size : 0;
        k.add(geo.ico(0.085 * size, 0), blooms[i % blooms.length], { at: v(at.x + Math.cos(a) * r, at.y + (0.45 + (i ? 0 : 0.08)) * size, at.z + Math.sin(a) * r), rough: 0.04 });
    }
    k.add(geo.ico(0.16 * size, 0), '#4f9a2c', { at: v(at.x, at.y + 0.34 * size, at.z), size: [1.2, 0.6, 1.2], rough: 0.08 });
}

function bikeShop() {
    const k = shell('#2a47b8');
    miniBike(k, v(-2.9, 1.95, -0.14), '#e8421f', 1.1);
    miniBike(k, v(-2.5, 0.95, -0.14), '#59c4e8', 1.1);
    for (let row = 0; row < 2; row += 1) {
        k.add(geo.box(2.3, 0.07, 0.3), WOOD, { at: v(2.7, 1.45 + row * 0.75, -0.16) });
        for (let i = 0; i < 3; i += 1) k.add(new THREE.SphereGeometry(0.24, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), ['#f4f4f4', '#ffc41f', '#e8321f', '#2a6fe0', '#ff7a14', '#22b8a8'][row * 3 + i], { at: v(1.95 + i * 0.75, 1.5 + row * 0.75, -0.17), shade: 0.15 });
    }
    k.add(geo.box(0.08, 2.9, 0.1), '#2a47b8', { at: v(-0.6, 1.45, -0.3) });
    k.add(geo.box(0.08, 2.9, 0.1), '#2a47b8', { at: v(0.6, 1.45, -0.3) });
    for (let i = 0; i < 9; i += 1) k.add(geo.box(0.05, 0.3 + (i % 3) * 0.08, 0.04), '#50535c', { at: v(-0.45 + i * 0.11, 2.1, -0.08) });
    // Bikes parked at hoops by the kerb side.
    for (const x of [-2.2, -0.9, 1.0, 2.3]) k.path('#aab2bb', 0.045, [v(x, 0, -1.7), v(x, 0.75, -1.7), v(x + 0.28, 0.75, -1.7), v(x + 0.28, 0, -1.7)], { sides: 6 });
    miniBike(k, v(-1.55, 0, -1.7), '#ff7a14');
    miniBike(k, v(1.75, 0, -1.7), '#2fc4ae');
    return k.build();
}

function pizzaShop() {
    const k = shell('#b4231f');
    awning(k, '#cf2a22', 6.4, 3.2);
    // Brick oven with a fire in it, a counter of pies and the cook.
    k.add(new THREE.SphereGeometry(0.85, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#d9a878', { at: v(2.9, 1.5, -0.05), size: [1, 1, 0.3], shade: 0.18 });
    k.add(geo.box(0.8, 0.45, 0.06), '#3a1d12', { at: v(2.9, 1.75, -0.33) });
    for (let i = 0; i < 5; i += 1) k.add(geo.cone(0.11, 0.26 + (i % 2) * 0.12, 4), i % 2 ? '#ffb01f' : '#ff5a14', { at: v(2.62 + i * 0.14, 1.7, -0.37) });
    k.add(geo.box(5.4, 0.55, 0.3), '#c79a72', { at: v(1.3, 1.0, -0.14) });
    for (let i = 0; i < 4; i += 1) {
        const at = v(-0.6 + i * 1.05, 1.31, -0.2);
        k.add(geo.cyl(0.36, 0.36, 0.05, 10), '#f4b73a', { at });
        for (let j = 0; j < 5; j += 1) k.add(geo.ico(0.045, 0), '#c92f1c', { at: v(at.x + Math.cos(j * 1.26) * 0.2, at.y + 0.04, at.z + Math.sin(j * 1.26) * 0.14) });
    }
    k.add(geo.cyl(0.26, 0.2, 0.75, 8), '#f4f2ec', { at: v(1.55, 1.75, -0.1), size: [1, 1, 0.5] });
    k.add(geo.ico(0.19, 1), '#c98a60', { at: v(1.55, 2.3, -0.12) });
    k.add(geo.cyl(0.19, 0.17, 0.16, 8), '#f4f2ec', { at: v(1.55, 2.5, -0.12) });
    // Door, and two friends at a red table outside.
    k.add(geo.box(1.5, 2.9, 0.12), '#5a2a20', { at: v(-2.7, 1.5, -0.16) });
    k.add(geo.box(1.1, 1.7, 0.06), '#ffcf86', { at: v(-2.7, 1.85, -0.25) });
    k.add(geo.cyl(0.5, 0.5, 0.05, 10), '#d8342a', { at: v(0.9, 0.76, -1.55) });
    k.rod('#8f1f1a', 0.04, v(0.9, 0, -1.55), v(0.9, 0.75, -1.55), { sides: 5 });
    k.add(geo.cyl(0.24, 0.24, 0.03, 9), '#f4b73a', { at: v(0.9, 0.8, -1.55) });
    const slice = (kit, at) => kit.add(geo.cyl(0.13, 0.13, 0.035, 3), '#ffc53d', { at, turn: [0.5, 0.3, 0] });
    for (const [side, c] of [[-1, { ...CHARACTERS[0], helmet: undefined, cap: undefined, top: '#3a57a0', shoe: '#8d8f96', jeans: '#2e2d36' }], [1, { ...CHARACTERS[3], top: '#f2b51c', cap: '#cf3a30', bag: undefined, shoe: '#8d8f96', jeans: '#2e2d36' }]]) {
        const seated = new Kit();
        sitter(seated, c, v(0, 0, 0), 0.5, slice);
        const turn = new THREE.Matrix4().makeRotationY((side * Math.PI) / 2).setPosition(0.9 + side * 0.85, 0, -1.55);
        for (const g of seated.parts) k.parts.push(g.applyMatrix4(turn));
        k.add(geo.box(0.42, 0.05, 0.42), '#c92f26', { at: v(0.9 + side * 0.88, 0.47, -1.55) });
        k.add(geo.box(0.05, 0.45, 0.42), '#c92f26', { at: v(0.9 + side * 1.1, 0.75, -1.55) });
        for (const z of [-0.18, 0.18]) k.rod('#8f1f1a', 0.025, v(0.9 + side * 0.88, 0, -1.55 + z), v(0.9 + side * 0.88, 0.47, -1.55 + z), { sides: 4 });
    }
    for (const x of [-4.0, 3.9]) {
        k.add(geo.box(0.5, 0.55, 0.5), '#9a949c', { at: v(x, 0.28, -0.85) });
        k.add(geo.ico(0.36, 1), '#6fb52e', { at: v(x, 0.82, -0.85), rough: 0.16, shade: 0.16 });
    }
    return k.build();
}

function flowerShop() {
    const k = shell('#e2568f');
    const sets = [['#ffc41f', '#8a5a20'], ['#f783b8', '#ffd0e4'], ['#f6f2e6', '#ff7a14'], ['#8d6bd8', '#b79cf0'], ['#e8324f', '#ff6b7f'], ['#ff8a1f', '#ffd21f']];
    // Open French doors.
    for (const s of [-1, 1]) {
        k.add(geo.box(0.1, 2.9, 1.1), '#f27aaa', { at: v(s * 1.22, 1.45, -0.95) });
        for (let i = 0; i < 4; i += 1) k.add(geo.box(0.12, 0.45, 0.8), '#ffd9a0', { at: v(s * 1.22, 0.95 + i * 0.53, -0.95) });
    }
    for (let i = 0; i < 18; i += 1) {
        const x = i < 9 ? -3.7 + (i % 5) * 0.55 : 1.7 + (i % 5) * 0.55;
        const tier = Math.floor((i % 9) / 5);
        pot(k, v(x + tier * 0.25, tier * 0.62, -0.75 + tier * 0.3), sets[i % sets.length]);
    }
    for (const x of [-2.7, 2.7]) k.add(geo.box(2.9, 0.07, 0.4), WOOD, { at: v(x, 0.6, -0.45) });
    // Ivy climbing over the sign.
    for (let i = 0; i < 70; i += 1) {
        const t = i / 70;
        const at = t < 0.45 ? v(-4.25 + Math.sin(i * 3) * 0.2, 0.3 + t * 10.4, -0.55) : v(-4.25 + (t - 0.45) * 14, 4.95 + Math.sin(i * 0.5) * 0.3, -0.55);
        k.add(geo.ico(0.16, 0), i % 3 ? '#4f9a2c' : '#79bd34', { at, size: [1, 0.8, 0.45], rough: 0.1 });
    }
    return k.build();
}

// Stone steps up to a green double door, between iron railings.
function entrance() {
    const k = new Kit();
    k.add(geo.box(5.4, 1.1, 0.14), STONE, { at: v(0, 0.55, -0.08) });
    for (let i = 0; i < 6; i += 1) k.add(geo.box(1.9, 0.18, 0.3), i % 2 ? '#dfc5a6' : STONE, { at: v(0, 0.09 + i * 0.18, -1.75 + i * 0.29) });
    for (let i = 0; i < 6; i += 1) k.add(geo.box(1.9, 0.18 * (i + 1) - 0.1, 0.29), '#cdb093', { at: v(0, (0.18 * (i + 1) - 0.1) / 2, -1.75 + i * 0.29) });
    k.add(geo.box(1.7, 2.5, 0.14), '#1f6b4a', { at: v(0, 2.33, -0.12) });
    k.add(geo.box(0.04, 2.5, 0.16), IRON, { at: v(0, 2.33, -0.13) });
    for (const x of [-0.42, 0.42]) k.add(geo.box(0.55, 0.85, 0.16), '#ffcf86', { at: v(x, 2.75, -0.13) });
    for (const x of [-0.12, 0.12]) k.add(geo.ico(0.05, 0), '#e3b23c', { at: v(x, 2.1, -0.22) });
    for (const x of [-1.08, 1.08]) k.add(geo.box(0.32, 2.8, 0.3), STONE, { at: v(x, 2.48, -0.14) });
    k.add(geo.box(2.8, 0.3, 0.5), STONE, { at: v(0, 4.0, -0.2) });
    k.add(geo.box(3.1, 0.14, 0.65), STONE, { at: v(0, 4.22, -0.25) });
    for (const x of [-1.55, 1.55]) {
        k.add(geo.box(0.24, 0.4, 0.2), '#ffd27a', { at: v(x, 2.65, -0.18) });
        k.add(geo.cone(0.2, 0.16, 4), IRON, { at: v(x, 2.93, -0.18) });
    }
    for (const s of [-1, 1]) {
        k.add(geo.box(0.34, 0.75, 0.34), STONE, { at: v(s * 1.2, 0.38, -1.75) });
        k.rod(IRON, 0.035, v(s * 1.05, 1.0, -1.75), v(s * 1.05, 2.05, -0.3), { sides: 5 });
        for (let i = 0; i < 4; i += 1) k.rod(IRON, 0.02, v(s * 1.05, 0.18 * i, -1.55 + i * 0.36), v(s * 1.05, 1.05 + i * 0.27, -1.55 + i * 0.36), { sides: 4 });
        pot(k, v(s * 1.2, 0.72, -1.75), ['#f783b8', '#ffd0e4'], 0.8);
        // Area railing and shrubs.
        for (let x = 1.5; x <= 2.7; x += 0.2) k.rod(IRON, 0.018, v(s * x, 0, -1.2), v(s * x, 0.95, -1.2), { sides: 4 });
        k.rod(IRON, 0.025, v(s * 1.4, 0.82, -1.2), v(s * 2.75, 0.82, -1.2), { sides: 4 });
        for (let i = 0; i < 4; i += 1) k.add(geo.ico(0.26, 0), i % 2 ? '#79bd34' : '#56a02c', { at: v(s * (1.5 + i * 0.38), 0.3, -0.7), rough: 0.14, shade: 0.16 });
    }
    return k.build();
}

// Blue bus shelter with a route map, people waiting and the stop sign. Faces -Z.
function busShelter() {
    const k = new Kit();
    for (const x of [-1.9, 1.9]) for (const z of [-0.75, 0.75]) k.add(geo.box(0.1, 2.5, 0.1), IRON, { at: v(x, 1.25, z) });
    k.add(geo.box(4.3, 0.16, 2.1), '#2458c9', { at: v(0, 2.62, 0), rough: 0.08, shade: 0.18 });
    k.add(geo.box(3.6, 0.14, 1.4), '#3f7ce6', { at: v(0, 2.76, 0), rough: 0.06, shade: 0.2 });
    for (const x of [-0.65, 0.65]) k.add(geo.box(0.06, 2.3, 0.06), IRON, { at: v(x, 1.3, 0.76) });
    k.add(geo.box(3.8, 0.08, 0.06), IRON, { at: v(0, 0.35, 0.76) });
    k.add(geo.box(1.0, 1.35, 0.06), '#f4f1e6', { at: v(-1.25, 1.55, 0.72), shade: 0 });
    [['#d42a2a', -1.5], ['#1f9e55', -1.25], ['#f08a1d', -1.0]].forEach(([c, x], i) => {
        k.add(geo.box(0.05, 1.05, 0.02), c, { at: v(x, 1.55, 0.68), turn: [0, 0, (i - 1) * 0.18], shade: 0 });
        k.add(geo.box(0.75, 0.045, 0.02), c, { at: v(-1.25, 1.25 + i * 0.3, 0.675), turn: [0, 0, (1 - i) * 0.12], shade: 0 });
    });
    k.add(geo.box(2.6, 0.08, 0.45), '#d3873a', { at: v(-0.4, 0.48, 0.45) });
    k.add(geo.box(2.6, 0.3, 0.06), '#c97b30', { at: v(-0.4, 0.82, 0.68) });
    for (const x of [-1.6, 0.8]) k.add(geo.box(0.08, 0.46, 0.4), IRON, { at: v(x, 0.23, 0.45) });
    const phone = (kit, at) => kit.add(geo.box(0.09, 0.15, 0.02), IRON, { at });
    sitter(k, { ...CHARACTERS[0], helmet: undefined, cap: undefined, top: '#2b4a86', shoe: '#f4f2ec', jeans: '#b59a6c' }, v(-1.0, 0, 0.35), 0.5, phone);
    sitter(k, { ...CHARACTERS[1], helmet: undefined, ears: false, top: '#c9a06a', shoe: '#4a2a20', jeans: '#2e2d44' }, v(0.25, 0, 0.35), 0.5, phone);
    k.rod('#2458c9', 0.06, v(2.6, 0, -0.6), v(2.6, 2.7, -0.6), { sides: 7 });
    k.add(geo.cyl(0.45, 0.45, 0.08, 14), '#f6f6f6', { at: v(2.6, 3.15, -0.6), turn: [Math.PI / 2, 0, 0], shade: 0 });
    k.add(geo.cyl(0.38, 0.38, 0.1, 14), '#1f4fbf', { at: v(2.6, 3.15, -0.6), turn: [Math.PI / 2, 0, 0], shade: 0 });
    k.add(geo.box(0.34, 0.38, 0.14), '#f6f6f6', { at: v(2.6, 3.16, -0.6), shade: 0 });
    k.add(geo.box(0.26, 0.15, 0.16), '#1f4fbf', { at: v(2.6, 3.23, -0.6), shade: 0 });
    return k.build();
}

// Wall faces that look onto a pavement, nearest the start first.
export function frontages(city, map, onRoad, reach = 7) {
    const found = [];
    city.buildings.forEach((b, index) => {
        if (b.b > 3 || b.h < 9) return;
        const ring = pairs(b.p);
        const turn = ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0);
        const sign = turn < 0 ? -1 : 1;
        ring.forEach((a, i) => {
            const c = ring[(i + 1) % ring.length];
            const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (len < 9) return;
            const nx = (sign * (c[1] - a[1])) / len;
            const ny = (-sign * (c[0] - a[0])) / len;
            const x = (a[0] + c[0]) / 2;
            const y = (a[1] + c[1]) / 2;
            const [px, py] = [x + nx * 3, y + ny * 3];
            if (onRoad(px, py, 0.3) || !onRoad(px, py, reach) || collide(map, px, py, 1.5).hit) return;
            found.push({ key: `${index}:${[a, c].map((q) => q.join()).sort().join('|')}`, x, y, nx, ny, turn: Math.atan2(-nx, ny) });
        });
    });
    return found.sort((p, q) => Math.hypot(p.x + 18, p.y + 110) - Math.hypot(q.x + 18, q.y + 110));
}

// Chooses the spots and builds them. Returns the walls whose plain ground floor
// (painted shop and awning) must give way, and where each thing stands.
export function addStreetFronts(scene, city, map, onRoad) {
    const random = rng(555);
    const taken = [];
    const shops = [[], [], []];
    const doors = [];
    const used = new Set();
    const free = (x, y, gap) => taken.every(([a, b]) => Math.hypot(a - x, b - y) > gap);
    for (const f of frontages(city, map, onRoad)) {
        const close = Math.hypot(f.x + 18, f.y + 110) < 140;
        if (!free(f.x, f.y, close ? 16 : 34)) continue;
        const spot = [f.x + f.nx * 0.1, 0, -(f.y + f.ny * 0.1), f.turn];
        if (random() < 0.62) shops[(shops[0].length + shops[1].length + shops[2].length) % 3].push(spot);
        else doors.push(spot);
        used.add(f.key);
        taken.push([f.x, f.y]);
    }
    [bikeShop, pizzaShop, flowerShop].forEach((make, i) => scatter(scene, make(), matte, shops[i], { to: NEAR }));
    board(scene, shops[0], 'HUDSON BIKES', '#2a47b8', 7.6, 0.8, 4.0, -0.53);
    board(scene, shops[1], 'SLICE PIZZA', '#b4231f', 7.6, 0.8, 4.0, -0.53);
    board(scene, shops[2], 'BLOOM', '#a82466', 7.6, 0.8, 4.0, -0.53);
    // Warm light inside the shop windows.
    const glow = new THREE.MeshStandardMaterial({ color: '#c98a4a', emissive: '#ffb861', emissiveIntensity: 0.25, roughness: 1 });
    scatter(scene, new THREE.PlaneGeometry(8, 3.4).rotateY(Math.PI).translate(0, 1.75, -0.02), glow, shops.flat(), { cast: false, to: NEAR });
    scatter(scene, entrance(), matte, doors, { to: NEAR });

    const stops = [];
    const signs = [];
    const avenues = map.segments.filter((s) => s.c > 0 && s.len > 18 && Math.abs(s.dy) > 0.9);
    avenues.sort((p, q) => Math.hypot(p.a[0] + 18, p.a[1] + 80) - Math.hypot(q.a[0] + 18, q.a[1] + 80));
    for (const s of avenues) {
        const side = s.o || 1;
        const off = side * (s.w / 2 + 1.9);
        const t = s.len / 2;
        const x = s.a[0] + s.dx * t + s.dy * off;
        const y = s.a[1] + s.dy * t - s.dx * off;
        if (stops.some(([a, , b]) => Math.hypot(a - x, -b - y) < 260) || !free(x, y, 9)) continue;
        if ([-2.6, 0, 2.6].some((d) => onRoad(x + s.dx * d, y + s.dy * d, 0.5) || collide(map, x + s.dx * d, y + s.dy * d, 1.1).hit)) continue;
        // Open toward the street.
        const turn = Math.atan2(-s.dx, -s.dy) + (side * Math.PI) / 2;
        stops.push([x, 0, -y, turn]);
        taken.push([x, y]);
        const box = [[x - 1.3, y - 1.3], [x + 1.3, y - 1.3], [x + 1.3, y + 1.3], [x - 1.3, y + 1.3]];
        box.forEach((corner, k) => map.walls.add([corner, box[(k + 1) % 4], box], x - 3, y - 3, x + 3, y + 3));
    }
    signs.push(...stops);
    scatter(scene, busShelter(), glossy, stops, { to: NEAR });
    board(scene, signs.map(([x, y, z, turn]) => [x + 2.6 * Math.cos(turn) - 0.6 * Math.sin(turn), y, z - 2.6 * Math.sin(turn) - 0.6 * Math.cos(turn), turn]), 'M1 BUS', '#1f4fbf', 1.0, 0.34, 2.5, -0.08);
    return { used, shops: { bikes: shops[0], pizzaShop: shops[1], flowers: shops[2], doors, busStops: stops } };
}
