// Pure driving rules for the open world: the gearbox, steering, roads and traffic.

const PER_DEGREE = 111320;

/** Meters east and north of `origin`. */
export function toMeters(origin, [lng, lat]) {
    return [(lng - origin[0]) * PER_DEGREE * Math.cos((origin[1] * Math.PI) / 180), (lat - origin[1]) * PER_DEGREE];
}

export function fromMeters(origin, [east, north]) {
    return [origin[0] + east / (PER_DEGREE * Math.cos((origin[1] * Math.PI) / 180)), origin[1] + north / PER_DEGREE];
}

/** `top` is the fastest speed of each forward gear and `pull` its acceleration, in m/s and m/s². */
export const VEHICLES = {
    sedan: { label: 'מכונית', icon: '🚗', top: [13, 23, 33, 43, 52], pull: [6, 4.6, 3.4, 2.5, 1.8], turn: 75 },
    sport: { label: 'מכונית ספורט', icon: '🏎️', top: [19, 32, 45, 58, 70, 82], pull: [11, 8.5, 6.5, 5, 3.8, 2.8], turn: 85 },
    jeep: { label: 'ג׳יפ', icon: '🚙', top: [10, 18, 27, 36, 44], pull: [6.5, 5, 3.6, 2.6, 1.9], turn: 70 },
    bike: { label: 'אופנוע', icon: '🏍️', top: [17, 28, 40, 52, 63, 74], pull: [10, 8, 6, 4.5, 3.4, 2.4], turn: 95 }
};

export const newDrive = () => ({ speed: 0, gear: 1, rpm: 0.12, automatic: true });

/** Gear -1 is reverse, 0 is neutral. Shifting by hand switches the automatic gearbox off. */
export function shift(drive, change, spec) {
    const gear = Math.max(-1, Math.min(spec.top.length, drive.gear + change));
    // No slamming into reverse while rolling forward, or the other way round.
    if ((gear === -1 && drive.speed > 1) || (gear > 0 && drive.speed < -1)) return { ...drive, automatic: false };
    return { ...drive, gear, automatic: false };
}

/**
 * One moment of driving. `throttle` and `brake` are 0 to 1; `offroad` slows the car down.
 * In automatic, holding the brake at a standstill backs up.
 */
export function drive(state, { throttle = 0, brake = 0, offroad = false }, dt, spec) {
    let { speed, gear } = state;
    const { automatic } = state;

    if (automatic) {
        if (brake > 0 && throttle === 0 && speed <= 0.5) gear = -1;
        else if (throttle > 0 && gear < 1 && speed >= -0.5) gear = 1;
        else if (gear === 0) gear = 1;
    }
    // In automatic reverse the two pedals swap: the brake key drives backwards.
    const gas = automatic && gear === -1 ? brake : throttle;
    const stop = automatic && gear === -1 ? throttle : brake;

    const limit = (g) => (g === -1 ? 8 : spec.top[g - 1]);
    if (gear !== 0 && gas > 0) {
        const direction = gear === -1 ? -1 : 1;
        const along = speed * direction;
        const floor = gear > 1 ? spec.top[gear - 2] * 0.5 : 0;
        // Too high a gear for the speed: the engine struggles.
        const lug = along < floor ? 0.3 + 0.7 * (along / floor) : 1;
        const pull = gear === -1 ? 4 : spec.pull[gear - 1] * lug;
        if (along < limit(gear)) speed += direction * Math.min(limit(gear) - along, pull * gas * dt);
    }

    const drag = 0.35 + Math.abs(speed) * 0.012 + (offroad && Math.abs(speed) > 9 ? 6 : 0) + stop * 14;
    // Engine braking after shifting down too early.
    const over = gear !== 0 && Math.abs(speed) > limit(gear) ? 7 : 0;
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - (drag + over) * dt);

    if (automatic && gear > 0) {
        if (gear < spec.top.length && speed > spec.top[gear - 1] * 0.96) gear += 1;
        else if (gear > 1 && speed < spec.top[gear - 2] * 0.7) gear -= 1;
    }
    if (automatic && gear === -1 && speed === 0 && brake === 0) gear = 1;

    const rpm = gear === 0 ? 0.12 + throttle * 0.8 : Math.max(0.12, Math.min(1, Math.abs(speed) / limit(gear)));
    return { speed, gear, rpm, automatic };
}

/** Degrees per second of turning: none when standing still, less at very high speed. */
export function turnRate(speed, spec) {
    const grip = Math.min(1, Math.abs(speed) / 6) / (1 + Math.max(0, Math.abs(speed) - 20) / 45);
    return spec.turn * grip * Math.sign(speed);
}

/** Meters from a point to the closest of the road lines (each an array of [east, north]). */
export function distanceToRoad([px, py], lines) {
    let best = Infinity;
    for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
            const [ax, ay] = line[i - 1];
            const dx = line[i][0] - ax;
            const dy = line[i][1] - ay;
            const length = dx * dx + dy * dy;
            const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
            best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t));
        }
    }
    return best;
}

/**
 * The place `travelled` meters along a line, moved `side` meters to the right of the way of
 * travel (Israel drives on the right). Heading is in degrees clockwise from north.
 * Returns null past the end of the line.
 */
export function alongLine(line, travelled, side = 0) {
    let left = travelled;
    for (let i = 1; i < line.length; i++) {
        const dx = line[i][0] - line[i - 1][0];
        const dy = line[i][1] - line[i - 1][1];
        const length = Math.hypot(dx, dy);
        if (length && left <= length) {
            const ux = dx / length;
            const uy = dy / length;
            return {
                at: [line[i - 1][0] + ux * left + uy * side, line[i - 1][1] + uy * left - ux * side],
                heading: (Math.atan2(ux, uy) * 180) / Math.PI
            };
        }
        left -= length;
    }
    return null;
}
