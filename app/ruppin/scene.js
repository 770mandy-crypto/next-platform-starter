// Builds the three.js campus from the layout data.
import * as THREE from 'three';
import { BUILDINGS, GROUNDS, HALF, TREES } from 'lib/ruppin/campus';

const material = (color) => new THREE.MeshLambertMaterial({ color });

function box(w, h, d, mat, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    return mesh;
}

// A floating name tag, drawn on a canvas so Hebrew renders natively.
function label(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.roundRect(8, 16, 496, 96, 40);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 256, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    sprite.scale.set(10, 2.5, 1);
    return sprite;
}

function building(b) {
    const group = new THREE.Group();
    group.add(box(b.w, b.h, b.d, material(b.color), 0, b.h / 2, 0));
    group.add(box(b.w + 1, 0.8, b.d + 1, material(b.roof), 0, b.h + 0.4, 0));
    const glass = material('#3b5b78');
    for (let y = 2; y < b.h - 1; y += 3.2) {
        for (let x = -b.w / 2 + 2.5; x <= b.w / 2 - 2.5; x += 4) {
            for (const side of [-1, 1]) group.add(box(1.8, 1.5, 0.1, glass, x, y, side * (b.d / 2 + 0.05)));
        }
        for (let z = -b.d / 2 + 2.5; z <= b.d / 2 - 2.5; z += 4) {
            for (const side of [-1, 1]) group.add(box(0.1, 1.5, 1.8, glass, side * (b.w / 2 + 0.05), y, z));
        }
    }
    group.add(box(2.4, 3, 0.2, material('#5b3a24'), 0, 1.5, b.d / 2 + 0.1));
    const tag = label(b.name);
    tag.position.y = b.h + 4;
    group.add(tag);
    group.position.set(b.x, 0, b.z);
    return group;
}

export function buildCharacter() {
    const group = new THREE.Group();
    const shirt = material('#2563eb');
    const pants = material('#1f2937');
    const skin = material('#e0ac7e');
    group.add(box(0.9, 1, 0.5, shirt, 0, 1.45, 0));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), skin);
    head.position.y = 2.35;
    group.add(head);
    // Limbs hang from a pivot so they can swing while walking.
    const limb = (x, y, length, mat) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, 0);
        pivot.add(box(0.28, length, 0.3, mat, 0, -length / 2, 0));
        group.add(pivot);
        return pivot;
    };
    const limbs = [limb(-0.24, 0.95, 0.95, pants), limb(0.24, 0.95, 0.95, pants), limb(-0.62, 1.9, 0.85, skin), limb(0.62, 1.9, 0.85, skin)];
    return { group, limbs };
}

export function buildCampus() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9fd3f5');
    scene.fog = new THREE.Fog('#9fd3f5', 90, 260);
    scene.add(new THREE.HemisphereLight('#ffffff', '#6b7f4f', 1.6));
    const sun = new THREE.DirectionalLight('#fff3d6', 1.6);
    sun.position.set(60, 100, 40);
    scene.add(sun);

    scene.add(box(HALF * 2 + 60, 1, HALF * 2 + 60, material('#7caf5a'), 0, -0.5, 0));

    GROUNDS.forEach((g, i) => {
        const y = 0.02 + i * 0.01; // stacked slightly so overlaps do not flicker
        scene.add(box(g.w, 0.02, g.d, material(g.color), g.x, y, g.z));
        if (!g.lines) return;
        const white = material('#ffffff');
        for (const side of [-1, 1]) {
            scene.add(box(g.w - 2, 0.02, 0.25, white, g.x, y + 0.02, g.z + side * (g.d / 2 - 1)));
            scene.add(box(0.25, 0.02, g.d - 2, white, g.x + side * (g.w / 2 - 1), y + 0.02, g.z));
        }
        scene.add(box(0.25, 0.02, g.d - 2, white, g.x, y + 0.02, g.z));
        const tag = label(g.name);
        tag.position.set(g.x, 5, g.z);
        scene.add(tag);
    });

    BUILDINGS.forEach((b) => scene.add(building(b)));

    const trunk = new THREE.CylinderGeometry(0.4, 0.55, 3, 8);
    const crown = new THREE.SphereGeometry(2.2, 10, 8);
    const bark = material('#7a5230');
    const leaves = material('#2f7d3b');
    for (const [x, z] of TREES) {
        const t = new THREE.Mesh(trunk, bark);
        t.position.set(x, 1.5, z);
        const c = new THREE.Mesh(crown, leaves);
        c.position.set(x, 4.4, z);
        scene.add(t, c);
    }

    // Fence, with a gate to the south.
    const fence = material('#8b8f94');
    const side = HALF * 2;
    scene.add(box(side, 1.6, 0.3, fence, 0, 0.8, -HALF));
    scene.add(box(0.3, 1.6, side, fence, -HALF, 0.8, 0));
    scene.add(box(0.3, 1.6, side, fence, HALF, 0.8, 0));
    scene.add(box(HALF - 7, 1.6, 0.3, fence, -(HALF + 7) / 2, 0.8, HALF));
    scene.add(box(HALF - 7, 1.6, 0.3, fence, (HALF + 7) / 2, 0.8, HALF));
    scene.add(box(1.2, 5, 1.2, fence, -7, 2.5, HALF), box(1.2, 5, 1.2, fence, 7, 2.5, HALF));
    const gate = label('תיכון רופין');
    gate.position.set(0, 6.5, HALF);
    scene.add(gate);

    return scene;
}
