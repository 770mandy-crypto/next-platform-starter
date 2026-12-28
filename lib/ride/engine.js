// Ties the city, the actors, the sky and the camera together.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCity } from './city';
import { makePeople, makeTraffic } from './actors';
import { makeVehicles } from './vehicles';
import { buildMap, canMount, collide, crash, dismount, lightIsGreen, nearLandmark, newBike, newJob, newWalker, pushFromCars, stepBike, stepWalk, streetName } from './sim';
import { makeWalker } from './walker';
import { makeEffects } from './effects';
import { makeParticles } from './particles';

export const SKIES = {
    // A blue sky, a warm low sun and violet shadows.
    day: { top: '#3f8ae8', horizon: '#cfe2fb', sun: '#ffd49a', sunPos: [-0.6, 0.7, 0.42], sunPower: 4, ambient: 1.95, sky: '#c4d6ff', earth: '#e8ab84', fog: '#c8d6ee', glow: 0, exposure: 1.12 },
    evening: { top: '#4a4fa0', horizon: '#ff9a6a', sun: '#ff9c52', sunPos: [-0.88, 0.2, 0.3], sunPower: 3, ambient: 0.95, sky: '#9a8ae0', earth: '#c97060', fog: '#d8928c', glow: 0.4, exposure: 1.05 },
    night: { top: '#071028', horizon: '#35366a', sun: '#8aa4ff', sunPos: [0.4, 0.7, -0.3], sunPower: 0.3, ambient: 0.36, sky: '#5a6cc8', earth: '#3a2a50', fog: '#161a36', glow: 1, exposure: 1.02 }
};

function makeSky(scene) {
    const uniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, night: { value: 0 }, time: { value: 0 } };
    const material = new THREE.ShaderMaterial({
        uniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
            uniform vec3 top, horizon, sun, sunDir; uniform float night, time; varying vec3 dir;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
            float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
                return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
            float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
            void main(){
                vec3 d = normalize(dir);
                vec3 c = mix(horizon, top, pow(clamp(d.y,0.0,1.0), 0.45));
                float s = max(dot(d, normalize(sunDir)), 0.0);
                c += sun * (pow(s, 900.0) * 1.6 + pow(s, 12.0) * 0.22);
                if (d.y > 0.0) {
                    float cloud = smoothstep(0.5, 0.82, fbm(d.xz / (d.y + 0.18) * 1.6 + time * 0.004));
                    c = mix(c, mix(vec3(1.0), sun, 0.35) * (1.0 - night * 0.82), cloud * smoothstep(0.0, 0.2, d.y) * 0.85);
                    if (night > 0.5) c += step(0.9975, hash(floor(d.xz / (d.y + 0.3) * 260.0))) * (1.0 - cloud) * 0.6;
                }
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), material);
    sky.frustumCulled = false;
    scene.add(sky);
    return { sky, uniforms };
}

function makeMinimap(city) {
    const [x0, y0, x1, y1] = city.bounds;
    const scale = 0.8;
    const base = document.createElement('canvas');
    base.width = (x1 - x0) * scale;
    base.height = (y1 - y0) * scale;
    const g = base.getContext('2d');
    g.fillStyle = '#2b3038';
    g.fillRect(0, 0, base.width, base.height);
    const path = (flat) => {
        g.beginPath();
        for (let i = 0; i < flat.length; i += 2) g[i ? 'lineTo' : 'moveTo']((flat[i] - x0) * scale, (y1 - flat[i + 1]) * scale);
    };
    g.fillStyle = '#3f5c3c';
    for (const p of city.parks) {
        path(p);
        g.fill();
    }
    g.strokeStyle = '#9aa3b0';
    g.lineCap = 'round';
    for (const r of city.roads) {
        path(r.p);
        g.lineWidth = (r.c ? 13 : 8) * scale;
        g.stroke();
    }
    g.fillStyle = '#4a515d';
    for (const b of city.buildings) {
        path(b.p);
        g.fill();
    }
    return (canvas, bike, job, parked) => {
        const c = canvas.getContext('2d');
        const size = canvas.width;
        c.save();
        c.clearRect(0, 0, size, size);
        c.beginPath();
        c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        c.clip();
        c.fillStyle = '#2b3038';
        c.fillRect(0, 0, size, size);
        c.translate(size / 2, size / 2);
        c.rotate(-bike.heading);
        const zoom = 1.25;
        c.drawImage(base, -(bike.x - x0) * scale * zoom, -(y1 - bike.y) * scale * zoom, base.width * zoom, base.height * zoom);
        if (parked) {
            // Where the ride was left.
            let dx = (parked.x - bike.x) * scale * zoom;
            let dy = (bike.y - parked.y) * scale * zoom;
            const d = Math.hypot(dx, dy);
            const max = size / 2 - 12;
            if (d > max) [dx, dy] = [(dx / d) * max, (dy / d) * max];
            c.fillStyle = '#38e0c4';
            c.beginPath();
            c.arc(dx, dy, 7, 0, Math.PI * 2);
            c.fill();
        }
        if (job) {
            let dx = (job.x - bike.x) * scale * zoom;
            let dy = (bike.y - job.y) * scale * zoom;
            const d = Math.hypot(dx, dy);
            const max = size / 2 - 12;
            if (d > max) [dx, dy] = [(dx / d) * max, (dy / d) * max];
            c.fillStyle = '#ffb020';
            c.beginPath();
            c.arc(dx, dy, 8, 0, Math.PI * 2);
            c.fill();
        }
        c.restore();
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(size / 2, size / 2 - 10);
        c.lineTo(size / 2 + 7, size / 2 + 8);
        c.lineTo(size / 2, size / 2 + 4);
        c.lineTo(size / 2 - 7, size / 2 + 8);
        c.fill();
    };
}

const pick = ({ x, y }) => ({ x, y });
const FLIGHT = 9; // seconds from the air down to the saddle
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Put the bike in 5th Avenue's bike lane, facing uptown toward the Flatiron.
function startBike(map) {
    let best = null;
    let bestD = Infinity;
    for (const s of map.segments) {
        if (Math.abs(s.dy) < 0.9 || s.c === 0) continue;
        const t = Math.max(0, Math.min(s.len, (-15 - s.a[0]) * s.dx + (-190 - s.a[1]) * s.dy));
        const d = Math.hypot(s.a[0] + s.dx * t + 15, s.a[1] + s.dy * t + 190);
        if (d < bestD) [best, bestD] = [{ s, t }, d];
    }
    const { s, t } = best;
    const up = Math.sign(s.dy);
    const off = (s.o || up) * (s.w / 2 - 1.5);
    const bike = newBike(s.a[0] + s.dx * t + s.dy * off, s.a[1] + s.dy * t - s.dx * off);
    bike.heading = Math.atan2(s.dx * up, s.dy * up);
    bike.titleSide = Math.sign(s.o || up) * up; // +1 when the pavement is on the right
    return bike;
}

export function createRide(canvas, city, { onEvent, lowPower = false, models } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#b9c8d6', 120, 900);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.35;
    const camera = new THREE.PerspectiveCamera(72, 1, 0.15, 5000);

    const hemi = new THREE.HemisphereLight('#cfe2ff', '#8a7a68', 1);
    const sun = new THREE.DirectionalLight('#fff', 3);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 600 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.5;
    scene.add(hemi, sun, sun.target);
    const effects = makeEffects(renderer, scene, camera, { lowPower });
    const headlamp = new THREE.PointLight('#ffe2b0', 0, 16, 1.6);
    scene.add(headlamp);

    const map = buildMap(city);
    const world = buildCity(scene, city, map, models);
    const sky = makeSky(scene);
    const traffic = makeTraffic(scene, map, world.glowing, models);
    const people = makePeople(scene, map);
    const vehicles = makeVehicles(scene);
    const walkerModel = makeWalker(scene);
    const particles = makeParticles(scene, { few: lowPower });
    const drawMap = makeMinimap(city);

    const beacon = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    beam.position.y = 30;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    beacon.add(beam, ring);
    beacon.visible = false;
    scene.add(beacon);

    let skyName = 'day';
    function setSky(name) {
        skyName = name;
        const s = SKIES[name];
        sky.uniforms.top.value.set(s.top);
        sky.uniforms.horizon.value.set(s.horizon);
        sky.uniforms.sun.value.set(s.sun);
        sky.uniforms.sunDir.value.fromArray(s.sunPos);
        sky.uniforms.night.value = name === 'night' ? 1 : 0;
        world.clouds.visible = name !== 'night';
        sun.color.set(s.sun);
        sun.intensity = s.sunPower;
        hemi.intensity = s.ambient;
        hemi.color.set(s.sky);
        hemi.groundColor.set(s.earth);
        scene.fog.color.set(s.fog);
        renderer.toneMappingExposure = s.exposure;
        headlamp.intensity = s.glow > 0.5 ? 6 : 0;
        // The third value is what stays lit by day.
        for (const [material, strength, base = 0] of world.glowing) material.emissiveIntensity = base + strength * s.glow;
        world.wet(s.glow);
        scene.environmentIntensity = 0.35 - s.glow * 0.22;
        effects.set(name);
    }
    setSky('day');

    const bike = startBike(map);
    const state = { mode: 'title', t: 0, time: 0, first: true, job: null, jobs: 0, money: 0, jobLeft: 0, horn: 0, near: 9e9, seen: new Set() };
    const look = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const chase = new THREE.Vector3();

    const walker = newWalker();
    let onFoot = false;
    // Whoever the city is looking at: the rider on foot, or the ride.
    const hero = () => (onFoot ? walker : bike);

    // Stop the camera short of any wall between it and what it films.
    function clearOfWalls(from, outPos) {
        const to = { x: outPos.x, y: -outPos.z };
        for (let i = 1; i <= 8; i += 1) {
            const t = i / 8;
            const x = from.x + (to.x - from.x) * t;
            const y = from.y + (to.y - from.y) * t;
            if (collide(map, x, y, 0.45).hit) {
                const keep = Math.max(0.25, (i - 1) / 8);
                outPos.x = from.x + (to.x - from.x) * keep;
                outPos.z = -(from.y + (to.y - from.y) * keep);
                return;
            }
        }
    }

    function ridePose(outPos, outLook) {
        if (bike.crash) {
            const fx = Math.sin(bike.heading);
            const fz = -Math.cos(bike.heading);
            outPos.set(bike.x - fx * 4.6 - fz * 2.2, 2.4, -bike.y - fz * 4.6 + fx * 2.2);
            outLook.set(bike.x - fx * 0.8, 0.6, -bike.y - fz * 0.8);
            clearOfWalls(bike, outPos);
            return;
        }
        if (onFoot) {
            const fx = Math.sin(walker.heading);
            const fz = -Math.cos(walker.heading);
            const bob = Math.abs(Math.cos(walker.phase)) * 0.035 * Math.min(1, Math.abs(walker.speed) / 2);
            if (state.first) {
                outPos.set(walker.x + fx * 0.15, 1.66 + bob + walker.height, -walker.y + fz * 0.15);
                outLook.set(walker.x + fx * 6, 1.45 + walker.height, -walker.y + fz * 6);
            } else {
                outPos.set(walker.x - fx * 3.4, 2.3 + walker.height * 0.5, -walker.y - fz * 3.4);
                outLook.set(walker.x + fx * 2, 1.15 + walker.height * 0.5, -walker.y + fz * 2);
                clearOfWalls(walker, outPos);
            }
            return;
        }
        const fx = Math.sin(bike.heading);
        const fz = -Math.cos(bike.heading);
        if (state.first) {
            const bob = Math.sin(bike.pedal * 2) * 0.012 * Math.min(1, bike.speed / 4);
            const { back, height } = vehicles.eye;
            const side = bike.lean * 0.9;
            // In a wheelie the rider tips back, so the bars stay in view as they rise.
            const behind = back + bike.wheelie * 0.85;
            outPos.set(bike.x - fx * behind + Math.cos(bike.heading) * side, height + bob, -bike.y - fz * behind + Math.sin(bike.heading) * side);
            outLook.set(bike.x + fx * 6, 0.35 + bike.wheelie * 1.2, -bike.y + fz * 6);
        } else {
            outPos.set(bike.x - fx * 4.2, 2.5, -bike.y - fz * 4.2);
            outLook.set(bike.x + fx * 3, 1.1, -bike.y + fz * 3);
            clearOfWalls(bike, outPos);
        }
    }

    function placeCamera(dt) {
        const goal = new THREE.Vector3();
        const goalLook = new THREE.Vector3();
        ridePose(goal, goalLook);
        if (state.mode === 'title') {
            // A close look at the chosen rider and ride, from the pavement side.
            const fx = Math.sin(bike.heading);
            const fz = -Math.cos(bike.heading);
            const sway = Math.sin(state.time * 0.35) * 0.5;
            const side = bike.titleSide;
            camPos.set(bike.x - fz * side * 4 + fx * (2.3 + sway), 1.7, -bike.y + fx * side * 4 + fz * (2.3 + sway));
            look.set(bike.x, 0.9, -bike.y);
        } else if (state.mode === 'flight') {
            const a = state.time * 0.04 - 0.5;
            const high = new THREE.Vector3(bike.x + Math.sin(a) * 520, 430, -bike.y + Math.cos(a) * 620);
            const highLook = new THREE.Vector3(bike.x, 0, -bike.y - 180);
            const t = ease(Math.min(1, state.t / FLIGHT));
            camPos.lerpVectors(high, goal, t);
            camPos.y = high.y * (1 - t) ** 1.6 + goal.y * (1 - (1 - t) ** 1.6);
            look.lerpVectors(highLook, goalLook, ease(Math.min(1, t * 1.15)));
        } else if (state.first && !bike.crash) {
            camPos.copy(goal);
            look.copy(goalLook);
        } else {
            chase.copy(goal);
            camPos.lerp(chase, Math.min(1, dt * 8));
            look.lerp(goalLook, Math.min(1, dt * 12));
        }
        camera.position.copy(camPos);
        camera.lookAt(look);
        if (state.first && state.mode === 'riding' && !onFoot && !bike.crash) camera.rotateZ(-bike.lean * 0.35);
        const flying = camPos.y > 20;
        scene.fog.near = flying ? 700 : 110;
        scene.fog.far = flying ? 4200 : 750;
        // Down in the street nothing past the fog is drawn, which saves the phone.
        const reach = flying ? 6000 : 800;
        if (camera.far !== reach) {
            camera.far = reach;
            camera.updateProjectionMatrix();
            sky.sky.scale.setScalar(flying ? 2 : 0.29);
        }
        const riding = !onFoot && !bike.crash;
        vehicles.view(state.mode === 'riding' && state.first, riding);
        if (bike.crash) walkerModel.fall(bike, bike.rider);
        else if (onFoot) {
            walkerModel.walk(walker, bike.rider);
            if (state.first) walkerModel.show(false);
        } else walkerModel.show(false);
        // Nobody stands between the camera and the rider on the title screen.
        // Speed opens the view up a little.
        const rush = state.mode === 'riding' && riding ? Math.round(Math.max(0, bike.speed - 6) * 1.2) : 0;
        const lens = state.mode === 'title' ? (camera.aspect < 1 ? 62 : 50) : (camera.aspect < 1 ? 86 : 72) + rush;
        if (camera.fov !== lens) {
            camera.fov = lens;
            camera.updateProjectionMatrix();
        }
        // On the title screen the picture is slid up, clear of the choosing panel.
        const lift = state.mode === 'title' ? Math.round(size.h * (size.w > size.h ? 0.08 : 0.13)) : 0;
        if ((camera.view?.enabled ? camera.view.offsetY : 0) !== lift) {
            if (lift) camera.setViewOffset(size.w, size.h, 0, lift, size.w, size.h);
            else camera.clearViewOffset();
        }
    }

    function nextJob() {
        state.job = newJob(map, bike, state.jobs);
        state.jobLeft = state.job.time;
        beacon.position.set(state.job.x, 0, -state.job.y);
        beacon.visible = true;
        onEvent?.({ type: 'job', job: state.job });
    }
    function dropJob() {
        state.job = null;
        beacon.visible = false;
    }

    world.signals(0);
    let signalTimer = 0;
    // Weaker devices keep full detail a shorter way down the street.
    const sharpness = lowPower ? 0.75 : 1;
    function cull() {
        const air = camera.position.y > 60;
        for (const d of scene.userData.details ?? []) {
            // Measured to the middle of the tile, less part of its size.
            const away = Math.max(0, Math.hypot(d.x - camera.position.x, d.z - camera.position.z) - d.radius * 0.5);
            d.object.visible = air ? d.to === Infinity : away < d.to * sharpness && away >= d.from * sharpness;
        }
    }

    function update(dt, input) {
        state.time += dt;
        state.t += dt;
        sky.uniforms.time.value = state.time;
        if (state.mode === 'flight' && state.t >= FLIGHT) {
            state.mode = 'riding';
            onEvent?.({ type: 'landed' });
        }
        if (state.mode === 'riding') {
            const fallen = bike.crash;
            if (onFoot) {
                const stride = Math.floor(walker.phase / Math.PI);
                stepWalk(walker, input, map, dt);
                if (walker.height < 1.3) Object.assign(walker, pick(pushFromCars(traffic.cars, walker.x, walker.y, 0.3)));
                if (walker.height === 0 && Math.floor(walker.phase / Math.PI) !== stride) onEvent?.({ type: 'step' });
            } else {
                const { hit, landed } = stepBike(bike, input, map, dt);
                if (hit && bike.speed > 1.2) onEvent?.({ type: 'bump' });
                if (landed >= 5) {
                    const total = Math.floor(landed / 5);
                    state.money += total;
                    onEvent?.({ type: 'wheelie', metres: Math.round(landed), total });
                }
                // Riding into a car: hard enough and the rider comes off.
                const push = pushFromCars(traffic.cars, bike.x, bike.y, 0.35);
                if (push.hit && !bike.crash) {
                    Object.assign(bike, pick(push));
                    if (Math.abs(bike.speed) > 4.5) crash(bike, 'hit');
                    else bike.speed *= 0.5;
                }
                if (bike.crash && !fallen) {
                    particles.burst(bike.x - Math.sin(bike.heading), 0.4, -(bike.y - Math.cos(bike.heading)));
                    onEvent?.({ type: 'crash', kind: bike.crash.kind });
                }
            }
            const place = nearLandmark(hero().x, hero().y);
            if (place && !state.seen.has(place.name)) {
                state.seen.add(place.name);
                onEvent?.({ type: 'landmark', place });
            }
            if (state.job) {
                state.jobLeft -= dt;
                if (Math.hypot(hero().x - state.job.x, hero().y - state.job.y) < 3.5) {
                    const tip = Math.round(Math.max(0, state.jobLeft) / 4);
                    state.money += state.job.pay + tip;
                    state.jobs += 1;
                    onEvent?.({ type: 'delivered', job: state.job, total: state.job.pay + tip });
                    nextJob();
                } else if (state.jobLeft <= 0) {
                    state.jobs += 1;
                    onEvent?.({ type: 'late', job: state.job });
                    nextJob();
                }
            }
        }
        state.near = traffic.update(dt, state.time, hero());
        state.horn -= dt;
        if (state.near < 1.8 && state.mode === 'riding' && !onFoot && !bike.crash) {
            // A car brushed past: horn, and the bike loses its speed.
            if (state.horn <= 0) onEvent?.({ type: 'horn' });
            state.horn = 2;
            bike.speed *= 1 - Math.min(1, dt * 4);
        }
        people.update(dt, hero(), onFoot ? null : bike);
        world.update(state.time);
        signalTimer -= dt;
        if (signalTimer <= 0) {
            signalTimer = 0.25;
            world.signals(state.time);
        }
        ring.scale.setScalar(1 + Math.sin(state.time * 3) * 0.12);
    }

    function render(dt) {
        vehicles.animate(bike, `${8 + Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`);
        placeCamera(dt);
        const dir = sky.uniforms.sunDir.value;
        const at = hero();
        sun.target.position.set(at.x + Math.sin(at.heading) * 35, 0, -at.y - Math.cos(at.heading) * 35);
        sun.position.copy(sun.target.position).addScaledVector(dir, 300 / dir.length());
        headlamp.position.set(at.x + Math.sin(at.heading) * 2, 1.2, -at.y - Math.cos(at.heading) * 2);
        sky.sky.position.copy(camera.position);
        cull();
        particles.update(dt, state.time, camera, SKIES[skyName].glow, size.h * renderer.getPixelRatio());
        renderer.info.reset();
        effects.render(state.time, dir);
    }

    const size = { w: 1, h: 1 };
    function resize(w, h) {
        Object.assign(size, { w, h });
        camera.clearViewOffset();
        renderer.setSize(w, h, false);
        effects.resize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }

    return {
        bike,
        state,
        scenes: world.scenes, // where the pizza and falafel spots are
        cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
        update,
        render,
        lighten() {
            renderer.setPixelRatio(1);
            effects.lighten();
            resize(size.w, size.h);
        },
        resize,
        setSky,
        get sky() {
            return skyName;
        },
        walker,
        traffic: traffic.cars,
        get onFoot() {
            return onFoot;
        },
        where: hero,
        street: () => streetName(map, hero().x, hero().y),
        minimap: (c) => drawMap(c, hero(), state.job, onFoot ? bike : null),
        // Get off, or back on. Returns what happened, for the message on screen.
        toggleFoot() {
            if (state.mode !== 'riding' || bike.crash) return null;
            if (onFoot) {
                if (!canMount(bike, walker)) return 'far';
                onFoot = false;
            } else {
                if (!dismount(bike, walker, map)) return 'fast';
                onFoot = true;
            }
            ridePose(camPos, look);
            return onFoot ? 'off' : 'on';
        },
        // Bring the ride to where the walker stands.
        callRide() {
            if (!onFoot) return;
            const spot = collide(map, walker.x + Math.cos(walker.heading) * 0.8, walker.y - Math.sin(walker.heading) * 0.8, 0.5);
            Object.assign(bike, { x: spot.x, y: spot.y, heading: walker.heading });
        },
        fly() {
            state.mode = 'flight';
            state.t = 0;
        },
        skip() {
            if (state.mode === 'flight') state.t = FLIGHT;
        },
        toggleView() {
            state.first = !state.first;
            ridePose(camPos, look);
        },
        choose(rider) {
            bike.rider = rider;
        },
        ride(kind) {
            bike.kind = kind;
            bike.speed = Math.min(bike.speed, 6);
            ridePose(camPos, look);
        },
        toggleJobs() {
            if (state.job) dropJob();
            else nextJob();
            return Boolean(state.job);
        },
        dispose() {
            scene.traverse((o) => {
                o.geometry?.dispose();
                for (const m of [o.material].flat()) {
                    m?.map?.dispose();
                    m?.emissiveMap?.dispose();
                    m?.dispose();
                }
            });
            effects.dispose();
            pmrem.dispose();
            renderer.dispose();
        }
    };
}
