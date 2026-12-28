// Everything three.js: the park, the ten rides and the people. Each ride gets an
// `update(phase)` and a list of `seats` (anchor objects that move with it), so
// the game only needs a seat's world pose to carry a rider.
import * as THREE from 'three';
import { BOOTHS, GATE_WIDTH, GATE_Z, LOOK_IDS, PARK_HALF, RIDES, STALLS, TRASH_SPOTS } from 'lib/park/world';

const TAU = Math.PI * 2;
const materials = new Map();
function mat(color, extra) {
    const key = `${color}${extra ? JSON.stringify(extra) : ''}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra }));
    return materials.get(key);
}

function mesh(parent, geometry, color, x = 0, y = 0, z = 0, extra) {
    const m = new THREE.Mesh(geometry, mat(color, extra));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
}
const box = (p, w, h, d, c, x, y, z, e) => mesh(p, new THREE.BoxGeometry(w, h, d), c, x, y, z, e);
const cyl = (p, rt, rb, h, c, x, y, z, seg = 16) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
const ball = (p, r, c, x, y, z, e) => mesh(p, new THREE.SphereGeometry(r, 16, 12), c, x, y, z, e);
const group = (p, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
};

function beam(parent, a, b, radius, color) {
    const dir = b.clone().sub(a);
    const m = cyl(parent, radius, radius, dir.length(), color, 0, 0, 0, 8);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function textSprite(text, { size = 1, bg = 'rgba(15,23,42,0.85)', color = '#fff' } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(4, 4, 504, 104, 40);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = 'bold 54px Heebo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 256, 60, 480);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    sprite.scale.set(size * 4.6, size, 1);
    return sprite;
}

// --- The artwork: flat cut-outs of the original pictures, lit by nothing so the
// colours stay exactly as drawn.
const textures = new Map();
function art(name) {
    if (!textures.has(name)) {
        const texture = new THREE.TextureLoader().load(`/luna-park/${name}.webp`);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        textures.set(name, texture);
    }
    return textures.get(name);
}
function cutout(name) {
    const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const material = new THREE.MeshBasicMaterial({ map: art(name), alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const m = new THREE.Mesh(geometry, material);
    m.visible = false;
    return m;
}
// Stands a cut-out at its real proportions once its picture has arrived.
function size(m, width, height, mirror = 1) {
    const image = m.material.map.image;
    if (!image) return;
    const aspect = image.width / image.height;
    if (width) m.scale.set(width, width / aspect, 1);
    else m.scale.set(height * aspect * mirror, height, 1);
    m.visible = true;
}
const yawTo = (from, camera) => Math.atan2(camera.position.x - from.x, camera.position.z - from.z);

const PERSON_HEIGHT = 4.2;
const UP = new THREE.Vector3(0, 1, 0);
const turned = new THREE.Quaternion();

// A character that always faces the camera and looks the way it is walking.
export function makePerson(look, name) {
    const g = new THREE.Group();
    const body = cutout(look);
    g.add(body);
    if (name) {
        const label = textSprite(name, { size: 0.55 });
        label.position.y = PERSON_HEIGHT + 0.6;
        g.add(label);
    }
    let current = look;
    let mirror = 1;
    const last = new THREE.Vector3();
    g.userData.setLook = (next) => {
        if (next === current) return;
        current = next;
        body.material.map = art(next);
    };
    g.userData.walk = (t, moving) => (body.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.22 : 0);
    g.userData.face = (camera) => {
        const yaw = yawTo(g.position, camera);
        const sideways = (g.position.x - last.x) * Math.cos(yaw) - (g.position.z - last.z) * Math.sin(yaw);
        if (Math.abs(sideways) > 0.01) mirror = sideways < 0 ? -1 : 1;
        last.copy(g.position);
        body.quaternion.copy(g.quaternion).invert().multiply(turned.setFromAxisAngle(UP, yaw));
        size(body, 0, PERSON_HEIGHT, mirror);
    };
    return g;
}

function seatAt(parent, x, y, z, ry = 0) {
    const anchor = group(parent, x, y, z);
    anchor.rotation.y = ry;
    return anchor;
}

// --- Roller coasters -------------------------------------------------------
function coaster(root, ride, { track, rail, car, points }) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => V(ride.x + x, y, ride.z + z)), true, 'centripetal');
    const length = curve.getLength();
    const N = 400;
    // Time to reach each step of the track: slow on the hills, fast in the dips.
    const top = Math.max(...points.map((p) => p[1]));
    const times = [0];
    for (let i = 1; i <= N; i++) {
        const y = curve.getPointAt((i - 0.5) / N).y;
        times.push(times[i - 1] + length / N / Math.sqrt(30 + 2 * 9 * (top - y)));
    }
    const lap = times[N];
    const uAt = (time) => {
        const t = ((time % lap) + lap) % lap;
        let lo = 0;
        let hi = N;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (times[mid] <= t) lo = mid;
            else hi = mid;
        }
        return (lo + (t - times[lo]) / (times[hi] - times[lo])) / N;
    };

    const up = V(0, 1, 0);
    const offset = (u, side) => {
        const t = curve.getTangentAt(u);
        return curve.getPointAt(u).addScaledVector(new THREE.Vector3().crossVectors(t, up).normalize(), side);
    };
    for (const side of [-0.8, 0.8]) {
        const path = new THREE.CatmullRomCurve3(Array.from({ length: 200 }, (_, i) => offset(i / 200, side)), true);
        mesh(root, new THREE.TubeGeometry(path, 400, 0.18, 8, true), rail);
    }
    for (let i = 0; i < 160; i++) {
        const u = i / 160;
        beam(root, offset(u, -0.8), offset(u, 0.8), 0.1, track);
        const p = curve.getPointAt(u);
        if (i % 5 === 0 && p.y > 1.5) beam(root, V(p.x, 0, p.z), V(p.x, p.y - 0.2, p.z), 0.22, '#e2e8f0');
    }

    const seats = [];
    const cars = Array.from({ length: 6 }, (_, i) => {
        const c = new THREE.Group();
        root.add(c);
        box(c, 2, 0.6, 2.4, car, 0, 0.5, 0);
        box(c, 2, 0.7, 0.2, car, 0, 1.1, -1.1);
        if (i === 0) ball(c, 0.8, track, 0, 0.7, 1.3);
        for (const x of [-0.45, 0.45]) seats.push(seatAt(c, x, 0.3, 0));
        return c;
    });
    const gap = 3 / length;
    const look = new THREE.Vector3();
    return {
        seats,
        update(phase) {
            const head = uAt(phase);
            cars.forEach((c, i) => {
                const u = (head - i * gap + 1) % 1;
                c.position.copy(curve.getPointAt(u));
                look.copy(c.position).add(curve.getTangentAt(u));
                c.lookAt(look);
            });
        }
    };
}

// --- The other rides -------------------------------------------------------
const builders = {
    dragon: (root, ride) =>
        coaster(root, ride, {
            track: '#0f766e', rail: '#e5484d', car: '#1e3a8a',
            points: [[0, 2, 22], [-18, 3, 20], [-28, 12, 6], [-24, 24, -14], [-8, 6, -24], [8, 17, -18], [18, 4, -24], [28, 11, -6], [22, 3, 10], [14, 7, 20]]
        }),
    flume(root, ride) {
        const water = cyl(root, 1, 1, 0.3, '#22b8cf', ride.x, 0.2, ride.z, 40);
        water.scale.set(20, 1, 14);
        for (let i = 0; i < 14; i++) {
            const rock = mesh(root, new THREE.DodecahedronGeometry(3 + (i % 3)), '#8d8178', ride.x + ((i * 7) % 17) - 8, 2 + (i % 4) * 2, ride.z - 14 + ((i * 5) % 7));
            rock.rotation.set(i, i * 2, 0);
        }
        return coaster(root, ride, {
            track: '#38bdf8', rail: '#b45309', car: '#92400e',
            points: [[0, 2, 22], [-18, 2, 14], [-24, 7, 0], [-14, 18, -14], [0, 20, -18], [10, 12, -6], [14, 2, 4], [24, 2, 12], [16, 2, 21]]
        });
    },
    pendulum(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        for (const x of [-7, 7]) for (const z of [-5, 5]) beam(base, V(x, 0, z), V(x * 0.15, 17, 0), 0.6, '#0f766e');
        ball(base, 1.8, '#e5484d', 0, 17, 0);
        const arm = group(base, 0, 17, 0);
        beam(arm, V(0, 0, 0), V(0, -12, 0), 0.6, '#facc15');
        const disc = group(arm, 0, -13, 0);
        mesh(disc, new THREE.TorusGeometry(4, 0.6, 10, 36), '#e5484d').rotation.x = Math.PI / 2;
        cyl(disc, 3.6, 3.6, 0.4, '#0f766e', 0, 0, 0, 32);
        const seats = [];
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            box(disc, 1, 1.3, 0.3, '#1e293b', Math.sin(a) * 4.3, 0.2, Math.cos(a) * 4.3);
            seats.push(seatAt(disc, Math.sin(a) * 4.9, -0.8, Math.cos(a) * 4.9, a));
        }
        return {
            seats,
            update(phase) {
                arm.rotation.z = Math.sin(phase * 0.9) * 1.6;
                disc.rotation.y = phase * 1.1;
            }
        };
    },
    ferris(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        const R = 15;
        const hub = group(base, 0, R + 4, 0);
        for (const z of [-2, 2]) for (const x of [-8, 8]) beam(base, V(x, 0, z), V(0, R + 4, z), 0.45, '#f8fafc');
        const wheel = group(hub);
        for (const z of [-1.3, 1.3]) mesh(wheel, new THREE.TorusGeometry(R, 0.25, 8, 72), '#ec4899', 0, 0, z);
        const gondolas = [];
        const seats = [];
        const colors = ['#f43f5e', '#f59e0b', '#22c55e', '#06b6d4', '#8b5cf6', '#f97316'];
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            for (const z of [-1.3, 1.3]) beam(wheel, V(0, 0, z), V(Math.cos(a) * R, Math.sin(a) * R, z), 0.1, '#fbcfe8');
            ball(wheel, 0.4, '#fef08a', Math.cos(a) * R, Math.sin(a) * R, 1.6, { emissive: '#facc15' });
            beam(wheel, V(Math.cos(a) * R, Math.sin(a) * R, 1.3), V(Math.cos(a) * R, Math.sin(a) * R, 3.6), 0.12, '#e2e8f0');
            const g = group(hub);
            box(g, 2.4, 1, 2.2, colors[i % 6], 0, -1.9, 0);
            cyl(g, 0.2, 1.7, 0.7, colors[i % 6], 0, 0.2, 0);
            for (const x of [-1.1, 1.1]) beam(g, V(x, -1.5, 0), V(x, 0, 0), 0.07, '#e2e8f0');
            seats.push(seatAt(g, 0, -2.3, 0));
            gondolas.push({ g, a });
        }
        return {
            seats,
            update(phase) {
                const turn = phase * 0.14 - Math.PI / 2;
                wheel.rotation.z = turn;
                for (const { g, a } of gondolas) g.position.set(Math.cos(a + turn) * R, Math.sin(a + turn) * R, 3.6);
            }
        };
    },
    carousel(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        cyl(base, 8, 8.4, 0.6, '#be185d', 0, 0.3, 0, 40);
        const spin = group(base);
        cyl(spin, 0.8, 0.8, 7, '#fbbf24', 0, 4, 0);
        cyl(spin, 0.3, 8.6, 2.6, '#f43f5e', 0, 8.3, 0, 12);
        ball(spin, 0.6, '#fde047', 0, 9.9, 0);
        const seats = [];
        const horses = Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * TAU;
            const h = group(spin, Math.cos(a) * 6, 2, Math.sin(a) * 6);
            h.rotation.y = -a;
            cyl(h, 0.08, 0.08, 6, '#fde68a', 0, 2, 0);
            const color = i % 2 ? '#f8fafc' : '#a16207';
            box(h, 0.7, 0.8, 1.9, color, 0, 0, 0);
            box(h, 0.45, 1.1, 0.5, color, 0, 0.7, 1);
            box(h, 0.4, 0.4, 0.8, color, 0, 1.2, 1.3);
            for (const x of [-0.25, 0.25]) for (const z of [-0.7, 0.7]) box(h, 0.18, 0.8, 0.18, color, x, -0.7, z);
            seats.push(seatAt(h, 0, -0.3, -0.1));
            return h;
        });
        return {
            seats,
            update(phase) {
                spin.rotation.y = -phase * 0.6;
                horses.forEach((h, i) => (h.position.y = 2.1 + Math.sin(phase * 2.4 + i * 1.3) * 0.5));
            }
        };
    },
    pirate(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        for (const x of [-5, 5]) for (const z of [-6, 6]) beam(base, V(x, 0, z), V(x * 0.2, 14, 0), 0.4, '#475569');
        const swing = group(base, 0, 14, 0);
        const boat = group(swing, 0, -11, 0);
        box(boat, 4.5, 1.6, 10, '#92400e');
        for (const z of [-6, 6]) box(boat, 3.5, 2.6, 2.4, '#78350f', 0, 0.8, z);
        for (const z of [-4, 4]) beam(swing, V(0, 0, 0), V(0, -10.5, z), 0.2, '#cbd5e1');
        cyl(boat, 0.15, 0.15, 5, '#451a03', 0, 3, 0);
        box(boat, 0.1, 2, 3, '#111827', 0, 4.4, 1.6);
        const seats = [];
        for (let row = 0; row < 6; row++) for (const x of [-1, 1]) seats.push(seatAt(boat, x, 0.3, -4 + row * 1.6, row < 3 ? 0 : Math.PI));
        return { seats, update: (phase) => (swing.rotation.x = Math.sin(phase * 1.2) * 1.05) };
    },
    tower(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        cyl(base, 1.1, 1.5, 32, '#e11d48', 0, 16, 0);
        ball(base, 1.8, '#fde047', 0, 33, 0, { emissive: '#a16207' });
        const ring = group(base);
        cyl(ring, 3, 3, 0.7, '#1d4ed8', 0, 0, 0, 24);
        const seats = [];
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            box(ring, 0.9, 1.4, 0.3, '#facc15', Math.sin(a) * 2.6, 0.9, Math.cos(a) * 2.6);
            seats.push(seatAt(ring, Math.sin(a) * 3.2, -0.1, Math.cos(a) * 3.2, a));
        }
        return {
            seats,
            update(phase) {
                // Climb slowly, hang, drop, rest.
                const t = ((phase % 14) + 14) % 14;
                const h = t < 7 ? t / 7 : t < 9 ? 1 : t < 10.5 ? 1 - ((t - 9) / 1.5) ** 2 : 0;
                ring.position.y = 1.5 + h * 27;
            }
        };
    },
    swings(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        cyl(base, 1, 1.6, 13, '#7c3aed', 0, 6.5, 0);
        const spin = group(base, 0, 13, 0);
        cyl(spin, 7, 6, 1, '#f59e0b', 0, 0, 0, 24);
        cyl(spin, 0.2, 7, 2, '#7c3aed', 0, 1.5, 0, 12);
        const seats = [];
        const arms = Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * TAU;
            const pivot = group(spin, Math.sin(a) * 6.4, 0, Math.cos(a) * 6.4);
            pivot.rotation.y = a;
            const arm = group(pivot);
            for (const x of [-0.45, 0.45]) beam(arm, V(x, 0, 0), V(x, -8, 0), 0.05, '#e2e8f0');
            box(arm, 1.2, 0.25, 0.9, '#06b6d4', 0, -8, 0);
            seats.push(seatAt(arm, 0, -8.5, 0, Math.PI / 2));
            return arm;
        });
        let last = 0;
        let lastTime = performance.now();
        let fling = 0;
        return {
            seats,
            update(phase) {
                spin.rotation.y = phase * 0.9;
                // The faster it spins, the further the seats fly out.
                const now = performance.now();
                const rate = Math.min(3, Math.abs(phase - last) / Math.max(0.001, (now - lastTime) / 1000));
                last = phase;
                lastTime = now;
                fling += (Math.min(1.1, rate * 0.45) - fling) * 0.03;
                for (const arm of arms) arm.rotation.x = -fling;
            }
        };
    },
    teacups(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        cyl(base, 10, 10.3, 0.5, '#0f766e', 0, 0.25, 0, 40);
        const floor = group(base, 0, 0.5, 0);
        ball(floor, 1.6, '#f472b6', 0, 1.6, 0);
        cyl(floor, 0.5, 1.2, 1.2, '#f472b6', 0, 0.6, 0);
        const seats = [];
        const colors = ['#f43f5e', '#3b82f6', '#eab308', '#a855f7', '#22c55e', '#f97316'];
        const cups = Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * TAU;
            const c = group(floor, Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5);
            const side = mesh(c, new THREE.CylinderGeometry(2.1, 1.3, 1.8, 24, 1, true), colors[i], 0, 1, 0, { side: THREE.DoubleSide });
            side.castShadow = false;
            cyl(c, 1.35, 1.35, 0.2, colors[i], 0, 0.15, 0, 24);
            mesh(c, new THREE.TorusGeometry(0.6, 0.17, 8, 20), colors[i], 2.2, 1.1, 0);
            for (const x of [-0.8, 0.8]) seats.push(seatAt(c, x, 0, 0, x < 0 ? Math.PI / 2 : -Math.PI / 2));
            return c;
        });
        return {
            seats,
            update(phase) {
                floor.rotation.y = phase * 0.45;
                cups.forEach((c, i) => (c.rotation.y = -phase * (1.1 + (i % 3) * 0.4)));
            }
        };
    },
    bumper(root, ride) {
        const base = group(root, ride.x, 0, ride.z);
        box(base, 24, 0.3, 18, '#334155', 0, 0.15, 0);
        for (const [w, d, x, z] of [[25, 1, 0, -9.5], [25, 1, 0, 9.5], [1, 18, -12.5, 0], [1, 18, 12.5, 0]]) box(base, w, 1, d, '#facc15', x, 0.5, z);
        for (const x of [-12, 12]) for (const z of [-9, 9]) cyl(base, 0.3, 0.3, 7, '#e2e8f0', x, 3.5, z);
        box(base, 26, 0.3, 20, '#dc2626', 0, 7, 0, { transparent: true, opacity: 0.45 });
        const seats = [];
        const colors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#06b6d4', '#ec4899'];
        const cars = colors.map((color) => {
            const c = group(base);
            cyl(c, 1.2, 1.35, 0.6, '#111827', 0, 0.6, 0);
            box(c, 1.6, 0.7, 2, color, 0, 1.1, 0);
            box(c, 1.6, 0.9, 0.3, color, 0, 1.5, -0.9);
            beam(c, V(0, 1.2, -1), V(0, 6.8, -1), 0.05, '#94a3b8');
            seats.push(seatAt(c, 0, 0.6, -0.1));
            return c;
        });
        const at = (i, t) => [Math.sin(t * (0.53 + i * 0.071) + i * 2.4) * 10, Math.sin(t * (0.71 + i * 0.053) + i * 1.7) * 7];
        return {
            seats,
            update(phase) {
                cars.forEach((c, i) => {
                    const [x, z] = at(i, phase);
                    const [nx, nz] = at(i, phase + 0.05);
                    c.position.set(x, 0, z);
                    c.rotation.y = Math.atan2(nx - x, nz - z);
                });
            }
        };
    }
};

// --- The park itself -------------------------------------------------------
function scenery(scene) {
    const ground = mesh(scene, new THREE.PlaneGeometry(600, 600), '#83bf5a');
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    const path = (w, d, x, z) => (box(scene, w, 0.06, d, '#e7d3ac', x, 0.03, z).castShadow = false);
    path(12, 120, 0, 54);
    path(124, 6, 0, 37);
    path(116, 5, 0, -14);
    path(106, 5, 0, -31);
    path(40, 34, 0, 98);
    for (const ride of RIDES) path(8, 8, ride.entry.x, ride.entry.z);

    // Fence, with the gate gap in the south side.
    const post = (x, z) => {
        cyl(scene, 0.2, 0.2, 2.4, '#f8fafc', x, 1.2, z, 6);
        ball(scene, 0.28, '#f43f5e', x, 2.5, z);
    };
    for (let v = -PARK_HALF; v <= PARK_HALF; v += 4) {
        post(v, -PARK_HALF);
        post(-PARK_HALF, v);
        post(PARK_HALF, v);
        if (Math.abs(v) > 16) post(v, GATE_Z);
    }
    for (const y of [0.9, 1.8]) {
        for (const x of [-PARK_HALF, PARK_HALF]) box(scene, 0.15, 0.15, PARK_HALF * 2, '#f8fafc', x, y, 0);
        box(scene, PARK_HALF * 2, 0.15, 0.15, '#f8fafc', 0, y, -PARK_HALF);
        for (const x of [-48, 48]) box(scene, 64, 0.15, 0.15, '#f8fafc', x, y, GATE_Z);
    }

    // The entrance gate, readable from both sides.
    const gates = [0, Math.PI].map((turn) => {
        const m = cutout('gate');
        m.material.side = THREE.FrontSide;
        m.position.set(0, 0, GATE_Z + (turn ? -0.05 : 0.05));
        m.rotation.y = turn;
        scene.add(m);
        return m;
    });
    for (const booth of BOOTHS) {
        const label = textSprite('🎟️ קופה · חינם', { size: 0.9 });
        label.position.set(booth.x, 7.6, booth.z);
        scene.add(label);
    }
    for (const stall of STALLS) {
        box(scene, 4, 1.3, 2.4, '#fff7ed', stall.x, 0.65, stall.z);
        for (const x of [-1.8, 1.8]) cyl(scene, 0.1, 0.1, 3.6, '#92400e', stall.x + x, 1.8, stall.z - 1, 6);
        for (let i = 0; i < 6; i++) box(scene, 0.75, 0.25, 3, i % 2 ? '#fff7ed' : '#ef4444', stall.x - 1.9 + i * 0.76, 3.7, stall.z);
        const label = textSprite('🍿 דוכן', { size: 0.9 });
        label.position.set(stall.x, 4.9, stall.z);
        scene.add(label);
    }

    // Trees and lamps on a fixed pattern, kept off the paths and the rides.
    const clear = (x, z) =>
        Math.abs(x) > 9 && Math.abs(z - 37) > 6 && Math.abs(z + 14) > 6 && Math.abs(z + 31) > 5 &&
        RIDES.every((r) => Math.hypot(x - r.x, z - r.z) > (r.width * 0.65) && Math.hypot(x - r.entry.x, z - r.entry.z) > 8) &&
        STALLS.every((s) => Math.hypot(x - s.x, z - s.z) > 6);
    for (let i = 0; i < 420; i++) {
        const outside = i >= 260;
        const x = outside ? Math.sin(i * 7.13) * (92 + (i % 45)) : ((i * 61.803) % 154) - 77;
        const z = outside ? Math.cos(i * 7.13) * (110 + (i % 45)) : ((i * 37.91) % 154) - 77;
        if (!outside && (i % 2 || !clear(x, z))) continue;
        if (outside && Math.abs(x) < 45 && z > 0) continue;
        const s = 0.8 + (i % 5) * 0.12;
        cyl(scene, 0.3 * s, 0.4 * s, 2 * s, '#92400e', x, s, z, 6);
        ball(scene, 1.7 * s, ['#16a34a', '#15803d', '#22c55e', '#f9a8d4'][i % 9 === 0 ? 3 : i % 3], x, 3 * s, z);
    }
    for (let z = 8; z <= 72; z += 16) {
        for (const x of [-6.8, 6.8]) {
            cyl(scene, 0.12, 0.16, 4, '#334155', x, 2, z, 6);
            ball(scene, 0.45, '#fef9c3', x, 4.2, z, { emissive: '#fde047' });
        }
    }
    for (let i = 0; i < 24; i++) {
        const x = Math.sin(i * 2.7) * 90;
        const z = Math.cos(i * 1.9) * 90;
        const cloud = group(scene, x * 1.6, 55 + (i % 4) * 7, z * 1.6);
        for (let j = 0; j < 4; j++) ball(cloud, 4 - (j % 2), '#ffffff', j * 4 - 6, j % 2, 0, { emissive: '#94a3b8' }).castShadow = false;
    }
    return gates;
}

export function buildPark(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !window.matchMedia('(pointer: coarse)').matches;
    renderer.shadowMap.autoUpdate = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#a9dbff');
    scene.fog = new THREE.Fog('#cfe9ff', 160, 360);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 700);
    scene.add(new THREE.HemisphereLight('#e0f2fe', '#4d7c0f', 1.5));
    const sun = new THREE.DirectionalLight('#fff7d6', 1.8);
    sun.position.set(60, 100, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, far: 260 });
    scene.add(sun);

    const gates = scenery(scene);

    const rides = {};
    for (const ride of RIDES) {
        const model = group(scene);
        rides[ride.id] = builders[ride.id](model, ride);
        rides[ride.id].update(0);
        model.visible = false;
        const picture = cutout(ride.id);
        picture.position.set(ride.x, 0.1, ride.z);
        scene.add(picture);
        Object.assign(rides[ride.id], { model, picture });
        const label = textSprite(`${ride.icon} ${ride.name}`, { size: 1 });
        label.position.set(ride.entry.x, 6, ride.entry.z);
        scene.add(label);
        // Control panel next to the entry.
        box(scene, 1, 1.2, 0.5, '#334155', ride.entry.x + 3, 0.6, ride.entry.z);
        ball(scene, 0.22, '#22c55e', ride.entry.x + 3, 1.35, ride.entry.z, { emissive: '#166534' });
        const broken = textSprite('🔧 מקולקל!', { size: 1.4, bg: '#b91c1c' });
        broken.position.set(ride.entry.x, 7.5, ride.entry.z);
        broken.visible = false;
        scene.add(broken);
        rides[ride.id].broken = broken;
    }

    const trash = TRASH_SPOTS.map((spot, i) => {
        const g = group(scene, spot.x, 0, spot.z);
        if (i % 2) cyl(g, 0.22, 0.18, 0.5, '#ef4444', 0, 0.25, 0, 8).rotation.z = 1.4;
        else mesh(g, new THREE.IcosahedronGeometry(0.35, 0), '#f1f5f9', 0, 0.3, 0);
        ball(g, 0.12, '#fde047', 0, 1.2, 0, { emissive: '#eab308' });
        return g;
    });

    // Computer visitors, strolling the avenue and the cross paths.
    const strollers = Array.from({ length: 14 }, (_, i) => {
        const person = makePerson(LOOK_IDS[i % LOOK_IDS.length]);
        scene.add(person);
        return person;
    });
    const staff = [...STALLS.map((s) => [s.x, s.z - 2.4]), [5, GATE_Z - 6]].map(([x, z]) => {
        const person = makePerson('worker');
        person.position.set(x, 0, z);
        scene.add(person);
        return person;
    });
    const stroll = (t) => {
        strollers.forEach((p, i) => {
            const along = Math.sin(t * (0.04 + (i % 4) * 0.008) + i * 1.7);
            if (i % 2) p.position.set((i % 3) * 2 - 2, 0, 40 + along * 34);
            else p.position.set(along * 55, 0, 36 + (i % 3));
            p.userData.walk(t * 0.6, true);
        });
    };
    // Every cut-out turns to the camera; a ride swaps to its model when `live`.
    const frame = (live) => {
        for (const person of [...strollers, ...staff]) person.userData.face(camera);
        for (const gate of gates) size(gate, GATE_WIDTH);
        for (const ride of RIDES) {
            const { model, picture } = rides[ride.id];
            model.visible = live.has(ride.id);
            picture.rotation.y = yawTo(picture.position, camera);
            size(picture, ride.width);
            if (model.visible) picture.visible = false;
        }
    };

    return { renderer, scene, camera, rides, trash, stroll, frame };
}
