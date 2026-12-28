// Turns the map data into three.js meshes. World: X = across town, -Z = uptown.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACADES, facade, ground, leaves, PALE, rng, SHOPS, storefronts } from './textures';
import { collide, pairs } from './sim';
import { addNewYork } from './newyork';

const TILE = 220; // buildings are merged per tile so off-screen ones are skipped

class Mesh {
    pos = [];
    uv = [];
    col = [];
    quad(a, b, c, d, uv, tint = 1) {
        this.tri(a, b, c, [uv[0], uv[1], uv[2]], tint);
        this.tri(a, c, d, [uv[0], uv[2], uv[3]], tint);
    }
    tri(a, b, c, uv, tint = 1) {
        this.pos.push(...a, ...b, ...c);
        for (const t of uv) this.uv.push(...t);
        const rgb = Array.isArray(tint) ? tint : [tint, tint, tint];
        for (let i = 0; i < 3; i += 1) this.col.push(...rgb);
    }
    build(material, { cast = true, receive = true } = {}) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
        g.computeVertexNormals();
        const mesh = new THREE.Mesh(g, material);
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        return mesh;
    }
}

const area = (ring) => ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2;

function addBuildings(scene, city, glowing) {
    const std = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, ...opts });
    const walls = FACADES.map((style, i) => {
        const t = facade(style, 100 + i);
        const m = std({ map: t.map, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: i === 5 ? 0.3 : 0.82, metalness: i === 5 ? 0.35 : 0.02 });
        glowing.push([m, 1]);
        return m;
    });
    const front = storefronts();
    const shopMat = std({ map: front.map, emissiveMap: front.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.6 });
    glowing.push([shopMat, 0.9]);
    const roofMat = std({ map: ground('#77716a', 5), roughness: 0.95 });
    const trimMat = std({ roughness: 0.75 });
    const tanks = [];
    const tiles = new Map();
    const tileFor = (x, y) => {
        const k = `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
        if (!tiles.has(k)) tiles.set(k, { walls: walls.map(() => new Mesh()), shop: new Mesh(), roof: new Mesh(), trim: new Mesh() });
        return tiles.get(k);
    };

    // Buildings whose real colour the map knows are painted on a pale stone.
    const painted = new THREE.Color();
    const realColour = (value) => {
        painted.setStyle(value, THREE.SRGBColorSpace);
        return [0.25 + painted.r * 0.85, 0.25 + painted.g * 0.85, 0.25 + painted.b * 0.85];
    };

    city.buildings.forEach((b, index) => {
        const random = rng(index + 1);
        let ring = pairs(b.p);
        if (area(ring) < 0) ring = ring.reverse(); // counter-clockwise, seen from above
        const size = Math.abs(area(ring));
        const tile = tileFor(ring[0][0], ring[0][1]);
        const shade = 0.82 + random() * 0.3;
        const known = b.c ? realColour(b.c) : null;
        const tint = known ?? shade;
        const style = known ? PALE : b.h > 90 ? (random() < 0.55 ? 2 : 5) : b.h > 45 ? [2, 3, 1, 6, 5][Math.floor(random() * 5)] : [0, 1, 4, 0, 2, 6][Math.floor(random() * 6)];
        const base = b.b;
        const height = Math.max(b.h, base + 3);
        const shopH = base === 0 && height > 7 ? 4.6 : 0;
        let shop = Math.floor(random() * SHOPS.length);

        ring.forEach((a, i) => {
            const c = ring[(i + 1) % ring.length];
            const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (len < 0.3) return;
            const p = (q, y) => [q[0], y, -q[1]];
            const bays = Math.max(1, Math.round(len / 2.8));
            const v0 = (base + shopH) / 13.6;
            const v1 = height / 13.6;
            tile.walls[style].quad(p(a, base + shopH), p(c, base + shopH), p(c, height), p(a, height), [[0, v0], [bays / 4, v0], [bays / 4, v1], [0, v1]], tint);
            if (shopH) {
                if (len > 4) {
                    const n = Math.max(1, Math.round(len / 7.5));
                    for (let k = 0; k < n; k += 1) {
                        const at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
                        const u = (shop % SHOPS.length) / SHOPS.length;
                        const q = at(k / n);
                        const r = at((k + 1) / n);
                        tile.shop.quad(p(q, 0), p(r, 0), p(r, shopH), p(q, shopH), [[u, 0], [u + 1 / SHOPS.length, 0], [u + 1 / SHOPS.length, 1], [u, 1]]);
                        shop += 1;
                    }
                } else {
                    tile.walls[style].quad(p(a, 0), p(c, 0), p(c, shopH), p(a, shopH), [[0, 0], [0.25, 0], [0.25, 0.3], [0, 0.3]], shade * 0.7);
                }
            }
            // Cornice: a ledge that catches the light and throws a shadow.
            if (len > 3 && height < 110) {
                const nx = (c[1] - a[1]) / len;
                const ny = -(c[0] - a[0]) / len;
                const o = (q) => [q[0] + nx * 0.45, q[1] + ny * 0.45];
                const stone = [0.55 * shade, 0.5 * shade, 0.43 * shade];
                const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
                tile.trim.quad(p(o(a), height - 0.7), p(o(c), height - 0.7), p(o(c), height + 0.3), p(o(a), height + 0.3), uv, stone);
                tile.trim.quad(p(a, height - 0.7), p(c, height - 0.7), p(o(c), height - 0.7), p(o(a), height - 0.7), uv, stone);
                tile.trim.quad(p(o(a), height + 0.3), p(o(c), height + 0.3), p(c, height + 0.3), p(a, height + 0.3), uv, stone);
            }
        });

        const contour = ring.map(([x, y]) => new THREE.Vector2(x, y));
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
            const v = [ring[i], ring[j], ring[k]];
            tile.roof.tri(...v.map(([x, y]) => [x, height, -y]), v.map(([x, y]) => [x / 9, y / 9]), tint);
        }
        if (height > 22 && height < 80 && size > 180 && random() < 0.3) {
            const cx = ring.reduce((s, q) => s + q[0], 0) / ring.length;
            const cy = ring.reduce((s, q) => s + q[1], 0) / ring.length;
            tanks.push([cx, height, -cy]);
        }
    });

    for (const tile of tiles.values()) {
        tile.walls.forEach((m, i) => m.pos.length && scene.add(m.build(walls[i])));
        if (tile.shop.pos.length) scene.add(tile.shop.build(shopMat));
        if (tile.roof.pos.length) scene.add(tile.roof.build(roofMat));
        if (tile.trim.pos.length) scene.add(tile.trim.build(trimMat));
    }

    // Wooden water towers, the New York roofline.
    const tank = mergeGeometries([
        new THREE.CylinderGeometry(2, 2, 3.6, 12).translate(0, 4.4, 0),
        new THREE.ConeGeometry(2.25, 1.3, 12).translate(0, 6.85, 0),
        ...[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([x, z]) => new THREE.BoxGeometry(0.2, 2.8, 0.2).translate(x, 1.4, z))
    ]);
    place(scene, tank, new THREE.MeshStandardMaterial({ color: '#6a4a33', roughness: 0.9 }), tanks);
}

export function place(scene, geometry, material, spots, { cast = true, scale } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(([x, y, z, turn = 0], i) => {
        const s = scale ? scale(i) : 1;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
}

// A flat strip along a street, offset sideways from its centre line.
function strip(mesh, s, from, to, offset, width, y, tint = 1, scale = 6) {
    const at = (t, side) => {
        const x = s.a[0] + s.dx * t + s.dy * (offset + (side * width) / 2);
        const z = s.a[1] + s.dy * t - s.dx * (offset + (side * width) / 2);
        return [x, y, -z];
    };
    const v = [at(from, -1), at(from, 1), at(to, 1), at(to, -1)];
    const uv = v.map(([x, , z]) => [x / scale, -z / scale]);
    // wind so that the face looks up
    mesh.quad(v[0], v[1], v[2], v[3], uv, tint);
}

function addStreets(scene, map) {
    const flat = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: THREE.DoubleSide, ...opts });
    const curb = new Mesh();
    const asphalt = new Mesh();
    const white = new Mesh();
    const yellow = new Mesh();
    const green = new Mesh();
    const nearCrossing = (x, y, pad) => map.lights.some((l) => Math.hypot(l.x - x, l.y - y) < Math.max(l.w, l.cross) / 2 + pad);

    for (const s of map.segments) {
        const cap = s.w * 0.4;
        strip(curb, s, -cap, s.len + cap, 0, s.w + 0.7, 0.012);
        strip(asphalt, s, -cap, s.len + cap, 0, s.w, 0.03);
        for (let t = 1; t < s.len - 1; t += 7) {
            const end = Math.min(t + 3, s.len);
            if (nearCrossing(s.a[0] + s.dx * t, s.a[1] + s.dy * t, 3)) continue;
            if (s.c > 0) {
                if (!s.o) strip(yellow, s, t, Math.min(t + 7, s.len), 0, 0.3, 0.05);
                for (const side of [-1, 1]) strip(white, s, t, end, side * (s.w / 4 - 0.4), 0.14, 0.05);
                // painted bike lane along the right edge
                const lane = s.o === -1 ? -1 : 1;
                strip(green, s, t, Math.min(t + 7, s.len), lane * (s.w / 2 - 1.5), 2, 0.04);
                strip(white, s, t, Math.min(t + 7, s.len), lane * (s.w / 2 - 2.6), 0.12, 0.05);
            } else {
                strip(white, s, t, end, 0, 0.12, 0.05);
            }
        }
    }
    for (const l of map.lights) {
        for (const [dx, dy, half, across] of [[l.dx, l.dy, l.cross / 2 + 2.2, l.w], [-l.dy, l.dx, l.w / 2 + 2.2, l.cross]]) {
            for (const side of [-1, 1]) {
                const s = { a: [l.x + dx * side * half, l.y + dy * side * half], dx, dy };
                for (let o = -across / 2 + 1; o <= across / 2 - 1; o += 1.3) strip(white, s, -1.6, 1.6, o, 0.6, 0.06);
            }
        }
    }
    scene.add(curb.build(flat({ color: '#c9c5bc' }), { cast: false }));
    scene.add(asphalt.build(flat({ map: ground('#55565a', 11, { cracks: 6 }), roughness: 0.88 }), { cast: false }));
    scene.add(white.build(flat({ color: '#d9d8d2' }), { cast: false }));
    scene.add(yellow.build(flat({ color: '#d9a41e' }), { cast: false }));
    scene.add(green.build(flat({ color: '#4d8a63', map: ground('#c8c8c8', 12) }), { cast: false }));
}

function addGround(scene, city) {
    const [x0, y0, x1, y1] = city.bounds;
    const side = ground('#a7a299', 21, { slabs: 4 });
    side.repeat.set((x1 - x0 + 1600) / 6, (y1 - y0 + 1600) / 6);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1600, y1 - y0 + 1600, 96, 96), new THREE.MeshStandardMaterial({ map: side, roughness: 0.95 }));
    base.rotation.x = -Math.PI / 2;
    // Kept below the streets so the two never flicker through each other.
    base.position.set((x0 + x1) / 2, -0.05, -(y0 + y1) / 2);
    base.receiveShadow = true;
    scene.add(base);

    const grass = new Mesh();
    for (const flat of city.parks) {
        const ring = pairs(flat).slice(0, -1);
        const contour = ring.map(([x, y]) => new THREE.Vector2(x, y));
        for (const tri of THREE.ShapeUtils.triangulateShape(contour, [])) {
            grass.tri(...tri.map((i) => [ring[i][0], 0.02, -ring[i][1]]), tri.map((i) => [ring[i][0] / 5, ring[i][1] / 5]));
        }
    }
    if (grass.pos.length) scene.add(grass.build(new THREE.MeshStandardMaterial({ vertexColors: true, map: ground('#6d7d3c', 31), side: THREE.DoubleSide, roughness: 1 }), { cast: false }));
}

function inPolygon(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

// A quick "is this on a road surface?" test, indexed by 40 m squares.
function roadTest(map) {
    const cells = new Map();
    for (const s of map.segments) {
        const reach = s.w / 2 + 4;
        for (let i = Math.floor((Math.min(s.a[0], s.b[0]) - reach) / 40); i <= Math.floor((Math.max(s.a[0], s.b[0]) + reach) / 40); i += 1) {
            for (let j = Math.floor((Math.min(s.a[1], s.b[1]) - reach) / 40); j <= Math.floor((Math.max(s.a[1], s.b[1]) + reach) / 40); j += 1) {
                const key = `${i},${j}`;
                if (!cells.has(key)) cells.set(key, []);
                cells.get(key).push(s);
            }
        }
    }
    return (x, y, pad) =>
        (cells.get(`${Math.floor(x / 40)},${Math.floor(y / 40)}`) ?? []).some((s) => {
            const t = Math.max(0, Math.min(s.len, (x - s.a[0]) * s.dx + (y - s.a[1]) * s.dy));
            return Math.hypot(x - s.a[0] - s.dx * t, y - s.a[1] - s.dy * t) < s.w / 2 + pad;
        });
}

function addFurniture(scene, city, map, glowing) {
    const random = rng(4242);
    const trees = [];
    const lamps = [];
    const hydrants = [];
    const poles = [];
    const onRoad = roadTest(map);
    const clear = (x, y) => !onRoad(x, y, 0.8) && !collide(map, x, y, 1.2).hit;

    for (const s of map.segments) {
        for (let t = 6; t < s.len; t += 13) {
            const side = random() < 0.5 ? -1 : 1;
            const off = side * (s.w / 2 + 1.3);
            const x = s.a[0] + s.dx * t + s.dy * off;
            const y = s.a[1] + s.dy * t - s.dx * off;
            if (!clear(x, y)) continue;
            const roll = random();
            if (roll < 0.45) trees.push([x, 0, -y, random() * 6]);
            else if (roll < 0.7) lamps.push([x, 0, -y, Math.atan2(s.dx, -s.dy) + (side > 0 ? Math.PI : 0)]);
            else if (roll < 0.78) hydrants.push([x, 0, -y]);
        }
    }
    for (const flat of city.parks) {
        const ring = pairs(flat);
        const xs = ring.map((p) => p[0]);
        const ys = ring.map((p) => p[1]);
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 9) {
            for (let y = Math.min(...ys); y < Math.max(...ys); y += 9) {
                const px = x + random() * 5;
                const py = y + random() * 5;
                if (random() < 0.6 && inPolygon(px, py, ring) && clear(px, py)) trees.push([px, 0, -py, random() * 6]);
            }
        }
    }
    for (const l of map.lights) {
        for (const [sx, sy] of [[1, 1], [-1, -1]]) {
            const x = l.x + l.dy * sx * (l.w / 2 + 0.9) + l.dx * sy * (l.cross / 2 + 0.9);
            const y = l.y - l.dx * sx * (l.w / 2 + 0.9) + l.dy * sy * (l.cross / 2 + 0.9);
            if (!collide(map, x, y, 0.3).hit) poles.push({ x, y, light: l });
        }
    }

    const trunk = new THREE.CylinderGeometry(0.11, 0.2, 3.4, 6).translate(0, 1.7, 0);
    place(scene, trunk, new THREE.MeshStandardMaterial({ color: '#4d3b2c', roughness: 1 }), trees);
    const card = leaves();
    const crown = mergeGeometries(
        [...Array(9).keys()].map((i) => {
            const g = new THREE.PlaneGeometry(2.9, 2.9);
            g.rotateX(random() * 1.4 - 0.7);
            g.rotateY((i * Math.PI) / 4.5);
            return g.translate(Math.sin(i * 2.4) * 0.9, 4.1 + (i % 3) * 0.7, Math.cos(i * 2.4) * 0.9);
        })
    );
    place(scene, crown, new THREE.MeshStandardMaterial({ map: card, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }), trees, { scale: (i) => 0.8 + ((i * 37) % 10) / 22 });

    const metal = new THREE.MeshStandardMaterial({ color: '#3c4246', roughness: 0.5, metalness: 0.6 });
    place(scene, mergeGeometries([new THREE.CylinderGeometry(0.08, 0.14, 7, 8).translate(0, 3.5, 0), new THREE.BoxGeometry(0.1, 0.1, 1.8).translate(0, 7, 0.9)]), metal, lamps);
    const bulb = new THREE.MeshStandardMaterial({ color: '#e9e4d0', emissive: '#ffcf80', emissiveIntensity: 0 });
    glowing.push([bulb, 4]);
    place(scene, new THREE.BoxGeometry(0.4, 0.16, 0.7).translate(0, 6.93, 1.8), bulb, lamps, { cast: false });
    place(
        scene,
        mergeGeometries([new THREE.CylinderGeometry(0.17, 0.2, 0.65, 10).translate(0, 0.33, 0), new THREE.SphereGeometry(0.18, 10, 6).translate(0, 0.68, 0), new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8).rotateZ(Math.PI / 2).translate(0, 0.45, 0)]),
        new THREE.MeshStandardMaterial({ color: '#b5392b', roughness: 0.5 }),
        hydrants
    );

    place(scene, new THREE.CylinderGeometry(0.11, 0.15, 5.6, 8).translate(0, 2.8, 0), metal, poles.map((p) => [p.x, 0, -p.y]));
    place(scene, new THREE.BoxGeometry(0.42, 1.15, 0.42).translate(0, 5.4, 0), new THREE.MeshStandardMaterial({ color: '#c99a12', roughness: 0.55 }), poles.map((p) => [p.x, 0, -p.y, Math.atan2(p.light.dx, -p.light.dy)]));
    // The lamps on each signal: one set per direction of travel.
    const dot = new THREE.SphereGeometry(0.14, 8, 6);
    const signals = [0, 1].map((axis) => {
        const mesh = new THREE.InstancedMesh(dot, new THREE.MeshBasicMaterial({ toneMapped: false }), poles.length * 2);
        const m = new THREE.Matrix4();
        poles.forEach((p, i) => {
            const [dx, dy] = axis ? [-p.light.dy, p.light.dx] : [p.light.dx, p.light.dy];
            [-1, 1].forEach((side, k) => mesh.setMatrixAt(i * 2 + k, m.makeTranslation(p.x + dx * 0.25 * side, axis ? 5.15 : 5.65, -(p.y + dy * 0.25 * side))));
        });
        scene.add(mesh);
        return mesh;
    });
    return { poles, signals };
}

// Beyond the streets you can ride: a plain skyline and the two rivers.
function addHorizon(scene, city, glowing) {
    const [x0, y0, x1, y1] = city.bounds;
    const random = rng(777);
    const t = facade(FACADES[3], 500);
    const material = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.85 });
    glowing.push([material, 0.8]);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const blocks = [];
    for (let x = x0 - 520; x < x1 + 520; x += 46) {
        for (let y = y0 - 700; y < y1 + 900; y += 34) {
            if (x > x0 - 40 && x < x1 + 40 && y > y0 - 40 && y < y1 + 40) continue;
            blocks.push([x + random() * 6, y + random() * 4, 22 + random() * 16, 14 + random() * 14 + (random() < 0.08 ? 60 : 0)]);
        }
    }
    const mesh = new THREE.InstancedMesh(boxGeo, material, blocks.length);
    const m = new THREE.Matrix4();
    const tone = new THREE.Color();
    blocks.forEach(([x, y, w, h], i) => {
        mesh.setMatrixAt(i, m.makeScale(w, h, w * 0.8).setPosition(x, 0, -y));
        mesh.setColorAt(i, tone.set(['#d9c3a5', '#b98a72', '#cfcabe', '#9aa6b2'][Math.floor(random() * 4)]));
    });
    scene.add(mesh);
    const water = new THREE.MeshStandardMaterial({ color: '#46647a', roughness: 0.18, metalness: 0.55 });
    for (const side of [-1, 1]) {
        const river = new THREE.Mesh(new THREE.PlaneGeometry(700, 6000, 8, 64), water);
        river.rotation.x = -Math.PI / 2;
        river.position.set(side * (x1 + 900), 0.1, -(y0 + y1) / 2);
        scene.add(river);
    }
}

export function buildCity(scene, city, map) {
    const glowing = []; // [material, night emissive strength]
    addGround(scene, city);
    addStreets(scene, map);
    addBuildings(scene, city, glowing);
    addHorizon(scene, city, glowing);
    const { poles, signals } = addFurniture(scene, city, map, glowing);
    const newYork = addNewYork(scene, city, map, poles, glowing);
    return { glowing, poles, signals, update: newYork.update };
}
