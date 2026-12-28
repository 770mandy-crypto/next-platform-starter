// Traffic and people. Everything is built from shapes.
import * as THREE from 'three';
import { lightIsGreen, collide } from './sim';
import { rng } from './textures';
import { CAR_TYPES, carMeshes } from './cars';
import { geo, Kit, matte } from './lowpoly';


const CARS = 52;
const PEOPLE = 170;
const REACH = 210;

export function makeTraffic(scene, map, glowing, models) {
    const random = rng(5);
    // Decide which car is what, in the shares the types ask for.
    let used = 0;
    const counts = CAR_TYPES.map((t, i) => {
        const n = i === CAR_TYPES.length - 1 ? CARS - used : Math.round(CARS * t.share);
        used += n;
        return n;
    });
    const fleet = carMeshes(scene, counts, glowing, models);
    const kinds = counts.flatMap((n, type) => [...Array(n).keys()].map((slot) => ({ type, slot })));

    const roads = map.segments.filter((s) => s.len > 8);
    const cars = [];
    const spawn = (car, px, py, near) => {
        for (let tries = 0; tries < 60; tries += 1) {
            const s = roads[Math.floor(random() * roads.length)];
            const d = Math.hypot(s.a[0] - px, s.a[1] - py);
            if (d > REACH || d < near || (car.avenues && s.c === 0 && tries < 50)) continue;
            const dir = s.o ? s.o : random() < 0.5 ? 1 : -1;
            const t = random() * s.len;
            if (cars.some((o) => o !== car && o.s === s && o.dir === dir && Math.abs(o.t - t) < 9)) continue;
            return Object.assign(car, { s, dir, t, v: 0, max: 6 + random() * 4, lane: s.c > 0 ? (random() < 0.5 ? 0.1 : 0.24) * s.w - 0.4 : 1.6 });
        }
        return car.s ? car : Object.assign(car, { s: roads[0], dir: 1, t: 0, v: 0, max: 7, lane: 1.8 });
    };
    for (const kind of kinds) cars.push(spawn({ ...kind, length: fleet[kind.type].length, width: CAR_TYPES[kind.type].avenues ? 2.55 : 2.05, avenues: CAR_TYPES[kind.type].avenues }, 0, -150, 14));

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();

    // Returns how close the nearest car is to the rider.
    function update(dt, time, bike) {
        let closest = Infinity;
        cars.forEach((car) => {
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
            if (ahead(bike.x, bike.y, 7 + car.length / 2, 1.7)) target = 0;
            for (const l of map.lights) {
                const f = (l.x - x) * dx + (l.y - y) * dy;
                const stop = l.cross / 2 + 3.8 + car.length / 2;
                if (f > stop - 1 && f < stop + 9 && Math.abs((l.x - x) * dy - (l.y - y) * dx) < l.w / 2 && !lightIsGreen(l, dx, dy, time)) target = 0;
            }
            for (const other of cars) {
                if (other !== car && other.x !== undefined && other.dir * (other.s.dx * dx + other.s.dy * dy) > 0.6 && ahead(other.x, other.y, 3.5 + (car.length + other.length) / 2, 1.6)) target = Math.min(target, Math.max(0, other.v - 0.5));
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
            car.dx = dx;
            car.dy = dy;
            // Measured to the car's whole body, so a bus is as long as it looks.
            const f = (bike.x - x) * dx + (bike.y - y) * dy;
            const side = Math.abs((bike.x - x) * dy - (bike.y - y) * dx);
            closest = Math.min(closest, Math.hypot(side, Math.max(0, Math.abs(f) - car.length / 2 + 1.2)));
            q.setFromAxisAngle(up, -Math.atan2(car.s.dx * car.dir, car.s.dy * car.dir));
            m.compose(pos.set(x, 0, -y), q, one);
            for (const mesh of fleet[car.type].meshes) mesh.setMatrixAt(car.slot, m);
        });
        for (const type of fleet) for (const mesh of type.meshes) mesh.instanceMatrix.needsUpdate = true;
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
    function update(dt, bike, ride) {
        people.forEach((p, i) => {
            p.t += p.v * p.dir * dt;
            p.phase += p.v * dt * 4.4;
            if (p.t > p.s.len || p.t < 0) p.dir *= -1;
            let x = p.s.a[0] + p.s.dx * p.t + p.s.dy * p.off;
            let y = p.s.a[1] + p.s.dy * p.t - p.s.dx * p.off;
            if (Math.hypot(x - bike.x, y - bike.y) > REACH) spawn(p, bike.x, bike.y, 80);
            // People jump out of the way of a ride, and walk round someone on foot.
            const gx = x - bike.x;
            const gy = y - bike.y;
            const gap = Math.hypot(gx, gy);
            const room = ride && Math.abs(ride.speed) > 1 ? 2.2 : 0.9;
            const want = gap < room && gap > 0.01 ? room - gap : 0;
            p.dodge = (p.dodge ?? 0) + (want - (p.dodge ?? 0)) * Math.min(1, dt * (want ? 9 : 2));
            if (p.dodge > 0.01 && gap > 0.01) {
                x += (gx / gap) * p.dodge;
                y += (gy / gap) * p.dodge;
            }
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

