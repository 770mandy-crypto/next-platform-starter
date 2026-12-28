// Traffic, people, the bicycle and its rider. Everything is built from shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lightIsGreen, collide } from './sim';
import { rng } from './textures';

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const CARS = 56;
const PEOPLE = 170;
const REACH = 210;

export function makeTraffic(scene, map, glowing) {
    const random = rng(5);
    // Car faces -Z.
    const body = mergeGeometries([box(1.9, 0.62, 4.5, 0, 0.68, 0), box(1.82, 0.12, 4.3, 0, 1.03, 0), box(1.68, 0.09, 2.1, 0, 1.69, 0.35)]);
    const glass = box(1.7, 0.56, 2.35, 0, 1.36, 0.35);
    const wheel = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 14).rotateZ(Math.PI / 2);
    const wheels = mergeGeometries([[-0.92, -1.45], [0.92, -1.45], [-0.92, 1.45], [0.92, 1.45]].map(([x, z]) => wheel.clone().translate(x, 0.37, z)));
    const head = mergeGeometries([box(0.36, 0.16, 0.05, -0.65, 0.82, -2.26), box(0.36, 0.16, 0.05, 0.65, 0.82, -2.26)]);
    const tail = mergeGeometries([box(0.36, 0.16, 0.05, -0.65, 0.86, 2.26), box(0.36, 0.16, 0.05, 0.65, 0.86, 2.26)]);
    const headMat = std('#f4f1de', { emissive: '#fff2c2', emissiveIntensity: 0.1 });
    const tailMat = std('#8a1c14', { emissive: '#ff2a1a', emissiveIntensity: 0.25 });
    glowing.push([headMat, 3], [tailMat, 2]);
    const parts = [
        [body, std('#ffffff', { roughness: 0.28, metalness: 0.35 })],
        [glass, std('#1c2833', { roughness: 0.08, metalness: 0.7 })],
        [wheels, std('#15161a')],
        [head, headMat],
        [tail, tailMat]
    ].map(([g, m]) => {
        const mesh = new THREE.InstancedMesh(g, m, CARS);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    });
    const paints = ['#f4b400', '#f4b400', '#f4b400', '#20242b', '#e8e8e6', '#7c8894', '#8b1e2d', '#1f4f7a'];
    for (let i = 0; i < CARS; i += 1) parts[0].setColorAt(i, new THREE.Color(paints[Math.floor(random() * paints.length)]));

    const roads = map.segments.filter((s) => s.len > 8);
    const cars = [];
    const spawn = (car, px, py, near) => {
        for (let tries = 0; tries < 60; tries += 1) {
            const s = roads[Math.floor(random() * roads.length)];
            const d = Math.hypot(s.a[0] - px, s.a[1] - py);
            if (d > REACH || d < near) continue;
            const dir = s.o ? s.o : random() < 0.5 ? 1 : -1;
            const t = random() * s.len;
            if (cars.some((o) => o !== car && o.s === s && o.dir === dir && Math.abs(o.t - t) < 9)) continue;
            return Object.assign(car, { s, dir, t, v: 0, max: 6 + random() * 4, lane: s.c > 0 ? (random() < 0.5 ? 0.12 : 0.3) * s.w - 0.6 : 1.8 });
        }
        return car.s ? car : Object.assign(car, { s: roads[0], dir: 1, t: 0, v: 0, max: 7, lane: 1.8 });
    };
    for (let i = 0; i < CARS; i += 1) cars.push(spawn({}, 0, -150, 12));

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();

    // Returns how close the nearest car is to the rider.
    function update(dt, time, bike) {
        let closest = Infinity;
        cars.forEach((car, i) => {
            const { s, dir } = car;
            const dx = s.dx * dir;
            const dy = s.dy * dir;
            let x = s.a[0] + s.dx * car.t + dy * car.lane;
            let y = s.a[1] + s.dy * car.t - dx * car.lane;
            let target = car.max;
            const ahead = (ox, oy, reach, width) => {
                const f = (ox - x) * dx + (oy - y) * dy;
                const side = Math.abs((ox - x) * dy - (oy - y) * dx);
                return f > 0.5 && f < reach && side < width;
            };
            if (ahead(bike.x, bike.y, 9, 1.7)) target = 0;
            for (const l of map.lights) {
                const f = (l.x - x) * dx + (l.y - y) * dy;
                const stop = l.cross / 2 + 6;
                if (f > stop - 1 && f < stop + 9 && Math.abs((l.x - x) * dy - (l.y - y) * dx) < l.w / 2 && !lightIsGreen(l, dx, dy, time)) target = 0;
            }
            for (const other of cars) {
                if (other !== car && other.x !== undefined && other.dir * (other.s.dx * dx + other.s.dy * dy) > 0.6 && ahead(other.x, other.y, 8, 1.6)) target = Math.min(target, Math.max(0, other.v - 0.5));
            }
            car.v += Math.max(-10 * dt, Math.min(2.5 * dt, target - car.v));
            car.t += car.v * dt * dir;
            car.stuck = car.v < 0.3 ? (car.stuck ?? 0) + dt : 0;

            if (car.t > s.len || car.t < 0) {
                const end = car.t > s.len ? s.b : s.a;
                const next = roads.filter((n) => {
                    if (n === s) return false;
                    const fromA = Math.hypot(n.a[0] - end[0], n.a[1] - end[1]) < 1.5 && n.o !== -1;
                    const fromB = Math.hypot(n.b[0] - end[0], n.b[1] - end[1]) < 1.5 && n.o !== 1;
                    const nd = fromA ? 1 : -1;
                    return (fromA || fromB) && (n.dx * dx + n.dy * dy) * nd > 0.3;
                });
                if (next.length) {
                    const n = next[Math.floor(random() * next.length)];
                    const forward = Math.hypot(n.a[0] - end[0], n.a[1] - end[1]) < 1.5;
                    Object.assign(car, { s: n, dir: forward ? 1 : -1, t: forward ? 0 : n.len, lane: n.c > 0 ? Math.min(car.lane, n.w * 0.3 - 0.6) : 1.8 });
                } else spawn(car, bike.x, bike.y, 110);
            }
            const away = Math.hypot(x - bike.x, y - bike.y);
            if (away > REACH + 40 || (car.stuck > 30 && away > 60)) spawn(car, bike.x, bike.y, 110);
            car.x = x;
            car.y = y;
            closest = Math.min(closest, away);
            q.setFromAxisAngle(up, -Math.atan2(car.s.dx * car.dir, car.s.dy * car.dir));
            m.compose(pos.set(x, 0, -y), q, one);
            for (const part of parts) part.setMatrixAt(i, m);
        });
        for (const part of parts) part.instanceMatrix.needsUpdate = true;
        return closest;
    }
    return { update, cars };
}

export function makePeople(scene, map) {
    const random = rng(8);
    const geos = [
        new THREE.CapsuleGeometry(0.21, 0.5, 4, 8).scale(1.1, 1, 0.75).translate(0, 1.2, 0),
        new THREE.SphereGeometry(0.14, 10, 8).translate(0, 1.75, 0),
        new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.77, 0.015),
        new THREE.CapsuleGeometry(0.09, 0.7, 3, 6).translate(0, -0.42, 0),
        new THREE.CapsuleGeometry(0.09, 0.7, 3, 6).translate(0, -0.42, 0),
        new THREE.CapsuleGeometry(0.065, 0.52, 3, 6).translate(0, -0.3, 0),
        new THREE.CapsuleGeometry(0.065, 0.52, 3, 6).translate(0, -0.3, 0)
    ];
    const parts = geos.map((g) => {
        const mesh = new THREE.InstancedMesh(g, std('#ffffff', { roughness: 0.85 }), PEOPLE);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    });
    const coats = ['#27364a', '#6b2d2d', '#c4a574', '#1d1d20', '#3f5f4a', '#d7d2c8', '#8a4f7d', '#b5531f', '#2f6690'];
    const skins = ['#f0c8a8', '#c68e6a', '#8d5b3f', '#e3ae87', '#5e3b29'];
    const pick = (list) => new THREE.Color(list[Math.floor(random() * list.length)]);
    for (let i = 0; i < PEOPLE; i += 1) {
        const coat = pick(coats);
        const legs = pick(['#23262d', '#39475c', '#4a4038', '#1a1a1a']);
        [coat, pick(skins), pick(['#1a1210', '#4a2f1b', '#a57a3c', '#777777', '#20304a']), legs, legs, coat, coat].forEach((c, k) => parts[k].setColorAt(i, c));
    }
    const roads = map.segments.filter((s) => s.len > 6);
    const spawn = (p, px, py, near) => {
        for (let tries = 0; tries < 60; tries += 1) {
            const s = roads[Math.floor(random() * roads.length)];
            const d = Math.hypot(s.a[0] - px, s.a[1] - py);
            if (d > REACH * 0.75 || d < near) continue;
            const off = (random() < 0.5 ? -1 : 1) * (s.w / 2 + 1.2 + random() * 2.2);
            const t = random() * s.len;
            if (collide(map, s.a[0] + s.dx * t + s.dy * off, s.a[1] + s.dy * t - s.dx * off, 0.5).hit) continue;
            return Object.assign(p, { s, off, t, dir: random() < 0.5 ? 1 : -1, v: 0.8 + random() * 0.8, phase: random() * 6, size: 0.9 + random() * 0.18 });
        }
        return p.s ? p : Object.assign(p, { s: roads[0], off: 8, t: 0, dir: 1, v: 1, phase: 0, size: 1 });
    };
    const people = [...Array(PEOPLE)].map(() => spawn({}, 0, -150, 4));

    const root = new THREE.Matrix4();
    const limb = new THREE.Matrix4();
    const tmp = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    function update(dt, bike) {
        people.forEach((p, i) => {
            p.t += p.v * p.dir * dt;
            p.phase += p.v * dt * 4.4;
            if (p.t > p.s.len || p.t < 0) p.dir *= -1;
            const x = p.s.a[0] + p.s.dx * p.t + p.s.dy * p.off;
            const y = p.s.a[1] + p.s.dy * p.t - p.s.dx * p.off;
            if (Math.hypot(x - bike.x, y - bike.y) > REACH) spawn(p, bike.x, bike.y, 80);
            q.setFromAxisAngle(up, -Math.atan2(p.s.dx * p.dir, p.s.dy * p.dir));
            root.compose(new THREE.Vector3(x, Math.abs(Math.cos(p.phase)) * 0.04, -y), q, new THREE.Vector3(p.size, p.size, p.size));
            for (const k of [0, 1, 2]) parts[k].setMatrixAt(i, root);
            const swing = Math.sin(p.phase) * 0.5;
            [[3, -0.12, 0.92, swing], [4, 0.12, 0.92, -swing], [5, -0.31, 1.47, -swing * 0.7], [6, 0.31, 1.47, swing * 0.7]].forEach(([k, lx, ly, a]) => {
                limb.makeRotationX(a).setPosition(lx, ly, 0);
                parts[k].setMatrixAt(i, tmp.multiplyMatrices(root, limb));
            });
        });
        for (const part of parts) part.instanceMatrix.needsUpdate = true;
    }
    return { update };
}

// A tube between two points.
function rod(material, radius, from, to) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10), material);
    mesh.castShadow = true;
    aim(mesh, from, to);
    return mesh;
}
function aim(mesh, from, to) {
    const dir = to.clone().sub(from);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.scale.y = dir.length();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// The bike faces -Z, its contact patches on y = 0.
export function makeBike(scene) {
    const root = new THREE.Group();
    const lean = new THREE.Group();
    root.add(lean);
    scene.add(root);
    const paint = std('#12a5a0', { roughness: 0.25, metalness: 0.45 });
    const black = std('#17181b', { roughness: 0.6 });
    const chrome = std('#c9ced4', { roughness: 0.2, metalness: 0.9 });
    const add = (parent, mesh) => {
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    };

    const wheel = () => {
        const g = new THREE.Group();
        add(g, new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 10, 36), black));
        add(g, new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.012, 8, 36), chrome));
        for (let i = 0; i < 8; i += 1) {
            const a = (i * Math.PI) / 8;
            g.add(rod(chrome, 0.003, v(Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0), v(-Math.cos(a) * 0.29, -Math.sin(a) * 0.29, 0)));
        }
        g.rotation.y = Math.PI / 2;
        const holder = new THREE.Group();
        holder.add(g);
        return { holder, spin: g };
    };
    const rear = wheel();
    rear.holder.position.set(0, 0.34, 0.52);
    lean.add(rear.holder);
    const steer = new THREE.Group();
    steer.position.set(0, 0, -0.45);
    lean.add(steer);
    const front = wheel();
    front.holder.position.set(0, 0.34, -0.12);
    steer.add(front.holder);

    const bb = v(0, 0.32, 0.1);
    const seat = v(0, 0.84, 0.26);
    const headTop = v(0, 0.9, -0.42);
    const headLow = v(0, 0.66, -0.47);
    for (const [a, b] of [[bb, seat], [bb, headLow], [seat, headTop], [headTop, headLow], [bb, v(0, 0.34, 0.52)], [seat, v(0, 0.34, 0.52)]]) lean.add(rod(paint, 0.022, a, b));
    lean.add(rod(chrome, 0.015, seat, v(0, 0.94, 0.29)));
    add(lean, new THREE.Mesh(box(0.14, 0.05, 0.27, 0, 0.96, 0.3), black));

    steer.add(rod(paint, 0.02, v(0, 0.34, -0.12), v(0, 0.92, 0.04)));
    steer.add(rod(chrome, 0.018, v(0, 0.92, 0.04), v(0, 1.08, 0.04)));
    steer.add(rod(chrome, 0.016, v(-0.3, 1.09, 0.04), v(0.3, 1.09, 0.04)));
    for (const side of [-1, 1]) {
        steer.add(rod(black, 0.023, v(side * 0.2, 1.09, 0.04), v(side * 0.33, 1.09, 0.05)));
        steer.add(rod(chrome, 0.006, v(side * 0.19, 1.08, 0), v(side * 0.3, 1.065, -0.02))); // brake lever
    }
    const bell = add(steer, new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#d9a93a', { metalness: 0.9, roughness: 0.25 })));
    bell.position.set(-0.15, 1.11, 0.03);

    // Bike computer, redrawn when the reading changes.
    const screen = document.createElement('canvas');
    screen.width = 192;
    screen.height = 128;
    const sg = screen.getContext('2d');
    const screenTex = new THREE.CanvasTexture(screen);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    add(steer, new THREE.Mesh(box(0.13, 0.03, 0.095, 0, 1.105, -0.005), black));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.074), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    face.rotation.x = -Math.PI / 2 + 0.25;
    face.position.set(0, 1.132, -0.003);
    steer.add(face);
    let shown = '';
    function display(kmh, clock) {
        const key = `${kmh}|${clock}`;
        if (key === shown) return;
        shown = key;
        sg.fillStyle = '#0c1a16';
        sg.fillRect(0, 0, 192, 128);
        sg.fillStyle = '#9dffd0';
        sg.textAlign = 'center';
        sg.font = 'bold 72px Arial';
        sg.fillText(String(kmh), 96, 80);
        sg.font = '20px Arial';
        sg.fillText('km/h', 96, 108);
        sg.fillText(clock, 96, 20);
        screenTex.needsUpdate = true;
    }

    // Delivery crate on the rear rack.
    const crate = new THREE.Group();
    add(crate, new THREE.Mesh(box(0.36, 0.3, 0.34, 0, 0.86, 0.64), std('#e8702a')));
    add(crate, new THREE.Mesh(box(0.37, 0.05, 0.35, 0, 1.03, 0.64), black));
    lean.add(crate);

    // Gloved hands and forearms, for the view from the saddle.
    const sleeve = std('#2b4c7e', { roughness: 0.9 });
    const glove = std('#232427', { roughness: 0.8 });
    const arms = new THREE.Group();
    for (const side of [-1, 1]) {
        const hand = add(arms, new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 10), glove));
        hand.scale.set(1.15, 0.8, 1.25);
        hand.position.set(side * 0.265, 1.11, -0.4);
        arms.add(rod(glove, 0.03, v(side * 0.27, 1.11, -0.39), v(side * 0.29, 1.12, -0.29)));
        arms.add(rod(sleeve, 0.048, v(side * 0.29, 1.12, -0.29), v(side * 0.27, 1.2, 0.0)));
    }
    lean.add(arms);

    // The whole rider, for the chase view.
    const rider = new THREE.Group();
    const skin = std('#c68e6a');
    const jeans = std('#2c3850');
    const hip = v(0, 1.02, 0.27);
    const chest = v(0, 1.45, -0.02);
    rider.add(rod(sleeve, 0.13, hip, chest));
    const head = add(rider, new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skin));
    head.position.set(0, 1.66, -0.1);
    const helmet = add(rider, new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#f2c12e', { roughness: 0.3 })));
    helmet.position.set(0, 1.68, -0.09);
    for (const side of [-1, 1]) {
        const shoulder = v(side * 0.17, 1.44, -0.02);
        const elbow = v(side * 0.25, 1.24, -0.18);
        rider.add(rod(sleeve, 0.05, shoulder, elbow));
        rider.add(rod(sleeve, 0.042, elbow, v(side * 0.27, 1.11, -0.41)));
    }
    const legs = [-1, 1].map((side) => {
        const thigh = rod(jeans, 0.072, hip, bb);
        const shin = rod(jeans, 0.055, hip, bb);
        const shoe = add(rider, new THREE.Mesh(box(0.1, 0.07, 0.22, 0, 0, 0), std('#e9e6df')));
        const crank = rod(chrome, 0.012, hip, bb);
        rider.add(thigh, shin);
        lean.add(crank);
        return { side, thigh, shin, shoe, crank };
    });
    lean.add(rider);

    function animate(bike) {
        root.position.set(bike.x, 0.04, -bike.y);
        root.rotation.y = -bike.heading;
        lean.rotation.z = -bike.lean;
        steer.rotation.y = -bike.steer * 0.35;
        front.spin.rotation.z = rear.spin.rotation.z = bike.distance / 0.33;
        for (const leg of legs) {
            const a = bike.pedal + (leg.side > 0 ? Math.PI : 0);
            const foot = v(leg.side * 0.13, bb.y + Math.sin(a) * 0.16, bb.z - Math.cos(a) * 0.16);
            const from = v(leg.side * 0.1, hip.y, hip.z);
            const mid = from.clone().add(foot).multiplyScalar(0.5);
            const reach = from.distanceTo(foot);
            const bend = Math.sqrt(Math.max(0, 0.46 * 0.46 - (reach / 2) ** 2));
            const along = foot.clone().sub(from).normalize();
            const knee = mid.addScaledVector(v(0, along.z, -along.y), bend);
            aim(leg.thigh, from, knee);
            aim(leg.shin, knee, foot);
            leg.shoe.position.copy(foot);
            aim(leg.crank, v(leg.side * 0.07, bb.y, bb.z), v(leg.side * 0.07, foot.y, foot.z));
        }
    }
    function view(firstPerson) {
        rider.visible = !firstPerson;
        arms.visible = firstPerson;
        crate.visible = !firstPerson;
    }
    return { root, animate, view, display };
}
