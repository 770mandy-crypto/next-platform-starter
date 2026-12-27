import { CELL, GRID } from './world.js';

// A random spot in the middle of a road segment.
export function roadSpot(rand) {
    const road = Math.floor(rand() * (GRID + 1)) * CELL;
    const along = (Math.floor(rand() * GRID) + 0.5) * CELL;
    return rand() < 0.5 ? { x: road, z: along } : { x: along, z: road };
}

export function farSpot(rand, from, min) {
    let best = roadSpot(rand);
    for (let i = 0; i < 20 && Math.hypot(best.x - from.x, best.z - from.z) < min; i++) best = roadSpot(rand);
    return best;
}
