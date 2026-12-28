// The city after dark: neon blade signs, their reflections on wet asphalt and
// cones of light under the street lamps. All of it fades out by day.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, texture } from './textures';

const SIGNS = [
    ['פיצה', '#ff3d6e'], ['קפה', '#ffb020'], ['HOTEL', '#3df0ff'], ['ג׳אז', '#b46bff'],
    ['DELI', '#4dff88'], ['סושי', '#ff6a2a'], ['BAR', '#ff48d0'], ['ספרים', '#4da0ff']
];

// Every sign painted side by side on one sheet, so a block of them is one draw.
function signAtlas() {
    const c = document.createElement('canvas');
    c.width = 128 * SIGNS.length;
    c.height = 384;
    const g = c.getContext('2d');
    SIGNS.forEach(([text, colour], n) => {
        const x = n * 128;
        g.shadowBlur = 0;
        g.fillStyle = '#14111c';
        g.fillRect(x, 0, 128, 384);
        g.shadowColor = colour;
        g.shadowBlur = 16;
        g.strokeStyle = colour;
        g.lineWidth = 7;
        g.strokeRect(x + 11, 11, 106, 362);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const letters = [...text];
        const step = Math.min(82, 336 / letters.length);
        g.font = `bold ${Math.round(step * 0.9)}px Heebo, Arial, sans-serif`;
        letters.forEach((letter, i) => {
            const y = 192 + (i - (letters.length - 1) / 2) * step;
            g.fillStyle = colour;
            g.fillText(letter, x + 64, y);
            g.fillStyle = 'rgba(255,255,255,0.5)';
            g.fillText(letter, x + 64, y);
        });
    });
    return texture(c, { repeat: false });
}

// Merge copies of a shape into one mesh for each 220 m square of the city.
function batch(scene, parts, material, to, detail) {
    const tiles = new Map();
    for (const part of parts) {
        const key = `${Math.floor(part.x / 220)},${Math.floor(part.z / 220)}`;
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push(part.geometry);
    }
    for (const list of tiles.values()) {
        const merged = mergeGeometries(list);
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, material);
        scene.add(mesh);
        detail(scene, mesh, merged.boundingSphere.center, merged.boundingSphere.radius, { to });
    }
}

// A soft streak, brightest near one end, for light smeared on a wet road.
function streakTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const g = c.getContext('2d');
    const random = rng(3);
    for (let y = 0; y < 256; y += 3) {
        const along = 1 - y / 256;
        const width = 16 + random() * 34;
        const soft = g.createLinearGradient(32 - width / 2, 0, 32 + width / 2, 0);
        const a = (along ** 1.4) * (0.35 + random() * 0.65);
        soft.addColorStop(0, 'rgba(255,255,255,0)');
        soft.addColorStop(0.5, `rgba(255,255,255,${a})`);
        soft.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = soft;
        g.fillRect(32 - width / 2, y, width, 2);
    }
    return texture(c, { repeat: false });
}

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };

// walls: [{x, y, nx, ny}] faces that look onto a street. lamps: [[x, 0, z]].
// walls: [{x, y, nx, ny}] faces that look onto a street. lamps: [[x, 0, z]].
export function addNight(scene, walls, lamps, scatter, detail) {
    const random = rng(77);
    const signs = [];
    const streaks = [];
    const at = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const plank = new THREE.BoxGeometry(1.35, 3.9, 0.18);
    const smear = new THREE.PlaneGeometry(2.4, 9).rotateX(-Math.PI / 2);
    const place = (shape, x, y, z, turn) => shape.clone().applyMatrix4(at.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), one));
    // Two places to hang a sign on every wall, most of them taken.
    for (const w of walls.flatMap((wall) => [{ ...wall, shift: -2.8 }, { ...wall, shift: 2.8 }])) {
        if (random() > 0.8) continue;
        const kind = Math.floor(random() * SIGNS.length);
        const along = w.shift + (random() - 0.5) * 1.5;
        const x = w.x + w.nx * 0.9 - w.ny * along;
        const y = w.y + w.ny * 0.9 + w.nx * along;
        // Hung at right angles to the wall, so it reads from up and down the street.
        const board = place(plank, x, 6.4 + random() * 2.4, -y, Math.atan2(-w.nx, w.ny) + Math.PI / 2);
        const uv = board.attributes.uv;
        for (let i = 0; i < uv.count; i += 1) uv.setX(i, (kind + uv.getX(i)) / SIGNS.length);
        signs.push({ x, z: -y, geometry: board });
        const [sx, sz] = [w.x + w.nx * 5 - w.ny * along, -(w.y + w.ny * 5 + w.nx * along)];
        const shine = place(smear, sx, 0.09, sz, Math.atan2(-w.nx, w.ny) + Math.PI);
        const colour = new THREE.Color(SIGNS[kind][1]);
        shine.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: shine.attributes.position.count }, () => colour.toArray()).flat(), 3));
        streaks.push({ x: sx, z: sz, geometry: shine });
    }

    const map = signAtlas();
    const sign = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.5 });
    const wet = new THREE.MeshBasicMaterial({ map: streakTexture(), vertexColors: true, opacity: 0, ...additive });
    batch(scene, signs, sign, 300, detail);
    batch(scene, streaks, wet, 160, detail);

    // Light hanging in the air under each lamp.
    const strength = { value: 0 };
    const beam = new THREE.ShaderMaterial({
        uniforms: { strength },
        side: THREE.DoubleSide,
        ...additive,
        vertexShader: `varying float h; varying vec3 n; varying vec3 view;
            void main(){ h = uv.y; vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.0);
                n = normalize(normalMatrix * mat3(instanceMatrix) * normal); view = -p.xyz; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform float strength; varying float h; varying vec3 n; varying vec3 view;
            void main(){ float core = pow(abs(dot(normalize(n), normalize(view))), 2.0);
                float a = strength * core * pow(h, 1.7) * smoothstep(1.5, 9.0, length(view));
                gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a, 1.0); }`
    });
    const cone = new THREE.CylinderGeometry(0.22, 2.3, 4.7, 20, 1, true).translate(0, 2.4, 0);
    scatter(scene, cone, beam, lamps, { cast: false, to: 150 });

    const pool = new THREE.MeshBasicMaterial({ map: glowDisc(), color: '#ffb866', opacity: 0, ...additive });
    scatter(scene, new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2).translate(0, 0.1, 0), pool, lamps, { cast: false, to: 150 });

    return (glow) => {
        strength.value = glow * 0.55;
        pool.opacity = glow * 0.55;
        sign.emissiveIntensity = 0.35 + glow * 2.2;
        wet.opacity = Math.max(0, glow - 0.15) * 0.85;
    };
}

function glowDisc() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const soft = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    soft.addColorStop(0, 'rgba(255,255,255,0.9)');
    soft.addColorStop(0.4, 'rgba(255,255,255,0.3)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = soft;
    g.fillRect(0, 0, 128, 128);
    return texture(c, { repeat: false });
}
