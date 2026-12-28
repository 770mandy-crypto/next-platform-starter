// The bicycle, the kick scooter and their rider, modelled from shapes.
// Each vehicle faces -Z with its contact patches on y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);

function materials() {
    const make = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
    const gloss = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.12 });
    return {
        paint: gloss('#0f9d98'),
        scooterPaint: gloss('#e2482d'),
        rubber: make('#141416', { roughness: 0.9 }),
        black: make('#1c1d21', { roughness: 0.55 }),
        leather: make('#6b4328', { roughness: 0.65 }),
        chrome: make('#d5dae0', { roughness: 0.18, metalness: 0.95 }),
        steel: make('#8a9098', { roughness: 0.35, metalness: 0.85 }),
        brass: make('#d9a93a', { roughness: 0.22, metalness: 0.95 }),
        jacket: make('#27457a', { roughness: 0.85 }),
        jeans: make('#2b3349', { roughness: 0.92 }),
        skin: make('#c68e6a', { roughness: 0.7 }),
        glove: make('#232428', { roughness: 0.75 }),
        shoe: make('#eceae4', { roughness: 0.6 }),
        helmet: gloss('#f2c12e'),
        bag: make('#e8702a', { roughness: 0.75 }),
        lamp: make('#fff8e0', { emissive: '#fff0c0', emissiveIntensity: 0.6 }),
        tail: make('#9a1d14', { emissive: '#ff2a1a', emissiveIntensity: 0.9 })
    };
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
}

// A straight tube between two points, with rounded ends.
function rod(parent, material, radius, from, to) {
    const mesh = add(parent, new THREE.CylinderGeometry(radius, radius, 1, 12), material);
    aim(mesh, from, to);
    add(parent, new THREE.SphereGeometry(radius, 10, 8), material, from.x, from.y, from.z);
    add(parent, new THREE.SphereGeometry(radius, 10, 8), material, to.x, to.y, to.z);
    return mesh;
}
function aim(mesh, from, to) {
    const dir = to.clone().sub(from);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.scale.y = dir.length();
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
}
// A bent tube through several points.
const curve = (parent, material, radius, points) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 10, radius, 10), material);
const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 6, 14);

// A limb whose two ends can move every frame.
function limb(parent, material, radius) {
    const g = new THREE.Group();
    const shaft = add(g, new THREE.CylinderGeometry(radius * 0.82, radius, 1, 12), material);
    const a = add(g, new THREE.SphereGeometry(radius, 12, 10), material);
    const b = add(g, new THREE.SphereGeometry(radius * 0.82, 12, 10), material);
    parent.add(g);
    return (from, to) => {
        aim(shaft, from, to);
        a.position.copy(from);
        b.position.copy(to);
    };
}

function wheel(m, { radius, tyre, spokes }) {
    const holder = new THREE.Group();
    const spin = new THREE.Group();
    holder.add(spin);
    const face = new THREE.Group();
    face.rotation.y = Math.PI / 2;
    spin.add(face);
    add(face, new THREE.TorusGeometry(radius, tyre, 14, 56), m.rubber);
    add(face, new THREE.TorusGeometry(radius - tyre * 1.15, tyre * 0.45, 8, 56), m.chrome);
    add(face, new THREE.CylinderGeometry(0.028, 0.028, 0.11, 14).rotateX(Math.PI / 2), m.steel);
    const length = radius - tyre * 1.4;
    add(face, mergeGeometries([...Array(spokes).keys()].map((i) => new THREE.CylinderGeometry(0.0022, 0.0022, length, 5).translate(0, length / 2, i % 2 ? 0.02 : -0.02).rotateZ((i * Math.PI * 2) / spokes))), m.chrome);
    add(face, new THREE.BoxGeometry(0.012, 0.035, 0.012), m.brass, 0, radius - tyre * 2.3, 0); // reflector
    return { holder, spin };
}

// A mudguard: part of a ring hugging the top of a wheel.
function fender(parent, material, radius, start, arc, x, y, z) {
    const guard = add(parent, new THREE.TorusGeometry(radius, 0.022, 6, 32, arc).rotateZ(start).scale(1, 1, 1.9).rotateY(Math.PI / 2), material, x, y, z);
    return guard;
}

// A hand wrapped round a grip.
function hand(parent, m, side, y, z) {
    add(parent, capsule(0.036, 0.04).rotateZ(Math.PI / 2), m.glove, side * 0.265, y + 0.018, z + 0.012);
    for (let i = 0; i < 4; i += 1) add(parent, new THREE.TorusGeometry(0.029, 0.01, 6, 12, Math.PI * 1.25).rotateY(Math.PI / 2), m.glove, side * (0.228 + i * 0.023), y, z);
    rod(parent, m.glove, 0.013, v(side * 0.22, y + 0.01, z + 0.02), v(side * 0.2, y - 0.012, z - 0.02)); // thumb
}

// Forearms and hands seen from the rider's own eyes.
function ownArms(m, y, z) {
    const arms = new THREE.Group();
    for (const side of [-1, 1]) {
        hand(arms, m, side, y, z);
        limb(arms, m.glove, 0.034)(v(side * 0.27, y + 0.02, z + 0.03), v(side * 0.28, y + 0.035, z + 0.11));
        limb(arms, m.jacket, 0.046)(v(side * 0.28, y + 0.035, z + 0.11), v(side * 0.29, y + 0.12, z + 0.42));
    }
    return arms;
}

// The bike computer / scooter dash, redrawn only when the reading changes.
function makeScreen(parent, m, x, y, z) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    add(parent, new THREE.BoxGeometry(0.13, 0.028, 0.095), m.black, x, y, z);
    const face = add(parent, new THREE.PlaneGeometry(0.112, 0.075), new THREE.MeshBasicMaterial({ map, toneMapped: false }), x, y + 0.022, z + 0.003);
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

function rider(m) {
    const g = new THREE.Group();
    const torso = limb(g, m.jacket, 0.135);
    const head = new THREE.Group();
    add(head, new THREE.SphereGeometry(0.11, 20, 16), m.skin);
    add(head, new THREE.SphereGeometry(0.128, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), m.helmet, 0, 0.022, 0.006);
    add(head, new THREE.TorusGeometry(0.122, 0.01, 6, 28).rotateX(Math.PI / 2), m.black, 0, 0.018, 0.006);
    g.add(head);
    const bag = new THREE.Group(); // the courier's backpack
    add(bag, capsule(0.12, 0.16).scale(1.35, 1, 0.8), m.bag);
    add(bag, new THREE.BoxGeometry(0.3, 0.035, 0.012), m.black, 0, 0.02, 0.095);
    add(bag, new THREE.BoxGeometry(0.26, 0.022, 0.012), m.lamp, 0, -0.07, 0.096);
    g.add(bag);
    const limbs = [-1, 1].map((side) => {
        const shoe = new THREE.Group();
        add(shoe, capsule(0.055, 0.12).rotateX(Math.PI / 2).scale(1, 0.75, 1), m.shoe);
        add(shoe, new THREE.BoxGeometry(0.11, 0.02, 0.23), m.black, 0, -0.038, 0);
        g.add(shoe);
        return { side, upper: limb(g, m.jacket, 0.058), fore: limb(g, m.jacket, 0.046), thigh: limb(g, m.jeans, 0.082), shin: limb(g, m.jeans, 0.062), shoe, palm: add(g, new THREE.SphereGeometry(0.042, 12, 10), m.glove) };
    });
    // hip and chest set the posture; grip is where the hands go; feet(side) where the soles stand.
    function pose({ hip, chest, grip, feet }) {
        torso(hip, chest);
        const dir = chest.clone().sub(hip).normalize();
        head.position.copy(chest).addScaledVector(dir, 0.25).add(v(0, 0.02, -0.04));
        bag.position.copy(hip).lerp(chest, 0.6).add(v(0, 0.07, 0.15));
        bag.rotation.x = Math.atan2(dir.z, dir.y);
        for (const l of limbs) {
            const shoulder = chest.clone().add(v(l.side * 0.17, -0.03, 0));
            const hands = v(l.side * 0.265, grip.y + 0.015, grip.z);
            const elbow = shoulder.clone().lerp(hands, 0.5).add(v(l.side * 0.05, -0.06, 0.02));
            l.upper(shoulder, elbow);
            l.fore(elbow, hands);
            l.palm.position.copy(hands);
            const from = v(l.side * 0.1, hip.y, hip.z);
            const foot = feet(l.side);
            const ankle = foot.clone().add(v(0, 0.08, 0.03));
            const half = from.distanceTo(ankle) / 2;
            const bend = Math.sqrt(Math.max(0, 0.46 * 0.46 - half * half));
            const along = ankle.clone().sub(from).normalize();
            const knee = from.clone().add(ankle).multiplyScalar(0.5).addScaledVector(v(0, along.z, -along.y), bend);
            l.thigh(from, knee);
            l.shin(knee, ankle);
            l.shoe.position.copy(foot).y += 0.045;
        }
    }
    return { group: g, pose };
}

// Common frame: heading → wheelie pivot at the rear contact → lean.
function chassis(scene, rearZ) {
    const root = new THREE.Group();
    const pitch = new THREE.Group();
    const lean = new THREE.Group();
    pitch.position.z = rearZ;
    lean.position.z = -rearZ;
    root.add(pitch);
    pitch.add(lean);
    scene.add(root);
    const place = (state) => {
        root.position.set(state.x, 0.04, -state.y);
        root.rotation.y = -state.heading;
        pitch.rotation.x = state.wheelie;
        lean.rotation.z = -state.lean;
    };
    return { root, lean, place };
}

function makeBicycle(scene, m) {
    const { root, lean, place } = chassis(scene, 0.55);
    const R = 0.33;
    const rear = wheel(m, { radius: R, tyre: 0.028, spokes: 28 });
    rear.holder.position.set(0, R + 0.028, 0.55);
    lean.add(rear.holder);
    const steer = new THREE.Group();
    steer.position.z = -0.45;
    lean.add(steer);
    const front = wheel(m, { radius: R, tyre: 0.028, spokes: 28 });
    front.holder.position.set(0, R + 0.028, -0.13);
    steer.add(front.holder);

    const axle = v(0, R + 0.028, 0.55);
    const bb = v(0, 0.33, 0.1);
    const seat = v(0, 0.83, 0.25);
    const headTop = v(0, 0.92, -0.42);
    const headLow = v(0, 0.73, -0.47);
    rod(lean, m.paint, 0.027, bb, seat);
    rod(lean, m.paint, 0.03, bb, headLow);
    curve(lean, m.paint, 0.022, [seat, v(0, 0.9, -0.05), headTop]);
    rod(lean, m.paint, 0.033, headTop, headLow);
    for (const side of [-1, 1]) {
        const end = axle.clone().setX(side * 0.055);
        rod(lean, m.paint, 0.013, bb.clone().setX(side * 0.035), end);
        rod(lean, m.paint, 0.011, seat.clone().setX(side * 0.022), end);
        rod(steer, m.paint, 0.011, v(side * 0.025, 0.73, -0.02), v(side * 0.052, 0.55, -0.06));
        curve(steer, m.paint, 0.011, [v(side * 0.052, 0.55, -0.06), v(side * 0.052, 0.43, -0.11), v(side * 0.052, R + 0.028, -0.13)]);
    }
    rod(lean, m.chrome, 0.015, seat, v(0, 0.95, 0.29));
    add(lean, capsule(0.04, 0.17).rotateX(Math.PI / 2).scale(1.7, 0.65, 1), m.leather, 0, 0.98, 0.3);
    fender(lean, m.paint, R + 0.055, 0.35, Math.PI * 0.78, 0, R + 0.028, 0.55);
    fender(steer, m.paint, R + 0.055, Math.PI * 0.22, Math.PI * 0.55, 0, R + 0.028, -0.13);

    // Handlebar swept back toward the rider.
    rod(steer, m.chrome, 0.017, v(0, 0.92, 0.035), v(0, 1.07, 0.05));
    curve(steer, m.chrome, 0.015, [v(-0.31, 1.1, 0.09), v(-0.22, 1.095, 0.045), v(0, 1.075, 0.03), v(0.22, 1.095, 0.045), v(0.31, 1.1, 0.09)]);
    for (const side of [-1, 1]) {
        rod(steer, m.leather, 0.022, v(side * 0.21, 1.094, 0.042), v(side * 0.315, 1.1, 0.092));
        curve(steer, m.chrome, 0.0055, [v(side * 0.19, 1.085, 0.03), v(side * 0.22, 1.078, -0.012), v(side * 0.3, 1.08, 0.012)]);
        curve(steer, m.black, 0.004, [v(side * 0.19, 1.085, 0.03), v(side * 0.08, 1.0, -0.06), v(side * 0.02, 0.82, -0.04)]);
    }
    add(steer, new THREE.SphereGeometry(0.032, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.brass, -0.14, 1.09, 0.035);
    add(steer, new THREE.SphereGeometry(0.006, 8, 6), m.chrome, -0.14, 1.124, 0.035);
    const screen = makeScreen(steer, m, 0, 1.1, 0);

    // Front basket with a delivery parcel, lights front and rear.
    const basket = new THREE.Group();
    basket.position.set(0, 0.84, -0.17);
    for (const y of [0, 0.07, 0.14]) {
        const w = 0.14 + y * 0.2;
        curve(basket, m.steel, 0.006, [v(-w, y, -0.11), v(w, y, -0.11), v(w, y, 0.09), v(-w, y, 0.09), v(-w, y, -0.11)]);
    }
    for (let i = -2; i <= 2; i += 1) for (const z of [-0.11, 0.09]) rod(basket, m.steel, 0.004, v(i * 0.068, 0, z), v(i * 0.082, 0.14, z));
    add(basket, new THREE.BoxGeometry(0.2, 0.1, 0.13), m.bag, 0, 0.055, -0.01);
    steer.add(basket);
    add(steer, new THREE.CylinderGeometry(0.035, 0.025, 0.05, 16).rotateX(Math.PI / 2), m.chrome, 0, 0.8, -0.32);
    add(steer, new THREE.SphereGeometry(0.028, 14, 8), m.lamp, 0, 0.8, -0.345);
    add(lean, new THREE.BoxGeometry(0.05, 0.035, 0.02), m.tail, 0, 0.66, 0.93);

    // Chainring, chain and pedals.
    add(lean, new THREE.TorusGeometry(0.1, 0.009, 8, 40).rotateY(Math.PI / 2), m.steel, 0.055, bb.y, bb.z);
    for (let i = 0; i < 5; i += 1) rod(lean, m.steel, 0.006, v(0.055, bb.y, bb.z), v(0.055, bb.y + Math.cos(i * 1.257) * 0.095, bb.z + Math.sin(i * 1.257) * 0.095));
    add(lean, new THREE.TorusGeometry(0.038, 0.008, 6, 20).rotateY(Math.PI / 2), m.steel, 0.055, axle.y, axle.z);
    rod(lean, m.black, 0.006, v(0.055, bb.y + 0.1, bb.z), v(0.055, axle.y + 0.038, axle.z));
    rod(lean, m.black, 0.006, v(0.055, bb.y - 0.1, bb.z), v(0.055, axle.y - 0.038, axle.z));
    const cranks = [-1, 1].map((side) => {
        const arm = add(lean, new THREE.CylinderGeometry(0.012, 0.012, 1, 8), m.chrome);
        const pedal = add(lean, new THREE.BoxGeometry(0.09, 0.025, 0.07), m.black);
        return { side, arm, pedal };
    });

    const arms = ownArms(m, 1.1, -0.38);
    lean.add(arms);
    const person = rider(m);
    lean.add(person.group);

    function animate(state) {
        place(state);
        steer.rotation.y = -state.steer * 0.35;
        front.spin.rotation.x = rear.spin.rotation.x = -state.distance / R;
        const feet = {};
        for (const c of cranks) {
            const a = state.pedal + (c.side > 0 ? Math.PI : 0);
            const tip = v(c.side * 0.09, bb.y + Math.sin(a) * 0.16, bb.z - Math.cos(a) * 0.16);
            aim(c.arm, v(c.side * 0.07, bb.y, bb.z), tip.clone().setX(c.side * 0.07));
            c.pedal.position.copy(tip).x = c.side * 0.13;
            feet[c.side] = v(c.side * 0.13, tip.y, tip.z);
        }
        person.pose({ hip: v(0, 1.05, 0.28), chest: v(0, 1.44, 0.0), grip: v(0, 1.095, -0.38), feet: (side) => feet[side] });
    }
    return { root, animate, rider: person.group, arms, screen, eye: { back: 0.32, height: 1.66 } };
}

function makeScooter(scene, m) {
    const { root, lean, place } = chassis(scene, 0.46);
    const R = 0.13;
    const rear = wheel(m, { radius: R, tyre: 0.04, spokes: 12 });
    rear.holder.position.set(0, R + 0.04, 0.46);
    lean.add(rear.holder);
    const steer = new THREE.Group();
    steer.position.z = -0.42;
    lean.add(steer);
    const front = wheel(m, { radius: R, tyre: 0.04, spokes: 12 });
    front.holder.position.set(0, R + 0.04, -0.09);
    steer.add(front.holder);

    add(lean, new THREE.BoxGeometry(0.2, 0.055, 0.68), m.scooterPaint, 0, 0.17, 0.02);
    add(lean, new THREE.BoxGeometry(0.17, 0.012, 0.62), m.rubber, 0, 0.203, 0.02); // grip tape
    add(lean, new THREE.BoxGeometry(0.205, 0.018, 0.5), m.lamp, 0, 0.14, 0.02); // under-deck glow
    fender(lean, m.scooterPaint, R + 0.065, Math.PI * 0.12, Math.PI * 0.6, 0, R + 0.04, 0.46);
    add(lean, new THREE.BoxGeometry(0.07, 0.03, 0.02), m.tail, 0, 0.3, 0.66);
    curve(lean, m.scooterPaint, 0.028, [v(0, 0.18, -0.3), v(0, 0.24, -0.41), v(0, 0.38, -0.45)]);

    for (const side of [-1, 1]) rod(steer, m.black, 0.014, v(side * 0.06, R + 0.04, -0.09), v(side * 0.04, 0.4, -0.05));
    fender(steer, m.scooterPaint, R + 0.065, Math.PI * 0.25, Math.PI * 0.5, 0, R + 0.04, -0.09);
    rod(steer, m.scooterPaint, 0.028, v(0, 0.36, -0.05), v(0, 1.09, 0.03));
    rod(steer, m.black, 0.018, v(-0.31, 1.1, 0.04), v(0.31, 1.1, 0.04));
    for (const side of [-1, 1]) {
        rod(steer, m.rubber, 0.024, v(side * 0.21, 1.1, 0.04), v(side * 0.32, 1.1, 0.04));
        curve(steer, m.chrome, 0.0055, [v(side * 0.19, 1.09, 0.025), v(side * 0.22, 1.08, -0.02), v(side * 0.3, 1.082, 0.0)]);
    }
    add(steer, new THREE.SphereGeometry(0.028, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.brass, -0.14, 1.115, 0.04);
    add(steer, new THREE.SphereGeometry(0.03, 14, 8), m.lamp, 0, 0.98, -0.02);
    const screen = makeScreen(steer, m, 0, 1.115, 0.03);

    const arms = ownArms(m, 1.11, -0.38);
    lean.add(arms);
    const person = rider(m);
    lean.add(person.group);

    function animate(state) {
        place(state);
        steer.rotation.y = -state.steer * 0.35;
        front.spin.rotation.x = rear.spin.rotation.x = -state.distance / (R + 0.04);
        person.pose({ hip: v(0, 1.08, 0.12), chest: v(0, 1.52, 0.0), grip: v(0, 1.095, -0.38), feet: (side) => v(side * 0.065, 0.21, side < 0 ? -0.1 : 0.22) });
    }
    return { root, animate, rider: person.group, arms, screen, eye: { back: 0.32, height: 1.74 } };
}

export function makeVehicles(scene) {
    const m = materials();
    const all = { bike: makeBicycle(scene, m), scooter: makeScooter(scene, m) };
    let first = false;
    let kind = 'bike';
    const show = () => {
        for (const [name, vehicle] of Object.entries(all)) {
            vehicle.root.visible = name === kind;
            vehicle.rider.visible = !first;
            vehicle.arms.visible = first;
        }
    };
    show();
    return {
        get eye() {
            return all[kind].eye;
        },
        animate(state, clock) {
            if (state.kind !== kind) {
                kind = state.kind;
                show();
            }
            all[kind].animate(state);
            all[kind].screen(Math.round(Math.abs(state.speed) * 3.6), clock);
        },
        view(firstPerson) {
            if (firstPerson === first) return;
            first = firstPerson;
            show();
        }
    };
}
