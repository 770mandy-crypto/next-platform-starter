// Walking around the campus: movement and collisions, with no drawing.
import { BUILDINGS, HALF, TREES } from './campus.js';

export const RADIUS = 0.6; // the walker
export const TREE_RADIUS = 0.7;
export const WALK_SPEED = 7;
export const RUN_SPEED = 14;

export function blocked(x, z, radius = RADIUS) {
    if (Math.abs(x) > HALF - radius || Math.abs(z) > HALF - radius) return true;
    for (const b of BUILDINGS) {
        if (Math.abs(x - b.x) < b.w / 2 + radius && Math.abs(z - b.z) < b.d / 2 + radius) return true;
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
