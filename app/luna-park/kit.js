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

// How each colour of the palette catches the light.
const FINISHES = {
    gold: { roughness: 0.28, metalness: 0.85 },
    gloss: { roughness: 0.32, metalness: 0.08 },
    matte: { roughness: 0.82, metalness: 0 }
};
const finishOf = (color) => (color === C.gold ? 'gold' : [C.red, C.coral, C.teal, C.deep, C.navy].includes(color) ? 'gloss' : 'matte');

const cache = new Map();
export function mat(color, glow = false) {
    const key = `${color}|${glow}`;
    if (!cache.has(key)) {
        const finish = finishOf(color);
        const m = glow ? new THREE.MeshBasicMaterial({ color, toneMapped: false }) : new THREE.MeshStandardMaterial({ color, ...FINISHES[finish] });
        m.userData.merge = glow ? 'glow' : finish;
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
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ map: painted(width, height, paint), roughness: 0.6, ...options }));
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
    gold: new THREE.MeshStandardMaterial({ vertexColors: true, ...FINISHES.gold }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, ...FINISHES.gloss }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, ...FINISHES.matte }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
};
// `plain` folds every finish into one, for the many people in the park.
export function bake(root, shadows = true, plain = false) {
    for (const child of [...root.children]) if (child.children.length) bake(child, shadows, plain);
    const buckets = new Map();
    for (const child of root.children) {
        if (!child.isMesh || child.children.length || child.userData.keep) continue;
        let key = child.material.userData.merge ?? child.material;
        if (plain && (key === 'gold' || key === 'gloss')) key = 'matte';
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

// A painted fairground panel: gold scrollwork around a star, sun or moon.
export function ornate(parent, width, height, base, x, y, z, emblem = '✦') {
    const material = paintedMat(`ornate-${base}-${emblem}`, 512, 256, (ctx, w, h) => {
        const shade = ctx.createLinearGradient(0, 0, 0, h);
        shade.addColorStop(0, base);
        shade.addColorStop(1, '#14213d');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#f6c75a';
        ctx.lineCap = 'round';
        ctx.lineWidth = 14;
        ctx.strokeRect(9, 9, w - 18, h - 18);
        ctx.lineWidth = 3;
        ctx.strokeRect(26, 26, w - 52, h - 52);
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.scale(sx, sy);
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(62, 8);
            ctx.bezierCurveTo(100, 90, 190, 10, 200, 62);
            ctx.bezierCurveTo(205, 92, 160, 92, 165, 68);
            ctx.moveTo(120, 48);
            ctx.bezierCurveTo(130, 92, 90, 104, 78, 82);
            ctx.stroke();
            ctx.restore();
        }
        const glow = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 74);
        glow.addColorStop(0, '#fff3c0');
        glow.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(w / 2 - 80, h / 2 - 80, 160, 160);
        ctx.fillStyle = '#ffd766';
        ctx.font = '124px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emblem, w / 2, h / 2 + 6);
    });
    return add(parent, new THREE.PlaneGeometry(width, height), material, x, y, z);
}

// A repeating surface such as grass, stone or planks.
export function surface(key, repeat, paint) {
    const material = paintedMat(key, 256, 256, paint, { roughness: 0.9 });
    material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
    material.map.repeat.set(repeat, repeat);
    return material;
}
