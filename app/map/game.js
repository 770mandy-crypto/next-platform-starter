// The game loop: moves the player and the traffic, and keeps the camera behind them.
import { BOUNDS, blocked, clampToBounds, clearPitch, move } from '../../lib/map-world';
import { VEHICLES, alongLine, distanceToRoad, drive, fromMeters, newDrive, shift, toMeters, turnRate } from '../../lib/map-drive';
import { animateVehicle, animateWalk, makeBike, makeCar, makePerson, makePlane } from './models';
import { makeSceneLayer } from './scene';
import { makeScenery } from './scenery';
import { makeMissions } from './missions';
import { makeSound } from './sound';
import { DRIVABLE, STYLE } from './style';

export const COLORS = ['#dc2626', '#2563eb', '#f59e0b', '#16a34a', '#7c3aed', '#f8fafc', '#111827'];

export const CHARACTERS = [
    { label: 'נועם', shirt: '#f97316', pants: '#1f2937', hair: '#3f2a1d' },
    { label: 'תמר', shirt: '#db2777', pants: '#1e3a8a', hair: '#111111' },
    { label: 'עידו', shirt: '#15803d', pants: '#78716c', hair: '#c08a3e' },
    { label: 'שירה', shirt: '#0ea5e9', pants: '#f8fafc', hair: '#7c2d12' }
];

const VIEWS = {
    walk: { zoom: 20.8, pitch: 68 },
    drive: { zoom: 20.3, pitch: 66 },
    fly: { zoom: 16, pitch: 68 }
};

const NIGHT_SKY = { 'sky-color': '#060b1f', 'horizon-color': '#1e2a4a', 'fog-color': '#111a33', 'fog-ground-blend': 0.85 };

// Added to the view of the current mode: close behind, high behind, and from above.
const CAMERAS = [
    { zoom: 0, pitch: 0 },
    { zoom: -0.9, pitch: -12 },
    { zoom: -1.6, pitch: -62 }
];

const TRAFFIC = 16;
const WALKERS = 10;
const random = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const angleBetween = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;
const linesOf = (g) => (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []);

export function createGame(map, { onHud }) {
    const layer = makeSceneLayer();
    const sound = makeSound();
    const scenery = makeScenery(map);
    const missions = makeMissions(layer.scene, sound);
    let night = false;
    let cameraView = 0;
    let needsSnap = false;
    let newTiles = true;
    const onTiles = (event) => {
        if (event.sourceId === 'osm' && event.tile) newTiles = true;
    };
    map.on('sourcedata', onTiles);
    const pressed = new Set();
    const stick = { x: 0, y: 0 };
    const view = { zoom: 0, pitch: 0, yaw: 0, draggedAt: 0 };
    const player = { lngLat: map.getCenter().toArray(), heading: map.getBearing(), facing: map.getBearing(), swing: 0 };
    let mode = 'map';
    let vehicle = 'sedan';
    let color = COLORS[0];
    let character = 0;
    let gearbox = newDrive();
    let avatar = null;
    let traffic = [];
    let walkers = [];
    let walls = [];
    let roads = [];
    let ground = 0;
    let lookedAt = 0;
    let hudAt = 0;
    let frame;
    let last = performance.now();

    map.addLayer(layer);
    layer.scene.add(scenery.group);

    const release = (object) => {
        layer.scene.remove(object);
        object.traverse((part) => part.geometry?.dispose());
    };

    function dress() {
        if (avatar) release(avatar);
        avatar = null;
        if (mode === 'walk') avatar = makePerson(CHARACTERS[character]);
        if (mode === 'drive') avatar = vehicle === 'bike' ? makeBike(color, CHARACTERS[character]) : makeCar(vehicle, color);
        if (mode === 'fly') {
            avatar = makePlane(color);
            avatar.scale.setScalar(5);
        }
        if (avatar) layer.scene.add(avatar);
    }

    function clearCrowd() {
        [...traffic, ...walkers].forEach((one) => release(one.model));
        traffic = [];
        walkers = [];
    }

    /** Reads the walls and roads around the player from the map tiles already loaded. */
    function lookAround() {
        const near = (points, meters) =>
            points.some((point) => {
                const [x, y] = toMeters(player.lngLat, point);
                return Math.abs(x) < meters && Math.abs(y) < meters;
            });
        walls = [];
        for (const { geometry, properties } of map.querySourceFeatures('osm', { sourceLayer: 'building' })) {
            // Parts that start above head height (bridges, overhangs) can be passed under.
            if (properties.render_min_height > 2) continue;
            // The tiles merge look-alike buildings into one shape, so take them apart.
            const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : (geometry.coordinates ?? []);
            for (const coordinates of polygons) {
                if (near(coordinates[0], 150)) walls.push({ type: 'Polygon', coordinates, height: properties.render_height ?? 6 });
            }
        }
        roads = [];
        for (const { geometry, properties } of map.querySourceFeatures('osm', { sourceLayer: 'transportation' })) {
            if (!DRIVABLE.includes(properties.class)) continue;
            for (const points of linesOf(geometry)) {
                // Long straight roads have few points, so look further than the walls.
                if (near(points, 400)) roads.push({ points, oneway: properties.oneway });
            }
        }
    }

    /** Puts a vehicle on the closest road, facing along it. */
    function snapToRoad() {
        let best = null;
        for (const { points } of roads) {
            const line = points.map((p) => toMeters(player.lngLat, p));
            for (let i = 1; i < line.length; i++) {
                const d = distanceToRoad([0, 0], [[line[i - 1], line[i]]]);
                if (!best || d < best.d) best = { d, a: line[i - 1], b: line[i] };
            }
        }
        if (!best || best.d > 150) return;
        const { a, b } = best;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const t = clamp(-(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1), 0, 1);
        player.lngLat = fromMeters(player.lngLat, [a[0] + dx * t, a[1] + dy * t]);
        player.heading = view.yaw = (Math.atan2(dx, dy) * 180) / Math.PI;
    }

    /** A car or a walker on a random road nearby. */
    function spawn(model, speed, side) {
        const road = random(roads);
        const points = road.oneway === -1 || (!road.oneway && Math.random() < 0.5) ? [...road.points].reverse() : road.points;
        const line = points.map((point) => toMeters(points[0], point));
        const length = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
        const one = { model, speed, side, start: points[0], line, travelled: Math.random() * length, swing: 0 };
        const place = alongLine(line, one.travelled, side);
        if (place) {
            one.lngLat = fromMeters(one.start, place.at);
            one.heading = place.heading;
        }
        // Nobody appears on top of the player.
        if (!place || Math.hypot(...toMeters(player.lngLat, one.lngLat)) < 18) return null;
        layer.scene.add(model);
        return one;
    }

    function populate() {
        if (!roads.length || mode === 'fly') return;
        for (let i = traffic.length; i < TRAFFIC; i++) {
            const type = random(['sedan', 'sedan', 'jeep', 'sport', 'bike']);
            const model = type === 'bike' ? makeBike(random(COLORS), random(CHARACTERS)) : makeCar(type, random(COLORS));
            const one = spawn(model, 7 + Math.random() * 8, 1.9);
            if (!one) break;
            traffic.push(one);
        }
        for (let i = walkers.length; i < WALKERS; i++) {
            const one = spawn(makePerson(random(CHARACTERS)), 1 + Math.random() * 0.8, 4.6);
            if (!one) break;
            walkers.push(one);
        }
    }

    const place = (object, lngLat, heading, lift = 0) => {
        const [x, y] = toMeters(player.lngLat, lngLat);
        const height = map.queryTerrainElevation(lngLat) ?? ground;
        object.position.set(x, y, height - ground + lift);
        object.rotation.z = (-heading * Math.PI) / 180;
    };

    function moveCrowd(list, dt, walking) {
        return list.filter((one) => {
            const [x, y] = toMeters(player.lngLat, one.lngLat);
            // Drivers wait when the player is right in front of them.
            const angle = (one.heading * Math.PI) / 180;
            const ahead = -x * Math.sin(angle) - y * Math.cos(angle);
            const waiting = !walking && ahead > 0 && Math.hypot(x, y) < 9;
            const meters = waiting ? 0 : one.speed * dt;
            one.travelled += meters;
            const next = alongLine(one.line, one.travelled, one.side);
            if (!next || Math.hypot(x, y) > 320) {
                release(one.model);
                return false;
            }
            one.lngLat = fromMeters(one.start, next.at);
            one.heading = next.heading;
            if (walking) {
                one.swing += meters * 3.6;
                animateWalk(one.model, one.swing, 1);
            } else animateVehicle(one.model, meters, waiting);
            place(one.model, one.lngLat, one.heading);
            return true;
        });
    }

    const has = (key) => (pressed.has(key) ? 1 : 0);

    /** Tries to move; walls stop you, and a glancing hit slides along them. */
    function step(to, nose) {
        const from = player.lngLat;
        const hits = (target) =>
            blocked(from, target, walls) || (nose && blocked(from, move(target, player.heading, nose, 0), walls));
        const free = hits(to) ? [[to[0], from[1]], [from[0], to[1]]].find((option) => !hits(option)) : to;
        if (free) player.lngLat = free;
        return free === to;
    }

    function walk(dt) {
        const forward = clamp(has('up') - has('down') - stick.y, -1, 1);
        const right = clamp(has('right') - has('left') + stick.x, -1, 1);
        view.yaw += (has('turnRight') - has('turnLeft')) * 100 * dt;
        const amount = Math.min(1, Math.hypot(forward, right));
        const speed = (has('run') ? 8 : 2.6) * amount;
        if (amount) {
            const wanted = view.yaw + (Math.atan2(right, forward) * 180) / Math.PI;
            player.facing += angleBetween(player.facing, wanted) * Math.min(1, dt * 10);
            step(move(player.lngLat, wanted, speed * dt, 0));
            player.swing += speed * dt * (has('run') ? 2.4 : 3.6);
        }
        animateWalk(avatar, player.swing, amount * (has('run') ? 1.3 : 1));
        place(avatar, player.lngLat, player.facing);
        return { speed };
    }

    function ride(dt, now) {
        const spec = VEHICLES[vehicle];
        const throttle = clamp(has('up') - stick.y, 0, 1);
        const brake = clamp(has('down') + stick.y, 0, 1);
        const steer = clamp(has('right') + has('turnRight') - has('left') - has('turnLeft') + stick.x, -1, 1);
        const offroad = roads.length > 0 && distanceToRoad([0, 0], roads.map((r) => r.points.map((p) => toMeters(player.lngLat, p)))) > 8;
        gearbox = drive(gearbox, { throttle, brake: has('handbrake') ? 1 : brake, offroad }, dt, spec);
        player.heading += steer * turnRate(gearbox.speed, spec) * (has('handbrake') ? 1.6 : 1) * dt;
        const meters = gearbox.speed * dt;
        const to = move(player.lngLat, player.heading, meters, 0);
        const crash = traffic.some((one) => {
            const [x, y] = toMeters(to, one.lngLat);
            const [wasX, wasY] = toMeters(player.lngLat, one.lngLat);
            return Math.hypot(x, y) < 3 && Math.hypot(x, y) < Math.hypot(wasX, wasY);
        });
        if (crash || !step(to, Math.sign(meters) * 2.3)) gearbox = { ...gearbox, speed: -gearbox.speed * 0.25 };

        const lean = vehicle === 'bike' ? steer * Math.min(0.6, Math.abs(gearbox.speed) / 40) : -steer * Math.min(0.07, gearbox.speed / 500);
        animateVehicle(avatar, meters, brake > 0 || has('handbrake') === 1, lean, throttle * 0.025 - brake * 0.035);
        place(avatar, player.lngLat, player.heading, offroad ? Math.abs(Math.sin(now / 45)) * Math.min(0.08, Math.abs(gearbox.speed) / 200) : 0);
        // The camera swings back behind the vehicle shortly after you stop looking around.
        if (now - view.draggedAt > 1500) view.yaw += angleBetween(view.yaw, player.heading) * Math.min(1, dt * 4);
        sound.engine(gearbox.rpm, throttle);
        return { speed: gearbox.speed, offroad };
    }

    function fly(dt, now) {
        const steer = clamp(has('right') + has('turnRight') - has('left') - has('turnLeft') + stick.x, -1, 1);
        const power = clamp(1 + has('up') * 2 + has('run') * 5 - has('down') * 0.8 - stick.y * 2, 0.2, 8);
        const speed = 110 * power;
        player.heading += steer * 45 * dt;
        player.lngLat = clampToBounds(move(player.lngLat, player.heading, speed * dt, 0), BOUNDS);
        avatar.userData.propeller.rotation.y += dt * 40;
        avatar.userData.body.rotation.y = steer * 0.6;
        place(avatar, player.lngLat, player.heading, 60 + Math.sin(now / 500) * 3);
        view.yaw += angleBetween(view.yaw, player.heading) * Math.min(1, dt * 3);
        sound.engine(0.35 + power / 16, 0.3);
        return { speed };
    }

    function tick(now) {
        frame = requestAnimationFrame(tick);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (mode === 'map') return;

        ground = map.queryTerrainElevation(player.lngLat) ?? ground;
        layer.setOrigin(player.lngLat, ground);
        const stale = mode !== 'fly' && scenery.follow(player.lngLat, ground);
        if (now - lookedAt > 800) {
            lookedAt = now;
            lookAround();
            if (needsSnap && roads.length) {
                needsSnap = false;
                snapToRoad();
            }
            // Rebuild after moving on, or when more of the map has arrived since the last time.
            if (mode !== 'fly' && (stale || newTiles) && roads.length + walls.length > 0) {
                newTiles = false;
                scenery.build(player.lngLat, ground, roads.map((road) => road.points));
                scenery.follow(player.lngLat, ground);
            }
            populate();
        }

        const moved = mode === 'walk' ? walk(dt) : mode === 'drive' ? ride(dt, now) : fly(dt, now);
        if (mode !== 'walk' && mode !== 'drive' && mode !== 'fly') return;
        traffic = moveCrowd(traffic, dt, false);
        walkers = moveCrowd(walkers, dt, true);
        if (mode === 'walk') sound.engine(null, 0);
        const mission = missions.update(player, roads, ground, map, now, mode);

        const base = VIEWS[mode];
        const extra = CAMERAS[cameraView];
        const target = { zoom: base.zoom + extra.zoom, pitch: base.pitch + extra.pitch };
        const ease = Math.min(1, dt * 5);
        const pull = mode === 'drive' ? Math.min(0.8, Math.abs(moved.speed) / 70) : 0;
        view.zoom += (-pull - view.zoom) * ease;
        const zoom = clamp(target.zoom + view.zoom + (view.wheel ?? 0), 12, 21.5);
        let pitch = clamp(target.pitch + view.pitch, 0, 80);
        if (mode !== 'fly') {
            // How far the camera is from the player, in meters, at this zoom.
            const perPixel = (40075016 * Math.cos((player.lngLat[1] * Math.PI) / 180)) / (512 * 2 ** zoom);
            const clear = clearPitch(player.lngLat, view.yaw, pitch, 1.5 * map.getCanvas().clientHeight * perPixel, walls);
            // Rise quickly out of the way of a building, come back down gently.
            view.tilt = (view.tilt ?? clear) + (clear - (view.tilt ?? clear)) * Math.min(1, dt * (clear < view.tilt ? 8 : 2));
            pitch = view.tilt;
        }
        map.jumpTo({ center: player.lngLat, bearing: view.yaw, pitch, zoom, elevation: ground });

        if (now - hudAt > 100) {
            hudAt = now;
            onHud({
                speed: Math.round(Math.abs(moved.speed) * 3.6),
                gear: gearbox.gear,
                rpm: gearbox.rpm,
                automatic: gearbox.automatic,
                offroad: Boolean(moved.offroad),
                ...mission
            });
        }
    }
    frame = requestAnimationFrame(tick);

    return {
        setMode(next) {
            const center = map.getCenter().toArray();
            if (mode === 'map') {
                player.lngLat = center;
                player.heading = player.facing = view.yaw = map.getBearing();
            }
            mode = next;
            pressed.clear();
            gearbox = { ...newDrive(), automatic: gearbox.automatic };
            view.pitch = view.wheel = 0;
            const free = next === 'map';
            for (const handler of ['dragPan', 'dragRotate', 'scrollZoom', 'keyboard', 'touchZoomRotate', 'doubleClickZoom', 'touchPitch']) {
                map[handler][free ? 'enable' : 'disable']();
            }
            // While playing, the loop sets the camera height itself: the map's own clamping
            // can leave the camera under the ground after a long jump.
            map.setCenterClampedToGround(free);
            // On foot and behind the wheel the detailed buildings replace the map's plain blocks,
            // which sit at slightly different heights and would show through them.
            map.setPaintProperty('buildings', 'fill-extrusion-opacity', next === 'walk' || next === 'drive' ? 0 : 0.95);
            clearCrowd();
            scenery.clear();
            missions.reset();
            newTiles = true;
            needsSnap = next !== 'fly';
            dress();
            lookedAt = 0;
            if (free) {
                sound.engine(null, 0);
                map.easeTo({ zoom: Math.min(map.getZoom(), 16), pitch: 55 });
            } else sound.start();
        },
        setVehicle(next) {
            vehicle = next;
            gearbox = { ...newDrive(), automatic: gearbox.automatic };
            dress();
        },
        setColor(next) {
            color = next;
            dress();
        },
        setCharacter(next) {
            character = next;
            dress();
        },
        press(key, down) {
            pressed[down ? 'add' : 'delete'](key);
        },
        releaseAll() {
            pressed.clear();
            stick.x = stick.y = 0;
        },
        stick(x, y) {
            stick.x = x;
            stick.y = y;
        },
        shift(change) {
            gearbox = shift(gearbox, change, VEHICLES[vehicle]);
        },
        toggleAutomatic() {
            gearbox = { ...gearbox, automatic: !gearbox.automatic, gear: gearbox.automatic ? gearbox.gear : Math.max(1, gearbox.gear) };
        },
        horn: () => sound.horn(),
        nextCamera() {
            cameraView = (cameraView + 1) % CAMERAS.length;
        },
        toggleNight() {
            night = !night;
            scenery.setNight(night);
            layer.setNight(night);
            map.setPaintProperty('satellite', 'raster-brightness-max', night ? 0.28 : 1);
            map.setPaintProperty('sidewalks', 'line-color', night ? '#4b5563' : '#c9c3b6');
            map.setPaintProperty('curbs', 'line-color', night ? '#6b7280' : '#f1f5f9');
            map.setSky(night ? NIGHT_SKY : STYLE.sky);
            return night;
        },
        startDelivery() {
            missions.startDelivery();
        },
        toggleSound: () => sound.toggle(),
        look(dx, dy) {
            view.yaw += dx * 0.3;
            view.pitch = clamp(view.pitch - dy * 0.25, -40, 14);
            view.draggedAt = performance.now();
        },
        zoom(delta) {
            view.wheel = clamp((view.wheel ?? 0) + delta, -4, 1);
        },
        jump([, lng, lat, bearing]) {
            if (mode === 'map') {
                map.jumpTo({ center: [lng, lat], bearing, zoom: 16.5, pitch: 60 });
                return;
            }
            player.lngLat = [lng, lat];
            player.heading = player.facing = view.yaw = bearing;
            gearbox = { ...gearbox, speed: 0 };
            clearCrowd();
            scenery.clear();
            missions.reset();
            newTiles = true;
            needsSnap = mode !== 'fly';
            walls = [];
            roads = [];
            lookedAt = 0;
        },
        destroy() {
            cancelAnimationFrame(frame);
            map.off('sourcedata', onTiles);
            scenery.dispose();
            sound.close();
        }
    };
}
