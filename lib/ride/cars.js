// Faceted New York traffic: checker-striped taxis, sedans, a delivery van and a bus.
import * as THREE from 'three';
import { geo, glossy, Kit, v } from './lowpoly';

const TYRE = '#1b1a1e';
const HUB = '#c9ced6';
const DARK = '#232228';

// Narrow the top of a box, for bonnets and cabins.
function taper(w, h, d, sx, sz, shift = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 2, 1, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * sx, p.getY(i), p.getZ(i) * sz + shift);
    return g;
}

function wheels(k, z, half, r) {
    for (const x of [-half, half]) {
        for (const at of [-z, z]) {
            k.add(geo.cyl(r, r, 0.28, 11), TYRE, { at: v(x, r, at), turn: [0, 0, Math.PI / 2] });
            k.add(geo.cyl(r * 0.6, r * 0.6, 0.3, 7), HUB, { at: v(x, r, at), turn: [0, 0, Math.PI / 2], shade: 0.2 });
        }
    }
}

function driver(k, x, y, z) {
    k.add(geo.cyl(0.2, 0.16, 0.42, 7), '#3a4a6b', { at: v(x, y, z), size: [1.1, 1, 0.8] });
    k.add(geo.ico(0.15, 1), '#d99a70', { at: v(x, y + 0.36, z) });
    k.add(geo.ico(0.16, 0), '#2a1d18', { at: v(x, y + 0.45, z + 0.03), size: [1, 0.7, 1] });
    k.add(geo.torus(0.14, 0.022, 4, 10), DARK, { at: v(x, y - 0.02, z - 0.38), turn: [-0.5, 0, 0] });
}

function lamps(z0, z1, y, half) {
    const front = new Kit();
    const back = new Kit();
    for (const x of [-half, half]) {
        front.add(geo.box(0.42, 0.13, 0.05), '#ffffff', { at: v(x, y, z0) });
        back.add(geo.box(0.36, 0.15, 0.05), '#ffffff', { at: v(x, y + 0.03, z1) });
    }
    return [front.build(), back.build()];
}

// Cars face -Z.
function sedan(paint, taxi = false) {
    const body = new Kit();
    const glass = new Kit();
    body.add(taper(1.92, 0.56, 4.5, 0.93, 0.97), paint, { at: v(0, 0.68, 0), rough: 0.05, shade: 0.09 });
    body.add(taper(1.78, 0.14, 1.35, 0.8, 0.85), paint, { at: v(0, 1.02, -1.45), shade: 0.1 });
    body.add(geo.box(1.96, 0.2, 4.3), DARK, { at: v(0, 0.42, 0) });
    body.add(geo.box(1.05, 0.24, 0.08), DARK, { at: v(0, 0.62, -2.25) });
    body.add(taper(1.6, 0.09, 1.5, 0.96, 0.95), paint, { at: v(0, 1.68, 0.4), shade: 0.1 });
    for (const s of [-1, 1]) {
        body.rod(paint, 0.045, v(s * 0.86, 0.98, -0.85), v(s * 0.72, 1.66, -0.35), { sides: 4 });
        body.rod(paint, 0.055, v(s * 0.88, 0.98, 0.45), v(s * 0.76, 1.66, 0.45), { sides: 4 });
        body.rod(paint, 0.06, v(s * 0.86, 0.98, 1.65), v(s * 0.73, 1.66, 1.12), { sides: 4 });
        body.add(geo.box(0.2, 0.14, 0.24), paint, { at: v(s * 1.04, 1.1, -0.72) });
        if (taxi) for (let i = 0; i < 12; i += 1) body.add(geo.box(0.02, 0.09, 0.14), DARK, { at: v(s * 0.955, 0.83 - (i % 2) * 0.09, -0.75 + i * 0.14), shade: 0 });
    }
    glass.add(taper(1.72, 0.62, 2.45, 0.83, 0.66, 0.13), '#3b5570', { at: v(0, 1.33, 0.28), shade: 0.2 });
    if (taxi) {
        body.add(geo.box(0.66, 0.2, 0.3), '#ffd21f', { at: v(0, 1.83, 0.35) });
        body.add(geo.box(0.44, 0.11, 0.32), DARK, { at: v(0, 1.83, 0.35) });
    }
    body.add(geo.box(1.4, 0.12, 0.55), DARK, { at: v(0, 0.98, -0.55) }); // dashboard
    driver(body, -0.4, 1.12, 0.05);
    wheels(body, 1.45, 0.9, 0.38);
    return { body, glass, length: 4.5, lights: lamps(-2.27, 2.27, 0.8, 0.62) };
}

function van(paint) {
    const body = new Kit();
    const glass = new Kit();
    body.add(geo.box(2.05, 1.75, 3.5), paint, { at: v(0, 1.42, 0.85), rough: 0.05, shade: 0.09 });
    body.add(taper(2.02, 0.75, 1.7, 0.96, 0.96), paint, { at: v(0, 0.9, -1.75), shade: 0.1 });
    body.add(taper(1.96, 0.14, 1.0, 0.92, 0.9), paint, { at: v(0, 2.24, -1.15) });
    body.add(geo.box(2.1, 0.24, 5.1), DARK, { at: v(0, 0.46, 0) });
    body.add(geo.box(1.1, 0.26, 0.08), DARK, { at: v(0, 0.8, -2.62) });
    for (const s of [-1, 1]) {
        body.rod(paint, 0.06, v(s * 0.94, 1.27, -2.05), v(s * 0.9, 2.2, -1.55), { sides: 4 });
        body.add(geo.box(0.24, 0.3, 0.14), DARK, { at: v(s * 1.14, 1.55, -1.75) });
    }
    glass.add(taper(1.9, 0.92, 1.15, 0.94, 0.55, 0.2), '#3b5570', { at: v(0, 1.72, -1.5), shade: 0.2 });
    driver(body, -0.45, 1.55, -1.25);
    wheels(body, 1.7, 0.96, 0.42);
    return { body, glass, length: 5.2, lights: lamps(-2.62, 2.62, 0.95, 0.72) };
}

function bus() {
    const body = new Kit();
    const glass = new Kit();
    body.add(geo.box(2.5, 1.05, 10.6), '#f4f5f7', { at: v(0, 0.98, 0), rough: 0.04 });
    body.add(geo.box(2.53, 0.24, 10.62), '#1f63d6', { at: v(0, 1.3, 0) });
    body.add(taper(2.5, 0.55, 10.6, 0.94, 0.98), '#f4f5f7', { at: v(0, 2.92, 0) });
    body.add(geo.box(2.56, 0.22, 10.66), DARK, { at: v(0, 0.48, 0) });
    for (let z = -4.6; z <= 4.7; z += 1.32) for (const s of [-1, 1]) body.add(geo.box(0.08, 1.15, 0.12), '#f4f5f7', { at: v(s * 1.22, 2.08, z) });
    body.add(geo.box(2.3, 0.34, 0.08), DARK, { at: v(0, 2.92, -5.32) });
    body.add(geo.box(1.5, 0.18, 0.1), '#ffb020', { at: v(0, 2.92, -5.34), shade: 0.3 });
    body.add(geo.box(1.3, 0.3, 4), '#c9ced6', { at: v(0, 3.34, 1) });
    glass.add(geo.box(2.42, 1.16, 10.5), '#33506e', { at: v(0, 2.08, 0), shade: 0.15 });
    driver(body, -0.7, 1.7, -4.7);
    wheels(body, 3.6, 1.16, 0.5);
    return { body, glass, length: 10.8, lights: lamps(-5.33, 5.33, 0.95, 0.85) };
}

export const CAR_TYPES = [
    { model: 'taxi', make: () => sedan('#ffb80f', true), share: 0.42 },
    { model: 'red', make: () => sedan('#e02a26'), share: 0.14 },
    { model: 'white', make: () => sedan('#eef0f2'), share: 0.14 },
    { model: 'blue', make: () => sedan('#2a57a8'), share: 0.11 },
    { model: 'van', make: () => van('#2cc4bd'), share: 0.11 },
    { make: bus, share: 0.08, avenues: true }
];

// One set of instanced meshes per type; counts[i] is how many of type i exist.
export function carMeshes(scene, counts, glowing, models = {}) {
    const pane = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.55, depthWrite: false });
    const head = new THREE.MeshStandardMaterial({ color: '#f4f1de', emissive: '#fff2c2', emissiveIntensity: 0.4 });
    const tail = new THREE.MeshStandardMaterial({ color: '#c4241a', emissive: '#ff2a1a', emissiveIntensity: 0.4 });
    glowing.push([head, 3, 0.4], [tail, 2, 0.4]);
    return CAR_TYPES.map((type, i) => {
        const car = type.make();
        const built = models[`${type.model}_body`];
        const meshes = [
            [built ?? car.body.build(), glossy],
            [built ? models[`${type.model}_glass`] : car.glass.build(), pane],
            [built ? models[`${type.model}_head`] : car.lights[0], head],
            [built ? models[`${type.model}_tail`] : car.lights[1], tail]
        ].map(([geometry, material]) => {
            const mesh = new THREE.InstancedMesh(geometry, material, counts[i]);
            mesh.castShadow = material === glossy;
            mesh.frustumCulled = false;
            scene.add(mesh);
            return mesh;
        });
        return { meshes, length: car.length };
    });
}
