// The ten rides, modelled on the artwork. Each builder draws into `root` and
// returns `seats` (anchors that move with the ride) and `update(phase, time)`.
import * as THREE from 'three';
import { add, ball, beam, box, bulb, C, capsule, cyl, faceDisc, group, mat, ornate, paintedMat, rays, star, stripes, TAU, torus, V } from './kit';

function seatAt(parent, x, y, z, ry = 0) {
    const anchor = group(parent, x, y, z);
    anchor.rotation.y = ry;
    return anchor;
}

// --- Shared decorations ----------------------------------------------------
export function bush(p, x, z, s = 1, flowers = null, y = 0) {
    for (const [dx, dy, dz, r] of [[0, 0.45, 0, 0.7], [0.55, 0.3, 0.2, 0.5], [-0.5, 0.3, -0.2, 0.52]]) ball(p, r * s, C.leaf, x + dx * s, y + dy * s, z + dz * s, 8);
    if (flowers) for (let i = 0; i < 7; i++) ball(p, 0.16 * s, flowers, x + Math.sin(i * 2.4) * 0.55 * s, y + (0.75 + (i % 3) * 0.15) * s, z + Math.cos(i * 2.4) * 0.5 * s, 6);
}
export function lamp(p, x, z, h = 4.5, y = 0) {
    cyl(p, 0.3, 0.45, 0.5, C.navy, x, y + 0.25, z, 8);
    cyl(p, 0.1, 0.14, h, C.deep, x, y + h / 2, z, 6);
    ball(p, 0.42, mat('#fff1bd', true), x, y + h + 0.25, z);
    cyl(p, 0.05, 0.5, 0.35, C.navy, x, y + h + 0.75, z, 8);
    ball(p, 0.14, C.gold, x, y + h + 1, z, 6);
}
// A round railing with gold knobs, open towards +z (the entrance).
function fence(p, r, y = 0, color = C.navy, gap = 0.55) {
    const n = Math.round(r * 3.4);
    for (let i = 0; i <= n; i++) {
        const a = gap / 2 + (i / n) * (TAU - gap);
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        cyl(p, 0.09, 0.09, 1.2, color, x, y + 0.6, z, 6);
        ball(p, 0.14, C.gold, x, y + 1.27, z, 6);
        if (i < n) {
            const b = gap / 2 + ((i + 1) / n) * (TAU - gap);
            for (const h of [0.45, 1.05]) beam(p, V(x, y + h, z), V(Math.sin(b) * r, y + h, Math.cos(b) * r), 0.05, color, 4);
        }
    }
}
// The stone island every ride stands on, with its flower beds.
export function island(p, r, flowers = C.pink) {
    cyl(p, r, r + 0.35, 0.22, C.stone, 0, 0.11, 0, 64);
    cyl(p, r - 0.7, r - 0.7, 0.04, '#e8b49c', 0, 0.23, 0, 64);
    const stones = Math.round(r * 4.4);
    for (let i = 0; i < stones; i++) {
        const a = (i / stones) * TAU;
        const kerb = box(p, (TAU * r) / stones - 0.08, 0.42, 0.55, i % 2 ? '#d8c2a6' : '#c7ad90', Math.sin(a) * r, 0.26, Math.cos(a) * r);
        kerb.rotation.y = a;
    }
    for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU;
        if (Math.cos(a) > 0.82) continue;
        const x = Math.sin(a) * (r - 1.1);
        const z = Math.cos(a) * (r - 1.1);
        bush(p, x, z, 0.8 + (i % 3) * 0.14, [flowers, C.white, null, C.red][i % 4], 0.2);
        if (i % 4 === 2) {
            cyl(p, 0.14, 0.18, 0.7, C.wood, x, 0.55, z, 6);
            for (let k = 0; k < 4; k++) add(p, new THREE.ConeGeometry(0.75 - k * 0.14, 1.3, 9), C.leaf2, x, 1.5 + k * 0.62, z);
        }
    }
    const rail = Math.round(r * 2.6);
    for (let i = 0; i <= rail; i++) {
        const a = 0.62 + (i / rail) * (TAU - 1.24);
        const x = Math.sin(a) * (r - 0.2);
        const z = Math.cos(a) * (r - 0.2);
        cyl(p, 0.06, 0.06, 0.9, C.navy, x, 0.9, z, 6);
        ball(p, 0.1, C.gold, x, 1.4, z, 6);
        if (i < rail) {
            const b = 0.62 + ((i + 1) / rail) * (TAU - 1.24);
            beam(p, V(x, 1.22, z), V(Math.sin(b) * (r - 0.2), 1.22, Math.cos(b) * (r - 0.2)), 0.04, C.navy, 4);
        }
    }
    for (const s of [-1, 1]) {
        lamp(p, s * r * 0.52, r * 0.8, 3.6, 0.2);
        box(p, 0.9, 1.5, 0.9, C.cream, s * r * 0.58, 0.95, r * 0.82 - 0.4);
        star(p, 0.34, s * r * 0.58, 1.05, r * 0.82 + 0.1);
        ball(p, 0.3, C.gold, s * r * 0.58, 1.95, r * 0.82 - 0.4);
    }
}
// A striped tent roof with a gold finial.
function tent(p, r, h, y, a, b, segments = 16) {
    add(p, new THREE.ConeGeometry(r, h, segments * 2, 1, true), stripes(a, b, segments), 0, y + h / 2, 0);
    ball(p, r * 0.07, C.gold, 0, y + h + r * 0.04, 0);
    star(p, r * 0.11, 0, y + h + r * 0.18, 0);
    for (let i = 0; i < segments * 2; i++) {
        const angle = (i / (segments * 2)) * TAU;
        bulb(p, Math.sin(angle) * r, y - 0.05, Math.cos(angle) * r, 0.18);
    }
}
function booth(p, x, z, y = 0) {
    box(p, 2.6, 2.6, 2.4, C.teal, x, y + 1.3, z);
    box(p, 1.8, 1.1, 0.08, '#bfe6ff', x, y + 1.6, z + 1.22);
    box(p, 2.8, 0.25, 2.6, C.gold, x, y + 2.7, z);
    add(p, new THREE.ConeGeometry(2.1, 1.2, 8), stripes(C.red, C.cream, 8), x, y + 3.4, z);
    ball(p, 0.2, C.gold, x, y + 4.1, z);
}
// An open station: posts, arches of bulbs and a rounded striped roof.
function station(p, x, z, w, d, a = C.navy, b = C.gold, y = 0) {
    box(p, w, 0.4, d, C.stone, x, y + 0.2, z);
    for (const sx of [-1, -0.33, 0.33, 1]) {
        for (const sz of [-1, 1]) {
            cyl(p, 0.18, 0.22, 3.6, C.teal, x + (sx * (w - 0.6)) / 2, y + 2.2, z + (sz * (d - 0.6)) / 2, 8);
            ball(p, 0.22, C.gold, x + (sx * (w - 0.6)) / 2, y + 4.1, z + (sz * (d - 0.6)) / 2, 6);
        }
    }
    box(p, w + 0.3, 0.35, d + 0.3, C.gold, x, y + 4.1, z);
    const roof = add(p, new THREE.CylinderGeometry(d / 2, d / 2, w, 32, 1, true, 0, Math.PI), stripes(a, b, 26), x, y + 4.25, z);
    roof.rotation.z = Math.PI / 2;
    roof.scale.x = 0.55;
    for (const s of [-1, 1]) {
        const end = add(p, new THREE.CircleGeometry(d / 2, 20, 0, Math.PI), paintedMat(`end-${a}`, 4, 4, (ctx) => {
            ctx.fillStyle = a;
            ctx.fillRect(0, 0, 4, 4);
        }, { side: THREE.DoubleSide }), x + (s * w) / 2, y + 4.25, z);
        end.rotation.y = Math.PI / 2;
        end.scale.y = 0.55;
    }
    ornate(p, w * 0.42, 1.5, a, x, y + 4.95, z + d / 2 + 0.25, '★');
    for (let i = 0; i <= 14; i++) bulb(p, x - w / 2 + (i * w) / 14, y + 4.1, z + d / 2 + 0.2, 0.15);
    star(p, 0.9, x, y + 4.25 + d * 0.3, z + d * 0.28);
}

// --- Tracks: coaster and water ride ----------------------------------------
// Dense samples with an "up" direction, so a train can go through a loop.
function makeTrack(points, loop) {
    const spline = new THREE.CatmullRomCurve3(points, true, 'centripetal');
    const pos = [];
    const up = [];
    for (let i = 0; i < 360; i++) {
        const u = i / 360;
        const p = spline.getPoint(u);
        pos.push(p);
        up.push(V(0, 1, 0));
        if (loop && i === Math.round(loop.at * 360)) {
            const forward = spline.getTangent(u).setY(0).normalize();
            const side = V(forward.z, 0, -forward.x);
            const centre = p.clone().add(V(0, loop.r, 0));
            for (let j = 1; j < 80; j++) {
                const a = (j / 80) * TAU;
                const shift = side.clone().multiplyScalar((j / 80) * 2.4);
                const q = centre.clone().addScaledVector(forward, Math.sin(a) * loop.r).add(V(0, -Math.cos(a) * loop.r, 0)).add(shift);
                pos.push(q);
                up.push(centre.clone().add(shift).sub(q).normalize());
            }
            // Ease back from the sideways shift over the next stretch.
            for (let k = 1; k <= 30; k++) {
                i++;
                pos.push(spline.getPoint(i / 360).addScaledVector(side, 2.4 * (1 - k / 30)));
                up.push(V(0, 1, 0));
            }
        }
    }
    const length = [0];
    for (let i = 1; i <= pos.length; i++) length.push(length[i - 1] + pos[i % pos.length].distanceTo(pos[i - 1]));
    const total = length[pos.length];
    const top = Math.max(...pos.map((p) => p.y));
    const times = [0];
    for (let i = 1; i < length.length; i++) times.push(times[i - 1] + (length[i] - length[i - 1]) / Math.sqrt(36 + 16 * Math.max(0, top - pos[i % pos.length].y)));
    const find = (list, value) => {
        let lo = 0;
        let hi = list.length - 1;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (list[mid] <= value) lo = mid;
            else hi = mid;
        }
        return [lo, (value - list[lo]) / (list[hi] - list[lo] || 1)];
    };
    const wrap = (v, m) => ((v % m) + m) % m;
    return {
        total,
        distanceAt(time) {
            const [i, f] = find(times, wrap(time, times[times.length - 1]));
            return length[i] + f * (length[i + 1] - length[i]);
        },
        frame(distance) {
            const [i, f] = find(length, wrap(distance, total));
            const j = (i + 1) % pos.length;
            const p = pos[i % pos.length].clone().lerp(pos[j], f);
            const forward = pos[j].clone().sub(pos[i % pos.length]).normalize();
            const top2 = up[i % pos.length].clone().lerp(up[j], f);
            const right = top2.cross(forward).normalize();
            const normal = forward.clone().cross(right);
            return { p, forward, right, up: normal };
        }
    };
}
const basis = new THREE.Matrix4();
function place(object, track, distance) {
    const f = track.frame(distance);
    object.position.copy(f.p);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(f.right, f.up, f.forward));
    return f;
}
function tube(root, track, side, lift, radius, color) {
    const points = Array.from({ length: 300 }, (_, i) => {
        const f = track.frame((i / 300) * track.total);
        return f.p.addScaledVector(f.right, side).addScaledVector(f.up, lift);
    });
    return add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 420, radius, 6, true), color);
}
function train(root, track, count, gap, shape) {
    const seats = [];
    const cars = Array.from({ length: count }, (_, i) => {
        const c = group(root);
        shape(c, i);
        for (const x of [-0.5, 0.5]) seats.push(seatAt(c, x, 0.85, -0.1));
        return c;
    });
    return {
        seats,
        move(phase) {
            const head = track.distanceAt(phase);
            cars.forEach((c, i) => place(c, track, head - i * gap));
            return head;
        }
    };
}
function trestle(root, track, every, color) {
    for (let d = 0; d < track.total; d += every) {
        const f = track.frame(d);
        if (f.p.y < 2.2 || f.up.y < 0.9) continue;
        const spread = 0.7 + f.p.y * 0.09;
        const [a, b] = [-1, 1].map((s) => {
            const foot = V(f.p.x + f.right.x * s * spread, 0.2, f.p.z + f.right.z * s * spread);
            const head = f.p.clone().addScaledVector(f.right, s * 0.7).add(V(0, -0.35, 0));
            beam(root, foot, head, 0.24, color);
            box(root, 0.9, 0.5, 0.9, C.stone, foot.x, 0.35, foot.z);
            return { foot, head };
        });
        for (let t = 0.25; t < 1; t += 0.3) beam(root, a.foot.clone().lerp(a.head, t), b.foot.clone().lerp(b.head, t), 0.09, color, 4);
        beam(root, a.foot, b.head, 0.07, color, 4);
        ball(root, 0.22, C.gold, f.p.x, f.p.y - 0.7, f.p.z, 6);
    }
}

export const builders = {
    dragon(root) {
        island(root, 29);
        const points = [[-6, 1.6, 20], [-19, 2.5, 18], [-24, 8, 6], [-23, 19, -12], [-15, 23, -20], [-6, 14, -21], [2, 4, -17], [10, 12, -20], [19, 6, -17], [25, 8, -5], [23, 5, 9], [15, 2, 15], [8, 1.8, 20]].map((p) => V(...p));
        const track = makeTrack(points, { at: 0.52, r: 7 });
        for (const s of [-0.7, 0.7]) tube(root, track, s, 0, 0.24, C.coral);
        tube(root, track, 0, -0.45, 0.3, C.red);
        for (let d = 0; d < track.total; d += 1.2) {
            const f = track.frame(d);
            beam(root, f.p.clone().addScaledVector(f.right, -0.7), f.p.clone().addScaledVector(f.right, 0.7), 0.09, C.red, 4);
        }
        trestle(root, track, 7, C.teal);
        // The star-topped arch over the loop, and flags up the lift hill.
        let high = track.frame(0);
        for (let d = 0; d < track.total; d += 1) {
            const f = track.frame(d);
            if (f.up.y < high.up.y) high = f;
        }
        star(root, 1.6, high.p.x, high.p.y + 1.8, high.p.z);
        for (let i = 0; i < 5; i++) {
            const t = i / 5;
            const x = -21 - t * 4;
            const z = 14 - t * 24;
            const y = 7 + t * 14;
            cyl(root, 0.08, 0.08, y, C.gold, x - 1.4, y / 2, z, 5);
            box(root, 0.08, 0.8, 1.6, C.red, x - 1.4, y - 0.4, z + 0.9);
        }
        station(root, -1, 20, 13, 6.4);
        for (let i = 0; i < 3; i++) box(root, 4, 0.3, 0.7, C.stone, -1, 0.15, 25.4 - i * 0.7);
        const cars = train(root, track, 6, 2.6, (c, i) => {
            box(c, 2, 0.75, 2.3, C.navy, 0, 0.55, 0);
            box(c, 2.08, 0.16, 2.34, C.gold, 0, 0.95, 0);
            box(c, 1.7, 1.1, 0.25, C.red, 0, 1.45, -0.85);
            box(c, 1.7, 0.2, 0.8, C.red, 0, 0.9, -0.35);
            star(c, 0.35, 1.02, 0.55, 0).rotation.y = Math.PI / 2;
            star(c, 0.35, -1.02, 0.55, 0).rotation.y = Math.PI / 2;
            for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) cyl(c, 0.26, 0.26, 0.2, C.dark, x, 0.15, z, 8).rotation.z = Math.PI / 2;
            if (i === 0) {
                const nose = ball(c, 1, C.navy, 0, 0.6, 1.1, 14);
                nose.scale.set(1, 0.6, 1.2);
                ball(c, 0.4, '#cfd6df', 0, 0.6, 2.25);
                for (const x of [-0.6, 0.6]) box(c, 0.25, 0.1, 1.4, C.gold, x, 1.05, 1.3);
            }
        });
        return { seats: cars.seats, update: (phase) => cars.move(phase) };
    },

    flume(root) {
        island(root, 29, C.red);
        const points = [[-12, 1.3, 19], [-22, 1.3, 9], [-22, 4, -4], [-17, 13, -15], [-8, 18, -19], [3, 18, -16], [6, 13, -7], [9, 2, 6], [12, 1.3, 12], [22, 1.3, 8], [22, 1.3, -2], [23, 1.3, 14], [13, 1.3, 21], [0, 1.3, 20]].map((p) => V(...p));
        points.splice(9, 2, V(18, 1.3, 9));
        const track = makeTrack(points);
        cyl(root, 15, 15, 0.35, C.water, 4, 0.4, 7, 40);
        tube(root, track, 0, -0.1, 0.8, C.water);
        for (const s of [-1.25, 1.25]) {
            tube(root, track, s, 0.35, 0.3, C.red);
            tube(root, track, s, -0.1, 0.34, C.cream);
        }
        trestle(root, track, 5.5, C.wood);
        for (let i = 0; i < 70; i++) {
            const a = i * 2.4;
            const h = (i % 9) * 1.7;
            const r = (15 - h) * 0.55 * (0.5 + (i % 4) * 0.18);
            const rock = add(root, new THREE.DodecahedronGeometry(2.2 - (i % 3) * 0.35), i % 4 ? C.rock : '#877768', Math.sin(a) * r - 4, h * 0.85 + 0.8, Math.cos(a) * r * 0.55 - 9);
            rock.rotation.set(i, i * 2, i * 0.3);
            if (i % 6 === 0) bush(root, rock.position.x, rock.position.z + 1, 1, C.red, rock.position.y + 1.4);
        }
        // Tunnel portal with the smiling sun.
        for (const x of [-1.4, 7.4]) {
            cyl(root, 0.9, 1, 7, C.cream, x, 19.5, -12, 8);
            add(root, new THREE.ConeGeometry(1.3, 2, 8), C.red, x, 24, -12);
        }
        torus(root, 4.4, 0.7, C.red, 3, 21, -12, 30, Math.PI);
        box(root, 9.6, 2.6, 0.6, C.navy, 3, 24.6, -12.2);
        faceDisc(root, 1.9, 3, 25.6, -11.7);
        rays(root, 2.1, 3, 25.6, -11.8);
        const falls = Array.from({ length: 70 }, () => bulb(root, -5, 0, -1, 0.3, '#e9fbff'));
        const splash = Array.from({ length: 60 }, () => bulb(root, 9, 1, 7, 0.28, '#ffffff'));
        for (const drop of [...falls, ...splash]) drop.userData.keep = true;
        station(root, -6, 20, 12, 6, C.red, C.cream);
        const boats = train(root, track, 4, 14, (c) => {
            const log = add(c, new THREE.CylinderGeometry(1.15, 1.15, 3.4, 12, 1, false, Math.PI / 2, Math.PI), C.wood, 0, 0.9, 0);
            log.rotation.x = Math.PI / 2;
            box(c, 2.3, 0.2, 3.4, C.wood, 0, 0.35, 0);
            for (const x of [-1.08, 1.08]) capsule(c, 0.2, 3, '#a9713f', x, 0.95, 0).rotation.x = Math.PI / 2;
            for (const z of [-1.8, 1.8]) {
                cyl(c, 1.1, 1.1, 0.25, '#e0ab6c', 0, 0.8, z, 14).rotation.x = Math.PI / 2;
                torus(c, 0.6, 0.07, C.wood, 0, 0.8, z + Math.sign(z) * 0.15, 14);
            }
        });
        return {
            seats: boats.seats,
            update(phase, time) {
                const head = boats.move(phase);
                falls.forEach((d, i) => {
                    const t = (time * 0.9 + i / falls.length) % 1;
                    d.position.set(-7 + Math.sin(i * 7) * 1.1 + t * 2, 13 - t * t * 12.4, -5 + t * 6);
                    d.scale.set(1, 2.2, 1);
                });
                // Spray where a boat meets the pool.
                let wet = 0;
                for (let i = 0; i < 4; i++) {
                    const p = track.frame(head - i * 14).p;
                    wet = Math.max(wet, 1 - Math.hypot(p.x - 9, p.z - 6) / 7);
                }
                splash.forEach((d, i) => {
                    const t = (time * 1.6 + i * 0.137) % 1;
                    const a = i * 2.4;
                    d.visible = wet > 0.05 || i < 14;
                    const power = 0.3 + Math.max(0, wet);
                    d.position.set(9 + Math.sin(a) * t * 5 * power, 0.6 + Math.sin(t * Math.PI) * (1 + (i % 4)) * power * 1.5, 7 + Math.cos(a) * t * 5 * power);
                });
            }
        };
    },

    ferris(root) {
        island(root, 15);
        const R = 15;
        const H = R + 5.5;
        const hub = group(root, 0, H, -1);
        for (const z of [-3.8, 1.8]) {
            for (const x of [-9, 9]) {
                beam(root, V(x, 0.2, z), V(x * 0.06, H, z), 0.65, C.teal, 8);
                box(root, 2.8, 2.6, 2.4, C.cream, x, 1.5, z);
                box(root, 1.9, 1.7, 0.1, C.red, x, 1.5, z + 1.23);
                star(root, 0.7, x, 1.5, z + 1.35, C.gold, 8);
                for (let t = 0.15; t < 0.85; t += 0.09) bulb(root, x * (1 - t * 0.94), H * t, z + 0.7, 0.22);
            }
        }
        faceDisc(root, 3, 0, H, 1.9, 'moon');
        rays(root, 3.3, 0, H, 1.8);
        cyl(root, 0.8, 0.8, 6.4, C.gold, 0, H, -1, 12).rotation.x = Math.PI / 2;
        const wheel = group(hub);
        for (const z of [-1.5, 1.5]) {
            torus(wheel, R, 0.28, C.red, 0, 0, z, 80);
            torus(wheel, R * 0.68, 0.14, C.teal, 0, 0, z, 64);
        }
        const colors = [C.red, C.gold, C.teal, C.navy];
        const gondolas = [];
        const seats = [];
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU;
            const x = Math.cos(a) * R;
            const y = Math.sin(a) * R;
            for (const z of [-1.5, 1.5]) beam(wheel, V(0, 0, z), V(x, y, z), 0.11, C.cream, 4);
            beam(wheel, V(x, y, -1.5), V(x, y, 1.5), 0.14, C.gold, 5);
            star(wheel, 0.55, Math.cos(a + TAU / 32) * R, Math.sin(a + TAU / 32) * R, 1.85, C.gold, 8);
            for (let j = 1; j < 4; j++) {
                const b = a + (j / 4) * (TAU / 16);
                bulb(wheel, Math.cos(b) * R, Math.sin(b) * R, 1.85, 0.2);
            }
            const g = group(hub);
            const color = colors[i % 4];
            cyl(g, 1.25, 1.05, 1.1, color, 0, -2.55, 0, 10);
            torus(g, 1.25, 0.09, C.gold, 0, -2, 0, 20).rotation.x = Math.PI / 2;
            for (let j = 0; j < 8; j++) {
                const b = (j / 8) * TAU + TAU / 16;
                cyl(g, 0.06, 0.06, 1.5, C.gold, Math.sin(b) * 1.18, -1.25, Math.cos(b) * 1.18, 4);
            }
            add(g, new THREE.SphereGeometry(1.35, 12, 6, 0, TAU, 0, Math.PI / 2), color, 0, -0.55, 0).scale.y = 0.6;
            cyl(g, 0.06, 0.06, 0.6, C.gold, 0, 0.1, 0, 4);
            star(g, 0.35, 0, -2.55, 1.2, C.gold, 8);
            seats.push(seatAt(g, -0.4, -2.3, -0.2), seatAt(g, 0.4, -2.3, -0.2));
            gondolas.push({ g, a });
        }
        station(root, 0, 6.4, 9, 4.6, C.red, C.cream);
        return {
            seats,
            update(phase) {
                const turn = phase * 0.13 - Math.PI / 2;
                wheel.rotation.z = turn;
                for (const { g, a } of gondolas) g.position.set(Math.cos(a + turn) * R, Math.sin(a + turn) * R, 0);
            }
        };
    },

    pirate(root) {
        island(root, 14, C.red);
        const H = 17;
        for (const z of [-5, 5]) {
            for (const x of [-7.5, 7.5]) {
                beam(root, V(x, 0.2, z), V(x * 0.08, H, z), 0.7, z > 0 ? C.coral : C.teal, 6);
                box(root, 2.6, 1.8, 2.4, C.cream, x, 1.1, z);
                star(root, 0.9, x * 0.8, 4.4, z + 0.8, C.gold, 8);
                for (let i = 0; i < 6; i++) cyl(root, 0.18, 0.9, 0.3, i % 2 ? C.gold : C.coral, x + Math.cos((i / 5) * Math.PI) * 0.8, 2 + Math.sin((i / 5) * Math.PI) * 0.8, z + 1.2, 6);
                for (let t = 0.3; t < 0.9; t += 0.07) bulb(root, x * (1 - t * 0.92), H * t, z + 0.75, 0.2);
            }
        }
        cyl(root, 0.8, 0.8, 11.5, C.teal, 0, H, 0, 12).rotation.x = Math.PI / 2;
        faceDisc(root, 0.1, 0, H, 5.8);
        cyl(root, 2, 2, 0.5, C.navy, 0, H, 6, 20).rotation.x = Math.PI / 2;
        torus(root, 2, 0.35, C.gold, 0, H, 6.3, 24);
        star(root, 1.6, 0, H, 6.45, C.gold, 8);
        const swing = group(root, 0, H, 0);
        const boat = group(swing, 0, -13.2, 0);
        const hull = new THREE.Shape();
        hull.moveTo(-10, 3.4);
        hull.quadraticCurveTo(-7, -1.8, 0, -1.8);
        hull.quadraticCurveTo(7, -1.8, 10.5, 4.2);
        hull.lineTo(8.5, 2.2);
        hull.quadraticCurveTo(0, 0.2, -8.5, 2);
        const deep = new THREE.ExtrudeGeometry(hull, { depth: 4.2, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 1, curveSegments: 20 });
        deep.translate(0, 0, -2.1);
        add(boat, deep, C.navy);
        box(boat, 14, 0.3, 4, C.wood, 0, 0.1, 0);
        const edge = new THREE.CatmullRomCurve3([V(-10, 3.4, 0), V(-8.5, 2, 0), V(-4, 0.9, 0), V(0, 0.7, 0), V(4, 1, 0), V(8.5, 2.3, 0), V(10.5, 4.2, 0)]);
        for (const z of [-2.35, 2.35]) {
            add(boat, new THREE.TubeGeometry(edge, 40, 0.24, 6), C.gold, 0, 0, z);
            add(boat, new THREE.TubeGeometry(edge, 40, 0.2, 6), C.red, 0, -0.55, z);
            for (let i = -2; i <= 2; i++) star(boat, 0.6, i * 2.6, -0.7 + Math.abs(i) * 0.25, z + Math.sign(z) * 0.2, C.gold, 8);
        }
        // Golden figurehead at the bow.
        const lady = group(boat, 10.6, 3.6, 0);
        capsule(lady, 0.4, 0.9, C.gold, 0, 0, 0).rotation.z = -0.7;
        ball(lady, 0.45, C.gold, 0.65, 0.75, 0);
        for (let i = 0; i < 6; i++) ball(lady, 0.3 - i * 0.02, '#d9951f', 0.3 - i * 0.28, 0.9 - i * 0.25, 0);
        torus(lady, 0.75, 0.18, C.gold, 0.2, 1.2, 0, 16, Math.PI * 1.5);
        // Stern cabin, mast and sails.
        box(boat, 3, 2.6, 3.8, C.teal, -8, 3.2, 0);
        box(boat, 3.5, 0.35, 4.3, C.gold, -8, 4.6, 0);
        for (const x of [-9, -8, -7]) box(boat, 0.55, 1, 0.1, '#ffe9a8', x, 3.3, 1.96);
        cyl(boat, 0.2, 0.26, 8, C.wood, 0, 4.2, -1.9, 8);
        for (const [y, w] of [[7, 3], [4.8, 4]]) {
            beam(boat, V(-w / 2, y + 0.6, -1.9), V(w / 2, y + 0.6, -1.9), 0.12, C.wood);
            const sail = add(boat, new THREE.CylinderGeometry(0.55, 0.55, w - 0.3, 10), C.cream, 0, y + 0.1, -1.8);
            sail.rotation.z = Math.PI / 2;
        }
        box(boat, 1.3, 0.7, 0.08, C.red, 0.65, 8.4, -1.9);
        for (const z of [-2.1, 2.1]) for (const x of [-8, 8]) beam(swing, V(0, 0, z), V(x, -11, z), 0.12, C.wood, 4);
        const seats = [];
        for (let i = 0; i < 6; i++) {
            const x = -5 + i * 2;
            const y = 0.55 + (Math.abs(x) > 3 ? 0.4 : 0);
            for (const z of [-0.9, 0.9]) {
                box(boat, 0.25, 1.2, 1.3, C.red, x - Math.sign(-x) * 0.55, y + 0.6, z);
                seats.push(seatAt(boat, x, y, z, x < 0 ? Math.PI / 2 : -Math.PI / 2));
            }
        }
        for (const x of [-4, 4]) {
            box(root, 5, 0.3, 1, C.stone, x, 0.4, 7.4);
            for (let i = -2; i <= 2; i++) cyl(root, 0.1, 0.1, 1.3, C.cream, x + i, 1.1, 7.8, 6);
            box(root, 5, 0.15, 0.2, C.navy, x, 1.8, 7.8);
        }
        return { seats, update: (phase) => (swing.rotation.z = Math.sin(phase * 1.15) * 0.95) };
    },

    pendulum(root) {
        island(root, 14, C.coral);
        const H = 19;
        for (const x of [-8.5, 8.5]) {
            for (const z of [-6, 6]) {
                const top = V(x * 0.22, H, z * 0.25);
                beam(root, V(x, 0.2, z), top, 0.75, C.teal, 6);
                beam(root, V(x, 0.2, z), V(x, 0.2, z).lerp(top, 0.3), 1, C.coral, 6);
                box(root, 2.4, 1.3, 2.4, C.stone, x, 0.8, z);
                star(root, 0.75, x * 0.83, 3.6, z * 0.84 + 1, C.gold);
                for (let t = 0.45; t < 0.9; t += 0.12) box(root, 0.3, 1, 0.3, C.gold, x * (1 - t * 0.78), H * t, z * (1 - t * 0.75) + Math.sign(z) * 0.7);
            }
        }
        box(root, 6, 3, 4.4, C.teal, 0, H, 0);
        cyl(root, 2.1, 2.1, 0.6, C.coral, 0, H, 2.5, 20).rotation.x = Math.PI / 2;
        cyl(root, 1.5, 1.5, 0.3, C.navy, 0, H, 2.9, 20).rotation.x = Math.PI / 2;
        star(root, 1.2, 0, H, 3.15);
        station(root, 0, -2, 9, 5, C.teal, C.gold);
        const arm = group(root, 0, H, 0);
        box(arm, 1.4, 12, 0.9, C.teal, 0, -6, 2.6);
        box(arm, 0.8, 6, 1, C.coral, 0, -6, 2.6);
        cyl(arm, 1.1, 1.1, 2.2, C.gold, 0, 0, 2.6, 12).rotation.x = Math.PI / 2;
        box(arm, 2.6, 3, 1.2, C.navy, 0, 3, -2.6);
        const disc = group(arm, 0, -12.6, 2.6);
        torus(disc, 4.3, 0.55, C.coral, 0, 0, 0, 40);
        cyl(disc, 4, 4, 0.3, C.deep, 0, 0, 0, 40).rotation.x = Math.PI / 2;
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU;
            beam(disc, V(0, 0, 0.25), V(Math.cos(a) * (i % 2 ? 2.6 : 3.9), Math.sin(a) * (i % 2 ? 2.6 : 3.9), 0.25), 0.13, C.gold, 4);
            bulb(disc, Math.cos(a) * 4.3, Math.sin(a) * 4.3, 0.6, 0.18);
        }
        cyl(disc, 1, 1.3, 1, C.gold, 0, 0, 0.6, 16).rotation.x = Math.PI / 2;
        ball(disc, 0.7, C.teal, 0, 0, 1.2);
        const seats = [];
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            const holder = group(disc, Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0);
            holder.rotation.z = a + Math.PI / 2;
            box(holder, 1.2, 0.35, 1.2, C.dark, 0, 0, 0);
            box(holder, 1.2, 1.3, 0.3, C.coral, 0, 0.55, -0.6);
            seats.push(seatAt(holder, 0, 0.1, 0));
        }
        return {
            seats,
            update(phase) {
                arm.rotation.z = Math.sin(phase * 0.85) * 1.9;
                disc.rotation.z = phase * 1.3;
            }
        };
    },

    tower(root) {
        island(root, 11, C.red);
        for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) {
            cyl(root, 0.35, 0.35, 34, C.coral, x, 17, z, 8);
            for (let y = 5; y < 33; y += 1.4) bulb(root, x * 1.25, y, z * 1.25, 0.2);
        }
        for (let y = 4; y < 33; y += 2.6) {
            for (const s of [-1.5, 1.5]) {
                beam(root, V(-1.5, y, s), V(1.5, y + 2.6, s), 0.14, C.teal, 4);
                beam(root, V(s, y, 1.5), V(s, y + 2.6, -1.5), 0.14, C.teal, 4);
            }
        }
        cyl(root, 4.2, 4.4, 3.6, C.teal, 0, 1.8, 0, 8);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + TAU / 16;
            const panel = group(root, Math.sin(a) * 4.05, 1.7, Math.cos(a) * 4.05);
            panel.rotation.y = a;
            box(panel, 2.2, 2.4, 0.15, i % 2 ? C.red : C.navy, 0, 0, 0);
            ornate(panel, 2.15, 2.35, i % 2 ? C.red : C.navy, 0, 0, 0.09, '★');
            torus(panel, 1.1, 0.14, C.gold, 0, 1.2, 0.1, 16, Math.PI);
        }
        torus(root, 4.3, 0.22, C.gold, 0, 3.7, 0, 8).rotation.x = Math.PI / 2;
        cyl(root, 3, 2.2, 1, C.cream, 0, 34.5, 0, 16);
        add(root, new THREE.SphereGeometry(2.6, 24, 10, 0, TAU, 0, Math.PI / 2), stripes(C.navy, C.red, 12), 0, 35, 0);
        for (let i = 0; i < 20; i++) bulb(root, Math.sin((i / 20) * TAU) * 3, 34.2, Math.cos((i / 20) * TAU) * 3, 0.24);
        cyl(root, 0.1, 0.1, 2.4, C.gold, 0, 38.4, 0, 6);
        star(root, 1.4, 0, 40, 0);
        for (let i = 0; i < 3; i++) box(root, 3.4, 0.3, 0.1, [C.gold, C.red, C.teal][i], 2.4 + i * 0.2, 40.3 - i * 0.4, 0).rotation.z = 0.12;
        booth(root, -6.5, 4, 0.2);
        const ring = group(root);
        cyl(ring, 3.9, 3.4, 1, C.navy, 0, 0, 0, 24);
        torus(ring, 3.9, 0.18, C.gold, 0, 0.5, 0, 32).rotation.x = Math.PI / 2;
        const seats = [];
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            const s = group(ring, Math.sin(a) * 3.7, 0, Math.cos(a) * 3.7);
            s.rotation.y = a;
            star(s, 0.35, 0, -0.05, 0.3);
            box(s, 1.2, 2, 0.35, C.red, 0, 1.4, -0.25);
            box(s, 1.2, 0.3, 0.9, C.gold, 0, 0.55, 0.15);
            for (const x of [-0.42, 0.42]) torus(s, 0.45, 0.1, C.dark, x, 1.9, 0.15, 12, Math.PI).rotation.y = Math.PI / 2;
            seats.push(seatAt(s, 0, 0.75, 0.25));
        }
        return {
            seats,
            update(phase) {
                const t = ((phase % 14) + 14) % 14;
                const h = t < 7 ? t / 7 : t < 9 ? 1 : t < 10.4 ? 1 - ((t - 9) / 1.4) ** 2 : 0;
                ring.position.y = 4.6 + h * 27;
            }
        };
    },

    swings(root) {
        island(root, 13);
        cyl(root, 9.5, 10, 0.5, C.cream, 0, 0.45, 0, 40);
        for (let i = 0; i < 16; i += 2) add(root, new THREE.CircleGeometry(9.2, 6, (i / 16) * TAU, TAU / 16), C.coral, 0, 0.72, 0).rotation.x = -Math.PI / 2;
        fence(root, 9.6, 0.5, C.navy);
        cyl(root, 2.7, 3, 2, C.teal, 0, 1.7, 0, 8);
        cyl(root, 2, 2.5, 6, C.cream, 0, 5.6, 0, 8);
        cyl(root, 2.4, 1.6, 6, C.teal, 0, 11.4, 0, 8);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + TAU / 16;
            const panel = group(root, Math.sin(a) * 2.2, 5.6, Math.cos(a) * 2.2);
            panel.rotation.y = a;
            box(panel, 1.3, 4, 0.15, C.navy, 0, 0, 0);
            torus(panel, 0.65, 0.12, C.red, 0, 2, 0.1, 12, Math.PI);
            star(panel, 0.5, 0, 0.6, 0.2, C.gold, 8);
            for (let y = -1.8; y < 0; y += 0.6) bulb(panel, 0, y, 0.2, 0.16);
        }
        const tilt = group(root, 0, 15, 0);
        const spin = group(tilt);
        cyl(spin, 7.6, 3, 1, C.navy, 0, 0, 0, 24);
        tent(spin, 7.8, 3.6, 1.8, C.red, C.cream, 12);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            const panel = group(spin, Math.sin(a) * 7.7, 1.15, Math.cos(a) * 7.7);
            panel.rotation.y = a;
            box(panel, 3.8, 1.5, 0.2, i % 2 ? C.navy : C.teal, 0, 0, 0);
            ornate(panel, 3.7, 1.45, i % 2 ? C.navy : C.teal, 0, 0, 0.12, i % 2 ? '☾' : '✹');
            torus(panel, 1.7, 0.16, C.gold, 0, 0.6, 0.1, 16, Math.PI).scale.y = 0.45;
            box(panel, 3.9, 0.18, 0.3, C.gold, 0, -0.75, 0);
            for (let x = -1.5; x <= 1.5; x += 0.75) bulb(panel, x, -0.95, 0.15, 0.14);
        }
        const seats = [];
        const colors = [C.red, C.teal, C.gold, C.navy];
        const arms = Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * TAU;
            const pivot = group(spin, Math.sin(a) * 6.8, 0.2, Math.cos(a) * 6.8);
            pivot.rotation.y = a;
            const arm = group(pivot);
            for (const x of [-0.55, 0.55]) beam(arm, V(x * 0.6, 0, 0), V(x, -9.2, 0), 0.045, '#c9d1da', 4);
            box(arm, 1.35, 0.25, 1, colors[i % 4], 0, -9.3, 0);
            box(arm, 1.35, 0.8, 0.18, colors[i % 4], 0, -8.9, -0.5).rotation.y = 0;
            // Seats face the way they fly.
            arm.userData.seat = seatAt(arm, 0, -9.15, 0, Math.PI / 2);
            seats.push(arm.userData.seat);
            return arm;
        });
        let last = 0;
        let lastTime = 0;
        let fling = 0.1;
        return {
            seats,
            update(phase, time) {
                spin.rotation.y = phase * 0.85;
                const rate = Math.min(3, Math.abs(phase - last) / Math.max(0.001, time - lastTime));
                last = phase;
                lastTime = time;
                fling += (Math.min(0.95, rate * 0.6) - fling) * 0.03;
                tilt.rotation.z = Math.sin(phase * 0.5) * 0.11 * fling;
                for (const arm of arms) arm.rotation.x = -fling;
            }
        };
    },

    carousel(root) {
        island(root, 13, C.red);
        cyl(root, 9.8, 10.2, 0.7, C.red, 0, 0.55, 0, 48);
        cyl(root, 9.5, 9.5, 0.1, C.wood, 0, 0.92, 0, 48);
        fence(root, 9.7, 0.8, C.gold, 0.7);
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU;
            if (Math.cos(a) < 0.9) star(root, 0.45, Math.sin(a) * 10.15, 0.55, Math.cos(a) * 10.15, C.gold, 8).rotation.y = a;
        }
        for (let i = 0; i < 3; i++) box(root, 4.4, 0.3, 0.7, C.cream, 0, 0.75 - i * 0.27, 10.2 + i * 0.65);
        const spin = group(root, 0, 0.9, 0);
        cyl(spin, 2.3, 2.3, 6.4, C.gold, 0, 3.2, 0, 8);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + TAU / 16;
            const panel = group(spin, Math.sin(a) * 2.18, 3, Math.cos(a) * 2.18);
            panel.rotation.y = a;
            box(panel, 1.25, 3.6, 0.12, '#5aa9d6', 0, 0, 0);
            torus(panel, 0.64, 0.12, C.gold, 0, 1.8, 0.08, 14, Math.PI);
            for (let y = -1.8; y <= 1.8; y += 0.6) for (const x of [-0.78, 0.78]) bulb(panel, x, y, 0.1, 0.11);
        }
        tent(spin, 10.4, 4.4, 8, C.red, C.teal, 12);
        cyl(spin, 10.2, 10.2, 1.3, C.cream, 0, 7.4, 0, 48);
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU;
            const panel = group(spin, Math.sin(a) * 10.25, 7.45, Math.cos(a) * 10.25);
            panel.rotation.y = a;
            box(panel, 2.8, 0.95, 0.15, i % 2 ? C.teal : C.navy, 0, 0, 0);
            ornate(panel, 2.75, 0.95, i % 2 ? C.teal : C.navy, 0, 0, 0.09, i % 2 ? '☀' : '✦');
            torus(panel, 1.25, 0.16, C.gold, 0, 0.45, 0.1, 16, Math.PI).scale.y = 0.55;
            ball(panel, 0.8, i % 2 ? C.red : C.navy, 0, -0.85, -0.15).scale.set(1.7, 0.55, 0.25);
            for (let x = -1.2; x <= 1.2; x += 0.6) bulb(panel, x, -0.6, 0.2, 0.13);
        }
        const seats = [];
        const horses = Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * TAU;
            const r = i % 2 ? 7.9 : 5.6;
            const x = Math.sin(a) * r;
            const z = Math.cos(a) * r;
            cyl(spin, 0.1, 0.1, 7, C.gold, x, 3.5, z, 6);
            const h = group(spin, x, 2, z);
            h.rotation.y = a + Math.PI / 2;
            const white = C.white;
            capsule(h, 0.55, 1.2, white, 0, 0, 0).rotation.x = Math.PI / 2;
            capsule(h, 0.3, 0.8, white, 0, 0.65, 0.95).rotation.x = 0.6;
            capsule(h, 0.26, 0.45, white, 0, 1.12, 1.45).rotation.x = 1.9;
            for (const s of [-0.16, 0.16]) add(h, new THREE.ConeGeometry(0.1, 0.32, 5), white, s, 1.55, 1.2);
            for (const s of [-0.26, 0.26]) ball(h, 0.06, C.dark, s, 1.18, 1.55, 6);
            for (let k = 0; k < 6; k++) ball(h, 0.22 - k * 0.012, '#e8cfa0', 0, 1.45 - k * 0.2, 1.1 - k * 0.17, 7);
            for (let k = 0; k < 5; k++) ball(h, 0.24 - k * 0.025, '#e8cfa0', 0, 0.25 - k * 0.24, -1.15 - Math.sin(k * 0.7) * 0.3, 7);
            box(h, 1.18, 0.55, 0.9, i % 3 === 0 ? C.teal : i % 3 === 1 ? C.red : C.navy, 0, 0.25, -0.05);
            box(h, 1.22, 0.1, 0.94, C.gold, 0, -0.04, -0.05);
            for (const sx of [-0.3, 0.3]) {
                for (const [zz, bend] of [[0.75, -0.9], [-0.7, 0.5]]) {
                    capsule(h, 0.14, 0.5, white, sx, -0.5, zz).rotation.x = bend * 0.6;
                    capsule(h, 0.11, 0.45, white, sx, -0.98, zz + bend * 0.1).rotation.x = -bend * 0.4;
                    ball(h, 0.14, C.gold, sx, -1.3, zz, 6);
                }
            }
            seats.push(seatAt(h, 0, 0.5, -0.1));
            return h;
        });
        return {
            seats,
            update(phase) {
                spin.rotation.y = phase * 0.55;
                horses.forEach((h, i) => (h.position.y = 2.1 + Math.sin(phase * 2.3 + i * 1.6) * 0.55));
            }
        };
    },

    teacups(root) {
        island(root, 13.5);
        cyl(root, 10, 10.3, 0.7, C.red, 0, 0.55, 0, 48);
        fence(root, 10, 0.8, C.teal, 0.6);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            star(root, 0.4, Math.sin(a) * 10.3, 0.55, Math.cos(a) * 10.3, C.gold, 8).rotation.y = a;
        }
        const floor = group(root, 0, 0.95, 0);
        cyl(floor, 9.6, 9.6, 0.1, C.cream, 0, -0.02, 0, 48);
        for (let i = 0; i < 20; i += 2) add(floor, new THREE.CircleGeometry(9.4, 4, (i / 20) * TAU, TAU / 20), C.teal, 0, 0.04, 0).rotation.x = -Math.PI / 2;
        // The teapot in the middle.
        const lathe = (p, points, material, y) => add(p, new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 24), material, 0, y, 0);
        cyl(floor, 1.9, 2.1, 0.8, C.teal, 0, 0.4, 0, 20);
        lathe(floor, [[1, 0], [1.9, 0.7], [2, 1.5], [1.5, 2.5], [0.9, 3], [0.95, 3.2]], C.white, 0.8);
        torus(floor, 1.99, 0.14, C.red, 0, 2.3, 0, 32).rotation.x = Math.PI / 2;
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            star(floor, 0.45, Math.sin(a) * 2, 2, Math.cos(a) * 2, C.gold, 8).rotation.y = a;
        }
        ball(floor, 0.9, C.teal, 0, 4, 0).scale.y = 0.45;
        ball(floor, 0.35, C.gold, 0, 4.6, 0);
        beam(floor, V(-1.6, 2, 0), V(-3, 3.6, 0), 0.32, C.white, 8);
        torus(floor, 0.95, 0.24, C.gold, 2.1, 2.6, 0, 18, Math.PI * 1.3).rotation.z = -Math.PI * 0.65;
        const patterns = [[C.red, C.cream], [C.teal, C.cream], [C.gold, C.teal], [C.navy, C.gold], [C.coral, C.white], [C.pink, C.teal]];
        const seats = [];
        const cups = patterns.map(([base, mark], i) => {
            const a = (i / 6) * TAU + TAU / 12;
            const c = group(floor, Math.sin(a) * 6.4, 0, Math.cos(a) * 6.4);
            cyl(c, 2.55, 2.1, 0.22, C.gold, 0, 0.12, 0, 24);
            const paint = paintedMat(`cup-${i}`, 512, 128, (ctx, w, h) => {
                ctx.fillStyle = base;
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = mark;
                for (let x = 0; x < w; x += 64) {
                    ctx.beginPath();
                    ctx.moveTo(x + 32, 16);
                    ctx.lineTo(x + 56, 64);
                    ctx.lineTo(x + 32, 112);
                    ctx.lineTo(x + 8, 64);
                    ctx.fill();
                }
            }, { side: THREE.DoubleSide });
            lathe(c, [[1.1, 0], [1.75, 0.5], [2.05, 1.6]], paint, 0.25);
            torus(c, 2.05, 0.13, C.gold, 0, 1.85, 0, 32).rotation.x = Math.PI / 2;
            torus(c, 0.6, 0.16, C.gold, 2.3, 1.15, 0, 16);
            cyl(c, 0.12, 0.12, 1.1, C.gold, 0, 0.8, 0, 8);
            torus(c, 0.55, 0.09, C.gold, 0, 1.4, 0, 16).rotation.x = Math.PI / 2;
            for (const x of [-1.15, 1.15]) seats.push(seatAt(c, x, 0.6, 0, x < 0 ? Math.PI / 2 : -Math.PI / 2));
            return c;
        });
        // Pavilion roof on posts around the edge.
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + TAU / 16;
            cyl(root, 0.2, 0.26, 7.4, C.cream, Math.sin(a) * 9.6, 4.6, Math.cos(a) * 9.6, 10);
            const b = (i / 8) * TAU + TAU / 8;
            const arch = group(root, Math.sin(b) * 9, 8.2, Math.cos(b) * 9);
            arch.rotation.y = b;
            box(arch, 7.2, 1.2, 0.25, C.teal, 0, 0.4, 0);
            ornate(arch, 7.1, 1.2, C.teal, 0, 0.4, 0.14, '✹');
            torus(arch, 3.2, 0.22, C.coral, 0, -0.7, 0, 24, Math.PI).scale.y = 0.4;
            for (let k = 0; k <= 10; k++) bulb(arch, Math.cos((k / 10) * Math.PI) * 3.2, -0.7 + Math.sin((k / 10) * Math.PI) * 1.28, 0.3, 0.16);
        }
        tent(root, 10.6, 3.4, 9.1, C.red, C.cream, 12);
        return {
            seats,
            update(phase) {
                floor.rotation.y = phase * 0.42;
                cups.forEach((c, i) => (c.rotation.y = -phase * (1 + (i % 3) * 0.4)));
            }
        };
    },

    bumper(root) {
        box(root, 29, 0.25, 23, C.stone, 0, 0.12, 0);
        box(root, 24, 0.2, 18, '#5b6475', 0, 0.28, 0);
        for (let x = -10; x <= 10; x += 4) for (let z = -7; z <= 7; z += 4) box(root, 1.9, 0.02, 1.9, '#697389', x, 0.39, z);
        for (const [w, d, x, z] of [[25, 0.6, 0, -9.3], [0.6, 18, -12.3, 0], [0.6, 18, 12.3, 0], [8.5, 0.6, -8, 9.3], [8.5, 0.6, 8, 9.3]]) box(root, w, 1.4, d, C.coral, x, 1, z);
        const columns = [[-12.3, -9.3], [-4, -9.3], [4, -9.3], [12.3, -9.3], [-12.3, 0], [12.3, 0], [-12.3, 9.3], [12.3, 9.3]];
        for (const [x, z] of columns) {
            cyl(root, 0.45, 0.5, 7.4, C.teal, x, 4, z, 8);
            box(root, 1.3, 1.3, 1.3, C.cream, x, 8, z);
            star(root, 0.55, x, 8, z + 0.75);
            cyl(root, 0.07, 0.07, 3, C.gold, x, 10, z, 5);
            box(root, 1.6, 0.8, 0.08, x < 0 ? C.gold : C.red, x + 0.85, 11, z);
        }
        for (let x = -10; x <= 10; x += 4) {
            box(root, 3, 2.4, 0.15, C.sky, x, 3.6, -9.3);
            star(root, 0.8, x, 3.6, -9.15);
            torus(root, 1.5, 0.18, C.coral, x, 4.8, -9.2, 14, Math.PI);
        }
        const roof = add(root, new THREE.CylinderGeometry(12.4, 12.4, 19.6, 40, 1, true, Math.PI / 2, Math.PI), stripes(C.red, C.cream, 18), 0, 8.2, 0);
        roof.rotation.x = -Math.PI / 2;
        roof.scale.z = 0.36;
        // The front gable with the laughing sun.
        const gable = group(root, 0, 8.2, 10);
        add(gable, new THREE.CircleGeometry(10.5, 40, 0, Math.PI), C.navy, 0, 0, 0).scale.y = 0.55;
        torus(gable, 10.6, 0.45, C.red, 0, 0, 0.1, 48, Math.PI).scale.y = 0.55;
        for (let i = 0; i <= 26; i++) bulb(gable, Math.cos((i / 26) * Math.PI) * 10.6, Math.sin((i / 26) * Math.PI) * 5.83, 0.55, 0.22);
        faceDisc(gable, 2.1, 0, 3, 0.2);
        rays(gable, 2.2, 0, 3, 0.15, 16);
        star(gable, 0.8, 0, 6.3, 0.4);
        for (const s of [-1, 1]) {
            star(gable, 0.7, s * 4.2, 2.6, 0.25);
            const bolt = group(gable, s * 6.6, 1.6, 0.25);
            box(bolt, 2.4, 0.55, 0.15, C.gold, 0, 0.3, 0).rotation.z = s * 0.5;
            box(bolt, 2.4, 0.55, 0.15, C.gold, s * 0.3, -0.4, 0).rotation.z = s * 0.5;
        }
        box(root, 24, 0.7, 0.5, C.coral, 0, 7.8, 9.6);
        for (let x = -8; x <= 8; x += 4) ornate(root, 3.9, 1, C.navy, x, 0.95, 9.66, '☀');
        for (let x = -11; x <= 11; x += 1.1) bulb(root, x, 7.3, 9.7, 0.18);
        booth(root, -13, 10, 0.2);
        for (let x = -13; x <= 13; x += 2.6) if (Math.abs(x) > 4) bush(root, x, 11, 0.8, x < 0 ? C.white : C.red, 0.2);
        const seats = [];
        const colors = [C.red, C.teal, C.gold, C.navy, C.red, '#2fa86a', C.coral, C.teal];
        const cars = colors.map((color) => {
            const c = group(root, 0, 0.4, 0);
            torus(c, 1.15, 0.3, C.dark, 0, 0.35, 0, 24).rotation.x = Math.PI / 2;
            capsule(c, 0.7, 0.9, color, 0, 0.6, 0.25).rotation.x = Math.PI / 2;
            box(c, 1.6, 0.95, 0.35, color, 0, 1.15, -0.75);
            box(c, 1.3, 0.75, 0.2, C.dark, 0, 1.3, -0.55);
            for (const x of [-0.4, 0.4]) ball(c, 0.19, mat('#fff3c4', true), x, 0.75, 1.42);
            box(c, 0.6, 0.28, 0.1, '#cfd6df', 0, 0.45, 1.45);
            torus(c, 0.33, 0.06, C.dark, 0, 1.3, 0.55, 14).rotation.x = -1;
            beam(c, V(0, 1.2, -0.95), V(0, 7, -0.95), 0.05, '#c9d1da', 4);
            seats.push(seatAt(c, 0, 0.75, -0.2));
            return c;
        });
        const at = (i, t) => [Math.sin(t * (0.53 + i * 0.071) + i * 2.4) * 9.8, Math.sin(t * (0.71 + i * 0.053) + i * 1.7) * 7];
        return {
            seats,
            update(phase) {
                cars.forEach((c, i) => {
                    const [x, z] = at(i, phase);
                    const [nx, nz] = at(i, phase + 0.05);
                    c.position.set(x, 0.4, z);
                    c.rotation.y = Math.atan2(nx - x, nz - z);
                });
            }
        };
    }
};
