// Draws the simulation with three.js. It only reads the game state.
import * as THREE from 'three';
import { CELL, GRID, HALF_ROAD, SIZE } from 'lib/delivery/engine';

const COLORS = [0xf2a65a, 0x7fb7be, 0xd3687f, 0x9b8fd9, 0x8bc48a, 0xe8d174];

const lambert = (color) => new THREE.MeshLambertMaterial({ color });
function box(w, h, d, color, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
    m.position.set(x, y, z);
    return m;
}
function wheel(z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 16), lambert(0x111111));
    m.rotation.z = Math.PI / 2;
    m.position.set(0, 0.55, z);
    return m;
}

function buildBike(color) {
    const root = new THREE.Group();
    // The tilting part pivots on the rear wheel's axle, which is what makes a wheelie look right.
    const tilt = new THREE.Group();
    tilt.position.set(0, 0.55, -0.9);
    const body = new THREE.Group();
    body.position.set(0, -0.55, 0.9);
    const paint = box(0.55, 0.5, 1.6, color, 0, 1, 0);
    const cargo = box(0.9, 0.75, 0.75, 0xf97316, 0, 1.75, -0.95);
    body.add(
        wheel(-0.9),
        wheel(0.9),
        paint,
        box(1.1, 0.12, 0.12, 0x222222, 0, 1.55, 0.8),
        box(0.18, 1, 0.18, 0x999999, 0, 1.05, 0.85),
        box(0.6, 0.9, 0.4, 0x1e293b, 0, 1.75, -0.2),
        box(0.5, 0.5, 0.5, 0xffffff, 0, 2.45, -0.1),
        cargo
    );
    tilt.add(body);
    root.add(tilt);
    return { root, tilt, paint, cargo };
}

function buildCar(color, police) {
    const car = new THREE.Group();
    car.add(box(2, 0.8, 3.6, color, 0, 0.8, 0), box(1.8, 0.7, 1.8, police ? 0x1d4ed8 : 0xcbd5e1, 0, 1.5, -0.2));
    for (const x of [-1, 1]) for (const z of [-1.2, 1.2]) car.add(box(0.3, 0.7, 0.7, 0x111111, x, 0.4, z));
    if (police) {
        const red = box(0.6, 0.3, 0.4, 0xff2222, -0.4, 2, -0.2);
        const blue = box(0.6, 0.3, 0.4, 0x2255ff, 0.4, 2, -0.2);
        red.material = new THREE.MeshBasicMaterial({ color: 0xff2222 });
        blue.material = new THREE.MeshBasicMaterial({ color: 0x2255ff });
        car.add(red, blue);
        car.userData.lights = [red, blue];
    }
    return car;
}

function buildCity(scene) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 200, SIZE + 200), lambert(0x3f434c));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(SIZE / 2, 0, SIZE / 2);
    scene.add(ground);

    const inner = CELL - HALF_ROAD * 2;
    for (let i = 0; i < GRID; i++) {
        for (let j = 0; j < GRID; j++) {
            const cx = (i + 0.5) * CELL;
            const cz = (j + 0.5) * CELL;
            const h = 6 + ((i * 7 + j * 13) % 5) * 3;
            scene.add(box(inner, 0.3, inner, 0x9ca3af, cx, 0.15, cz));
            const w = inner - 3;
            scene.add(box(w, h, w, COLORS[(i * 3 + j * 5) % COLORS.length], cx, h / 2, cz));
            for (let y = 2.5; y < h - 1; y += 3) scene.add(box(w + 0.1, 1.1, w + 0.1, 0x334155, cx, y, cz));
        }
    }
    // Dashed centre lines on every road.
    const dash = new THREE.BoxGeometry(0.3, 0.05, 2.5);
    const yellow = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const lines = new THREE.InstancedMesh(dash, yellow, (GRID + 1) * GRID * 2 * 4);
    const m = new THREE.Object3D();
    let n = 0;
    for (let r = 0; r <= GRID; r++) {
        for (let s = 0; s < GRID; s++) {
            for (let k = 0; k < 4; k++) {
                const along = s * CELL + HALF_ROAD + 3 + k * 6;
                for (const vertical of [true, false]) {
                    m.position.set(vertical ? r * CELL : along, 0.03, vertical ? along : r * CELL);
                    m.rotation.y = vertical ? 0 : Math.PI / 2;
                    m.updateMatrix();
                    lines.setMatrixAt(n++, m.matrix);
                }
            }
        }
    }
    scene.add(lines);
}

export function createScene(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ecdf7);
    scene.fog = new THREE.Fog(0x8ecdf7, 70, 190);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.2));
    const sun = new THREE.DirectionalLight(0xfff1d0, 1.2);
    sun.position.set(40, 80, 20);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.5, 400);
    buildCity(scene);

    const bike = buildBike(0xef4444);
    scene.add(bike.root);

    const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 30, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    scene.add(beacon);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 3), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    // Lay it flat, so from the chase camera it reads as an arrowhead.
    arrow.geometry.rotateX(Math.PI / 2).scale(1, 0.15, 1);
    scene.add(arrow);

    const cars = [];
    const cops = [];
    const sync = (pool, list, make) => {
        while (pool.length < list.length) {
            const mesh = make(pool.length);
            scene.add(mesh);
            pool.push(mesh);
        }
        pool.forEach((mesh, i) => (mesh.visible = i < list.length));
    };
    let camHeading = null;
    let side = 0;

    return {
        resize() {
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            // A tall phone screen needs a wider vertical angle to see the same street.
            camera.fov = w < h ? 80 : 65;
            camera.updateProjectionMatrix();
        },
        draw(game, dt) {
            const p = game.player;
            bike.root.position.set(p.x, 0, p.z);
            bike.root.rotation.y = p.heading;
            bike.tilt.rotation.x = -p.wheelie;
            bike.root.rotation.z = p.crashed > 0 ? 1.3 : 0;
            bike.paint.material.color.setHex(game.bike.color);
            bike.cargo.visible = game.order.carrying;

            sync(cars, game.cars, (i) => buildCar(COLORS[i % COLORS.length], false));
            game.cars.forEach((c, i) => {
                cars[i].position.set(c.x, 0, c.z);
                cars[i].rotation.y = c.axis === 'x' ? (c.dir * Math.PI) / 2 : c.dir > 0 ? 0 : Math.PI;
            });
            sync(cops, game.cops, () => buildCar(0xf8fafc, true));
            const flash = Math.floor(game.time * 6) % 2 === 0;
            game.cops.forEach((c, i) => {
                cops[i].position.set(c.x, 0, c.z);
                cops[i].rotation.y = c.heading;
                const [red, blue] = cops[i].userData.lights;
                red.visible = game.wanted === 0 || flash;
                blue.visible = game.wanted === 0 || !flash;
            });

            const target = game.order.carrying ? game.order.drop : game.order.pickup;
            const color = game.order.carrying ? 0xf43f5e : 0x22c55e;
            beacon.position.set(target.x, 15, target.z);
            beacon.material.color.setHex(color);
            arrow.material.color.setHex(color);
            arrow.position.set(p.x, 4.6, p.z);
            arrow.lookAt(target.x, 4.6, target.z);

            // The camera trails the bike and swings round smoothly.
            if (camHeading === null) camHeading = p.heading;
            const diff = Math.atan2(Math.sin(p.heading - camHeading), Math.cos(p.heading - camHeading));
            camHeading += diff * Math.min(1, dt * 5);
            // During a wheelie it swings to the side, so the raised front wheel shows.
            side += ((p.wheelie > 0.15 ? 0.75 : 0) - side) * Math.min(1, dt * 4);
            const from = camHeading + side;
            camera.position.set(p.x - Math.sin(from) * 10, 6.5 - side * 2.5, p.z - Math.cos(from) * 10);
            const ahead = 6 * (1 - side);
            camera.lookAt(p.x + Math.sin(camHeading) * ahead, 1.5, p.z + Math.cos(camHeading) * ahead);
            renderer.render(scene, camera);
        },
        dispose() {
            scene.traverse((o) => {
                o.geometry?.dispose();
                o.material?.dispose();
            });
            renderer.dispose();
        }
    };
}

export function drawMap(canvas, game) {
    const ctx = canvas.getContext('2d');
    const s = canvas.width / (SIZE + HALF_ROAD * 2);
    const X = (v) => (v + HALF_ROAD) * s;
    // The camera looks towards +z, so flip both axes: forward is up, left is left.
    ctx.setTransform(-1, 0, 0, -1, canvas.width, canvas.height);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1e293b';
    for (let i = 0; i < GRID; i++)
        for (let j = 0; j < GRID; j++)
            ctx.fillRect(X(i * CELL + HALF_ROAD), X(j * CELL + HALF_ROAD), (CELL - HALF_ROAD * 2) * s, (CELL - HALF_ROAD * 2) * s);
    const dot = (p, color, r) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X(p.x), X(p.z), r, 0, Math.PI * 2);
        ctx.fill();
    };
    dot(game.order.carrying ? game.order.drop : game.order.pickup, game.order.carrying ? '#f43f5e' : '#22c55e', 7);
    for (const c of game.cops) dot(c, game.wanted && Math.floor(game.time * 6) % 2 ? '#ef4444' : '#3b82f6', 5);
    dot(game.player, '#ffffff', 5);
}
