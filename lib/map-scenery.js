// Pure rules for dressing the world: which look a building gets, and where trees stand.

/** A stable number from 0 to 1 for a place, so things look the same every visit. */
export function hash(x, y, salt = 0) {
    const value = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453;
    return value - Math.floor(value);
}

/** Positive when the ring [[east, north], …] goes counterclockwise. */
export function area(ring) {
    let sum = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
    }
    return sum / 2;
}

/** A ring without its repeated closing point, turning counterclockwise (or clockwise for holes). */
export function tidyRing(ring, hole = false) {
    const points = ring.filter(
        (point, i) => i === 0 || Math.hypot(point[0] - ring[i - 1][0], point[1] - ring[i - 1][1]) > 0.3
    );
    const [first, last] = [points[0], points.at(-1)];
    if (points.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.3) points.pop();
    if (area(points) > 0 === hole) points.reverse();
    return points;
}

/** Pushes every corner of a tidy ring `by` meters away from the inside of the wall. */
export function grow(ring, by) {
    return ring.map((point, i) => {
        const before = ring[(i + ring.length - 1) % ring.length];
        const after = ring[(i + 1) % ring.length];
        const normal = (a, b) => {
            const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
        };
        const [ax, ay] = normal(before, point);
        const [bx, by_] = normal(point, after);
        // The corner moves along both walls' normals; very sharp corners are capped.
        const scale = by / Math.max(0.35, 1 + ax * bx + ay * by_);
        return [point[0] + (ax + bx) * scale, point[1] + (ay + by_) * scale];
    });
}

const JERUSALEM = [35.21, 31.77];

/** Jerusalem builds in stone, towers are glass, the coast is white plaster. */
export function facadeFor([lng, lat], height, seed) {
    if (height >= 30) return 'glass';
    if (Math.hypot(lng - JERUSALEM[0], lat - JERUSALEM[1]) < 0.12) return 'stone';
    if (lng < 34.95) return seed < 0.7 ? 'white' : 'sand';
    return seed < 0.45 ? 'stone' : seed < 0.75 ? 'sand' : 'white';
}

/** Points every `spacing` meters along a line, `side` meters off to each side of it. */
export function besideLine(line, spacing, side) {
    const spots = [];
    let carry = spacing / 2;
    for (let i = 1; i < line.length; i++) {
        const dx = line[i][0] - line[i - 1][0];
        const dy = line[i][1] - line[i - 1][1];
        const length = Math.hypot(dx, dy);
        if (!length) continue;
        for (; carry <= length; carry += spacing) {
            const x = line[i - 1][0] + (dx * carry) / length;
            const y = line[i - 1][1] + (dy * carry) / length;
            spots.push([x + (dy / length) * side, y - (dx / length) * side], [x - (dy / length) * side, y + (dx / length) * side]);
        }
        carry -= length;
    }
    return spots;
}
