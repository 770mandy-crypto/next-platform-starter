// The six riders, and the jointed body that sits or stands on a vehicle.
import * as THREE from 'three';
import { geo, Kit, matte, v } from './lowpoly';

const PANTS = '#24232a';

export const CHARACTERS = [
    { id: 'roi', name: 'רועי', top: '#d5322c', trim: '#f2f2f2', shoe: '#d5322c', helmet: '#8fe01f', lens: '#d9622b', skin: '#d99a70', hair: '#1c1416', style: 'short', bag: 'strap' },
    { id: 'maya', name: 'מאיה', top: '#8e44c9', trim: '#e9ddf5', shoe: '#9a55d6', helmet: '#f25fb0', lens: '#7b3fe4', skin: '#f0bd97', hair: '#231a22', style: 'tail', ears: true },
    { id: 'tomer', name: 'תומר', top: '#12877c', trim: '#f2f2f2', shoe: '#1d9e90', helmet: '#38c9a6', lens: '#2fd0d6', skin: '#8a5238', hair: '#171113', style: 'locks', phones: true },
    { id: 'noa', name: 'נועה', top: '#f5a81c', trim: '#e8ecef', shoe: '#f29416', cap: '#232845', lens: '#e2781e', skin: '#e9b48c', hair: '#1a1417', style: 'tail', bag: 'box' },
    { id: 'adam', name: 'אדם', top: '#eceef2', trim: '#2465e0', shoe: '#2465e0', helmet: '#2a5fd6', crest: '#f4f5f7', lens: '#2c7be5', skin: '#9c6040', hair: '#161012', style: 'short', bag: 'strap' },
    { id: 'lia', name: 'ליה', top: '#242228', trim: '#ee2e87', shoe: '#ee2e87', helmet: '#c9246f', lens: '#b53ad0', skin: '#eeb592', hair: '#201520', style: 'tail', ears: true, streak: '#ee2e87' }
];

export function head(c) {
    const k = new Kit();
    k.add(geo.ico(0.115, 1), c.skin, { size: [0.95, 1.12, 0.98], shade: 0.03 });
    k.add(geo.cone(0.022, 0.05, 4), c.skin, { at: v(0, -0.012, -0.115), turn: [-1.3, 0, 0] });
    k.add(geo.box(0.045, 0.01, 0.01), '#a4433c', { at: v(0, -0.058, -0.102) });
    // Sunglasses
    k.add(geo.box(0.17, 0.008, 0.012), '#141419', { at: v(0, 0.032, -0.115) });
    for (const s of [-1, 1]) {
        k.add(geo.box(0.068, 0.038, 0.012), c.lens, { at: v(s * 0.046, 0.012, -0.115), turn: [0, -s * 0.25, s * 0.06], shade: 0.25 });
        k.add(geo.ico(0.028, 0), c.skin, { at: v(s * 0.108, 0, 0), size: [0.5, 1, 0.8] });
        k.add(geo.torus(0.016, 0.004, 4, 8), '#d9b24a', { at: v(s * 0.115, -0.04, 0), turn: [0, Math.PI / 2, 0] });
    }
    // Hair
    k.add(geo.ico(0.122, 1), c.hair, { at: v(0, 0.035, 0.028), size: [1.03, 0.98, 0.95], rough: 0.028 });
    if (c.style === 'tail') {
        for (let i = 0; i < 5; i += 1) k.add(geo.ico(0.062 - i * 0.008, 0), c.streak && i % 2 ? c.streak : c.hair, { at: v(0, 0.03 - i * 0.06, 0.13 + i * 0.022), size: [1, 1.35, 1], rough: 0.03 });
        for (const s of [-1, 1]) k.add(geo.cone(0.028, 0.11, 4), c.streak ?? c.hair, { at: v(s * 0.1, 0.0, -0.055), turn: [Math.PI, 0, s * 0.15] });
    }
    if (c.style === 'locks') {
        for (let i = 0; i < 14; i += 1) {
            const a = (i / 13) * Math.PI * 1.5 - Math.PI * 0.25;
            k.rod(c.hair, 0.017, v(Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.09), v(Math.cos(a) * 0.15, -0.035 - (i % 3) * 0.02, Math.sin(a) * 0.13), { sides: 4 });
        }
    }
    if (c.cap) {
        k.add(new THREE.SphereGeometry(0.132, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), c.cap, { at: v(0, 0.055, 0.008) });
        k.add(geo.box(0.13, 0.014, 0.11), c.cap, { at: v(0, 0.065, -0.15), turn: [0.18, 0, 0] });
    } else {
        k.add(new THREE.SphereGeometry(0.146, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.46), c.helmet, { at: v(0, 0.045, 0.012), size: [1, 1, 1.08], shade: 0.1 });
        for (const x of [-0.06, 0, 0.06]) k.add(geo.box(0.022, 0.012, 0.11), '#17171c', { at: v(x, 0.19 - Math.abs(x) * 0.35, 0.012), turn: [0, 0, -x * 4] });
        for (const s of [-1, 1]) k.rod('#17171c', 0.007, v(s * 0.11, 0.06, 0.01), v(s * 0.05, -0.11, -0.05), { sides: 4 });
        if (c.ears) {
            for (const s of [-1, 1]) {
                k.add(geo.cone(0.048, 0.095, 4), c.helmet, { at: v(s * 0.085, 0.2, 0.01), turn: [0, 0, -s * 0.35] });
                k.add(geo.cone(0.024, 0.055, 4), '#ffd0e6', { at: v(s * 0.083, 0.19, -0.018), turn: [0, 0, -s * 0.35] });
            }
        }
        if (c.crest) for (let i = 0; i < 6; i += 1) k.add(geo.cone(0.035, 0.12 - Math.abs(i - 2) * 0.012, 4), c.crest, { at: v(0, 0.21 - Math.abs(i - 2.5) * 0.015, -0.1 + i * 0.048), turn: [(i - 2) * 0.22, 0, 0], size: [0.4, 1, 1] });
    }
    return k;
}

// Modelled standing up from the hips: y = 0 at the hips, 0.46 at the shoulders.
function torso(c) {
    const k = new Kit();
    k.add(geo.cyl(0.165, 0.12, 0.42, 8, 3), c.top, { at: v(0, 0.23, 0), size: [1.15, 1, 0.82], rough: 0.022, shade: 0.11 });
    k.add(geo.ico(0.16, 1), c.top, { at: v(0, 0.41, 0), size: [1.3, 0.62, 0.85], rough: 0.02, shade: 0.11 });
    k.add(geo.cyl(0.075, 0.1, 0.07, 8), c.top, { at: v(0, 0.49, 0) });
    k.add(geo.box(0.02, 0.36, 0.02), '#17171c', { at: v(0, 0.25, -0.135) }); // zip
    k.add(geo.cyl(0.13, 0.13, 0.05, 8), '#17171c', { at: v(0, 0.035, 0), size: [1.1, 1, 0.85] }); // belt
    for (const s of [-1, 1]) {
        k.add(geo.box(0.1, 0.025, 0.02), c.trim, { at: v(s * 0.11, 0.31, -0.132), turn: [0, s * 0.3, s * 0.45] });
        k.add(geo.box(0.1, 0.025, 0.02), c.trim, { at: v(s * 0.11, 0.3, 0.132), turn: [0, -s * 0.3, -s * 0.45] });
    }
    if (c.bag === 'box') {
        k.add(geo.box(0.34, 0.36, 0.2), '#f0781d', { at: v(0, 0.27, 0.24), rough: 0.015, shade: 0.1 });
        k.add(geo.box(0.35, 0.035, 0.21), '#2a2a30', { at: v(0, 0.45, 0.24) });
        k.add(geo.box(0.352, 0.035, 0.21), '#e8ecef', { at: v(0, 0.2, 0.24) });
    } else if (c.bag === 'strap') {
        k.rod('#141418', 0.02, v(-0.15, 0.45, -0.09), v(0.13, 0.08, -0.13), { sides: 4 });
        k.add(geo.box(0.22, 0.17, 0.09), '#34343c', { at: v(0.08, 0.12, 0.17), turn: [0, 0, 0.4], rough: 0.015 });
    }
    if (c.phones) {
        k.add(geo.torus(0.105, 0.016, 5, 16), '#1b1b20', { at: v(0, 0.49, 0), turn: [Math.PI / 2, 0, 0] });
        for (const s of [-1, 1]) {
            k.add(geo.cyl(0.055, 0.055, 0.045, 10), '#1b1b20', { at: v(s * 0.105, 0.49, -0.05), turn: [Math.PI / 2, 0, s * 0.5] });
            k.add(geo.cyl(0.034, 0.034, 0.052, 10), '#4fe0c0', { at: v(s * 0.105, 0.49, -0.05), turn: [Math.PI / 2, 0, s * 0.5] });
        }
    }
    return k;
}

function sneaker(c) {
    const k = new Kit();
    k.add(geo.box(0.13, 0.04, 0.27), '#f6f4ee', { at: v(0, -0.03, -0.015), rough: 0.012 });
    k.add(geo.box(0.115, 0.07, 0.23), c.shoe, { at: v(0, 0.02, -0.005), rough: 0.018, shade: 0.1 });
    k.add(geo.cyl(0.058, 0.068, 0.08, 7), c.shoe, { at: v(0, 0.08, 0.055) });
    k.add(geo.box(0.12, 0.05, 0.05), '#19181d', { at: v(0, 0.025, 0.02), turn: [0.5, 0, 0] });
    for (let i = 0; i < 3; i += 1) k.add(geo.box(0.085, 0.012, 0.016), '#ffffff', { at: v(0, 0.062, -0.09 + i * 0.038) });
    return k;
}

// A limb segment one unit long, stretched between two joints every frame.
function segment(parent, colour, fat, thin, band) {
    const k = new Kit();
    k.add(geo.cyl(thin, fat, 1, 7, 4), colour, { rough: 0.018, shade: 0.1 });
    if (band) k.add(geo.cyl(thin * 1.35, thin * 1.4, 0.09, 7), band, { at: v(0, 0.18, 0) });
    const mesh = k.mesh(parent);
    return (from, to) => {
        const dir = to.clone().sub(from);
        mesh.position.copy(from).addScaledVector(dir, 0.5);
        mesh.scale.y = dir.length();
        mesh.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
    };
}

function joint(parent, colour, r) {
    return new Kit().add(geo.ico(r, 0), colour, { rough: 0.012 }).mesh(parent);
}

export function makeRider(c) {
    const group = new THREE.Group();
    const body = torso(c).mesh(group);
    const face = head(c).mesh(group, matte);
    const limbs = [-1, 1].map((side) => ({
        side,
        upper: segment(group, c.top, 0.072, 0.055, c.trim),
        elbow: joint(group, c.top, 0.056),
        fore: segment(group, c.top, 0.056, 0.046),
        hand: joint(group, '#1d1c22', 0.05),
        thigh: segment(group, PANTS, 0.105, 0.075),
        knee: joint(group, PANTS, 0.078),
        shin: segment(group, PANTS, 0.082, 0.062),
        pocket: new Kit().add(geo.box(0.05, 0.13, 0.11), '#2e2d36', { rough: 0.012 }).mesh(group),
        shoe: sneaker(c).mesh(group)
    }));

    // hip and chest set the posture; grip is where the hands go; feet(side) where the soles stand.
    function pose({ hip, chest, grip, feet }) {
        const dir = chest.clone().sub(hip);
        const length = dir.length();
        body.position.copy(hip);
        body.scale.y = length / 0.46;
        body.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
        face.position.copy(chest).addScaledVector(dir, 0.2).add(v(0, 0.02, -0.035));
        for (const l of limbs) {
            const shoulder = chest.clone().add(v(l.side * 0.2, -0.04, 0));
            const hand = typeof grip === 'function' ? grip(l.side) : v(l.side * 0.265, grip.y + 0.02, grip.z);
            const elbow = shoulder.clone().lerp(hand, 0.5).add(v(l.side * 0.07, -0.07, 0.03));
            l.upper(shoulder, elbow);
            l.elbow.position.copy(elbow);
            l.fore(elbow, hand);
            l.hand.position.copy(hand);
            const from = v(l.side * 0.1, hip.y, hip.z);
            const foot = feet(l.side);
            const ankle = foot.clone().add(v(0, 0.12, 0.05));
            const half = from.distanceTo(ankle) / 2;
            const bend = Math.sqrt(Math.max(0, 0.46 * 0.46 - half * half));
            const along = ankle.clone().sub(from).normalize();
            const knee = from.clone().add(ankle).multiplyScalar(0.5).addScaledVector(v(0, -along.z, along.y), bend);
            l.thigh(from, knee);
            l.knee.position.copy(knee);
            l.shin(knee, ankle);
            l.pocket.position.copy(from).lerp(knee, 0.65).x += l.side * 0.085;
            l.shoe.position.copy(foot).y += 0.05;
        }
    }
    return { group, pose };
}
