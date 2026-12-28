// Traffic and people. Everything is built from shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lightIsGreen, collide } from './sim';
import { rng } from './textures';
import { geo, Kit, matte } from './lowpoly';

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const CARS = 56;
const PEOPLE = 170;
const REACH = 210;

export function makeTraffic(scene, map, glowing) {
    const random = rng(5);
    // Car faces -Z.
    const taper = (g, top) => {
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i += 1) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * top, p.getY(i), p.getZ(i) * top);
        return g;
    };
    const body = mergeGeometries([taper(box(1.95, 0.64, 4.5, 0, 0, 0), 0.9).translate(0, 0.7, 0), box(1.5, 0.09, 1.75, 0, 1.66, 0.35), box(1.7, 0.1, 1.2, 0, 1.04, -1.4)]);
    const glass = taper(box(1.76, 0.62, 2.5, 0, 0, 0), 0.74).translate(0, 1.33, 0.35);
    const wheel = new THREE.CylinderGeometry(0.39, 0.39, 0.3, 9).rotateZ(Math.PI / 2);
    const wheels = mergeGeometries([[-0.92, -1.45], [0.92, -1.45], [-0.92, 1.45], [0.92, 1.45]].map(([x, z]) => wheel.clone().translate(x, 0.37, z)));
    const head = mergeGeometries([box(0.36, 0.16, 0.05, -0.65, 0.82, -2.26), box(0.36, 0.16, 0.05, 0.65, 0.82, -2.26)]);
    const tail = mergeGeometries([box(0.36, 0.16, 0.05, -0.65, 0.86, 2.26), box(0.36, 0.16, 0.05, 0.65, 0.86, 2.26)]);
    const headMat = std('#f4f1de', { emissive: '#fff2c2', emissiveIntensity: 0.1 });
    const tailMat = std('#8a1c14', { emissive: '#ff2a1a', emissiveIntensity: 0.25 });
    glowing.push([headMat, 3], [tailMat, 2]);
    const parts = [
        [body, std('#ffffff', { roughness: 0.28, metalness: 0.35, flatShading: true })],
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
            return Object.assign(car, { s, dir, t, v: 0, max: 6 + random() * 4, lane: s.c > 0 ? (random() < 0.5 ? 0.1 : 0.24) * s.w - 0.4 : 1.6 });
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
                    Object.assign(car, { s: n, dir: forward ? 1 : -1, t: forward ? 0 : n.len, lane: n.c > 0 ? Math.min(car.lane, n.w * 0.24 - 0.4) : 1.6 });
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
    const chunk = (g, rough, shade = 0.1) => new Kit().add(g, '#ffffff', { rough, shade }).build();
    // coat, face, hair, two legs, two arms
    const geos = [
        chunk(geo.cyl(0.24, 0.17, 0.66, 7, 2).scale(1.1, 1, 0.75).translate(0, 1.22, 0), 0.05),
        chunk(geo.ico(0.15, 1).scale(0.95, 1.1, 0.95).translate(0, 1.74, 0), 0.015, 0.05),
        chunk(geo.ico(0.165, 1).scale(1, 0.85, 1).translate(0, 1.82, 0.045), 0.06, 0.14),
        chunk(geo.cyl(0.11, 0.075, 0.88, 6, 2).translate(0, -0.44, 0), 0.025),
        chunk(geo.cyl(0.11, 0.075, 0.88, 6, 2).translate(0, -0.44, 0), 0.025),
        chunk(geo.cyl(0.08, 0.055, 0.62, 6, 2).translate(0, -0.31, 0), 0.02),
        chunk(geo.cyl(0.08, 0.055, 0.62, 6, 2).translate(0, -0.31, 0), 0.02)
    ];
    const parts = geos.map((g) => {
        const mesh = new THREE.InstancedMesh(g, matte, PEOPLE);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    });
    const coats = ['#2b4a86', '#c22f2a', '#e0a21a', '#2b2a33', '#4f7a3a', '#eadfcc', '#8e44c9', '#ee7a1f', '#12877c', '#ee2e87'];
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

