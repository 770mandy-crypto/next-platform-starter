// Building blocks for the park: shapes, painted textures, and `bake`, which
// merges each moving part into as few draw calls as possible for phones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The palette of the artwork.
export const C = {
    red: '#e5484d', coral: '#ee6352', teal: '#178a8f', deep: '#0f6b70', navy: '#1f3a68', gold: '#f6b73c',
    cream: '#fbe8c4', white: '#fff8ec', stone: '#d9c4a5', pink: '#f08aa0', wood: '#8a5a32', dark: '#27303f',
    leaf: '#3f9b45', leaf2: '#2f7d3a', water: '#35c3d6', rock: '#9a8b7c', sky: '#7fd0f5'
};

const cache = new Map();
export function mat(color, glow = false) {
    const key = `${color}|${glow}`;
    if (!cache.has(key)) {
        const m = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color });
        m.userData.merge = glow ? 'glow' : 'solid';
        cache.set(key, m);
    }
    return cache.get(key);
}

export function add(parent, geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, typeof material === 'string' ? mat(material) : material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
}
export const box = (p, w, h, d, c, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (p, rt, rb, h, c, x, y, z, seg = 12) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
export const ball = (p, r, c, x, y, z, seg = 10) => add(p, new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), c, x, y, z);
export const capsule = (p, r, len, c, x, y, z) => add(p, new THREE.CapsuleGeometry(r, len, 3, 10), c, x, y, z);
export const torus = (p, r, tube, c, x, y, z, seg = 40, arc = TAU) => add(p, new THREE.TorusGeometry(r, tube, 6, seg, arc), c, x, y, z);
export const bulb = (p, x, y, z, r = 0.16, color = '#ffe27a') => add(p, new THREE.SphereGeometry(r, 6, 4), mat(color, true), x, y, z);

export function group(parent, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
}

export function beam(parent, a, b, radius, color, seg = 6) {
    const dir = b.clone().sub(a);
    const m = cyl(parent, radius, radius, dir.length(), color, 0, 0, 0, seg);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return m;
}

export function star(parent, r, x, y, z, color = C.gold, points = 5) {
    const shape = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
        const a = (i / (points * 2)) * TAU + Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: r * 0.25, bevelEnabled: false });
    geometry.translate(0, 0, -r * 0.125);
    return add(parent, geometry, color, x, y, z);
}

export function painted(width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}
export function paintedMat(key, width, height, paint, options) {
    if (!cache.has(key)) cache.set(key, new THREE.MeshLambertMaterial({ map: painted(width, height, paint), ...options }));
    return cache.get(key);
}

// Stripes running around a cone, dome or cylinder.
export const stripes = (a, b, count) =>
    paintedMat(`stripes-${a}-${b}-${count}`, 512, 8, (ctx, w, h) => {
        for (let i = 0; i < count; i++) {
            ctx.fillStyle = i % 2 ? b : a;
            ctx.fillRect((i * w) / count, 0, w / count + 1, h);
        }
    }, { side: THREE.DoubleSide });

export function textSprite(text, { size = 1, bg = 'rgba(31,58,104,0.92)', color = '#ffe9a8' } = {}) {
    const texture = painted(512, 112, (ctx) => {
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
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    sprite.scale.set(size * 4.6, size, 1);
    return sprite;
}

// The smiling sun / moon faces of the park.
export function faceDisc(parent, r, x, y, z, kind = 'sun') {
    const material = paintedMat(`face-${kind}`, 256, 256, (ctx) => {
        ctx.fillStyle = kind === 'sun' ? '#ffd98a' : '#1f3a68';
        ctx.fillRect(0, 0, 256, 256);
        if (kind === 'moon') {
            ctx.fillStyle = '#f6c75a';
            ctx.beginPath();
            ctx.arc(118, 128, 100, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#1f3a68';
            ctx.beginPath();
            ctx.arc(196, 112, 78, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#ffd95e';
            ctx.font = '48px sans-serif';
            ctx.fillText('✦', 172, 110);
            ctx.fillText('✧', 190, 170);
        }
        const cx = kind === 'sun' ? 128 : 70;
        const gap = kind === 'sun' ? 42 : 0;
        ctx.strokeStyle = '#5b3410';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        for (const ex of kind === 'sun' ? [cx - gap, cx + gap] : [cx + 8]) {
            ctx.beginPath();
            ctx.arc(ex, 108, 16, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
            ctx.fillStyle = '#5b3410';
            ctx.beginPath();
            ctx.arc(ex, 108, 7, 0, TAU);
            ctx.fill();
        }
        ctx.fillStyle = 'rgba(232,90,90,0.55)';
        for (const ex of kind === 'sun' ? [62, 194] : [62]) {
            ctx.beginPath();
            ctx.arc(ex, 150, 18, 0, TAU);
            ctx.fill();
        }
        ctx.strokeStyle = '#a8322d';
        ctx.beginPath();
        ctx.arc(kind === 'sun' ? 128 : 78, 150, kind === 'sun' ? 46 : 26, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    });
    const disc = add(parent, new THREE.CircleGeometry(r, 32), material, x, y, z);
    torus(parent, r, r * 0.12, C.gold, x, y, z, 32);
    return disc;
}

export function rays(parent, r, x, y, z, count = 18) {
    for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        const length = i % 2 ? r * 0.45 : r * 0.7;
        const ray = add(parent, new THREE.ConeGeometry(r * 0.12, length, 4), C.gold, x + Math.cos(a) * (r + length / 2), y + Math.sin(a) * (r + length / 2), z - 0.05);
        ray.rotation.z = a - Math.PI / 2;
    }
}

// Merges the meshes that sit directly in each group. Plain colours become one
// vertex-coloured mesh; groups that move keep moving as one piece.
const merged = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true })
};
export function bake(root, shadows = true) {
    for (const child of [...root.children]) if (child.children.length) bake(child, shadows);
    const buckets = new Map();
    for (const child of root.children) {
        if (!child.isMesh || child.children.length || child.userData.keep) continue;
        const key = child.material.userData.merge ?? child.material;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(child);
    }
    for (const [key, meshes] of buckets) {
        const parts = meshes.map((m) => {
            m.updateMatrix();
            const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
            g.applyMatrix4(m.matrix);
            for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
            if (typeof key === 'string') {
                const { r, g: green, b } = m.material.color;
                const colors = new Float32Array(g.attributes.position.count * 3);
                for (let i = 0; i < colors.length; i += 3) colors.set([r, green, b], i);
                g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            }
            return g;
        });
        const result = new THREE.Mesh(mergeGeometries(parts), typeof key === 'string' ? merged[key] : key);
        result.castShadow = shadows && key !== 'glow';
        result.receiveShadow = true;
        // Already merged: a second pass would strip its colours.
        result.userData.keep = true;
        root.add(result);
        for (const m of meshes) {
            root.remove(m);
            m.geometry.dispose();
        }
        for (const g of parts) g.dispose();
    }
    return root;
}
