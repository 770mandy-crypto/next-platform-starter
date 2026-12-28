// Everything that stands on the street, in the faceted style: three kinds of
// tree, lantern posts, benches, planters, and people eating pizza and falafel.
import * as THREE from 'three';
import { CHARACTERS, head } from './characters';
import { geo, glossy, Kit, matte, v } from './lowpoly';
import { rng } from './textures';

const TILE = 220;

// Note that an object is only worth drawing between `from` and `to` metres away.
export function detail(scene, object, centre, radius, { from = 0, to = Infinity }) {
    (scene.userData.details ??= []).push({ object, x: centre.x, z: centre.z, radius, from, to });
}

// One InstancedMesh per 220 m tile, so what is out of sight is skipped.
export function scatter(scene, geometry, material, spots, { cast = true, scale, from, to } = {}) {
    const tiles = new Map();
    spots.forEach((spot, i) => {
        const key = `${Math.floor(spot[0] / TILE)},${Math.floor(spot[2] / TILE)}`;
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push([spot, scale ? scale(i) : 1]);
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (const list of tiles.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, list.length);
        list.forEach(([[x, y, z, turn = 0], s], i) => {
            q.setFromAxisAngle(v(0, 1, 0), turn);
            mesh.setMatrixAt(i, m.compose(v(x, y, z), q, v(s, s, s)));
        });
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
        if (from !== undefined || to !== undefined) detail(scene, mesh, mesh.boundingSphere.center, mesh.boundingSphere.radius, { from, to });
    }
}

function trunk(k, random, height, limbs) {
    k.rod('#8a5527', 0.2, v(0, 0, 0), v(0, height, 0), { sides: 7, end: 0.13, shade: 0.18 });
    for (const [x, y, z] of limbs) k.rod('#7a4a22', 0.085, v(0, height - 0.4 + random() * 0.3, 0), v(x, y, z), { sides: 5, end: 0.03, shade: 0.18 });
}

function grate(k) {
    k.add(geo.box(1.6, 0.05, 1.6), '#3b3840', { at: v(0, 0.025, 0) });
    k.add(geo.cyl(0.52, 0.52, 0.06, 10), '#1f1d22', { at: v(0, 0.03, 0) });
    for (let i = 0; i < 12; i += 1) k.add(geo.box(0.06, 0.065, 0.3), '#1f1d22', { at: v(Math.cos(i * 0.524) * 0.62, 0.03, Math.sin(i * 0.524) * 0.62), turn: [0, Math.PI / 2 - i * 0.524, 0] });
}

// Green plane tree, tall golden ginkgo and red maple.
export function treeShapes() {
    const random = rng(31);
    const green = new Kit();
    const crown = [[0, 4.9, 0, 1.0], [-1.1, 4.3, 0.1, 0.85], [1.1, 4.4, -0.2, 0.85], [0.1, 4.2, 1.0, 0.75], [-0.2, 4.4, -1.0, 0.8], [-0.6, 5.3, 0.3, 0.7], [0.7, 5.2, 0.4, 0.7], [1.5, 3.8, 0.4, 0.5], [-1.5, 3.7, -0.3, 0.5]];
    trunk(green, random, 2.6, crown.slice(1).map(([x, y, z]) => [x * 0.8, y - 0.3, z * 0.8]));
    crown.forEach(([x, y, z, r], i) => green.add(geo.ico(r, 1), ['#7cc62a', '#9bd82f', '#63ad24', '#b4e03a'][i % 4], { at: v(x, y, z), size: [1, 0.78, 1], rough: r * 0.34, shade: 0.12 }));
    grate(green);

    const gold = new Kit();
    trunk(gold, random, 4.6, [[-0.6, 4.0, 0], [0.6, 4.6, 0.1], [0, 5.2, -0.5], [0, 3.4, 0.6]]);
    for (let i = 0; i < 46; i += 1) {
        const t = i / 45;
        const y = 2.3 + t * 4.6;
        const wide = Math.sin(Math.PI * (0.18 + t * 0.77)) * 0.95;
        const a = i * 2.4;
        gold.add(geo.ico(0.3 - t * 0.09, 0), ['#ffd21f', '#ffbe0f', '#ffe24a', '#f5a80c'][i % 4], { at: v(Math.cos(a) * wide * (0.4 + random() * 0.6), y, Math.sin(a) * wide * (0.4 + random() * 0.6)), rough: 0.2, shade: 0.13 });
    }
    grate(gold);

    const maple = new Kit();
    const tips = [...Array(11).keys()].map((i) => [Math.cos(i * 2.4) * (0.5 + (i % 3) * 0.6), 3.5 + (i % 4) * 0.45, Math.sin(i * 2.4) * (0.5 + (i % 3) * 0.6)]);
    trunk(maple, random, 2.4, tips);
    tips.forEach(([x, y, z]) => {
        for (let i = 0; i < 4; i += 1) {
            maple.add(geo.ico(0.38, 0), ['#f2391c', '#ff6417', '#d92416', '#ff8a1f'][(i + Math.floor(y * 3)) % 4], { at: v(x + (random() - 0.5) * 1.2, y + (random() - 0.4) * 0.6, z + (random() - 0.5) * 1.2), size: [1.25, 0.34, 1.25], turn: [random() * 0.7 - 0.35, random() * 3, random() * 0.7 - 0.35], rough: 0.3, shade: 0.14 });
        }
    });
    grate(maple);

    // Round autumn crown in oranges and ambers.
    const amber = new Kit();
    trunk(amber, random, 2.8, crown.slice(1).map(([x, y, z]) => [x * 0.8, y - 0.2, z * 0.8]));
    crown.forEach(([x, y, z, r], i) => amber.add(geo.ico(r * 0.95, 1), ['#ff9a14', '#ffb81f', '#f57a12', '#ffc933'][i % 4], { at: v(x, y + 0.2, z), size: [1, 0.82, 1], rough: r * 0.42, shade: 0.14 }));
    grate(amber);
    return [green.build(), gold.build(), maple.build(), amber.build()];
}

// The same three trees as a handful of facets, for the far end of the street.
export function farTreeShapes() {
    return ['#86c82a', '#ffc517', '#f04a1c', '#ff9d17'].map((colour, kind) =>
        new Kit()
            .add(geo.cyl(0.14, 0.2, 3.4, 4), '#7a4a22', { at: v(0, 1.7, 0) })
            .add(geo.ico(1.5, 0), colour, { at: v(0, 4.4, 0), size: kind === 1 ? [0.7, 1.7, 0.7] : [1.1, 0.8, 1.1], rough: 0.5, shade: 0.12 })
            .build()
    );
}

// Fallen leaves around the foot of a tree.
export function leafLitter() {
    const random = rng(17);
    const k = new Kit();
    for (let i = 0; i < 9; i += 1) {
        const a = random() * Math.PI * 2;
        const r = 0.7 + random() * 1.5;
        k.add(geo.cone(0.13, 0.015, 5), ['#ff9a14', '#ffc517', '#f0551a'][i % 3], { at: v(Math.cos(a) * r, 0.05, Math.sin(a) * r), turn: [0, random() * 3, 0] });
    }
    return k.build();
}

export function lanternPost() {
    const k = new Kit();
    const iron = '#35333c';
    k.add(geo.cyl(0.2, 0.3, 0.5, 8), iron, { at: v(0, 0.25, 0) });
    k.rod(iron, 0.11, v(0, 0.5, 0), v(0, 4.4, 0), { sides: 8, end: 0.07 });
    for (const y of [0.55, 1.5, 4.35]) k.add(geo.cyl(0.15, 0.15, 0.09, 8), iron, { at: v(0, y, 0) });
    k.add(geo.cone(0.38, 0.3, 6), iron, { at: v(0, 5.16, 0) });
    k.add(geo.ico(0.07, 0), iron, { at: v(0, 5.36, 0) });
    k.add(geo.cyl(0.14, 0.09, 0.1, 6), iron, { at: v(0, 4.45, 0) });
    for (let i = 0; i < 6; i += 1) k.rod(iron, 0.015, v(Math.cos(i * 1.047) * 0.17, 4.5, Math.sin(i * 1.047) * 0.17), v(Math.cos(i * 1.047) * 0.27, 5.02, Math.sin(i * 1.047) * 0.27), { sides: 4 });
    return { iron: k.build(), glass: geo.cyl(0.25, 0.16, 0.52, 6).translate(0, 4.76, 0) };
}

export function bench() {
    const k = new Kit();
    for (let i = 0; i < 3; i += 1) {
        k.add(geo.box(1.7, 0.06, 0.13), '#d3873a', { at: v(0, 0.48, -0.15 + i * 0.15), shade: 0.12 });
        k.add(geo.box(1.7, 0.13, 0.05), '#c97b30', { at: v(0, 0.66 + i * 0.16, 0.25 + i * 0.035), turn: [-0.2, 0, 0], shade: 0.12 });
    }
    for (const s of [-0.75, 0.75]) {
        k.rod('#2f2d35', 0.035, v(s, 0, -0.2), v(s, 0.46, -0.16), { sides: 5 });
        k.path('#2f2d35', 0.035, [v(s, 0, 0.3), v(s, 0.46, 0.2), v(s, 1.02, 0.34)], { sides: 5 });
    }
    return k.build();
}

export function planter() {
    const random = rng(61);
    const k = new Kit();
    k.add(geo.cyl(0.55, 0.38, 0.7, 6), '#b9aea6', { at: v(0, 0.35, 0), rough: 0.08, shade: 0.12 });
    for (let i = 0; i < 9; i += 1) k.add(geo.ico(0.22, 0), i % 2 ? '#5fae2c' : '#8fd030', { at: v(random() * 0.7 - 0.35, 0.78 + random() * 0.15, random() * 0.7 - 0.35), rough: 0.14, shade: 0.14 });
    for (let i = 0; i < 6; i += 1) k.add(geo.ico(0.11, 0), ['#f46fae', '#8aa6ff', '#ffd23a'][i % 3], { at: v(random() * 0.7 - 0.35, 0.95 + random() * 0.1, random() * 0.7 - 0.35), rough: 0.06 });
    return k.build();
}

// A seated person, hips at (0, seat, 0), facing -Z.
export function sitter(k, c, at, seat, holds) {
    const p = (x, y, z) => v(at.x + x, at.y + y, at.z + z);
    k.add(geo.cyl(0.18, 0.13, 0.46, 8, 2), c.top, { at: p(0, seat + 0.27, 0.02), size: [1.15, 1, 0.82], rough: 0.035, shade: 0.12 });
    k.add(geo.ico(0.16, 1), c.top, { at: p(0, seat + 0.46, 0.02), size: [1.3, 0.6, 0.85], rough: 0.025, shade: 0.12 });
    for (const part of head(c).parts) {
        const g = part.clone().scale(1.12, 1.12, 1.12).translate(at.x, at.y + seat + 0.72, at.z - 0.02);
        k.parts.push(g);
    }
    for (const s of [-1, 1]) {
        k.rod(c.jeans ?? '#2f4a7d', 0.1, p(s * 0.1, seat + 0.04, 0), p(s * 0.17, seat + 0.1, -0.42), { sides: 7, end: 0.075 });
        k.rod(c.jeans ?? '#2f4a7d', 0.078, p(s * 0.17, seat + 0.1, -0.42), p(s * 0.17, 0.1, -0.55), { sides: 7, end: 0.055 });
        k.add(geo.box(0.11, 0.09, 0.24), c.shoe, { at: p(s * 0.17, 0.05, -0.6), rough: 0.02 });
        const elbow = p(s * 0.25, seat + 0.22, -0.1);
        k.rod(c.top, 0.068, p(s * 0.2, seat + 0.44, 0.02), elbow, { sides: 7, end: 0.052 });
        k.rod(c.skin, 0.042, elbow, p(s * 0.09, seat + 0.36, -0.33), { sides: 6 });
        k.add(geo.ico(0.048, 0), c.skin, { at: p(s * 0.09, seat + 0.36, -0.33) });
    }
    holds(k, p(0.04, seat + 0.4, -0.38));
}

const slice = (k, at) => {
    k.add(geo.cyl(0.14, 0.14, 0.035, 3), '#ffc53d', { at, turn: [0.5, 0.3, 0], shade: 0.08 });
    for (let i = 0; i < 3; i += 1) k.add(geo.ico(0.022, 0), '#d2361f', { at: v(at.x + (i - 1) * 0.04, at.y + 0.025, at.z + (i % 2) * 0.03) });
};
const pita = (k, at) => {
    k.add(geo.cyl(0.095, 0.05, 0.17, 7), '#f1d9a4', { at });
    for (let i = 0; i < 3; i += 1) k.add(geo.ico(0.042, 0), '#9a5a22', { at: v(at.x + (i - 1) * 0.05, at.y + 0.1, at.z), rough: 0.015 });
    k.add(geo.ico(0.05, 0), '#66b52e', { at: v(at.x, at.y + 0.095, at.z + 0.045), rough: 0.03 });
};

// Friends sharing a pizza on the steps of a brownstone.
export function pizzaStoop() {
    const [a, b, c] = [CHARACTERS[0], CHARACTERS[1], CHARACTERS[2]];
    const k = new Kit();
    for (let i = 0; i < 3; i += 1) k.add(geo.box(2.6, 0.22, 0.5), ['#9c5a46', '#8d4f3d', '#7f4636'][i], { at: v(0, 0.11 + i * 0.22, i * 0.45), rough: 0.015 });
    for (const s of [-1.35, 1.35]) {
        k.rod('#27252c', 0.035, v(s, 0, -0.25), v(s, 0.8, -0.25), { sides: 5 });
        k.rod('#27252c', 0.035, v(s, 0.8, -0.25), v(s, 1.45, 0.95), { sides: 5 });
        k.add(geo.ico(0.08, 0), '#27252c', { at: v(s, 0.86, -0.25) });
    }
    sitter(k, { ...a, helmet: undefined, cap: '#5a3a24', top: '#4f6b3a', shoe: '#f4f2ec', jeans: '#34343c', ears: false }, v(-0.75, 0, 0.15), 0.36, slice);
    sitter(k, { ...b, ears: false, helmet: '#4b2e22', top: '#e6d3b0', shoe: '#f4f2ec' }, v(0.1, 0.22, 0.55), 0.36, slice);
    sitter(k, { ...c, phones: false, helmet: '#1d1618', top: '#c22f2a', shoe: '#f4f2ec' }, v(0.85, 0, 0.15), 0.36, slice);
    k.add(geo.box(0.55, 0.05, 0.55), '#d9b98a', { at: v(0.1, 0.26, -0.12) });
    k.add(geo.box(0.55, 0.5, 0.025), '#cfae7e', { at: v(0.1, 0.5, 0.17), turn: [0.25, 0, 0] });
    for (const x of [-0.05, 0.22]) slice(k, v(x, 0.3, -0.12));
    return k.build();
}

// A falafel cart under a yellow umbrella, and a red café table.
export function falafelCorner() {
    const k = new Kit();
    k.add(geo.box(1.7, 0.85, 0.85), '#c3cad3', { at: v(1.7, 0.85, 0.6), shade: 0.22 });
    k.add(geo.box(1.8, 0.07, 0.95), '#e8ecf0', { at: v(1.7, 1.31, 0.6) });
    for (const x of [1.15, 2.25]) k.add(geo.cyl(0.26, 0.26, 0.1, 10), '#1d1c21', { at: v(x, 0.27, 0.12), turn: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 14; i += 1) k.add(geo.ico(0.075, 0), ['#62b52d', '#e2421f', '#a7358f', '#e8a22a'][i % 4], { at: v(1.0 + (i % 7) * 0.22, 1.39, 0.33 + Math.floor(i / 7) * 0.17), rough: 0.04 });
    k.rod('#8b9099', 0.03, v(2.3, 1.3, 0.9), v(2.0, 2.55, 0.7), { sides: 5 });
    k.add(geo.cone(1.35, 0.55, 8), '#ffc31a', { at: v(2.0, 2.7, 0.7), shade: 0.14 });
    const vendor = { ...CHARACTERS[4], helmet: undefined, crest: undefined, cap: '#3b3b44', top: '#3a3a44', skin: '#c98a60' };
    k.add(geo.cyl(0.21, 0.16, 0.6, 8), vendor.top, { at: v(1.75, 1.45, 1.2), size: [1.15, 1, 0.8], rough: 0.035 });
    k.add(geo.box(0.3, 0.45, 0.02), '#f7f7f4', { at: v(1.75, 1.38, 1.03) });
    for (const part of head(vendor).parts) k.parts.push(part.clone().scale(1.12, 1.12, 1.12).translate(1.75, 2.02, 1.2));
    k.add(geo.cyl(0.55, 0.55, 0.05, 12), '#d8342a', { at: v(-0.4, 0.76, 0) });
    k.rod('#a82820', 0.045, v(-0.4, 0, 0), v(-0.4, 0.75, 0), { sides: 6 });
    for (const x of [-0.55, -0.22]) {
        k.add(geo.cyl(0.055, 0.042, 0.16, 8), '#cfeefa', { at: v(x, 0.87, -0.1) });
        k.rod('#f2f2f2', 0.008, v(x, 0.9, -0.1), v(x + 0.04, 1.06, -0.12), { sides: 4 });
    }
    for (const [side, c] of [[-1, { ...CHARACTERS[5], ears: false, helmet: '#5a3520', hair: '#5a3520', streak: undefined, top: '#e0a21a', shoe: '#6b3f28' }], [1, { ...CHARACTERS[4], helmet: '#9a9a9e', hair: '#77767c', crest: undefined, top: '#2b3563', shoe: '#2c2a2e', jeans: '#8a7760' }]]) {
        // Turned to face each other across the table.
        const seated = new Kit();
        sitter(seated, c, v(0, 0, 0), 0.5, pita);
        const turn = new THREE.Matrix4().makeRotationY((side * Math.PI) / 2).setPosition(-0.4 + side * 0.85, 0, 0);
        for (const g of seated.parts) k.parts.push(g.applyMatrix4(turn));
        const x = -0.4 + side * 0.88;
        k.add(geo.box(0.42, 0.05, 0.42), '#d8342a', { at: v(x, 0.47, 0) });
        k.add(geo.box(0.05, 0.45, 0.42), '#d8342a', { at: v(x + side * 0.22, 0.75, 0) });
        for (const z of [-0.18, 0.18]) k.rod('#a82820', 0.025, v(x, 0, z), v(x, 0.47, z), { sides: 4 });
    }
    return k.build();
}

