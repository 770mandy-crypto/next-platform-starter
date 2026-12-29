// Builds the three.js campus from the layout data.
import * as THREE from 'three';
import { BUILDINGS, GROUNDS, HALF_X, HALF_Z, ROADS, TREES } from 'lib/ruppin/campus';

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

// Extrudes the outline, lays a roof on it and rows windows along each wall.
function building(b, glass, panes) {
    const group = new THREE.Group();
    const shape = new THREE.Shape(b.points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const prism = (depth, color, y) => {
        const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
        geometry.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geometry, material(color));
        mesh.position.y = y;
        return mesh;
    };
    group.add(prism(b.h, b.color, 0), prism(0.6, b.roof, b.h));

    b.points.forEach(([ax, az], i) => {
        const [bx, bz] = b.points[(i + 1) % b.points.length];
        const length = Math.hypot(bx - ax, bz - az);
        const count = Math.floor((length - 1) / 4);
        for (let n = 0; n < count; n++) {
            const t = (n + 0.5) / count;
            for (let y = 2; y < b.h - 1; y += 3.2) {
                const pane = new THREE.Object3D();
                pane.position.set(ax + (bx - ax) * t, y, az + (bz - az) * t);
                pane.rotation.y = Math.atan2(-(bz - az), bx - ax);
                pane.updateMatrix();
                panes.push(pane.matrix);
            }
        }
    });

    const tag = label(b.name ?? String(b.id));
    const cx = b.points.reduce((sum, p) => sum + p[0], 0) / b.points.length;
    const cz = b.points.reduce((sum, p) => sum + p[1], 0) / b.points.length;
    tag.position.set(cx, b.h + 3, cz);
    if (!b.name) tag.scale.set(6, 1.5, 1);
    group.add(tag);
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
    scene.fog = new THREE.Fog('#9fd3f5', 160, 520);
    scene.add(new THREE.HemisphereLight('#ffffff', '#6b7f4f', 1.6));
    const sun = new THREE.DirectionalLight('#fff3d6', 1.6);
    sun.position.set(60, 100, 40);
    scene.add(sun);

    scene.add(box(HALF_X * 2 + 60, 1, HALF_Z * 2 + 60, material('#8aa862'), 0, -0.5, 0));

    GROUNDS.forEach((g, i) => {
        const y = 0.02 + i * 0.01; // stacked slightly so overlaps do not flicker
        scene.add(box(g.w, 0.02, g.d, material(g.color), g.x, y, g.z));
    });

    const asphalt = material('#77736c');
    const paving = material('#c9bfa8');
    for (const road of ROADS) {
        const mat = road.width > 2 ? asphalt : paving;
        for (let i = 1; i < road.points.length; i++) {
            const [ax, az] = road.points[i - 1];
            const [bx, bz] = road.points[i];
            const piece = box(Math.hypot(bx - ax, bz - az) + road.width / 2, 0.02, road.width, mat, (ax + bx) / 2, road.width > 2 ? 0.1 : 0.12, (az + bz) / 2);
            piece.rotation.y = Math.atan2(-(bz - az), bx - ax);
            scene.add(piece);
        }
    }

    const glass = material('#3b5b78');
    const panes = [];
    BUILDINGS.forEach((b) => scene.add(building(b, glass, panes)));
    const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 1.5, 0.2), glass, panes.length);
    panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
    scene.add(windows);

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

    // A fence around the edge of the world.
    const fence = material('#8b8f94');
    for (const side of [-1, 1]) {
        scene.add(box(HALF_X * 2, 1.6, 0.3, fence, 0, 0.8, side * HALF_Z));
        scene.add(box(0.3, 1.6, HALF_Z * 2, fence, side * HALF_X, 0.8, 0));
    }

    return scene;
}
