import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDS, blocked, clearPitch, clampToBounds, inGeometry, move } from './map-world.js';

const square = (x, y, size) => [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
    [x, y]
];

test('walking north and east moves the right way', () => {
    const start = [35, 32];
    const north = move(start, 0, 111.32, 0);
    assert.ok(Math.abs(north[1] - 32.001) < 1e-9);
    assert.ok(Math.abs(north[0] - 35) < 1e-9);
    const east = move(start, 90, 100, 0);
    assert.ok(east[0] > 35 && Math.abs(east[1] - 32) < 1e-9);
    const strafe = move(start, 0, 0, 100);
    assert.ok(strafe[0] > 35);
});

test('the world stops at its edges', () => {
    assert.deepEqual(clampToBounds([0, 90]), [BOUNDS[0], BOUNDS[3]]);
});

test('point in polygon respects holes and multipolygons', () => {
    const house = { type: 'Polygon', coordinates: [square(0, 0, 10), square(4, 4, 2)] };
    assert.ok(inGeometry([1, 1], house));
    assert.ok(!inGeometry([5, 5], house));
    assert.ok(inGeometry([21, 1], { type: 'MultiPolygon', coordinates: [[square(20, 0, 3)]] }));
});

test('walls block the way in but not the way out', () => {
    const buildings = [{ type: 'Polygon', coordinates: [square(0, 0, 10)] }];
    assert.ok(blocked([-1, 5], [1, 5], buildings));
    assert.ok(!blocked([1, 5], [2, 5], buildings));
    assert.ok(!blocked([1, 5], [-1, 5], buildings));
});

test('the camera rises until no building hides the player', () => {
    const player = [35, 32];
    assert.equal(clearPitch(player, 0, 66, 50, []), 66);
    // A tall house just south of someone who faces north.
    const house = { type: 'Polygon', coordinates: [square(34.99995, 31.9998, 0.0001)], height: 20 };
    const tilt = clearPitch(player, 0, 66, 50, [house]);
    assert.ok(tilt < 40);
    assert.equal(clearPitch(player, 180, 66, 50, [house]), 66);
});
