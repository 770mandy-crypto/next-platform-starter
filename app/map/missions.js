// Things to do: shekel coins lying on the roads, and deliveries across the neighbourhood.
import * as THREE from 'three';
import { fromMeters, toMeters } from '../../lib/map-drive';

const COINS = 8;

export function makeMissions(scene, sound) {
    const coinShape = new THREE.CylinderGeometry(0.9, 0.9, 0.18, 20);
    const gold = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7, roughness: 0.25, emissive: '#7c4a03' });
    const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(2.5, 2.5, 60, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 30),
        new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.visible = false;
    scene.add(beacon);
    let coins = [];
    let target = null;
    let wanted = false;
    let shekels = 0;

    const reset = () => {
        coins.forEach((coin) => scene.remove(coin.model));
        coins = [];
        target = null;
        wanted = false;
        beacon.visible = false;
    };

    /** A random point on a road between `near` and `far` meters away. */
    function spot(player, roads, near, far) {
        const points = roads
            .flatMap((road) => road.points)
            .filter((point) => {
                const distance = Math.hypot(...toMeters(player.lngLat, point));
                return distance > near && distance < far;
            });
        return points[Math.floor(Math.random() * points.length)];
    }

    function put(object, player, lngLat, ground, map, lift) {
        const [x, y] = toMeters(player.lngLat, lngLat);
        object.position.set(x, y, (map.queryTerrainElevation(lngLat) ?? ground) - ground + lift);
    }

    return {
        reset,
        startDelivery() {
            wanted = true;
        },
        update(player, roads, ground, map, now, mode) {
            if (mode === 'fly') return { shekels, target: null };
            coins = coins.filter((coin) => {
                const distance = Math.hypot(...toMeters(player.lngLat, coin.lngLat));
                if (distance < 3.5 || distance > 300) {
                    if (distance < 3.5) {
                        shekels += 1;
                        sound.coin();
                    }
                    scene.remove(coin.model);
                    return false;
                }
                put(coin.model, player, coin.lngLat, ground, map, 1.4 + Math.sin(now / 300) * 0.25);
                coin.model.rotation.z = now / 400;
                return true;
            });
            if (coins.length < COINS) {
                const lngLat = spot(player, roads, 25, 200);
                if (lngLat) {
                    const model = new THREE.Mesh(coinShape, gold);
                    scene.add(model);
                    coins.push({ model, lngLat: fromMeters(lngLat, [0, 0]) });
                }
            }
            if (wanted) {
                const lngLat = spot(player, roads, 120, 400);
                if (lngLat) {
                    target = lngLat;
                    wanted = false;
                }
            }
            beacon.visible = Boolean(target);
            if (!target) return { shekels, target: null };
            const [x, y] = toMeters(player.lngLat, target);
            const meters = Math.hypot(x, y);
            if (meters < 7) {
                shekels += 20;
                sound.coin();
                target = null;
                beacon.visible = false;
                return { shekels, target: null };
            }
            put(beacon, player, target, ground, map, 0);
            const bearing = (Math.atan2(x, y) * 180) / Math.PI;
            return { shekels, target: { meters: Math.round(meters), turn: Math.round(bearing - map.getBearing()) } };
        }
    };
}
