// Five rides, each built from faceted shapes: a flower-basket city bike, a BMX
// and three kick scooters. Each faces -Z with its contact patches on y = 0.
import * as THREE from 'three';
import { CHARACTERS, makeRider } from './characters';
import { geo, glossy, Kit, matte, v } from './lowpoly';

const DARK = '#232328';
const STEEL = '#c9ced6';
const Y = Math.PI / 2;

// A wheel in its own group so it can spin. The axle runs along X.
function wheel({ radius, tyre, spokes, rim = STEEL, wall, knobs = 0, mag }) {
    const holder = new THREE.Group();
    const k = new Kit();
    const turn = [0, Y, 0];
    k.add(geo.torus(radius, tyre, 6, 28), '#1d1c20', { turn, rough: tyre * 0.25, shade: 0.12 });
    for (let i = 0; i < knobs; i += 1) {
        const a = (i / knobs) * Math.PI * 2;
        k.add(geo.box(tyre * 1.7, tyre * 0.55, tyre * 0.9), '#27262b', { at: v(0, Math.cos(a) * (radius + tyre * 0.9), Math.sin(a) * (radius + tyre * 0.9)), turn: [a, 0, 0] });
    }
    if (wall) k.add(geo.torus(radius - tyre * 0.75, tyre * 0.62, 5, 28), wall, { turn, shade: 0.02 });
    k.add(geo.torus(radius - tyre * 1.4, tyre * 0.35, 4, 28), rim, { turn });
    k.add(geo.cyl(tyre * 1.1, tyre * 1.1, 0.13, 8), rim, { turn: [0, 0, Y] });
    const length = radius - tyre * 1.4;
    for (let i = 0; i < spokes; i += 1) {
        const a = (i / spokes) * Math.PI * 2;
        const x = i % 2 ? 0.025 : -0.025;
        k.rod(rim, mag ? tyre * 0.35 : 0.0035, v(mag ? 0 : x, 0, 0), v(0, Math.cos(a) * length, Math.sin(a) * length), { sides: 4 });
    }
    const spin = k.mesh(holder, glossy);
    return { holder, spin };
}

// A mudguard hugging the top of a wheel.
function fender(kit, colour, radius, from, to, at) {
    const points = [...Array(9).keys()].map((i) => {
        const a = from + ((to - from) * i) / 8;
        return v(at.x, at.y + Math.sin(a) * radius, at.z - Math.cos(a) * radius);
    });
    for (let i = 1; i < points.length; i += 1) {
        const mid = points[i - 1].clone().add(points[i]).multiplyScalar(0.5);
        const d = points[i].clone().sub(points[i - 1]);
        kit.add(geo.box(0.095, 0.022, d.length() * 1.12), colour, { at: mid, turn: [-Math.atan2(d.y, d.z), 0, 0] });
    }
}

// Forearms and gloved hands seen from the rider's own eyes.
function ownArms(c, y, z) {
    const k = new Kit();
    for (const s of [-1, 1]) {
        k.add(geo.ico(0.046, 1), DARK, { at: v(s * 0.265, y + 0.02, z + 0.012), size: [1.15, 0.85, 1.1], rough: 0.008 });
        for (let i = 0; i < 4; i += 1) k.add(geo.torus(0.031, 0.011, 4, 7, Math.PI * 1.25), DARK, { at: v(s * (0.228 + i * 0.024), y, z), turn: [0, Y, 0] });
        k.add(geo.ico(0.03, 0), c.skin, { at: v(s * 0.275, y + 0.045, z + 0.06) });
        k.rod(c.top, 0.042, v(s * 0.275, y + 0.035, z + 0.08), v(s * 0.29, y + 0.11, z + 0.43), { sides: 7, end: 0.06, shade: 0.12 });
        k.rod(c.trim, 0.053, v(s * 0.279, y + 0.053, z + 0.17), v(s * 0.282, y + 0.066, z + 0.23), { sides: 7 });
    }
    const group = new THREE.Group();
    k.mesh(group);
    return group;
}

// The bike computer / scooter dash, redrawn only when the reading changes.
function makeScreen(parent, x, y, z) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    new Kit().add(geo.box(0.13, 0.028, 0.095), DARK, { at: v(x, y, z) }).mesh(parent);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.075), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    face.position.set(x, y + 0.022, z + 0.003);
    parent.add(face);
    face.rotation.x = -Math.PI / 2 + 0.3;
    let shown = '';
    return (kmh, clock) => {
        const key = `${kmh}|${clock}`;
        if (key === shown) return;
        shown = key;
        g.fillStyle = '#08140f';
        g.fillRect(0, 0, 192, 128);
        g.strokeStyle = '#1f6f50';
        g.lineWidth = 6;
        g.strokeRect(3, 3, 186, 122);
        g.fillStyle = '#9dffd0';
        g.textAlign = 'center';
        g.font = 'bold 70px Arial';
        g.fillText(String(kmh), 96, 80);
        g.font = '20px Arial';
        g.fillText('km/h', 96, 108);
        g.fillText(clock, 96, 26);
        map.needsUpdate = true;
    };
}

function bell(k, x, y, z) {
    k.add(new THREE.SphereGeometry(0.034, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#e3b23c', { at: v(x, y, z) });
    k.add(geo.ico(0.008, 0), STEEL, { at: v(x, y + 0.038, z) });
}

function grips(k, colour, y, z) {
    for (const s of [-1, 1]) {
        k.rod(colour, 0.026, v(s * 0.205, y, z), v(s * 0.325, y, z), { sides: 7, shade: 0.16 });
        k.add(geo.cyl(0.031, 0.031, 0.018, 7), DARK, { at: v(s * 0.333, y, z), turn: [0, 0, Y] });
        k.path(DARK, 0.007, [v(s * 0.19, y - 0.005, z - 0.015), v(s * 0.22, y - 0.02, z - 0.062), v(s * 0.3, y - 0.018, z - 0.045)], { sides: 4 });
    }
}

// Cranks and pedals that turn under the rider's feet.
function drivetrain(lean, bb, axleZ, axleY, colour) {
    const k = new Kit();
    k.add(geo.torus(0.095, 0.012, 4, 18), colour, { at: v(0.06, bb.y, bb.z), turn: [0, Y, 0] });
    for (let i = 0; i < 16; i += 1) k.add(geo.box(0.012, 0.02, 0.02), colour, { at: v(0.06, bb.y + Math.cos(i * 0.393) * 0.108, bb.z + Math.sin(i * 0.393) * 0.108), turn: [i * 0.393, 0, 0] });
    for (let i = 0; i < 5; i += 1) k.rod(colour, 0.008, v(0.06, bb.y, bb.z), v(0.06, bb.y + Math.cos(i * 1.257) * 0.09, bb.z + Math.sin(i * 1.257) * 0.09), { sides: 4 });
    k.add(geo.torus(0.04, 0.01, 4, 10), colour, { at: v(0.06, axleY, axleZ), turn: [0, Y, 0] });
    for (const s of [1, -1]) for (let t = 0; t < 1; t += 0.055) k.add(geo.box(0.014, 0.013, 0.022), STEEL, { at: v(0.06, bb.y + s * (0.102 - 0.062 * t), bb.z + (axleZ - bb.z) * t) });
    k.mesh(lean, glossy);
    const cranks = [-1, 1].map((side) => {
        const arm = new Kit().add(geo.cyl(0.015, 0.015, 1, 5), STEEL).mesh(lean, glossy);
        const pedal = new Kit().add(geo.box(0.1, 0.028, 0.08), DARK).add(geo.box(0.085, 0.032, 0.02), '#e08a2e').mesh(lean);
        return { side, arm, pedal };
    });
    return (angle) => {
        const feet = {};
        for (const c of cranks) {
            const a = angle + (c.side > 0 ? Math.PI : 0);
            const from = v(c.side * 0.075, bb.y, bb.z);
            const to = v(c.side * 0.075, bb.y + Math.sin(a) * 0.16, bb.z - Math.cos(a) * 0.16);
            const d = to.clone().sub(from);
            c.arm.position.copy(from).addScaledVector(d, 0.5);
            c.arm.scale.y = d.length();
            c.arm.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
            c.pedal.position.copy(to).x = c.side * 0.135;
            feet[c.side] = v(c.side * 0.135, to.y, to.z);
        }
        return feet;
    };
}

// Heading → wheelie pivot at the rear contact → lean, plus a steering fork.
function chassis(scene, rearZ, steerZ) {
    const root = new THREE.Group();
    const pitch = new THREE.Group();
    const lean = new THREE.Group();
    const steer = new THREE.Group();
    pitch.position.z = rearZ;
    lean.position.z = -rearZ;
    steer.position.z = steerZ;
    lean.add(steer);
    root.add(pitch);
    pitch.add(lean);
    scene.add(root);
    const place = (state) => {
        root.position.set(state.x, 0.04, -state.y);
        root.rotation.y = -state.heading;
        // Going over backwards, the ride keeps tipping and then drops on its side.
        const fall = state.crash ? Math.min(1, state.crash.t / 0.7) : 0;
        const standing = state.crash && state.crash.t > 1.9 ? Math.min(1, (state.crash.t - 1.9) / 0.7) : 0;
        const down = fall * (1 - standing);
        pitch.rotation.x = state.crash ? state.crash.angle * (1 - fall) : state.wheelie;
        lean.rotation.z = -state.lean - down * 1.35;
        steer.rotation.y = -state.steer * 0.35;
    };
    return { root, lean, steer, place };
}

function bicycle(scene, spec) {
    const { root, lean, steer, place } = chassis(scene, 0.55, -0.45);
    const R = spec.radius;
    const axleY = R + spec.tyre;
    const rear = wheel(spec);
    rear.holder.position.set(0, axleY, 0.55);
    lean.add(rear.holder);
    const front = wheel(spec);
    front.holder.position.set(0, axleY, -0.13);
    steer.add(front.holder);

    const frame = new Kit();
    const fork = new Kit();
    const P = spec.paint;
    const bb = v(0, 0.33, 0.1);
    const axle = v(0, axleY, 0.55);
    const headTop = v(0, spec.head, -0.42);
    const headLow = v(0, spec.head - 0.2, -0.47);
    const seat = v(0, spec.seat, 0.25);
    frame.rod(P, 0.032, bb, seat);
    frame.rod(P, 0.036, headTop, headLow);
    if (spec.step) {
        // The low, swooping frame of a town bike.
        frame.path(P, 0.026, [headTop, v(0, 0.62, -0.28), v(0, 0.43, -0.1), v(0, 0.38, 0.12)]);
        frame.path(P, 0.024, [headLow, v(0, 0.48, -0.32), v(0, 0.33, -0.1), bb]);
        frame.add(geo.box(0.035, 0.13, 0.5), P, { at: v(0.075, 0.37, 0.32), rough: 0.012 }); // chain guard
        frame.add(geo.cyl(0.125, 0.125, 0.035, 9), P, { at: v(0.075, 0.34, 0.1), turn: [0, 0, Y] });
    } else {
        frame.rod(P, 0.034, bb, headLow);
        frame.rod(P, 0.03, seat.clone().setY(spec.seat - 0.06), headTop);
    }
    for (const s of [-1, 1]) {
        const end = axle.clone().setX(s * 0.065);
        frame.rod(P, 0.017, bb.clone().setX(s * 0.04), end);
        frame.rod(P, 0.015, seat.clone().setX(s * 0.025).setY(spec.seat - 0.1), end);
        fork.rod(P, 0.02, headLow.clone().add(v(s * 0.03, 0, 0.45)), v(s * 0.062, axleY, -0.13));
    }
    frame.rod(STEEL, 0.018, seat, v(0, spec.saddle - 0.02, 0.29));
    frame.add(geo.ico(0.06, 1), spec.leather, { at: v(0, spec.saddle, 0.29), size: [1.35, 0.55, 2.2], rough: 0.012 });
    frame.add(geo.box(0.07, 0.04, 0.03), '#d42a1e', { at: v(0, axleY + R + 0.02, 0.9) });
    fork.rod(STEEL, 0.022, headTop.clone().add(v(0, 0, 0.45)), v(0, 0.99, 0.035));

    // Handlebar: swept back on the town bike, a tall BMX bend otherwise.
    const barY = 1.1;
    const bend = spec.step ? [v(-0.27, barY, 0.075), v(-0.2, barY - 0.005, 0.02), v(0, 1.0, 0.035), v(0.2, barY - 0.005, 0.02), v(0.27, barY, 0.075)] : [v(-0.27, barY, 0.075), v(-0.17, barY, 0.06), v(-0.1, 0.97, 0.035), v(0.1, 0.97, 0.035), v(0.17, barY, 0.06), v(0.27, barY, 0.075)];
    fork.path(spec.bar, 0.017, bend);
    if (!spec.step) fork.rod(spec.bar, 0.012, v(-0.13, 1.045, 0.047), v(0.13, 1.045, 0.047));
    grips(fork, spec.grip, barY, 0.075);
    bell(fork, -0.14, barY, 0.05);

    if (spec.step) {
        fender(frame, P, R + 0.07, 0.5, 2.9, v(0, axleY, 0.55));
        fender(fork, P, R + 0.07, 0.6, 2.3, v(0, axleY, -0.13));
        for (const s of [-1, 1]) {
            frame.rod(P, 0.012, v(s * 0.06, axleY, 0.55), v(s * 0.075, 0.78, 0.72), { sides: 4 });
            frame.rod(P, 0.012, v(s * 0.075, 0.78, 0.42), v(s * 0.075, 0.78, 0.8), { sides: 4 });
        }
        // Wicker basket full of flowers.
        for (let i = 0; i < 4; i += 1) {
            const y = 0.82 + i * 0.045;
            const w = 0.14 + i * 0.015;
            fork.path(i % 2 ? '#c8812f' : '#a9661f', 0.022, [v(-w, y, -0.3), v(w, y, -0.3), v(w, y, -0.06), v(-w, y, -0.06), v(-w, y, -0.3)], { sides: 4 });
        }
        fork.add(geo.box(0.28, 0.02, 0.22), '#8c5418', { at: v(0, 0.81, -0.18) });
        const blooms = ['#f0569a', '#ffc21f', '#f6f1e4', '#f2762a', '#8d6bd8', '#ee3f6f'];
        for (let i = 0; i < 14; i += 1) {
            const at = v(((i * 0.618) % 1) * 0.3 - 0.15, 0.985 + ((i * 0.37) % 1) * 0.06, -0.28 + ((i * 0.43) % 1) * 0.2);
            fork.add(geo.ico(0.038 + (i % 3) * 0.008, 0), blooms[i % blooms.length], { at, rough: 0.02, shade: 0.14 });
            fork.add(geo.ico(0.032, 0), '#3f8f2f', { at: at.clone().add(v(0.02, -0.035, 0.01)), size: [1.4, 0.6, 1.4], rough: 0.02 });
        }
    } else {
        for (const s of [-1, 1]) {
            frame.rod(DARK, 0.034, v(s * 0.07, axleY, 0.55), v(s * 0.17, axleY, 0.55), { sides: 8, shade: 0.2 }); // pegs
            fork.rod(DARK, 0.034, v(s * 0.07, axleY, -0.13), v(s * 0.17, axleY, -0.13), { sides: 8, shade: 0.2 });
        }
        fork.add(geo.box(0.1, 0.07, 0.06), DARK, { at: v(0, 0.975, 0.035) });
    }
    frame.mesh(lean, glossy);
    fork.mesh(steer, glossy);
    const pedal = drivetrain(lean, bb, 0.55, axleY, spec.step ? STEEL : DARK);
    const screen = makeScreen(steer, 0, 1.075, 0.0);
    const eye = { back: 0.32, height: 1.66 };

    const sit = (person, state) => {
        const feet = pedal(state.pedal);
        person.pose({ hip: v(0, spec.saddle + 0.08, 0.28), chest: v(0, 1.46, 0.0), grip: v(0, barY - 0.005, -0.37), feet: (s) => feet[s] });
    };
    const animate = (state) => {
        place(state);
        front.spin.rotation.x = rear.spin.rotation.x = -state.distance / R;
    };
    return { root, lean, animate, sit, screen, eye, grip: { y: barY, z: -0.375 } };
}

function scooter(scene, spec) {
    const { root, lean, steer, place } = chassis(scene, 0.46, -0.42);
    const R = spec.radius;
    const axleY = R + spec.tyre;
    const rear = wheel(spec);
    rear.holder.position.set(0, axleY, 0.46);
    lean.add(rear.holder);
    const front = wheel(spec);
    front.holder.position.set(0, axleY, -0.11);
    steer.add(front.holder);

    const frame = new Kit();
    const fork = new Kit();
    const P = spec.paint;
    const deck = spec.deck;
    frame.add(geo.box(spec.wide, 0.065, 0.66), P, { at: v(0, deck, 0.02), rough: 0.012, shade: 0.09 });
    frame.add(geo.box(spec.wide - 0.035, 0.016, 0.6), '#2b2a31', { at: v(0, deck + 0.037, 0.02), shade: 0.25 });
    frame.path(P, 0.04, [v(0, deck, -0.3), v(0, deck + 0.11, -0.44), v(0, axleY + R + 0.11, -0.46)]);
    for (const s of [-1, 1]) frame.rod(spec.fork, 0.02, v(s * 0.07, deck, 0.34), v(s * 0.07, axleY, 0.46));
    fender(frame, spec.guard, R + spec.tyre + 0.035, 0.6, 2.6, v(0, axleY, 0.46));
    frame.add(geo.box(0.08, 0.035, 0.03), '#e8291c', { at: v(0, axleY + R + spec.tyre + 0.05, 0.56) });

    for (const s of [-1, 1]) fork.rod(spec.fork, 0.022, v(s * 0.07, axleY, -0.11), v(s * 0.055, axleY + R + 0.2, -0.05));
    fork.add(geo.box(0.17, 0.07, 0.09), spec.fork, { at: v(0, axleY + R + 0.21, -0.045) });
    fork.rod(P, 0.034, v(0, axleY + R + 0.22, -0.045), v(0, 1.08, 0.035), { sides: 8 });
    fork.add(geo.box(0.085, 0.085, 0.085), DARK, { at: v(0, axleY + R + 0.3, -0.03) });
    if (spec.stripes) for (const y of [0.78, 0.85]) fork.add(geo.cyl(0.037, 0.037, 0.03, 8), '#f7f7f7', { at: v(0, y, 0) });
    fork.rod(DARK, 0.02, v(-0.3, 1.1, 0.04), v(0.3, 1.1, 0.04), { sides: 7 });
    if (spec.braces) for (const s of [-1, 1]) fork.rod(DARK, 0.014, v(0, 0.99, 0.022), v(s * 0.13, 1.1, 0.04), { sides: 4 });
    grips(fork, spec.grip, 1.1, 0.04);
    bell(fork, -0.14, 1.12, 0.04);
    if (spec.springs) {
        for (const s of [-1, 1]) for (let i = 0; i < 5; i += 1) fork.add(geo.torus(0.034, 0.01, 4, 10), P, { at: v(s * 0.066, axleY + R + 0.02 + i * 0.028, -0.085), turn: [Y, 0, 0] });
        fork.add(geo.box(0.14, 0.09, 0.08), DARK, { at: v(0, 0.66, -0.085), rough: 0.015 });
        fork.add(geo.ico(0.038, 0), '#fff6cf', { at: v(0, 0.66, -0.13), size: [1.1, 0.9, 0.5] });
        fork.path(DARK, 0.008, [v(-0.1, 1.09, 0.03), v(-0.06, 0.9, -0.07), v(-0.07, 0.55, -0.11), v(-0.075, axleY, -0.11)], { sides: 4 });
        for (const z of [0.46, -0.11]) (z > 0 ? frame : fork).add(geo.torus(0.07, 0.009, 4, 14), STEEL, { at: v(0.082, axleY, z), turn: [0, Y, 0] });
    }
    frame.mesh(lean, glossy);
    fork.mesh(steer, glossy);
    const screen = makeScreen(steer, 0, 1.115, 0.03);

    const sit = (person) => {
        person.pose({ hip: v(0, deck + 0.93, 0.12), chest: v(0, deck + 1.36, 0.0), grip: v(0, 1.095, -0.38), feet: (s) => v(s * 0.07, deck + 0.04, s < 0 ? -0.1 : 0.22) });
    };
    const animate = (state) => {
        place(state);
        front.spin.rotation.x = rear.spin.rotation.x = -state.distance / (R + spec.tyre);
    };
    return { root, lean, animate, sit, screen, eye: { back: 0.32, height: 1.58 + deck }, grip: { y: 1.1, z: -0.38 } };
}

const SPECS = {
    city: [bicycle, { paint: '#2fc4ae', radius: 0.33, tyre: 0.03, wall: '#f1dfb4', spokes: 24, step: true, head: 0.93, seat: 0.8, saddle: 0.95, leather: '#8a4a22', bar: STEEL, grip: '#8a4a22' }],
    bmx: [bicycle, { paint: '#f0421c', radius: 0.27, tyre: 0.058, spokes: 20, rim: '#34343c', knobs: 22, head: 0.82, seat: 0.66, saddle: 0.78, leather: '#2b2a30', bar: '#33313a', grip: DARK }],
    classic: [scooter, { paint: '#1f7fe8', fork: DARK, guard: DARK, radius: 0.11, tyre: 0.04, spokes: 7, mag: true, deck: 0.17, wide: 0.19, grip: DARK }],
    offroad: [scooter, { paint: '#ff7a14', fork: DARK, guard: DARK, radius: 0.14, tyre: 0.068, spokes: 9, mag: true, rim: '#34343c', knobs: 18, deck: 0.23, wide: 0.24, grip: DARK, springs: true }],
    stunt: [scooter, { paint: '#f4318c', fork: DARK, guard: DARK, radius: 0.09, tyre: 0.028, spokes: 6, mag: true, rim: '#f4318c', deck: 0.13, wide: 0.15, grip: '#f4318c', stripes: true, braces: true }]
};

export function makeVehicles(scene) {
    const built = {};
    let kind = 'city';
    let who = CHARACTERS[0];
    let first = false;
    let current;
    let person;
    let arms;

    function refresh() {
        current = built[kind] ??= (() => {
            const [make, spec] = SPECS[kind];
            return make(scene, spec);
        })();
        for (const [name, vehicle] of Object.entries(built)) vehicle.root.visible = name === kind;
        // One rider and one pair of arms move from ride to ride.
        for (const old of [person?.group, arms]) {
            if (!old) continue;
            old.removeFromParent();
            old.traverse((o) => o.geometry?.dispose());
        }
        person = makeRider(who);
        arms = ownArms(who, current.grip.y, current.grip.z);
        current.lean.add(person.group, arms);
        person.group.visible = !first;
        arms.visible = first;
    }
    refresh();

    return {
        get eye() {
            return current.eye;
        },
        animate(state, clock) {
            if (state.kind !== kind || state.rider !== who.id) {
                kind = state.kind;
                who = CHARACTERS.find((c) => c.id === state.rider) ?? CHARACTERS[0];
                refresh();
            }
            current.animate(state);
            current.sit(person, state);
            current.screen(Math.round(Math.abs(state.speed) * 3.6), clock);
        },
        // ridden: someone is in the saddle. A parked or crashed ride stands empty.
        view(firstPerson, ridden = true) {
            first = firstPerson;
            person.group.visible = ridden && !first;
            arms.visible = ridden && first;
        }
    };
}
