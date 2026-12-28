// Turns the map data into three.js meshes. World: X = across town, -Z = uptown.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACADES, facade, ground, PALE, rng, SHOPS, storefronts, texture } from './textures';
import { collide, pairs } from './sim';
import { addNewYork } from './newyork';
import { geo, glossy, Kit, matte, v } from './lowpoly';
import { bench, detail, falafelCorner, farTreeShapes, lanternPost, leafLitter, pizzaStoop, planter, scatter, treeShapes } from './scenery';
import { addStreetFronts, frontages } from './street';
import { addNight } from './neon';
import { normalsFrom, weather } from './surfaces';
import { lightColour } from './sim';

const TILE = 220;
const NEAR = 130; // metres within which the street is drawn in full // buildings are merged per tile so off-screen ones are skipped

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

const AWNINGS = ['#c62f27', '#1f7a52', '#2456a6', '#d98a10', '#7a2f8c'].map(linear);
const CREAM = linear('#f6ead2');
const IRON = linear('#26242b');

function linear(value) {
    const c = new THREE.Color(value);
    return [c.r, c.g, c.b];
}

// Black iron landings, rails and stairs zig-zagging up a brick front.
function fireEscape(mesh, a, c, len, height) {
    const [dx, dy] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const [nx, ny] = [dy, -dx];
    const at = (along, out, y) => [a[0] + dx * along + nx * out, y, -(a[1] + dy * along + ny * out)];
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const bar = (s, t, out, y, thick) => mesh.quad(at(s, out, y), at(t, out, y), at(t, out, y + thick), at(s, out, y + thick), uv, IRON);
    const from = len / 2 - 2;
    const to = len / 2 + 2;
    for (let y = 5.2, floor = 0; y < height - 2.5 && floor < 7; y += 3.4, floor += 1) {
        mesh.quad(at(from, 0, y), at(to, 0, y), at(to, 1.1, y), at(from, 1.1, y), uv, IRON);
        bar(from, to, 1.1, y - 0.08, 0.14);
        bar(from, to, 1.1, y + 0.95, 0.07);
        for (let s = from; s <= to; s += 0.5) bar(s, s + 0.05, 1.1, y, 0.95);
        const [low, high] = floor % 2 ? [to - 0.3, from + 0.9] : [from + 0.3, to - 0.9];
        for (const out of [0.45, 0.95]) mesh.quad(at(low, out, y), at(low, out, y + 0.14), at(high, out, y + 3.4), at(high, out, y + 3.26), uv, IRON);
    }
}

function addBuildings(scene, city, glowing, plainWalls) {
    const std = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, ...opts });
    const walls = FACADES.map((style, i) => {
        const t = facade(style, 100 + i);
        weather(t.map, rng(200 + i));
        const glassy = i === 5;
        const m = std({ normalMap: normalsFrom(t.map, glassy ? 0.8 : 2.6), map: t.map, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: i === 5 ? 0.3 : 0.82, metalness: i === 5 ? 0.35 : 0.02 });
        glowing.push([m, 1]);
        return m;
    });
    const front = storefronts();
    const shopMat = std({ map: front.map, emissiveMap: front.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.6 });
    glowing.push([shopMat, 0.9]);
    const roof = ground('#77716a', 5);
    const roofMat = std({ map: roof, normalMap: normalsFrom(roof, 1.5), roughness: 0.95 });
    const trimMat = std({ roughness: 0.75, side: THREE.DoubleSide });
    const tanks = [];
    const tiles = new Map();
    const tileFor = (x, y) => {
        const k = `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
        if (!tiles.has(k)) tiles.set(k, { walls: walls.map(() => new Mesh()), shop: new Mesh(), roof: new Mesh(), trim: new Mesh(), extra: new Mesh() });
        return tiles.get(k);
    };

    // Buildings whose real colour the map knows are painted on a pale stone.
    const painted = new THREE.Color();
    const realColour = (value) => {
        // Map data has the odd typo, such as a seven-digit colour.
        painted.setStyle(/^#([0-9a-f]{3}){1,2}$|^[a-z]+$/i.test(value) ? value : '#d8c3a5', THREE.SRGBColorSpace);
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
            const plain = plainWalls.has(`${index}:${[a, c].map((q) => q.join()).sort().join('|')}`);
            if (shopH) {
                if (plain) {
                    // A stone ground floor behind a shopfront or an entrance.
                    tile.walls[PALE].quad(p(a, 0), p(c, 0), p(c, shopH), p(a, shopH), [[0, 0], [bays / 4, 0], [bays / 4, shopH / 13.6], [0, shopH / 13.6]], [0.95, 0.8, 0.66]);
                } else if (len > 4) {
                    const n = Math.max(1, Math.round(len / 7.5));
                    for (let k = 0; k < n; k += 1) {
                        const at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
                        const u = (shop % SHOPS.length) / SHOPS.length;
                        const q = at(k / n);
                        const r = at((k + 1) / n);
                        tile.shop.quad(p(q, 0), p(r, 0), p(r, shopH), p(q, shopH), [[u, 0], [u + 1 / SHOPS.length, 0], [u + 1 / SHOPS.length, 1], [u, 1]]);
                        // A striped awning over the shop.
                        const colour = AWNINGS[shop % AWNINGS.length];
                        const [ax, ay] = [(c[1] - a[1]) / len, -(c[0] - a[0]) / len];
                        const stripes = Math.max(3, Math.round(len / n / 1.1));
                        for (let w = 0; w < stripes; w += 1) {
                            const from = at((k + 0.06 + (w * 0.88) / stripes) / n);
                            const to = at((k + 0.06 + ((w + 1) * 0.88) / stripes) / n);
                            const out = (q) => [q[0] + ax * 1.05, q[1] + ay * 1.05];
                            const paint = w % 2 ? colour : CREAM;
                            const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
                            tile.extra.quad(p(out(from), 3.05), p(out(to), 3.05), p(to, 3.75), p(from, 3.75), uv, paint);
                            tile.extra.quad(p(out(from), 2.82), p(out(to), 2.82), p(out(to), 3.05), p(out(from), 3.05), uv, paint);
                        }
                        shop += 1;
                    }
                } else {
                    tile.walls[style].quad(p(a, 0), p(c, 0), p(c, shopH), p(a, shopH), [[0, 0], [0.25, 0], [0.25, 0.3], [0, 0.3]], shade * 0.7);
                }
            }
            if ((style === 0 || style === 1 || style === 4) && len > 7 && len < 40 && height > 12 && height < 45 && random() < 0.3) fireEscape(tile.extra, a, c, len, height);
            // Cornice: a ledge that catches the light and throws a shadow.
            if (len > 3 && height < 110) {
                const nx = (c[1] - a[1]) / len;
                const ny = -(c[0] - a[0]) / len;
                const o = (q) => [q[0] + nx * 0.45, q[1] + ny * 0.45];
                // Some brick houses wear the old green-painted cornice.
                const green = (style === 0 || style === 4) && index % 3 === 0;
                const stone = green ? [0.07 * shade, 0.2 * shade, 0.12 * shade] : [0.55 * shade, 0.5 * shade, 0.43 * shade];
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
        if (tile.extra.pos.length) {
            // Awnings and fire escapes: fine detail, dropped in the distance.
            const mesh = tile.extra.build(trimMat);
            scene.add(mesh);
            mesh.geometry.computeBoundingSphere();
            detail(scene, mesh, mesh.geometry.boundingSphere.center, mesh.geometry.boundingSphere.radius, { to: NEAR });
        }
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
    const tar = ground('#55565a', 11, { cracks: 6 });
    const road = flat({ map: tar, normalMap: normalsFrom(tar, 2.2), roughness: 0.86 });
    scene.add(asphalt.build(road, { cast: false }));
    scene.add(white.build(flat({ color: '#d9d8d2' }), { cast: false }));
    scene.add(yellow.build(flat({ color: '#d9a41e' }), { cast: false }));
    scene.add(green.build(flat({ color: '#4d8a63', map: ground('#c8c8c8', 12) }), { cast: false }));
    return road;
}

function addGround(scene, city) {
    const [x0, y0, x1, y1] = city.bounds;
    const side = ground('#b59d94', 21, { slabs: 5 });
    side.repeat.set((x1 - x0 + 1600) / 6, (y1 - y0 + 1600) / 6);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1600, y1 - y0 + 1600, 96, 96), new THREE.MeshStandardMaterial({ map: side, normalMap: normalsFrom(side, 2.4), roughness: 0.92 }));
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
    if (grass.pos.length) scene.add(grass.build(new THREE.MeshStandardMaterial({ vertexColors: true, map: ground('#7ea331', 31), side: THREE.DoubleSide, roughness: 1 }), { cast: false }));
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

// Yellow New York signal heads on dark poles, with walk / don't-walk boxes.
function trafficSignals(scene, poles) {
    const iron = '#3a3741';
    const post = new Kit()
        .add(geo.cyl(0.2, 0.28, 0.5, 8), iron, { at: v(0, 0.25, 0) })
        .rod(iron, 0.13, v(0, 0.4, 0), v(0, 6.6, 0), { sides: 8, end: 0.1 });
    for (const y of [0.6, 2.4, 2.75, 4.6, 6.5]) post.add(geo.cyl(0.18, 0.18, 0.1, 8), iron, { at: v(0, y, 0) });
    scatter(scene, post.build(), glossy, poles.map((p) => [p.x, 0, -p.y]), { to: NEAR * 2 });

    // Arms reaching out over each street of the crossing, one head at the tip.
    const reach = (p, axis) => {
        const l = p.light;
        const [ax, ay, width] = axis ? [-l.dx * p.sy, -l.dy * p.sy, l.cross] : [-l.dy * p.sx, l.dx * p.sx, l.w];
        return [ax, ay, Math.min(width / 2 - 0.6, 5.5) + 0.9];
    };
    const arm = new Kit().rod('#b9bfc9', 0.085, v(0, 0, 0), v(0, 0.18, -1), { sides: 6, end: 0.05 }).build();
    const armMesh = new THREE.InstancedMesh(arm, glossy, poles.length * 2);
    const am = new THREE.Matrix4();
    const aq = new THREE.Quaternion();
    poles.forEach((p, i) => {
        for (const axis of [0, 1]) {
            const [ax, ay, length] = reach(p, axis);
            aq.setFromAxisAngle(v(0, 1, 0), Math.atan2(-ax, ay));
            armMesh.setMatrixAt(i * 2 + axis, am.compose(v(p.x, axis ? 6.15 : 6.35, -p.y), aq, v(1, 1, length)));
        }
    });
    armMesh.frustumCulled = false;
    scene.add(armMesh);

    // One head per direction of travel; it faces back along the street.
    const head = new Kit().add(geo.box(0.42, 1.2, 0.34), '#f6b314', { shade: 0.1 });
    const lens = new THREE.CircleGeometry(0.13, 10);
    for (const y of [0.37, 0, -0.37]) {
        for (const z of [0.19, -0.19]) head.add(geo.cyl(0.19, 0.19, 0.2, 9, 1), '#232228', { at: v(0, y + 0.02, z * 1.3), turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.92] });
    }
    const walk = new Kit().add(geo.box(0.46, 0.5, 0.22), '#f6b314', { shade: 0.1 }).add(geo.box(0.38, 0.42, 0.24), '#141418');
    const heads = [];
    const walks = [];
    const lamps = [];
    const figures = [];
    poles.forEach((p, i) => {
        [[p.light.dx, p.light.dy, 5.75], [-p.light.dy, p.light.dx, 5.55]].forEach(([dx, dy, height], axis) => {
            const turn = Math.atan2(-dx, dy);
            const [ax, ay, length] = reach(p, axis);
            const x = p.x + ax * length;
            const y = p.y + ay * length;
            heads.push([x, height, -y, turn]);
            walks.push([p.x - dy * 0.3, axis ? 2.35 : 2.9, -(p.y + dx * 0.3), turn]);
            for (const side of [1, -1]) {
                lamps.push({ i, axis, x: x + dx * side * 0.37, height, y: y + dy * side * 0.37, turn: Math.atan2(dx * side, -dy * side) });
                figures.push({ i, axis, x: p.x - dy * 0.3 + dx * side * 0.13, height: axis ? 2.35 : 2.9, y: p.y + dx * 0.3 + dy * side * 0.13, turn: Math.atan2(dx * side, -dy * side) });
            }
        });
    });
    scatter(scene, head.build(), glossy, heads, { to: NEAR * 2 });
    scatter(scene, walk.build(), matte, walks, { to: NEAR });

    const lit = new THREE.MeshBasicMaterial({ toneMapped: false });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = v(1, 1, 1);
    const instanced = (geometry, list, lift) => {
        const mesh = new THREE.InstancedMesh(geometry, lit, list.length);
        list.forEach((l, k) => mesh.setMatrixAt(k, m.compose(v(l.x, l.height + lift, -l.y), q.setFromAxisAngle(v(0, 1, 0), l.turn), one)));
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    };
    const colours = { red: ['#ff3426', '#3a2604', '#052b12'], yellow: ['#3a0806', '#ffb414', '#052b12'], green: ['#3a0806', '#3a2604', '#2dff7e'] };
    const bulbs = [0.37, 0, -0.37].map((lift) => instanced(lens, lamps, lift));
    const shape = new THREE.PlaneGeometry(0.22, 0.3);
    const people = instanced(shape, figures, 0);
    const colour = new THREE.Color();

    return (time) => {
        const state = poles.map((p) => [lightColour(p.light, p.light.dx, p.light.dy, time), lightColour(p.light, -p.light.dy, p.light.dx, time)]);
        lamps.forEach((l, k) => bulbs.forEach((mesh, row) => mesh.setColorAt(k, colour.set(colours[state[l.i][l.axis]][row]))));
        // People may walk across one street while traffic along the other flows.
        figures.forEach((f, k) => people.setColorAt(k, colour.set(state[f.i][f.axis] === 'green' ? '#f4f7ff' : '#ff7a1a')));
        for (const mesh of [...bulbs, people]) mesh.instanceColor.needsUpdate = true;
    };
}

// White posts guard the green lane, with a bicycle painted in it.
function addBikeLane(scene, map) {
    const posts = [];
    const marks = [];
    for (const s of map.segments) {
        if (s.c === 0) continue;
        const lane = s.o === -1 ? -1 : 1;
        const at = (t, off) => [s.a[0] + s.dx * t + s.dy * off, s.a[1] + s.dy * t - s.dx * off];
        const clear = (x, y) => map.lights.every((l) => Math.hypot(l.x - x, l.y - y) > Math.max(l.w, l.cross) / 2 + 4);
        for (let t = 3; t < s.len; t += 7) {
            const [x, y] = at(t, lane * (s.w / 2 - 2.75));
            if (clear(x, y)) posts.push([x, 0, -y]);
        }
        for (let t = 12; t < s.len; t += 45) {
            const [x, y] = at(t, lane * (s.w / 2 - 1.5));
            if (clear(x, y)) marks.push([x, 0, -y, Math.atan2(-s.dx * lane, s.dy * lane)]);
        }
    }
    const post = new Kit().add(geo.cyl(0.075, 0.09, 0.85, 7), '#f4f5f2', { at: v(0, 0.43, 0) }).add(geo.cyl(0.08, 0.08, 0.1, 7), '#e8b21a', { at: v(0, 0.72, 0) });
    scatter(scene, post.build(), matte, posts, { cast: false, to: NEAR });

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const g = canvas.getContext('2d');
    g.strokeStyle = '#fff';
    g.lineWidth = 11;
    g.lineJoin = 'round';
    for (const x of [62, 194]) {
        g.beginPath();
        g.arc(x, 160, 46, 0, Math.PI * 2);
        g.stroke();
    }
    g.beginPath();
    for (const [x, y] of [[62, 160], [104, 100], [164, 100], [128, 162], [62, 160]]) g.lineTo(x, y);
    g.moveTo(128, 162);
    g.lineTo(96, 78);
    g.lineTo(120, 78);
    g.moveTo(194, 160);
    g.lineTo(154, 72);
    g.lineTo(178, 66);
    g.stroke();
    const paint = new THREE.MeshStandardMaterial({ map: texture(canvas, { repeat: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    scatter(scene, new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2).translate(0, 0.07, 0), paint, marks, { cast: false, to: NEAR });
}

// Pizza on the steps and falafel on the corner, against the walls.
function scatterScenes(scene, map, clear) {
    const random = rng(2024);
    const pizza = [];
    const falafel = [];
    const taken = [];
    const starts = map.segments.filter((s) => s.len > 20 && Math.hypot(s.a[0] + 18, s.a[1] + 130) < 130);
    for (const s of [...starts, ...map.segments.filter(() => random() < 0.12)]) {
        if (s.len < 14) continue;
        for (const side of [1, -1]) {
            const off = side * (s.w / 2 + 3.4);
            const t = s.len * (0.3 + random() * 0.4);
            const x = s.a[0] + s.dx * t + s.dy * off;
            const y = s.a[1] + s.dy * t - s.dx * off;
            if (taken.some(([a, b]) => Math.hypot(a - x, b - y) < 45)) continue;
            if (![[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].every(([a, b]) => clear(x + a, y + b))) continue;
            taken.push([x, y]);
            // Nobody rides through the table.
            const box = [[x - 1.5, y - 1.5], [x + 1.5, y - 1.5], [x + 1.5, y + 1.5], [x - 1.5, y + 1.5]];
            box.forEach((corner, k) => map.walls.add([corner, box[(k + 1) % 4], box], x - 3.5, y - 3.5, x + 3.5, y + 3.5));
            // Turn to face the street.
            const turn = Math.atan2(-s.dx, -s.dy) + (side * Math.PI) / 2;
            (taken.length % 2 ? pizza : falafel).push([x, 0, -y, turn]);
        }
    }
    scatter(scene, pizzaStoop(), matte, pizza, { to: NEAR });
    scatter(scene, falafelCorner(), matte, falafel, { to: NEAR });
    return { pizza, falafel };
}

function addFurniture(scene, city, map, glowing, models) {
    const random = rng(4242);
    const trees = [];
    const lamps = [];
    const hydrants = [];
    const benches = [];
    const planters = [];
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
            const facing = Math.atan2(-s.dx, -s.dy) + (side * Math.PI) / 2;
            if (roll < 0.45) trees.push([x, 0, -y, random() * 6]);
            else if (roll < 0.68) lamps.push([x, 0, -y]);
            else if (roll < 0.74) hydrants.push([x, 0, -y]);
            else if (roll < 0.82) benches.push([x, 0, -y, facing]);
            else if (roll < 0.9) planters.push([x, 0, -y]);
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
            if (!collide(map, x, y, 0.3).hit) poles.push({ x, y, light: l, sx, sy });
        }
    }

    const sizes = (i) => 0.82 + ((i * 37) % 10) / 24;
    const far = farTreeShapes();
    treeShapes().forEach((shape, kind) => {
        const spots = trees.filter((_, i) => i % 4 === kind);
        const made = models[`tree_${['green', 'gold', 'maple', 'amber'][kind]}`];
        scatter(scene, made ?? shape, matte, spots, { scale: sizes, to: NEAR });
        scatter(scene, far[kind], matte, spots, { scale: sizes, from: NEAR, cast: false });
    });

    const lantern = lanternPost();
    scatter(scene, lantern.iron, glossy, lamps, { to: NEAR * 1.6 });
    const glass = new THREE.MeshStandardMaterial({ color: '#ffe3a1', emissive: '#ffb347', emissiveIntensity: 0.4, flatShading: true });
    glowing.push([glass, 3, 0.4]);
    scatter(scene, lantern.glass, glass, lamps, { cast: false, to: NEAR * 1.6 });
    scatter(scene, bench(), matte, benches, { to: NEAR });
    scatter(scene, planter(), matte, planters, { to: NEAR });
    const fire = new Kit()
        .add(geo.cyl(0.17, 0.2, 0.62, 7), '#e0342a', { at: v(0, 0.31, 0) })
        .add(geo.ico(0.19, 0), '#e0342a', { at: v(0, 0.66, 0) })
        .add(geo.cyl(0.07, 0.07, 0.52, 6), '#c9ced6', { at: v(0, 0.45, 0), turn: [0, 0, Math.PI / 2] });
    scatter(scene, fire.build(), glossy, hydrants, { to: NEAR });

    scatter(scene, leafLitter(), matte, trees.map(([x, , z, turn]) => [x, 0, z, turn]), { cast: false, to: NEAR * 0.7 });
    addBikeLane(scene, map);
    const signals = trafficSignals(scene, poles);
    const scenes = scatterScenes(scene, map, clear);
    return { poles, signals, scenes, lamps };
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

// The East River's bridge and ferry, and faceted clouds, seen from the air.
function addSkyline(scene, city) {
    const [x0, y0, x1] = city.bounds;
    const random = rng(1883);
    const riverX = x1 + 900;
    const bridge = new Kit();
    const stone = '#c79a72';
    for (const x of [riverX - 220, riverX + 220]) {
        for (const z of [-14, 14]) bridge.add(geo.box(26, 150, 10), stone, { at: v(x, 75, z), shade: 0.12 });
        for (const y of [62, 118, 150]) bridge.add(geo.box(28, 12, 40), stone, { at: v(x, y, 0), shade: 0.1 });
    }
    bridge.add(geo.box(900, 6, 30), '#4b5570', { at: v(riverX, 48, 0) });
    for (const z of [-15, 15]) {
        const cable = [...Array(41).keys()].map((i) => {
            const x = -450 + i * 22.5;
            const sag = Math.abs(x) <= 220 ? 58 + 96 * (x / 220) ** 2 : 154 - (Math.abs(x) - 220) * 0.46;
            return v(riverX + x, sag, z);
        });
        bridge.path('#f2c66d', 1.1, cable, { sides: 4 });
        for (const p of cable) if (p.y > 54) bridge.rod('#8a93ad', 0.35, p, v(p.x, 50, z), { sides: 3 });
    }
    const span = bridge.mesh(scene);
    span.position.z = -(y0 + 500);

    const boat = new Kit()
        .add(geo.box(18, 6, 52), '#2a4a86', { at: v(0, 3, 0), rough: 1.2 })
        .add(geo.box(16, 6, 40), '#f6f4ee', { at: v(0, 9, 2), rough: 0.6 })
        .add(geo.box(11, 5, 22), '#f6f4ee', { at: v(0, 14.5, 4) })
        .add(geo.box(16.4, 2, 38), '#1d2a44', { at: v(0, 9.6, 2) });
    for (const [x, z] of [[riverX - 80, -250], [-(x1 + 900), -900]]) boat.mesh(scene).position.set(x, 0, z);

    const clouds = new Kit();
    for (let i = 0; i < 22; i += 1) {
        const x = x0 - 900 + random() * (x1 - x0 + 1800);
        const z = -(y0 - 700 + random() * 5000);
        const y = 560 + random() * 260;
        for (let k = 0; k < 6; k += 1) clouds.add(geo.ico(28 + random() * 40, 1), k % 2 ? '#fff0ea' : '#ffd9cf', { at: v(x + k * 38 - 100, y + random() * 18, z + random() * 50), size: [1.3, 0.55, 1], rough: 16 });
    }
    const puffs = new THREE.Mesh(clouds.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    scene.add(puffs);
    return puffs;
}

export function buildCity(scene, city, map, models = {}) {
    const glowing = []; // [material, night emissive strength]
    addGround(scene, city);
    const road = addStreets(scene, map);
    const onRoad = roadTest(map);
    const fronts = addStreetFronts(scene, city, map, onRoad);
    addBuildings(scene, city, glowing, fronts.used);
    addHorizon(scene, city, glowing);
    const clouds = addSkyline(scene, city);
    const { poles, signals, scenes, lamps } = addFurniture(scene, city, map, glowing, models);
    const newYork = addNewYork(scene, city, map, poles, glowing);
    const walls = frontages(city, map, onRoad, 11);
    const night = addNight(scene, walls, lamps, scatter, detail);
    // After dark the asphalt is wet: smoother, and it picks up what is around it.
    const wet = (glow) => {
        road.roughness = 0.86 - glow * 0.4;
        road.metalness = 0.02 + glow * 0.22;
        night(glow);
    };
    return { wet, glowing, poles, signals, scenes: { ...scenes, ...fronts.shops }, clouds, update: newYork.update };
}
