// Detailed buildings, trees and street lamps around the player.
import * as THREE from 'three';
import { inGeometry } from '../../lib/map-world';
import { fromMeters, toMeters, distanceToRoad } from '../../lib/map-drive';
import { area, besideLine, facadeFor, grow, hash, tidyRing } from '../../lib/map-scenery';
import { makeMaterials } from './textures';

const BAY = 3.2;
const FLOOR = 3.1;
const SHOPS = 3.6;
const RADIUS = 380;
const MAX_TREES = 700;

/** Collects the triangles of one material. */
function bucket() {
    const positions = [];
    const uvs = [];
    return {
        add(point, u, v) {
            positions.push(...point);
            uvs.push(u, v);
        },
        mesh(material) {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
            geometry.computeVertexNormals();
            return positions.length ? new THREE.Mesh(geometry, material) : null;
        }
    };
}

function walls(into, ring, from, to, tileWidth, tileHeight) {
    let along = 0;
    ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        // A whole number of windows on every wall.
        const next = along + Math.max(1, Math.round(length / tileWidth));
        const v = (to - from) / tileHeight;
        into.add([a[0], a[1], from], along, 0);
        into.add([b[0], b[1], from], next, 0);
        into.add([b[0], b[1], to], next, v);
        into.add([a[0], a[1], from], along, 0);
        into.add([b[0], b[1], to], next, v);
        into.add([a[0], a[1], to], along, v);
        along = next;
    });
}

function flatRoof(into, outer, holes, z) {
    const vectors = (ring) => ring.map(([x, y]) => new THREE.Vector2(x, y));
    const points = [outer, ...holes].flat();
    for (const face of THREE.ShapeUtils.triangulateShape(vectors(outer), holes.map(vectors))) {
        for (const index of face) into.add([points[index][0], points[index][1], z], points[index][0] / 4, points[index][1] / 4);
    }
}

function peakedRoof(into, ring, z, rise) {
    const centre = ring.reduce(([x, y], p) => [x + p[0] / ring.length, y + p[1] / ring.length], [0, 0]);
    ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        into.add([a[0], a[1], z], 0, 0);
        into.add([b[0], b[1], z], Math.hypot(b[0] - a[0], b[1] - a[1]) / 4, 0);
        into.add([...centre, z + rise], 0.5, 1.5);
    });
}

/** Many copies of one shape, each at its own spot. */
function instances(geometry, color, spots, emissive) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...(emissive && { emissive, emissiveIntensity: 0 }) });
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    const matrix = new THREE.Matrix4();
    const up = new THREE.Vector3(0, 0, 1);
    spots.forEach(({ at, lift = 0, size = 1 }, i) => {
        matrix.compose(
            new THREE.Vector3(at[0], at[1], at[2] + lift * size),
            new THREE.Quaternion().setFromAxisAngle(up, hash(at[0], at[1], 5) * Math.PI * 2),
            new THREE.Vector3(size, size, size)
        );
        mesh.setMatrixAt(i, matrix);
    });
    mesh.frustumCulled = false;
    return mesh;
}

// Cylinders and cones are built along y; stand them up along z.
const upright = (geometry) => geometry.rotateX(Math.PI / 2);

export function makeScenery(map) {
    const group = new THREE.Group();
    const materials = makeMaterials();
    const shared = new Set(Object.values(materials));
    let anchor = null;
    let base = 0;
    let night = false;
    let lamps = null;

    function clear() {
        for (const child of [...group.children]) {
            group.remove(child);
            child.geometry.dispose();
            if (!shared.has(child.material)) child.material.dispose();
        }
        anchor = null;
        lamps = null;
    }

    function glow() {
        for (const [name, material] of Object.entries(materials)) {
            if (material.emissiveMap) material.emissiveIntensity = night ? (name === 'shops' ? 0.5 : 0.9) : 0;
        }
        if (lamps) lamps.material.emissiveIntensity = night ? 1 : 0;
    }

    /** Builds everything around `lngLat`. `roads` are lists of [lng, lat]. */
    function build(lngLat, ground, roads) {
        clear();
        anchor = lngLat;
        base = ground;
        const height = (point) => (map.queryTerrainElevation(point) ?? base) - base;
        const buckets = Object.fromEntries(Object.keys(materials).map((name) => [name, bucket()]));
        const boilers = [];
        const footprints = [];
        const seen = new Set();

        for (const { geometry, properties } of map.querySourceFeatures('osm', { sourceLayer: 'building' })) {
            if (properties.hide_3d) continue;
            const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : (geometry.coordinates ?? []);
            for (const [outerRing, ...holeRings] of polygons) {
                const [lng, lat] = outerRing[0];
                const [ex, ny] = toMeters(anchor, outerRing[0]);
                if (Math.hypot(ex, ny) > RADIUS) continue;
                const tall = properties.render_height ?? 6;
                // The same building arrives once for every tile it touches.
                const key = `${lng.toFixed(5)},${lat.toFixed(5)},${tall}`;
                if (seen.has(key)) continue;
                seen.add(key);

                const outer = tidyRing(outerRing.map((p) => toMeters(anchor, p)));
                if (outer.length < 3) continue;
                const holes = holeRings.map((ring) => tidyRing(ring.map((p) => toMeters(anchor, p)), true)).filter((r) => r.length > 2);
                footprints.push({ type: 'Polygon', coordinates: [outer, ...holes] });

                const seed = hash(Math.round(lng * 1e5), Math.round(lat * 1e5));
                const floor = height([lng, lat]);
                const bottom = floor + (properties.render_min_height ?? 0);
                const top = floor + tall;
                const shell = outer;
                const shops = !properties.render_min_height && tall > 7 && seed > 0.45 ? SHOPS : 0;
                const style = buckets[facadeFor([lng, lat], tall, seed)];
                if (shops) walls(buckets.shops, shell, bottom - 1.5, bottom + shops, BAY * 4, shops + 1.5);
                for (const ring of [shell, ...holes]) {
                    walls(style, ring, shops ? bottom + shops : bottom - 1.5, top, BAY, FLOOR);
                }

                const size = Math.abs(area(outer));
                const village = tall <= 8 && size < 260 && outer.length <= 8 && seed > 0.55 && facadeFor([lng, lat], tall, seed) !== 'stone';
                if (village) {
                    peakedRoof(buckets.tiles, grow(outer, 0.6), top, 2.2);
                } else {
                    flatRoof(buckets.flat, shell, holes, top);
                    // A parapet, and the solar water heaters that every Israeli roof has.
                    walls(style, shell, top, top + 0.7, BAY, FLOOR * 3);
                    if (size > 60 && tall < 40) {
                        const [a, b, c] = [outer[0], outer[1], outer[2]];
                        for (let i = 0; i < Math.min(4, Math.floor(size / 90) + 1); i++) {
                            const u = 0.2 + hash(seed, i) * 0.4;
                            const v = 0.2 + hash(seed, i, 2) * 0.4;
                            const spot = [a[0] + (b[0] - a[0]) * u + (c[0] - b[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - b[1]) * v];
                            if (inGeometry(spot, footprints.at(-1))) boilers.push({ at: [...spot, top] });
                        }
                    }
                }
            }
        }
        for (const [name, part] of Object.entries(buckets)) {
            const mesh = part.mesh(materials[name]);
            if (mesh) {
                mesh.frustumCulled = false;
                group.add(mesh);
            }
        }

        // Trees along the streets and in parks and woods, lamps along the streets.
        const lines = roads.map((road) => road.map((p) => toMeters(anchor, p)));
        const trees = [];
        const posts = [];
        const taken = new Set();
        const free = ([x, y], clearance) =>
            Math.hypot(x, y) < RADIUS - 40 &&
            distanceToRoad([x, y], lines) > clearance &&
            !footprints.some((footprint) => inGeometry([x, y], footprint));
        const plant = (list, spot, spacing, clearance) => {
            const cell = `${Math.round(spot[0] / spacing)},${Math.round(spot[1] / spacing)}`;
            if (list.length >= MAX_TREES || taken.has(cell) || !free(spot, clearance)) return;
            taken.add(cell);
            const geo = fromMeters(anchor, spot);
            list.push({ at: [spot[0], spot[1], height(geo)], geo, size: 0.75 + hash(Math.round(geo[0] * 1e5), Math.round(geo[1] * 1e5)) * 0.6 });
        };
        for (const line of lines) {
            besideLine(line, 34, 6.2).forEach((spot) => plant(posts, spot, 8, 5));
            besideLine(line, 13, 7.4).forEach((spot) => plant(trees, spot, 6, 5.8));
        }
        for (const layer of ['park', 'landcover']) {
            for (const { geometry, properties } of map.querySourceFeatures('osm', { sourceLayer: layer })) {
                if (layer === 'landcover' && !['wood', 'grass'].includes(properties.class)) continue;
                if (geometry.type !== 'Polygon') continue;
                const ring = geometry.coordinates[0].map((p) => toMeters(anchor, p));
                const spacing = properties.class === 'wood' ? 9 : 15;
                const green = { type: 'Polygon', coordinates: [ring] };
                const xs = ring.map((p) => p[0]);
                const ys = ring.map((p) => p[1]);
                const snap = (v) => Math.ceil(Math.max(v, -RADIUS) / spacing) * spacing;
                for (let x = snap(Math.min(...xs)); x < Math.min(RADIUS, Math.max(...xs)); x += spacing) {
                    for (let y = snap(Math.min(...ys)); y < Math.min(RADIUS, Math.max(...ys)); y += spacing) {
                        const spot = [x + hash(x, y) * 6 - 3, y + hash(y, x) * 6 - 3];
                        if (inGeometry(spot, green)) plant(trees, spot, 6, 5);
                    }
                }
            }
        }

        // Palms on the coast and in the Arava, cypresses in the hills, broad crowns everywhere.
        const kind = ({ geo, at }) => {
            const pick = hash(at[0], at[1], 9);
            if ((geo[0] < 34.85 || geo[1] < 30) && pick < 0.3) return 'palm';
            return pick > 0.82 ? 'cypress' : 'broad';
        };
        const palms = trees.filter((t) => kind(t) === 'palm');
        const cypresses = trees.filter((t) => kind(t) === 'cypress');
        const broad = trees.filter((t) => kind(t) === 'broad');
        const trunk = (radius, tall) => upright(new THREE.CylinderGeometry(radius * 0.7, radius, tall, 7));
        const crown = (radius, x, y, z) => new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z);
        const add = (geometry, color, spots, emissive) => {
            if (!spots.length) return geometry.dispose();
            const mesh = instances(geometry, color, spots, emissive);
            group.add(mesh);
            return mesh;
        };
        add(trunk(0.22, 2.6), '#6b4a2f', broad.map((t) => ({ ...t, lift: 1.3 })));
        add(crown(1.9, 0, 0, 3.6), '#3f7d3a', broad);
        add(crown(1.3, 0.8, 0.4, 4.6), '#54964a', broad);
        add(upright(new THREE.ConeGeometry(0.95, 6.5, 9)), '#1f4d32', cypresses.map((t) => ({ ...t, lift: 3.6 })));
        add(trunk(0.25, 5.5), '#8a6a45', palms.map((t) => ({ ...t, lift: 2.75 })));
        add(upright(new THREE.ConeGeometry(2.4, 0.9, 7)).translate(0, 0, 5.8), '#2f8f4e', palms);
        add(upright(new THREE.CylinderGeometry(0.09, 0.12, 5, 6)), '#475569', posts.map((p) => ({ ...p, lift: 2.5, size: 1 })));
        lamps = add(new THREE.SphereGeometry(0.28, 8, 6), '#e2e8f0', posts.map((p) => ({ at: p.at, lift: 5.1 })), '#ffd98a') ?? null;
        add(upright(new THREE.CylinderGeometry(0.35, 0.35, 1.5, 10)).translate(0, 0, 1.25), '#f8fafc', boilers);
        add(new THREE.BoxGeometry(1.8, 1.1, 0.1).rotateX(0.6).translate(0, -1, 0.45), '#1e293b', boilers);
        glow();
    }

    return {
        group,
        build,
        clear,
        /** Keeps the scenery in place as the player moves; says whether it is time to rebuild. */
        follow(player, ground) {
            if (!anchor) return true;
            const [x, y] = toMeters(player, anchor);
            group.position.set(x, y, base - ground);
            return Math.hypot(x, y) > 90;
        },
        setNight(value) {
            night = value;
            glow();
        },
        dispose() {
            clear();
            for (const material of shared) {
                material.map.dispose();
                material.emissiveMap?.dispose();
                material.dispose();
            }
        }
    };
}
