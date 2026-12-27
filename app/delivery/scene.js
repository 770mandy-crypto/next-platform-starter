// Draws the simulation with three.js, using the models made in Blender
// (tools/blender/build_assets.py). It only reads the game state.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneRigged } from 'three/addons/utils/SkeletonUtils.js';
import { CELL, GIVERS, GRID, HALF_ROAD, isPark, isWall, LINES, objective, SHOP, SIZE, STOPS } from 'lib/delivery/engine';

const MODELS = [
    'courier', 'cop', 'person', 'dog', 'bike', 'bus', 'busstop', 'city',
    'car_police', 'car_sedan', 'car_van', 'car_taxi', 'car_hatch', 'car_suv', 'car_sport', 'car_super'
];
// How far behind and above the camera sits in each way of getting around.
const CAMERA = { bike: [9.5, 5.8], car: [11.5, 5.4], foot: [7, 4.2], bus: [17, 8.5] };
const SHIRTS = [0xa855f7, 0x10b981, 0xef4444, 0x0ea5e9, 0xf59e0b, 0xec4899, 0xf8fafc];
const AXLE = new THREE.Vector3(0, 0.51, -0.92); // rear axle: the pivot of a wheelie
const SEAT = new THREE.Vector3(0, 0.25, -0.3);

const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
const standard = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
const pick = (list, i) => list[i % list.length];

function shadows(object, cast = true) {
    object.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = cast;
        o.receiveShadow = true;
        // Skinned meshes move far from their rest bounds (a flying rider), so never cull them.
        if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    return object;
}

function recolor(object, name, color) {
    object.traverse((o) => {
        if (o.isMesh && o.material.name === name) {
            o.material = o.material.clone();
            o.material.color.setHex(color);
        }
    });
    return object;
}

// One animated character: play('name') cross-fades between its Blender actions.
function character(gltf, shirt) {
    const root = shadows(cloneRigged(gltf.scene));
    if (shirt !== undefined) recolor(root, 'Shirt', shirt);
    const mixer = new THREE.AnimationMixer(root);
    const actions = Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
    let current = null;
    return {
        root,
        mixer,
        play(name, speed = 1) {
            const next = actions[name];
            next.timeScale = speed;
            if (next === current) return;
            next.reset().fadeIn(0.15).play();
            current?.fadeOut(0.15);
            current = next;
        }
    };
}

// Every copy of every building and prop is merged by material, so the whole
// city costs a few dozen draw calls instead of thousands. That keeps phones smooth.
function buildCity(scene, models) {
    const groups = new Map();
    const place = (name, x, z, turn = 0, scale = 1, height = scale) => {
        const template = models.city.scene.getObjectByName(name);
        template.updateWorldMatrix(true, true);
        const at = new THREE.Matrix4().compose(
            new THREE.Vector3(x, 0.25, z),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
            new THREE.Vector3(scale, height, scale)
        );
        template.traverse((o) => {
            if (!o.isMesh) return;
            const g = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(at);
            for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
            if (!groups.has(o.material)) groups.set(o.material, []);
            groups.get(o.material).push(g);
        });
    };

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 300, SIZE + 300), standard(0x454857, 0.75));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(SIZE / 2, 0, SIZE / 2);
    ground.receiveShadow = true;
    scene.add(ground);

    const inner = CELL - HALF_ROAD * 2;
    const slab = new THREE.BoxGeometry(inner, 0.25, inner);
    const pavement = standard(0xb9b4c4);
    const grass = standard(0x4f9d5a);
    for (let i = 0; i < GRID; i++) {
        for (let j = 0; j < GRID; j++) {
            const cx = (i + 0.5) * CELL;
            const cz = (j + 0.5) * CELL;
            const park = isPark(i, j);
            const s = new THREE.Mesh(slab, park ? grass : pavement);
            s.position.set(cx, park ? 0.02 : 0.125, cz);
            if (park) s.scale.y = 0.2;
            s.receiveShadow = true;
            scene.add(s);
            if (park) {
                for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, 10], [-10, 0]]) place('tree', cx + dx, cz + dz, dx + dz, 1.1);
                place('bench', cx + 6, cz - 9, 0);
                place('bench', cx - 6, cz + 9, Math.PI);
                place('lamp', cx + 10.5, cz, Math.PI);
                if (i !== 4 || j !== 4) place('fountain', cx, cz);
                continue;
            }
            place(`bld${(i * 3 + j * 2) % 5}`, cx, cz, (((i + j) % 4) * Math.PI) / 2, 0.92);
            for (const [dx, dz] of [
                [1, 1],
                [-1, -1]
            ])
                place('tree', cx + dx * 11.1, cz + dz * 11.1, i + j, 0.85);
            place('lamp', cx + 11.3, cz - 11.3, Math.PI / 4);
            place('lamp', cx - 11.3, cz + 11.3, (-3 * Math.PI) / 4);
            place('hydrant', cx + 11.4, cz + 3);
            place('bench', cx - 11.2, cz - 3, Math.PI / 2);
        }
    }
    // A skyline beyond the last road, so the city doesn't just stop.
    for (let i = -1; i <= GRID; i++) {
        for (const [x, z] of [
            [(i + 0.5) * CELL, -CELL / 2],
            [(i + 0.5) * CELL, SIZE + CELL / 2],
            [-CELL / 2, (i + 0.5) * CELL],
            [SIZE + CELL / 2, (i + 0.5) * CELL]
        ])
            place(`bld${Math.abs(i * 7 + Math.round(x)) % 5}`, x, z, 0, 0.95, 1.5);
    }
    for (const [material, list] of groups) {
        const mesh = new THREE.Mesh(mergeGeometries(list), material);
        mesh.receiveShadow = true;
        scene.add(mesh);
        list.forEach((g) => g.dispose());
    }

    // Lane dashes and zebra crossings.
    const count = (GRID + 1) * GRID * 2 * 4;
    const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.04, 2.5), basic(0xfde047), count);
    const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.03, 2.2), basic(0xdcd8e8), count * 2);
    const m = new THREE.Object3D();
    let n = 0;
    let z = 0;
    for (let r = 0; r <= GRID; r++) {
        for (let s = 0; s < GRID; s++) {
            for (const vertical of [true, false]) {
                const set = (mesh, index, across, along) => {
                    m.position.set(vertical ? r * CELL + across : along, 0.03, vertical ? along : r * CELL + across);
                    m.rotation.y = vertical ? 0 : Math.PI / 2;
                    m.updateMatrix();
                    mesh.setMatrixAt(index, m.matrix);
                };
                for (let k = 0; k < 4; k++) set(lines, n++, 0, s * CELL + HALF_ROAD + 3 + k * 6);
                for (let k = 0; k < 8; k++) set(zebra, z++, -4.9 + k * 1.4, s * CELL + HALF_ROAD + 1.2);
            }
        }
    }
    scene.add(lines, zebra);
}

function buildSky(scene) {
    const sky = new THREE.Mesh(
        new THREE.SphereGeometry(360, 24, 16),
        new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec3 v;
                void main(){
                    float h = normalize(v).y;
                    vec3 c = mix(vec3(1.0, 0.55, 0.32), vec3(0.85, 0.27, 0.52), smoothstep(0.0, 0.22, h));
                    c = mix(c, vec3(0.10, 0.07, 0.32), smoothstep(0.18, 0.7, h));
                    float sun = pow(max(dot(normalize(v), normalize(vec3(0.35, 0.16, 1.0))), 0.0), 350.0);
                    gl_FragColor = vec4(c + vec3(1.0, 0.8, 0.45) * sun, 1.0);
                    #include <colorspace_fragment>
                }`
        })
    );
    scene.add(sky);
    return sky;
}

// A fixed pool of little cubes: sparks, smoke, confetti and crash debris.
function particles(scene) {
    const max = 320;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), basic(0xffffff), max);
    mesh.frustumCulled = false;
    const list = Array.from({ length: max }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3() }));
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let next = 0;
    for (let i = 0; i < max; i++) mesh.setColorAt(i, color);
    scene.add(mesh);
    return {
        emit(at, { colors, count = 1, speed = 3, up = 3, size = 0.15, life = 0.6, gravity = 14 }) {
            for (let i = 0; i < count; i++) {
                const k = next++ % max;
                const q = list[k];
                q.p.copy(at);
                q.v.set((Math.random() - 0.5) * speed * 2, Math.random() * up, (Math.random() - 0.5) * speed * 2);
                Object.assign(q, { life, max: life, size: size * (0.6 + Math.random() * 0.8), gravity });
                mesh.setColorAt(k, color.setHex(pick(colors, k + i)));
            }
            mesh.instanceColor.needsUpdate = true;
        },
        update(dt) {
            list.forEach((q, i) => {
                q.life = Math.max(0, q.life - dt);
                if (q.life > 0) {
                    q.v.y -= q.gravity * dt;
                    q.p.addScaledVector(q.v, dt);
                    if (q.p.y < 0.1) {
                        q.p.y = 0.1;
                        q.v.multiplyScalar(0.6).y *= -1;
                    }
                }
                dummy.position.copy(q.p);
                dummy.rotation.set(q.life * 9, q.life * 7, 0);
                dummy.scale.setScalar(q.life > 0 ? q.size * Math.min(1, (q.life / q.max) * 2) : 0);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
        }
    };
}

// How far from (x, z) something can go towards `angle` before reaching a building.
function reach(x, z, angle, max) {
    let d = 0;
    while (d < max && !isWall(x + Math.sin(angle) * (d + 0.5), z + Math.cos(angle) * (d + 0.5), 2)) d += 0.5;
    return d;
}

// Floating text, drawn on a canvas.
function label(text, { size = 1, color = '#ffffff', background = 'rgba(15,23,42,0.85)' } = {}) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.direction = 'rtl';
    g.fillStyle = background;
    g.beginPath();
    g.roundRect(4, 14, 504, 100, 30);
    g.fill();
    g.fillStyle = color;
    g.font = 'bold 52px Heebo, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 66, 480);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
    sprite.scale.set(6 * size, 1.5 * size, 1);
    return sprite;
}

const spinWheels = (object, angle) => object.userData.wheels?.forEach((w) => (w.rotation.x += angle));
function vehicleModel(gltf) {
    const root = shadows(gltf.scene.clone(true));
    root.userData.wheels = [];
    root.traverse((o) => o.name.startsWith('wheel_') && !o.parent.name.startsWith('wheel_') && root.userData.wheels.push(o));
    return root;
}

export async function createScene(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    const touch = window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const loader = new GLTFLoader();
    const models = Object.fromEntries(await Promise.all(MODELS.map(async (n) => [n, await loader.loadAsync(`/models/${n}.glb`)])));

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd46a78, 90, 300);
    // Something for the glossy paint and glass to reflect.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xbfc4ff, 0x6b4a52, 1.4));
    const sun = new THREE.DirectionalLight(0xffc48a, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 120 });
    scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.5, 500);
    const sky = buildSky(scene);
    buildCity(scene, models);
    const fx = particles(scene);

    // --- The bike, with the rider sitting on it
    const bike = new THREE.Group();
    const tilt = new THREE.Group();
    const frame = shadows(models.bike.scene.clone(true));
    tilt.position.copy(AXLE);
    frame.position.copy(AXLE).negate();
    tilt.add(frame);
    bike.add(tilt);
    scene.add(bike);
    const wheels = ['wheel_front', 'wheel_rear'].map((n) => frame.getObjectByName(n));
    const cargo = frame.getObjectByName('box');
    const paints = [];
    frame.traverse((o) => o.isMesh && o.material.name === 'Paint' && paints.push(o.material));
    const rider = character(models.courier);
    frame.add(rider.root);

    // --- The player's cars, one model per type, and the courier on foot
    const playerCars = new Map();
    const carFor = (v) => {
        if (!playerCars.has(v.id)) {
            const car = vehicleModel(models[v.model]);
            recolor(car, 'Paint', v.color);
            scene.add(car);
            playerCars.set(v.id, car);
        }
        return playerCars.get(v.id);
    };

    // --- Bus stops, buses and the people waiting for them
    const stops = STOPS.map((stop, i) => {
        const shelter = shadows(models.busstop.scene.clone(true));
        shelter.position.set(stop.shelter.x, 0.2, stop.shelter.z);
        shelter.rotation.y = stop.heading + Math.PI / 2; // open side faces the road
        const sign = label(`קו ${stop.line} · ${stop.name}`, { size: 0.8 });
        sign.position.set(stop.shelter.x, 4.4, stop.shelter.z);
        const waiting = [-1, 1].map((k) => {
            const c = character(models.person, pick(SHIRTS, i * 2 + k + 1));
            c.root.position.set(stop.shelter.x + Math.sin(stop.heading) * k * 1.3, 0.2, stop.shelter.z + Math.cos(stop.heading) * k * 1.3);
            c.root.rotation.y = stop.heading + Math.PI / 2;
            c.play('idle', 0.8 + k * 0.1);
            scene.add(c.root);
            return c;
        });
        scene.add(shelter, sign);
        return { stop, waiting };
    });
    const buses = LINES.map((line) => {
        const bus = vehicleModel(models.bus);
        recolor(bus, 'Paint', line.color);
        const number = label(`קו ${line.id}`, { size: 0.4, background: line.id === 1 ? '#dc2626' : '#1d4ed8' });
        number.position.y = 5;
        bus.add(number);
        scene.add(bus);
        return bus;
    });

    // --- The showroom in the middle of the shop park
    const showroom = new THREE.Group();
    showroom.position.set(SHOP.x, 0, SHOP.z);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.4, 0.12, 48), standard(0x1e1b4b, 0.3));
    floor.position.y = 0.04;
    floor.receiveShadow = true;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.14, 8, 60), basic(0xfacc15));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.2;
    const title = label('🏪 חנות הרכבים', { size: 1.8, color: '#facc15' });
    title.position.y = 8;
    showroom.add(floor, halo, title);
    const display = [
        ['car_super', 0xf97316],
        ['car_sport', 0x7c3aed],
        ['car_suv', 0x334155],
        ['bike', 0xfacc15]
    ].map(([name, color], i) => {
        const model = vehicleModel(models[name]);
        recolor(model, 'Paint', color);
        const at = (i / 4) * Math.PI * 2 + Math.PI / 4;
        model.position.set(Math.sin(at) * 11, 0.1, Math.cos(at) * 11);
        showroom.add(model);
        return model;
    });
    scene.add(showroom);

    // --- Mission givers and the lost dog
    const givers = GIVERS.map((giver, i) => {
        const group = new THREE.Group();
        const person = character(models.person, pick(SHIRTS, i + 3));
        person.play('wave');
        person.root.position.set(1.6, 0, 1.6);
        person.root.rotation.y = (-3 * Math.PI) / 4;
        const disc = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.2, 8, 40), basic(giver.color));
        disc.rotation.x = Math.PI / 2;
        disc.position.y = 0.2;
        const sign = label(`${giver.icon} ${giver.name}`);
        sign.position.y = 4.6;
        group.add(person.root, disc, sign);
        group.position.set(giver.x, 0, giver.z);
        scene.add(group);
        return { giver, group, person };
    });
    const dog = shadows(models.dog.scene.clone(true));
    scene.add(dog);

    // --- People
    const officer = character(models.cop);
    const customer = character(models.person, SHIRTS[0]);
    const happy = character(models.person, SHIRTS[1]);
    for (const c of [officer, customer, happy]) scene.add(c.root);
    const walkers = Array.from({ length: 30 }, (_, i) => {
        const c = character(models.person, pick(SHIRTS, i));
        c.root.scale.setScalar(0.92 + (i % 4) * 0.05);
        scene.add(c.root);
        // Each walker circles the pavement of a block near the player, wherever that is.
        return { ...c, di: (i % 5) - 2, dj: (Math.floor(i / 5) % 5) - 2, at: (i * 37) % 90, dir: i % 2 ? 1 : -1 };
    });

    // --- Pickup / drop-off marker
    const marker = new THREE.Group();
    const glow = { transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending };
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 34, 28, 1, true), basic(0x22c55e, { ...glow, opacity: 0.22 }));
    beam.position.y = 17;
    const rings = [0, 1, 2].map(() => new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 8, 40), basic(0x22c55e)));
    rings.forEach((r) => (r.rotation.x = Math.PI / 2));
    const floating = models.bike.scene.getObjectByName('box').clone(true);
    marker.add(beam, floating, ...rings);
    scene.add(marker);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 3), basic(0x22c55e));
    arrow.geometry.rotateX(Math.PI / 2).scale(1, 0.15, 1);
    scene.add(arrow);
    const siren = new THREE.PointLight(0xff2222, 0, 30);
    scene.add(siren);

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
    const trafficCar = (i) => {
        const kind = pick(['car_sedan', 'car_van', 'car_taxi', 'car_hatch', 'car_suv', 'car_sport'], i);
        const car = vehicleModel(models[kind]);
        if (kind !== 'car_taxi') recolor(car, 'Paint', pick(SHIRTS, i * 3));
        return car;
    };

    const tmp = new THREE.Vector3();
    let seen = null; // what happened last frame, to spot new events
    let camHeading = 0;
    let side = 0;
    let shake = 0;
    let cheer = 0;
    let busted = 0;
    let trick = 'wheelie';
    let flight = 0;
    let lastTarget = { x: 0, z: 0 };

    // People stand on the pavement side of the target, clear of the bike.
    const curb = (t) => (t.x % CELL === 0 ? { x: t.x + 5, z: t.z, turn: -Math.PI / 2 } : { x: t.x, z: t.z + 5, turn: Math.PI });
    const standAt = (c, t) => {
        const at = curb(t);
        c.root.position.set(at.x, 0, at.z);
        c.root.rotation.y = at.turn;
    };

    return {
        resize() {
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        },
        draw(game, dt) {
            const p = game.player;
            const o = game.order;
            const t = game.time;
            const goal = objective(game);
            const target = goal.target;
            const m = game.mission;
            const riding = p.mode === 'bike';
            if (!seen) {
                seen = { missions: game.missions, delivered: game.delivered, busted: game.busted, crashed: false, wheelie: false, heading: p.heading };
                camHeading = p.heading;
            }
            const speed = Math.abs(p.speed);
            const crashing = p.crashed > 0;
            const up = p.wheelie > 0.15;

            // --- Events
            if (game.delivered > seen.delivered) {
                cheer = 2.2;
                standAt(happy, lastTarget);
                fx.emit(tmp.set(lastTarget.x, 3, lastTarget.z), {
                    colors: [0xfacc15, 0xf43f5e, 0x22d3ee, 0x4ade80, 0xffffff], count: 140, speed: 7, up: 13, size: 0.3, life: 2, gravity: 10
                });
            }
            if (game.missions > seen.missions) {
                cheer = 2.2;
                fx.emit(tmp.set(p.x, 3, p.z), {
                    colors: [0xfacc15, 0xa855f7, 0x22d3ee, 0xffffff], count: 160, speed: 8, up: 14, size: 0.3, life: 2.2, gravity: 10
                });
            }
            if (game.busted > seen.busted) busted = 3;
            if (crashing && !seen.crashed) {
                shake = 1;
                flight = 0;
                fx.emit(tmp.set(p.x, 1, p.z), { colors: [0xf97316, 0xfacc15, 0xef4444, 0x94a3b8], count: 70, speed: 9, up: 9, size: 0.28, life: 1.3 });
            }
            if (up && !seen.wheelie) trick = Math.random() < 0.5 ? 'wheelie' : 'superman';
            lastTarget = { x: target.x, z: target.z };

            // --- Bike and rider
            const turnRate = Math.atan2(Math.sin(p.heading - seen.heading), Math.cos(p.heading - seen.heading)) / Math.max(dt, 0.001);
            seen = { missions: game.missions, delivered: game.delivered, busted: game.busted, crashed: crashing, wheelie: up, heading: p.heading };
            // The vehicle is under the player, parked where it was left, or both gone to the depot.
            const v = game.vehicle;
            const at = game.parked || (p.mode === 'bike' || p.mode === 'car' ? p : null);
            playerCars.forEach((car) => (car.visible = false));
            bike.visible = v.type === 'bike' && !!at;
            const ride = v.type === 'car' ? carFor(v) : bike;
            if (at) {
                ride.visible = true;
                ride.position.set(at.x, 0, at.z);
                ride.rotation.y = at.heading;
            }
            const lean = game.parked ? 0 : crashing ? 1.35 : THREE.MathUtils.clamp(-turnRate * speed * 0.009, -0.55, 0.55);
            bike.rotation.z += (lean - bike.rotation.z) * Math.min(1, dt * 9);
            tilt.rotation.x = riding ? -p.wheelie : 0;
            if (riding) wheels.forEach((w) => (w.rotation.x += (p.speed / 0.51) * dt));
            if (p.mode === 'car') spinWheels(ride, (p.speed / 0.47) * dt);
            paints.forEach((mat) => mat.color.setHex(v.type === 'bike' ? v.color : 0xef4444));
            cargo.visible = o.carrying;

            rider.root.visible = riding || p.mode === 'foot';
            if (riding && crashing) {
                // Thrown off: a somersault over the handlebars.
                flight = Math.min(1, flight + dt / 1.1);
                if (rider.root.parent !== scene) scene.add(rider.root);
                const far = flight * reach(p.x, p.z, p.heading, 6);
                rider.root.position.set(p.x + Math.sin(p.heading) * far, Math.sin(flight * Math.PI) * 4.5, p.z + Math.cos(p.heading) * far);
                rider.root.rotation.set(flight * Math.PI * 4, p.heading, 0, 'YXZ');
                rider.play('flail', 1.6);
            } else if (p.mode === 'foot') {
                if (rider.root.parent !== scene) scene.add(rider.root);
                rider.root.position.set(p.x, isWall(p.x, p.z) ? 0.25 : 0, p.z);
                rider.root.rotation.set(crashing ? -1.4 : 0, p.heading, 0, 'YXZ');
                if (crashing) rider.play('flail');
                else if (speed > 0.5) rider.play('walk', speed / 3.5);
                else rider.play('idle');
            } else {
                if (rider.root.parent !== frame) frame.add(rider.root);
                rider.root.position.copy(SEAT);
                rider.root.rotation.set(0, 0, 0);
                if (up) rider.play(trick);
                else if (cheer > 0.6) rider.play('victory', 1.2);
                else rider.play('ride', 0.6 + speed / 20);
            }

            // --- Buses, stops, the showroom and missions
            game.buses.forEach((b, i) => {
                buses[i].position.set(b.x, 0, b.z);
                buses[i].rotation.y = b.heading;
                if (!b.stop) spinWheels(buses[i], (10 / 0.62) * dt);
            });
            for (const { stop, waiting } of stops) {
                const boarding = game.buses.some((b) => b.stop === stop);
                const near = Math.hypot(stop.x - p.x, stop.z - p.z) < 90;
                for (const c of waiting) {
                    c.root.visible = near && !boarding;
                    if (c.root.visible) c.mixer.update(dt);
                }
            }
            display.forEach((d) => (d.rotation.y = t * 0.5));
            halo.scale.setScalar(1 + Math.sin(t * 3) * 0.02);
            for (const g of givers) {
                g.group.visible = !m && !o.carrying;
                if (g.group.visible) g.person.mixer.update(dt);
            }
            dog.visible = m?.type === 'dog';
            if (dog.visible) {
                const hop = Math.abs(Math.sin(t * 9)) * 0.25;
                if (m.step === 0) {
                    dog.position.set(m.points[0].x, hop, m.points[0].z);
                    dog.rotation.y = t * 2.5;
                } else {
                    // Trotting at the owner's heel.
                    dog.position.set(p.x - Math.sin(p.heading) * 1.6, hop * Math.min(1, speed), p.z - Math.cos(p.heading) * 1.6);
                    dog.rotation.y = p.heading;
                }
            }

            if (p.mode === 'bus' || p.mode === 'foot') {
                // no exhaust or sparks
            } else if (up && speed > 6) {
                tmp.set(p.x - Math.sin(p.heading) * 1.7, 0.15, p.z - Math.cos(p.heading) * 1.7);
                fx.emit(tmp, { colors: [0xfff3b0, 0xffb020, 0xff5a1f], count: 3, speed: 3.5, up: 4, size: 0.12, life: 0.45 });
            } else if (speed > 18 && Math.random() < 0.5) {
                tmp.set(p.x - Math.sin(p.heading) * 1.8, 0.4, p.z - Math.cos(p.heading) * 1.8);
                fx.emit(tmp, { colors: [0xc9c3d6], speed: 1, up: 1.5, size: 0.28, life: 0.5, gravity: -1 });
            }

            // --- Traffic and police
            sync(cars, game.cars, trafficCar);
            game.cars.forEach((c, i) => {
                cars[i].position.set(c.x, 0, c.z);
                cars[i].rotation.y = c.axis === 'x' ? (c.dir * Math.PI) / 2 : c.dir > 0 ? 0 : Math.PI;
                if (c.hit === 0) spinWheels(cars[i], (c.speed / 0.47) * dt);
            });
            sync(cops, game.cops, () => vehicleModel(models.car_police));
            const flash = Math.floor(t * 6) % 2 === 0;
            let nearest = null;
            game.cops.forEach((c, i) => {
                cops[i].position.set(c.x, game.wanted ? Math.abs(Math.sin(t * 11 + i)) * 0.12 : 0, c.z);
                cops[i].rotation.y = c.heading;
                cops[i].getObjectByName('light_red').visible = game.wanted === 0 || flash;
                cops[i].getObjectByName('light_blue').visible = game.wanted === 0 || !flash;
                if (!nearest || Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(nearest.x - p.x, nearest.z - p.z)) nearest = c;
            });
            siren.intensity = game.wanted && nearest ? 90 : 0;
            if (nearest) siren.position.set(nearest.x, 3.5, nearest.z);
            siren.color.setHex(flash ? 0xff2222 : 0x2255ff);

            // --- People
            busted = Math.max(0, busted - dt);
            officer.root.visible = busted > 0;
            officer.root.position.set(p.x + Math.sin(p.heading + 0.5) * 3, 0, p.z + Math.cos(p.heading + 0.5) * 3);
            officer.root.rotation.y = p.heading + 0.5 + Math.PI;
            officer.play('point');
            cheer = Math.max(0, cheer - dt);
            happy.root.visible = cheer > 0;
            happy.play('cheer', 1.2);
            customer.root.visible = !m;
            standAt(customer, o.carrying ? o.drop : o.pickup);
            customer.play('wave');
            const bi = THREE.MathUtils.clamp(Math.floor(p.x / CELL), 2, GRID - 3);
            const bj = THREE.MathUtils.clamp(Math.floor(p.z / CELL), 2, GRID - 3);
            for (const w of walkers) {
                const cx = (bi + w.di + 0.5) * CELL;
                const cz = (bj + w.dj + 0.5) * CELL;
                const near = Math.hypot(w.root.position.x - p.x, w.root.position.z - p.z) < 11;
                const show = near && up; // they stop and cheer a good wheelie
                if (!show) w.at = (w.at + w.dir * dt * 2 + 90) % 90;
                const e = 11.25;
                const s = w.at % 22.5;
                const [x, z, heading] = [
                    [-e + s, -e, Math.PI / 2],
                    [e, -e + s, 0],
                    [e - s, e, -Math.PI / 2],
                    [-e, e - s, Math.PI]
                ][Math.floor(w.at / 22.5)];
                w.root.position.set(cx + x, 0.25, cz + z);
                w.root.rotation.y = show ? Math.atan2(p.x - cx - x, p.z - cz - z) : heading + (w.dir < 0 ? Math.PI : 0);
                w.play(show ? 'cheer' : 'walk', 1.1);
                w.root.visible = Math.hypot(cx - p.x, cz - p.z) < 85;
                if (w.root.visible) w.mixer.update(dt);
            }
            for (const c of [rider, officer, customer, happy]) c.mixer.update(dt);

            // --- Marker and arrow
            const color = goal.color;
            marker.position.set(target.x, 0, target.z);
            [beam, arrow, ...rings].forEach((m) => m.material.color.setHex(color));
            rings.forEach((r, i) => {
                const k = (t * 0.6 + i / 3) % 1;
                r.position.y = 0.2 + k * 4;
                r.scale.setScalar(1 - k * 0.7);
            });
            floating.position.set(0, 6 + Math.sin(t * 3) * 0.5, 0);
            floating.rotation.y = t * 2;
            floating.scale.setScalar(1.6);
            floating.visible = !m && !o.carrying;
            arrow.position.set(p.x, 4.8, p.z);
            arrow.lookAt(target.x, 4.8, target.z);
            fx.update(dt);

            // --- Camera: swings aside for wheelies, circles a crash, widens with speed
            const diff = Math.atan2(Math.sin(p.heading - camHeading), Math.cos(p.heading - camHeading));
            camHeading += diff * Math.min(1, dt * 5);
            side += ((crashing && riding ? 0.9 : up ? 0.75 : 0) - side) * Math.min(1, dt * 4);
            shake = Math.max(0, shake - dt * 1.6);
            const from = camHeading + side;
            const [distance, height] = CAMERA[p.mode];
            const wanted = distance + side * 1.5;
            const back = p.mode === 'bus' ? wanted : reach(p.x, p.z, from + Math.PI, wanted);
            // Squeezed against a wall, it rises instead, so the bike stays in view.
            const lift = (wanted - back) * 0.8;
            camera.position.set(p.x - Math.sin(from) * back, height - Math.min(side, 1) * 2.3 + lift, p.z - Math.cos(from) * back);
            camera.position.x += (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
            const ahead = 6 * Math.max(0, 1 - side);
            camera.lookAt(p.x + Math.sin(camHeading) * ahead, 1.7, p.z + Math.cos(camHeading) * ahead);
            // A tall phone screen needs a wider vertical angle to see the same street.
            const fov = (camera.aspect < 1 ? 78 : 62) + Math.min(14, speed * 0.4);
            camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
            camera.updateProjectionMatrix();

            sky.position.copy(camera.position);
            sun.position.set(p.x + 25, 32, p.z + 20);
            sun.target.position.set(p.x, 0, p.z);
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
    const inner = (CELL - HALF_ROAD * 2) * s;
    for (let i = 0; i < GRID; i++)
        for (let j = 0; j < GRID; j++) {
            ctx.fillStyle = isPark(i, j) ? '#3f7d4a' : '#1e293b';
            ctx.fillRect(X(i * CELL + HALF_ROAD), X(j * CELL + HALF_ROAD), inner, inner);
        }
    const dot = (p, color, r) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X(p.x), X(p.z), r, 0, Math.PI * 2);
        ctx.fill();
    };
    dot(SHOP, '#facc15', 7);
    for (const stop of STOPS) dot(stop, '#e2e8f0', 2.5);
    for (const b of game.buses) dot(b, b.line === 1 ? '#f87171' : '#60a5fa', 4.5);
    if (!game.mission && !game.order.carrying) for (const g of GIVERS) dot(g, `#${g.color.toString(16).padStart(6, '0')}`, 4);
    if (game.parked) dot(game.parked, '#94a3b8', 4);
    const goal = objective(game);
    dot(goal.target, `#${goal.color.toString(16).padStart(6, '0')}`, 7);
    for (const c of game.cops) dot(c, game.wanted && Math.floor(game.time * 6) % 2 ? '#ef4444' : '#3b82f6', 4);
    dot(game.player, '#ffffff', 5);
}
