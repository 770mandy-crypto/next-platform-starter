// The park: the gate, the scenery, the ten rides and the computer visitors who
// walk around and take rides on their own.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOOTHS, GATE_Z, heightAt, LOOK_IDS, PARK_HALF, QUEUE_LENGTH, queueSpot, RIDES, STALLS, TRASH_SPOTS, WALKWAYS } from 'lib/park/world';
import { add, ball, beam, box, bulb, C, cyl, faceDisc, group, mat, paintedMat, rays, star, stripes, surface, painted, TAU, textSprite, torus, V, bake } from './kit';
import { makePerson } from './people';
import { builders, bush, lamp } from './rides';

export { makePerson };

function gate(scene) {
    const g = group(scene, 0, 0, GATE_Z);
    for (const s of [-1, 1]) {
        const x = s * 12.8;
        cyl(g, 2.7, 3, 11, C.red, x, 5.5, -1.6, 12);
        cyl(g, 3, 3, 0.6, C.cream, x, 11.2, -1.6, 12);
        cyl(g, 2.2, 2.2, 4, C.cream, x, 13.4, -1.6, 12);
        cyl(g, 2.6, 2.6, 0.4, C.gold, x, 15.5, -1.6, 12);
        add(g, new THREE.SphereGeometry(2.4, 24, 10, 0, TAU, 0, Math.PI / 2), stripes(C.teal, C.deep, 12), x, 15.7, -1.6);
        cyl(g, 0.12, 0.12, 4, C.gold, x, 19.6, -1.6, 6);
        ball(g, 0.35, C.gold, x, 18.2, -1.6);
        box(g, 2.4, 1.2, 0.1, C.red, x + s * 1.25, 21, -1.6);
        for (const face of [-1, 1]) {
            for (const dx of [-0.9, 0.9]) box(g, 0.8, 1.7, 0.2, mat('#ffd76a', true), x + dx, 13.4, -1.6 + face * 2.05);
            star(g, 1.1, x, 8.4, -1.6 + face * 2.95, C.gold, 8);
        }
    }
    // The arch, its striped underside and the sign, painted on both faces.
    for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI + Math.PI / 56;
        const block = box(g, 1.3, 1.1, 1.6, i % 2 ? C.red : C.cream, Math.cos(a) * 10.8, 7.2 + Math.sin(a) * 5.6, -0.2);
        block.rotation.z = Math.atan2(Math.cos(a) * 10.8, -Math.sin(a) * 5.6);
        bulb(g, Math.cos(a) * 10.3, 7.2 + Math.sin(a) * 5, 0.75, 0.22);
        bulb(g, Math.cos(a) * 10.3, 7.2 + Math.sin(a) * 5, -1.1, 0.22);
    }
    const sign = paintedMat('gate-sign', 1024, 256, (ctx, w, h) => {
        ctx.fillStyle = C.navy;
        ctx.beginPath();
        ctx.roundRect(6, 6, w - 12, h - 12, 110);
        ctx.fill();
        ctx.lineWidth = 14;
        ctx.strokeStyle = C.gold;
        ctx.stroke();
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 150px Georgia, serif';
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#a8322d';
        ctx.strokeText('LUNA PARK', w / 2, h / 2 + 8, w - 190);
        ctx.fillStyle = '#ffd76a';
        ctx.fillText('LUNA PARK', w / 2, h / 2 + 8, w - 190);
        ctx.font = '70px serif';
        ctx.fillText('★', 62, h / 2);
        ctx.fillText('★', w - 62, h / 2);
    }, { transparent: true });
    for (const face of [1, -1]) {
        const board = add(g, new THREE.PlaneGeometry(19, 4.75), sign, 0, 15.2, -0.2 + face * 0.65);
        board.rotation.y = face > 0 ? 0 : Math.PI;
    }
    // Crescent moon with its trail of stars.
    faceDisc(g, 2.3, -1, 19.6, 0.4, 'moon');
    faceDisc(g, 2.3, -1, 19.6, -0.8, 'moon').rotation.y = Math.PI;
    for (let i = 0; i < 4; i++) {
        star(g, 0.9 - i * 0.12, 2.6 + i * 1.8, 20.6 - i * 0.8, 0);
        beam(g, V(1, 19.8 - i * 0.3, 0), V(2.6 + i * 1.8, 20.6 - i * 0.8, 0), 0.07, C.gold);
    }
    // Ticket booths and turnstiles.
    for (const b of BOOTHS) {
        const z = b.z - GATE_Z;
        cyl(g, 2, 2.1, 1.6, C.teal, b.x, 0.8, z, 10);
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU;
            cyl(g, 0.14, 0.14, 2, C.gold, b.x + Math.sin(a) * 1.9, 2.6, z + Math.cos(a) * 1.9, 6);
        }
        cyl(g, 1.3, 1.3, 2, C.cream, b.x, 2.6, z, 10);
        add(g, new THREE.CylinderGeometry(2.2, 2.6, 0.7, 24, 1, true), stripes(C.red, C.white, 14), b.x, 3.9, z);
        add(g, new THREE.SphereGeometry(2.1, 24, 8, 0, TAU, 0, Math.PI / 2), stripes(C.teal, C.gold, 12), b.x, 4.2, z).scale.y = 0.75;
        ball(g, 0.3, C.gold, b.x, 6, z);
        const clerk = makePerson('worker');
        clerk.position.set(b.x, 0.3, b.z + 1.3);
        scene.add(clerk);
        const label = textSprite('🎟️ קופה · חינם', { size: 0.9 });
        label.position.set(b.x, 7.4, b.z);
        scene.add(label);
    }
    for (const x of [-7.5, -4.5, 4.5, 7.5]) {
        box(g, 0.9, 1.6, 1.4, C.teal, x, 0.8, 0);
        box(g, 1, 0.2, 1.5, '#cfd6df', x, 1.7, 0);
        star(g, 0.35, x, 0.9, 0.75);
        beam(g, V(x + 0.45, 1.2, 0), V(x + (x < 0 ? 1.5 : -1.5), 1.2, 0), 0.08, '#cfd6df');
    }
    // The compass star on the plaza in front.
    for (const [r, color, y] of [[8, C.coral, 0.07], [6.4, C.cream, 0.08], [5.6, C.teal, 0.09]]) cyl(g, r, r, 0.02, color, 0, y, 14, 48);
    const compass = star(g, 5.4, 0, 0.14, 14, C.gold, 8);
    compass.rotation.x = -Math.PI / 2;
    compass.scale.z = 0.08;
}

// A shop with a counter, an awning, a sign and something big on the roof.
function shopHouse(scene, park, shop) {
    const s = Math.sign(shop.building);
    const burger = shop.id === 'burger';
    const h = group(park, shop.building, 0, shop.z);
    h.rotation.y = -s * (Math.PI / 2);
    const main = burger ? C.red : C.teal;
    box(h, 8, 5, 6, C.cream, 0, 2.5, -0.5);
    box(h, 8.3, 0.5, 6.3, main, 0, 5.2, -0.5);
    box(h, 5.6, 2.2, 0.15, '#4a3326', 0, 2.8, 2.55);
    box(h, 6.2, 0.3, 1.2, C.wood, 0, 1.6, 3);
    box(h, 6, 1.45, 0.3, main, 0, 0.72, 2.7);
    for (let i = 0; i < 8; i++) box(h, 0.85, 0.2, 1.7, i % 2 ? C.white : main, -2.98 + i * 0.85, 4.25, 3.2).rotation.x = 0.35;
    for (let i = 0; i <= 12; i++) bulb(h, -3.9 + i * 0.65, 5.2, 2.75, 0.14);
    for (const x of [-3.4, 3.4]) {
        cyl(h, 0.12, 0.12, 1.6, C.navy, x * 1.15, 0.8, 5.4, 6);
        cyl(h, 0.9, 0.9, 0.12, C.white, x * 1.15, 1.6, 5.4, 14);
        add(h, new THREE.ConeGeometry(1.5, 0.7, 12), stripes(main, C.cream, 6), x * 1.15, 3.6, 5.4);
        cyl(h, 0.05, 0.05, 2, C.gold, x * 1.15, 2.6, 5.4, 5);
    }
    if (burger) {
        ball(h, 2, '#e09a35', 0, 7.2, -0.5, 18).scale.y = 0.55;
        cyl(h, 2.2, 2.2, 0.3, '#5fae3a', 0, 6.55, -0.5, 20);
        cyl(h, 2.05, 2.05, 0.55, '#6b3a1e', 0, 6.15, -0.5, 20);
        cyl(h, 2, 1.8, 0.6, '#e09a35', 0, 5.65, -0.5, 20);
        for (let i = 0; i < 14; i++) ball(h, 0.12, C.cream, Math.sin(i * 2.4) * 1.3, 8.05 - (i % 3) * 0.15, -0.5 + Math.cos(i * 2.4) * 1.1, 6);
    } else {
        cyl(h, 1.7, 1.3, 2.4, C.white, 0, 6.7, -0.5, 20);
        cyl(h, 1.55, 1.55, 0.1, '#6b3a1e', 0, 7.92, -0.5, 20);
        torus(h, 0.75, 0.25, C.white, 1.85, 6.8, -0.5, 18);
        star(h, 0.6, 0, 6.7, 1.1);
        for (const x of [-0.5, 0.5]) for (let i = 0; i < 3; i++) ball(h, 0.3 - i * 0.05, C.white, x + Math.sin(i * 2) * 0.3, 8.6 + i * 0.6, -0.5, 8);
    }
    const label = textSprite(`${shop.icon} ${shop.name}`, { size: 1.2 });
    label.position.set(shop.x + s * 1.5, 6.4, shop.z + 3);
    scene.add(label);
}

// The rails of a ride's waiting line.
function queueRails(park, ride) {
    const a = queueSpot(ride, -0.6).x;
    const b = queueSpot(ride, QUEUE_LENGTH).x;
    for (const dz of [-1.2, 1.2]) {
        for (let i = 0; i <= 5; i++) {
            const x = a + ((b - a) * i) / 5;
            cyl(park, 0.1, 0.1, 1.3, C.navy, x, 0.65, ride.entry.z + dz, 6);
            ball(park, 0.16, C.gold, x, 1.36, ride.entry.z + dz, 6);
        }
        for (const y of [0.6, 1.15]) box(park, Math.abs(b - a), 0.09, 0.09, C.teal, (a + b) / 2, y, ride.entry.z + dz);
    }
}

// People waiting in line. While the ride runs, the front one walks on board,
// everyone steps up and someone new joins at the back.
function queueLine(scene, ride, n) {
    const line = Array.from({ length: QUEUE_LENGTH }, (_, i) => {
        const person = makePerson(LOOK_IDS[(n + i) % LOOK_IDS.length]);
        const spot = queueSpot(ride, i);
        person.position.set(spot.x, 0, spot.z);
        scene.add(person);
        return { person, place: i, boarding: 0 };
    });
    let wait = 3 + n;
    const walkTo = (person, x, z, dt) => {
        const dx = x - person.position.x;
        const dz = z - person.position.z;
        const left = Math.hypot(dx, dz);
        if (left < 0.1) return false;
        const step = Math.min(left, 3.2 * dt);
        person.position.x += (dx / left) * step;
        person.position.z += (dz / left) * step;
        person.rotation.y = Math.atan2(dx, dz);
        return true;
    };
    return (dt, t, running, visible) => {
        if (running) wait -= dt;
        if (wait <= 0) {
            wait = 7 + (n % 3);
            const front = line.find((q) => q.place === 0 && !q.boarding);
            if (front) {
                front.boarding = 1;
                for (const q of line) if (q !== front) q.place -= 1;
            }
        }
        for (const q of line) {
            let moving;
            if (q.boarding) {
                // First to the entry, then up to the ride.
                const tx = q.boarding === 1 ? ride.entry.x : ride.entry.x + (ride.x - ride.entry.x) * 0.45;
                const tz = q.boarding === 1 ? ride.entry.z : ride.entry.z + (ride.z - ride.entry.z) * 0.45;
                moving = walkTo(q.person, tx, tz, dt);
                if (!moving && q.boarding === 1) q.boarding = 2;
                else if (!moving) {
                    q.boarding = 0;
                    q.place = QUEUE_LENGTH - 1;
                    const back = queueSpot(ride, QUEUE_LENGTH + 1);
                    q.person.position.set(back.x, 0, back.z);
                }
            } else {
                const spot = queueSpot(ride, q.place);
                moving = walkTo(q.person, spot.x, spot.z, dt);
                if (!moving) q.person.rotation.y = queueSpot(ride, 0).x > spot.x - 0.01 && q.place > 0 ? Math.atan2(queueSpot(ride, 0).x - spot.x, 0) : Math.atan2(ride.entry.x - spot.x, 0);
            }
            q.person.visible = visible;
            q.person.position.y = heightAt(q.person.position.x, q.person.position.z);
            if (visible) q.person.userData.animate(t + q.place, { moving });
        }
    };
}

function scenery(scene) {
    const park = group(scene);
    const grass = surface('grass', 90, (ctx) => {
        ctx.fillStyle = '#74ad46';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2600; i++) {
            ctx.strokeStyle = ['#8cc457', '#649c3b', '#7fba4e', '#5a8f35'][i % 4];
            const x = (i * 97.13) % 256;
            const y = (i * 53.71 + i * i * 0.013) % 256;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + ((i % 5) - 2), y - 3 - (i % 4));
            ctx.stroke();
        }
    });
    const lawn = add(scene, new THREE.PlaneGeometry(600, 600), grass);
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    lawn.userData.keep = true;
    const paving = paintedMat('paving', 256, 256, (ctx) => {
        ctx.fillStyle = '#9c7263';
        ctx.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 8; y++) {
            for (let x = -1; x < 6; x++) {
                ctx.fillStyle = ['#cf9f88', '#c08c78', '#d9b09a'][(x * 7 + y * 3 + 21) % 3];
                ctx.fillRect(x * 48 + (y % 2) * 24, y * 32, 45, 29);
            }
        }
    });
    const path = (w, d, x, z, y = 0.03) => {
        const geometry = new THREE.PlaneGeometry(w, d);
        const uv = geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 7, (uv.getY(i) * d) / 7);
        paving.map.wrapS = paving.map.wrapT = THREE.RepeatWrapping;
        add(park, geometry, paving, x, y, z).rotation.x = -Math.PI / 2;
    };
    path(12, 112, 0, 26);
    path(124, 6, 0, 37, 0.04);
    path(120, 5, 0, -14, 0.04);
    path(44, 36, 0, 99, 0.035);
    for (const ride of RIDES) path(7, 7, ride.entry.x, ride.entry.z, 0.05);

    // Fence around the park, open at the gate.
    const post = (x, z) => {
        cyl(park, 0.2, 0.2, 2.2, C.navy, x, 1.1, z, 6);
        ball(park, 0.28, C.gold, x, 2.3, z, 6);
    };
    for (let v = -PARK_HALF; v <= PARK_HALF; v += 4) {
        post(v, -PARK_HALF);
        post(-PARK_HALF, v);
        post(PARK_HALF, v);
        if (Math.abs(v) > 16) post(v, GATE_Z);
    }
    for (const y of [0.8, 1.7]) {
        for (const x of [-PARK_HALF, PARK_HALF]) box(park, 0.12, 0.12, PARK_HALF * 2, C.teal, x, y, 0);
        box(park, PARK_HALF * 2, 0.12, 0.12, C.teal, 0, y, -PARK_HALF);
        for (const x of [-48, 48]) box(park, 64, 0.12, 0.12, C.teal, x, y, GATE_Z);
    }
    for (const shop of STALLS) shopHouse(scene, park, shop);
    for (const ride of RIDES) queueRails(park, ride);
    const busy = (x, z) =>
        Math.abs(x) < 10 || Math.abs(z - 37) < 6 || Math.abs(z + 14) < 6 ||
        RIDES.some((r) => Math.hypot(x - r.x, z - r.z) < r.clear || Math.hypot(x - r.entry.x, z - r.entry.z) < 7) ||
        STALLS.some((s) => Math.hypot(x - s.building, z - s.z) < 10) ||
        RIDES.some((r) => Math.abs(z - r.entry.z) < 4 && Math.abs(x - queueSpot(r, 2).x) < 7);
    const tree = (x, z, i) => {
        const s = 0.8 + (i % 5) * 0.12;
        cyl(park, 0.3 * s, 0.45 * s, 2 * s, C.wood, x, s, z, 6);
        if (i % 3 === 0) {
            for (let k = 0; k < 3; k++) add(park, new THREE.ConeGeometry((1.6 - k * 0.35) * s, 2.4 * s, 9), C.leaf2, x, (2.6 + k * 1.4) * s, z);
        } else {
            const color = i % 11 === 1 ? C.pink : C.leaf;
            for (const [dx, dy, r] of [[0, 3, 1.7], [1, 2.6, 1.1], [-1, 2.7, 1.2], [0.2, 4.1, 1]]) ball(park, r * s, color, x + dx * s, dy * s, z, 9);
        }
    };
    for (let i = 0; i < 500; i++) {
        const outside = i >= 340;
        const x = outside ? Math.sin(i * 7.13) * (90 + (i % 45)) : ((i * 61.803) % 154) - 77;
        const z = outside ? Math.cos(i * 7.13) * (108 + (i % 45)) : ((i * 37.91) % 154) - 77;
        if (!outside && (i % 2 || busy(x, z))) continue;
        if (outside && Math.abs(x) < 45 && z > 0) continue;
        tree(x, z, i);
    }
    for (let z = -6; z <= 72; z += 13) for (const x of [-6.8, 6.8]) lamp(park, x, z);
    for (let z = 2; z <= 68; z += 13) if (Math.abs(z - 52) > 8) for (const x of [-7.4, 7.4]) bush(park, x, z, 1, z % 2 ? C.pink : C.red);
    for (const s of [-1, 1]) {
        for (let i = 0; i < 9; i++) bush(park, s * (19 + i * 0.4), 84 + i * 3.6, 1.2, i % 2 ? C.pink : C.white);
        for (const z of [90, 104]) lamp(park, s * 17, z, 6);
    }
}

// --- Visitors who live their own lives -------------------------------------
function crowd(scene, count) {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    return Array.from({ length: count }, (_, i) => {
        const person = makePerson(LOOK_IDS[i % LOOK_IDS.length]);
        scene.add(person);
        const start = pick(Object.keys(WALKWAYS));
        const state = { from: start, to: start, rest: Math.random() * 3, wave: false, speed: 3.6 + Math.random() * 2.4, side: (i % 5) - 2 };
        const at = (key) => [WALKWAYS[key][0] + state.side * 0.7, WALKWAYS[key][1] + state.side * 0.5];
        person.position.set(...[at(start)[0], 0, at(start)[1]]);
        return (dt, t) => {
            let moving = false;
            if (state.rest > 0) state.rest -= dt;
            else {
                const [tx, tz] = at(state.to);
                const dx = tx - person.position.x;
                const dz = tz - person.position.z;
                const left = Math.hypot(dx, dz);
                if (left < 0.4) {
                    // Arrived: choose a neighbouring spot, avoiding turning straight back.
                    const next = WALKWAYS[state.to][2].filter((k) => k !== state.from);
                    const back = state.to;
                    state.to = pick(next.length ? next : WALKWAYS[state.to][2]);
                    state.from = back;
                    if (Math.random() < 0.2) {
                        state.rest = 1.5 + Math.random() * 3;
                        state.wave = Math.random() < 0.5;
                    }
                } else {
                    moving = true;
                    const step = Math.min(left, state.speed * dt);
                    person.position.x += (dx / left) * step;
                    person.position.z += (dz / left) * step;
                    const turn = Math.atan2(dx, dz) - person.rotation.y;
                    person.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
                }
            }
            person.position.y = heightAt(person.position.x, person.position.z);
            person.userData.animate(t + i * 0.37, { moving, wave: !moving && state.wave });
        };
    });
}

export function buildPark(canvas) {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2));
    renderer.shadowMap.enabled = !touch;
    const scene = new THREE.Scene();
    // A painted sky: deep blue overhead, warm and pale at the horizon.
    const sky = painted(1024, 512, (ctx, w, h) => {
        const fade = ctx.createLinearGradient(0, 0, 0, h / 2);
        fade.addColorStop(0, '#3f8fe0');
        fade.addColorStop(0.65, '#8cc8f5');
        fade.addColorStop(1, '#e8f4ff');
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 240; i++) {
            const cloud = i % 12;
            const x = (cloud * 173) % w + ((i * 37) % 120) - 60;
            const y = 90 + ((cloud * 47) % 120) + ((i * 19) % 24) - 12;
            const r = 10 + (i % 7) * 3;
            const puff = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
            puff.addColorStop(0, 'rgba(255,255,255,0.5)');
            puff.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = puff;
            ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
        }
    });
    sky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = sky;
    // Film-like colour, and soft reflections on paint and gold.
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.35;
    pmrem.dispose();
    scene.fog = new THREE.Fog('#cfe9ff', 170, 380);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 700);
    scene.add(new THREE.HemisphereLight('#dcebff', '#8a7a55', 0.9));
    const sun = new THREE.DirectionalLight('#ffe6b8', 2.3);
    sun.position.set(70, 85, 60);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.06;
    sun.castShadow = true;
    sun.shadow.mapSize.set(3072, 3072);
    Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 110, bottom: -110, far: 280 });
    scene.add(sun);

    scenery(scene);
    gate(scene);

    const rides = {};
    for (const ride of RIDES) {
        const model = group(scene, ride.x, 0, ride.z);
        const built = builders[ride.id](model);
        built.update(0, 0);
        // Visitors already sitting on every third seat.
        const riders = built.seats
            .map((seat, index) => ({ seat, index }))
            .filter(({ index }) => index % 3 === 1)
            .map(({ seat, index }) => ({ seat, index, person: makePerson(LOOK_IDS[(index + ride.id.length) % LOOK_IDS.length]) }));
        for (const { seat, person } of riders) {
            person.userData.sit(true);
            seat.add(person);
        }
        const label = textSprite(`${ride.icon} ${ride.name}`, { size: 1 });
        label.position.set(ride.entry.x, 7, ride.entry.z);
        scene.add(label);
        // Control panel next to the entry.
        box(scene, 1, 1.2, 0.5, C.navy, ride.entry.x + 3, 0.6, ride.entry.z).userData.keep = true;
        ball(scene, 0.22, mat('#4ade80', true), ride.entry.x + 3, 1.35, ride.entry.z).userData.keep = true;
        const broken = textSprite('🔧 מקולקל!', { size: 1.4, bg: '#b91c1c' });
        broken.position.set(ride.entry.x, 8.5, ride.entry.z);
        broken.visible = false;
        scene.add(broken);
        rides[ride.id] = { ...built, broken, riders, line: queueLine(scene, ride, Object.keys(rides).length) };
    }
    // Only the fixed scenery: people keep their own parts.
    bake(scene);

    const trash = TRASH_SPOTS.map((spot, i) => {
        const g = group(scene, spot.x, 0, spot.z);
        if (i % 2) cyl(g, 0.22, 0.18, 0.5, C.red, 0, 0.25, 0, 8).rotation.z = 1.4;
        else add(g, new THREE.IcosahedronGeometry(0.35, 0), '#f1f5f9', 0, 0.3, 0);
        bulb(g, 0, 1.2, 0, 0.14);
        return bake(g, false);
    });

    const walkers = crowd(scene, touch ? 14 : 22);
    const staff = [...STALLS.map((s) => [s.building - Math.sign(s.building) * 3.4, s.z]), [5, GATE_Z - 6]].map(([x, z]) => {
        const person = makePerson('worker');
        person.position.set(x, 0, z);
        person.rotation.y = Math.abs(x) > 10 ? -Math.sign(x) * (Math.PI / 2) : 0;
        scene.add(person);
        return person;
    });

    // `taken` holds "ride:seat" for every human sitting down.
    const update = (dt, t, taken, speeds) => {
        for (const walk of walkers) walk(dt, t);
        staff.forEach((person, i) => person.userData.animate(t + i, { wave: Math.sin(t * 0.4 + i * 2) > 0.7 }));
        for (const ride of RIDES) {
            const near = camera.position.distanceTo(V(ride.x, 0, ride.z)) < (touch ? 70 : 120);
            rides[ride.id].line(dt, t, speeds(ride.id) > 0, near);
            rides[ride.id].riders.forEach(({ person, index }, i) => {
                person.visible = near && !taken.has(`${ride.id}:${index}`);
                if (person.visible) person.userData.animate(t + i, { excited: Math.sin(t * 0.8 + i * 1.9) > 0.55 });
            });
        }
    };

    return { renderer, scene, camera, rides, trash, update };
}
