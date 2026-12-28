// The details that make it New York: green street-name signs with the real
// names, subway entrances, hot-dog carts and steam rising from the street.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { collide, LANDMARKS, pairs, streetName } from './sim';
import { rng, texture } from './textures';
import { place } from './city';

const COLUMNS = 4;
const ROWS = 64;

function signs(scene, map, poles) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 2048;
    const g = canvas.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 26px Arial, sans-serif';
    const slots = new Map();
    const slot = (name) => {
        if (!slots.has(name) && slots.size < COLUMNS * ROWS) {
            const i = slots.size;
            const x = (i % COLUMNS) * 512;
            const y = Math.floor(i / COLUMNS) * 32;
            g.fillStyle = '#0b6b43';
            g.fillRect(x, y, 512, 32);
            g.strokeStyle = '#fff';
            g.lineWidth = 2;
            g.strokeRect(x + 3, y + 3, 506, 26);
            g.fillStyle = '#fff';
            g.fillText(name.replace('Street', 'St').replace('Avenue', 'Ave').replace('West ', 'W ').replace('East ', 'E '), x + 256, y + 17, 490);
            slots.set(name, i);
        }
        return slots.get(name);
    };

    const plates = [];
    for (const pole of poles) {
        const l = pole.light;
        // One blade along each street of the crossing.
        for (const [dx, dy, height] of [[l.dx, l.dy, 4.2], [-l.dy, l.dx, 4.55]]) {
            let name = null;
            for (const off of [14, -14, 28]) name ??= streetName(map, l.x + dx * off, l.y + dy * off);
            const i = name == null ? undefined : slot(name);
            if (i === undefined) continue;
            const u = (i % COLUMNS) / COLUMNS;
            const top = 1 - Math.floor(i / COLUMNS) / ROWS;
            for (const flip of [0, Math.PI]) {
                const plane = new THREE.PlaneGeometry(1.9, 0.3);
                const uv = plane.attributes.uv;
                for (let k = 0; k < uv.count; k += 1) uv.setXY(k, u + uv.getX(k) / COLUMNS, top - (1 - uv.getY(k)) / ROWS);
                plane.rotateY(Math.atan2(dy, dx) + flip);
                plates.push(plane.translate(pole.x, height, -pole.y));
            }
        }
    }
    if (!plates.length) return;
    scene.add(new THREE.Mesh(mergeGeometries(plates), new THREE.MeshStandardMaterial({ map: texture(canvas, { repeat: false }), roughness: 0.6 })));
}

function subway(scene, city, map, glowing) {
    const spots = city.subway.filter(([x, y]) => !collide(map, x, y, 0.6).hit).map(([x, y]) => [x, 0, -y]);
    const rail = mergeGeometries([
        ...[-0.9, 0.9].map((x) => new THREE.BoxGeometry(0.06, 0.06, 2.6).translate(x, 1, 0)),
        new THREE.BoxGeometry(1.86, 0.06, 0.06).translate(0, 1, 1.3),
        ...[-0.9, 0.9].flatMap((x) => [-1.3, -0.65, 0, 0.65, 1.3].map((z) => new THREE.BoxGeometry(0.05, 1, 0.05).translate(x, 0.5, z))),
        ...[-0.9, 0.9].map((x) => new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8).translate(x, 1.1, -1.3))
    ]);
    place(scene, rail, new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.4, metalness: 0.6 }), spots);
    const globe = new THREE.MeshStandardMaterial({ color: '#35b36a', emissive: '#23d96f', emissiveIntensity: 0.15 });
    glowing.push([globe, 2.5]);
    place(scene, mergeGeometries([-0.9, 0.9].map((x) => new THREE.SphereGeometry(0.17, 14, 10).translate(x, 2.35, -1.3))), globe, spots, { cast: false });
    place(scene, new THREE.BoxGeometry(1.74, 0.02, 2.5).translate(0, 0.02, 0), new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 1 }), spots, { cast: false });
}

function carts(scene, map, random) {
    const spots = [];
    for (const l of map.lights) {
        if (random() > 0.16) continue;
        const x = l.x + l.dy * (l.w / 2 + 2.4) + l.dx * (l.cross / 2 + 4);
        const y = l.y - l.dx * (l.w / 2 + 2.4) + l.dy * (l.cross / 2 + 4);
        if (!collide(map, x, y, 1.4).hit) spots.push([x, 0, -y, Math.atan2(l.dx, -l.dy)]);
    }
    if (!spots.length) return;
    const steel = new THREE.MeshStandardMaterial({ color: '#c5cbd0', roughness: 0.25, metalness: 0.85 });
    place(scene, mergeGeometries([new THREE.BoxGeometry(0.9, 0.75, 1.7).translate(0, 0.8, 0), new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8).translate(0, 1.8, 0)]), steel, spots);
    place(scene, mergeGeometries([-0.5, 0.5].map((x) => new THREE.CylinderGeometry(0.26, 0.26, 0.09, 16).rotateZ(Math.PI / 2).translate(x, 0.28, 0.45))), new THREE.MeshStandardMaterial({ color: '#17181a' }), spots);
    place(scene, new THREE.ConeGeometry(1.35, 0.55, 8, 1, true).translate(0, 2.65, 0), new THREE.MeshStandardMaterial({ color: '#f2b521', side: THREE.DoubleSide, roughness: 0.8 }), spots);
}

function steam(scene, map, random) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d');
    const puff = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    puff.addColorStop(0, 'rgba(255,255,255,0.55)');
    puff.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = puff;
    g.fillRect(0, 0, 64, 64);
    const map2d = texture(canvas, { repeat: false });

    // Steam stacks: the orange-and-white chimneys standing in the road.
    const vents = map.lights.filter(() => random() < 0.07).map((l) => [l.x + l.dy * (l.w / 2 - 3.5) + l.dx * (l.cross / 2 + 9), 0, -(l.y - l.dx * (l.w / 2 - 3.5) + l.dy * (l.cross / 2 + 9))]);
    if (!vents.length) return () => {};
    place(scene, new THREE.CylinderGeometry(0.22, 0.3, 1.7, 12).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: '#e8641e', roughness: 0.6 }), vents);
    place(scene, mergeGeometries([0.55, 1.25].map((y) => new THREE.CylinderGeometry(0.285, 0.285, 0.22, 12).translate(0, y, 0))), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6 }), vents);
    const puffs = vents.flatMap(([x, , z]) =>
        [...Array(5).keys()].map((i) => {
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: map2d, depthWrite: false, transparent: true }));
            sprite.userData = { x, z, phase: i / 5 };
            scene.add(sprite);
            return sprite;
        })
    );
    return (time) => {
        for (const p of puffs) {
            const t = (time * 0.35 + p.userData.phase) % 1;
            p.position.set(p.userData.x + t * 0.9, 1.8 + t * 2.6, p.userData.z);
            p.scale.setScalar(0.5 + t * 2.2);
            p.material.opacity = 0.75 * (1 - t);
        }
    };
}

// Times Square: walls of bright screens, all with made-up advertisers.
const ADS = [
    ['MOONBEAM SODA', '#e0115f', '#fff3b0'], ['KOVA COFFEE', '#2b1a12', '#ffb347'], ['SKYLARK\nTHE MUSICAL', '#1b1464', '#ff6fd8'], ['PEDAL ON!', '#ffcc00', '#111111'],
    ['NOVA PHONE 9', '#00111f', '#59e1ff'], ['פדלים\nבניו יורק', '#ff5a1f', '#ffffff'], ['BIG LEAF\nSALADS', '#0c5c36', '#d9ff7a'], ['LUNA AIR', '#4c00b0', '#ffffff']
];

function billboards(scene, city, glowing) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 512;
    const g = canvas.getContext('2d');
    ADS.forEach(([text, back, ink], i) => {
        const x = (i % 4) * 512;
        const y = Math.floor(i / 4) * 256;
        const shade = g.createLinearGradient(x, y, x + 512, y + 256);
        shade.addColorStop(0, back);
        shade.addColorStop(1, '#101018');
        g.fillStyle = back;
        g.fillRect(x, y, 512, 256);
        g.globalAlpha = 0.35;
        g.fillStyle = shade;
        g.fillRect(x, y, 512, 256);
        g.globalAlpha = 1;
        g.fillStyle = ink;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = 'bold 64px Heebo, Arial Black, sans-serif';
        const lines = text.split('\n');
        lines.forEach((line, k) => g.fillText(line, x + 256, y + 128 + (k - (lines.length - 1) / 2) * 76, 470));
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.strokeRect(x + 14, y + 14, 484, 228);
    });

    const square = LANDMARKS.find((l) => l.name === 'Times Square');
    const random = rng(42);
    const planes = [];
    for (const b of city.buildings) {
        const ring = pairs(b.p);
        if (b.b > 3 || b.h < 14 || Math.hypot(ring[0][0] - square.x, ring[0][1] - square.y) > 190) continue;
        const turn = ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) < 0;
        if (turn) ring.reverse();
        ring.forEach((a, i) => {
            const c = ring[(i + 1) % ring.length];
            const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (len < 9) return;
            const nx = (c[1] - a[1]) / len;
            const ny = -(c[0] - a[0]) / len;
            const width = Math.min(len - 1, 16);
            for (let y = 6; y + width / 2 < Math.min(b.h, 42); y += width / 2 + 1) {
                const ad = Math.floor(random() * ADS.length);
                const plane = new THREE.PlaneGeometry(width, width / 2);
                const uv = plane.attributes.uv;
                for (let k = 0; k < uv.count; k += 1) uv.setXY(k, ((ad % 4) + uv.getX(k)) / 4, 1 - (Math.floor(ad / 4) + 1 - uv.getY(k)) / 2);
                plane.rotateY(Math.atan2(nx, -ny));
                planes.push(plane.translate((a[0] + c[0]) / 2 + nx * 0.6, y + width / 4, -((a[1] + c[1]) / 2 + ny * 0.6)));
            }
        });
    }
    if (!planes.length) return;
    const art = texture(canvas, { repeat: false });
    const screen = new THREE.MeshStandardMaterial({ map: art, emissiveMap: art, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.3 });
    scene.add(new THREE.Mesh(mergeGeometries(planes), screen));
    glowing.push([screen, 1.1, 0.45]);
}

export function addNewYork(scene, city, map, poles, glowing) {
    const random = rng(1904);
    signs(scene, map, poles);
    billboards(scene, city, glowing);
    subway(scene, city, map, glowing);
    carts(scene, map, random);
    return { update: steam(scene, map, random) };
}
