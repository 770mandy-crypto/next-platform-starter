// The game's look: faceted shapes in flat, saturated colours. A Kit collects
// coloured shapes and merges them into one mesh, so a detailed model is one draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);

export const matte = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72, metalness: 0.04 });
export const glossy = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.32, metalness: 0.35 });

function noise(x, y, z, k) {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453;
    return s - Math.floor(s) - 0.5;
}

export const geo = {
    ico: (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail),
    box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
    cyl: (top, bottom, h, sides = 8, rows = 1) => new THREE.CylinderGeometry(top, bottom, h, sides, rows),
    cone: (r, h, sides = 8) => new THREE.ConeGeometry(r, h, sides),
    torus: (r, tube, sides = 6, around = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, sides, around, arc)
};

export class Kit {
    parts = [];

    // at: position, turn: [x,y,z] radians, size: scale, rough: vertex jitter,
    // shade: how much each facet's colour varies.
    add(geometry, colour, { at, turn, size, rough = 0, shade = 0.06 } = {}) {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        g.deleteAttribute('uv');
        g.deleteAttribute('normal');
        if (size) g.scale(...(Array.isArray(size) ? size : [size, size, size]));
        const p = g.attributes.position;
        if (rough) {
            for (let i = 0; i < p.count; i += 1) {
                const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 1000) / 1000);
                p.setXYZ(i, x + noise(x, y, z, 1) * rough, y + noise(x, y, z, 2) * rough, z + noise(x, y, z, 3) * rough);
            }
        }
        if (turn) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
        if (at) g.translate(at.x, at.y, at.z);
        const base = new THREE.Color().setStyle(colour, THREE.SRGBColorSpace);
        const colours = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i += 3) {
            const k = 1 + noise(i, p.getX(i), p.getY(i), 4) * shade * 2;
            for (let j = i; j < i + 3; j += 1) colours.set([base.r * k, base.g * k, base.b * k], j * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
        this.parts.push(g);
        return this;
    }

    // A straight faceted tube between two points.
    rod(colour, radius, from, to, { sides = 6, end = radius, shade } = {}) {
        const dir = to.clone().sub(from);
        const g = geo.cyl(end, radius, dir.length(), sides).translate(0, dir.length() / 2, 0);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
        return this.add(g, colour, { at: from, shade });
    }

    // Rods through a list of points.
    path(colour, radius, points, options) {
        for (let i = 1; i < points.length; i += 1) this.rod(colour, radius, points[i - 1], points[i], options);
        return this;
    }

    build() {
        const g = mergeGeometries(this.parts);
        g.computeVertexNormals();
        return g;
    }

    mesh(parent, material = matte) {
        const mesh = new THREE.Mesh(this.build(), material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
}
