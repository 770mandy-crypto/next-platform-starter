// Walking around the campus: movement and collisions, with no drawing.
import { BUILDINGS, HALF_X, HALF_Z, TREES } from './campus.js';

export const RADIUS = 0.6; // the walker
export const TREE_RADIUS = 0.7;
export const WALK_SPEED = 7;
export const RUN_SPEED = 14;

// The box around each outline, to skip the far ones cheaply.
const BOXES = BUILDINGS.map(({ points }) => {
    const xs = points.map((p) => p[0]);
    const zs = points.map((p) => p[1]);
    return { points, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
});

// Inside the outline, or closer than `radius` to one of its walls.
function touches(points, x, z, radius) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, az] = points[i];
        const [bx, bz] = points[j];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
        const dx = bx - ax;
        const dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - ax - t * dx, z - az - t * dz) < radius) return true;
    }
    return inside;
}

export function blocked(x, z, radius = RADIUS) {
    if (Math.abs(x) > HALF_X - radius || Math.abs(z) > HALF_Z - radius) return true;
    for (const b of BOXES) {
        if (x < b.x0 - radius || x > b.x1 + radius || z < b.z0 - radius || z > b.z1 + radius) continue;
        if (touches(b.points, x, z, radius)) return true;
    }
    return TREES.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < TREE_RADIUS + radius);
}

// forward/right are -1..1 relative to the camera; yaw is where the camera looks
// (0 looks south, +z). Each axis is tried on its own so walls can be slid along.
export function step(player, { forward = 0, right = 0, run = false }, yaw, dt) {
    const length = Math.hypot(forward, right);
    if (length < 0.05) return { ...player, moving: false };
    const scale = (run ? RUN_SPEED : WALK_SPEED) / Math.max(1, length);
    const dx = (Math.sin(yaw) * forward - Math.cos(yaw) * right) * scale;
    const dz = (Math.cos(yaw) * forward + Math.sin(yaw) * right) * scale;
    const time = Math.min(dt, 0.05); // a slow frame must not tunnel through a wall
    let { x, z } = player;
    if (!blocked(x + dx * time, z)) x += dx * time;
    if (!blocked(x, z + dz * time)) z += dz * time;
    return { x, z, heading: Math.atan2(dx, dz), moving: x !== player.x || z !== player.z };
}
