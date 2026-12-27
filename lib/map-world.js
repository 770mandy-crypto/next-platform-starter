// Pure helpers for the open-world map of Israel: movement, bounds and collisions.

/** West, south, east, north: from Eilat to Metula, from the sea to the Jordan and the Golan. */
export const BOUNDS = [34.15, 29.45, 35.95, 33.35];

const METERS_PER_DEGREE = 111320;

export function clampToBounds([lng, lat], [west, south, east, north] = BOUNDS) {
    return [Math.min(east, Math.max(west, lng)), Math.min(north, Math.max(south, lat))];
}

/**
 * Where you end up after walking `forward` and `right` meters while facing `bearing`
 * (degrees clockwise from north).
 */
export function move([lng, lat], bearing, forward, right) {
    const angle = (bearing * Math.PI) / 180;
    const north = forward * Math.cos(angle) - right * Math.sin(angle);
    const east = forward * Math.sin(angle) + right * Math.cos(angle);
    return clampToBounds([
        lng + east / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180)),
        lat + north / METERS_PER_DEGREE
    ]);
}

function inRing([x, y], ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

/** True when the point is inside a GeoJSON Polygon or MultiPolygon (holes are open ground). */
export function inGeometry(point, geometry) {
    const polygons =
        geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    return polygons.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)));
}

/**
 * Whether the step from `from` to `to` runs into a wall. Someone who is already inside a
 * building (after a jump into the middle of a city) may walk out.
 */
export function blocked(from, to, buildings) {
    return buildings.some((building) => inGeometry(to, building) && !inGeometry(from, building));
}

/**
 * The steepest camera tilt, at most `pitch`, with no building between the camera and the
 * player. The camera is `distance` meters away, behind someone facing `bearing`; each
 * building is a GeoJSON geometry with its `height` in meters. 0 looks straight down.
 */
export function clearPitch(player, bearing, pitch, distance, buildings) {
    for (let tilt = pitch; tilt > 10; tilt -= 6) {
        const angle = (tilt * Math.PI) / 180;
        const reach = distance * Math.sin(angle);
        let hidden = false;
        for (let back = 2; back < reach && !hidden; back += 2) {
            const spot = move(player, bearing, -back, 0);
            const sight = 1 + back / Math.tan(angle);
            hidden = buildings.some((building) => building.height > sight && inGeometry(spot, building));
        }
        if (!hidden) return tilt;
    }
    return 10;
}
