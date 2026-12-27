import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, alongLine, distanceToRoad, drive, fromMeters, newDrive, shift, toMeters, turnRate } from './map-drive.js';

const car = VEHICLES.sedan;
const run = (state, input, seconds) => {
    for (let t = 0; t < seconds; t += 0.05) state = drive(state, input, 0.05, car);
    return state;
};

test('the automatic gearbox climbs through the gears up to top speed', () => {
    const fast = run(newDrive(), { throttle: 1 }, 90);
    assert.equal(fast.gear, car.top.length);
    assert.ok(fast.speed > car.top.at(-2) && fast.speed <= car.top.at(-1));
});

test('a manual gear holds its own top speed, and neutral does not drive', () => {
    const first = run({ ...newDrive(), automatic: false }, { throttle: 1 }, 30);
    assert.equal(first.gear, 1);
    assert.ok(first.speed <= car.top[0]);
    const neutral = run(shift(newDrive(), -1, car), { throttle: 1 }, 5);
    assert.equal(neutral.speed, 0);
    assert.ok(neutral.rpm > 0.8);
});

test('braking stops, and in automatic holding it backs up', () => {
    const moving = run(newDrive(), { throttle: 1 }, 5);
    const stopped = run(moving, { brake: 1 }, 1.8);
    assert.ok(stopped.speed < moving.speed / 2);
    const reversing = run(newDrive(), { brake: 1 }, 2);
    assert.equal(reversing.gear, -1);
    assert.ok(reversing.speed < 0);
});

test('reverse cannot be selected while rolling forward', () => {
    const moving = { speed: 10, gear: 0, rpm: 0.1, automatic: false };
    assert.equal(shift(moving, -1, car).gear, 0);
});

test('leaving the road slows you down, and a standing car does not turn', () => {
    const start = run(newDrive(), { throttle: 1 }, 20);
    assert.ok(run(start, { offroad: true }, 2).speed < run(start, {}, 2).speed);
    assert.equal(Math.abs(turnRate(0, car)), 0);
    assert.ok(turnRate(10, car) > 0 && turnRate(-5, car) < 0);
});

test('roads: distance, driving on the right, and the end of the line', () => {
    const line = [[0, 0], [0, 100]];
    assert.equal(distanceToRoad([3, 50], [line]), 3);
    assert.deepEqual(alongLine(line, 10, 2), { at: [2, 10], heading: 0 });
    assert.equal(alongLine(line, 101), null);
});

test('meters and degrees convert both ways', () => {
    const origin = [35, 32];
    const [east, north] = toMeters(origin, fromMeters(origin, [120, -40]));
    assert.ok(Math.abs(east - 120) < 1e-6 && Math.abs(north + 40) < 1e-6);
});
