import { test } from 'node:test';
import assert from 'node:assert/strict';
import { area, besideLine, facadeFor, grow, hash, tidyRing } from './map-scenery.js';

const clockwise = [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]];

test('rings are tidied to the right direction and grow outwards', () => {
    const ring = tidyRing(clockwise);
    assert.equal(ring.length, 4);
    assert.ok(area(ring) > 0);
    assert.ok(area(tidyRing(clockwise, true)) < 0);
    assert.ok(Math.abs(area(grow(ring, 1)) - 144) < 1e-6);
});

test('buildings get a look that fits the place and stays the same', () => {
    assert.equal(facadeFor([35.22, 31.78], 9, 0.9), 'stone');
    assert.equal(facadeFor([34.78, 32.08], 80, 0.1), 'glass');
    assert.equal(facadeFor([34.78, 32.08], 9, 0.1), 'white');
    assert.equal(hash(3, 4), hash(3, 4));
    assert.ok(hash(3, 4) >= 0 && hash(3, 4) < 1);
});

test('trees stand on both sides of a street, evenly spaced', () => {
    const spots = besideLine([[0, 0], [0, 15], [0, 30]], 10, 6);
    assert.equal(spots.length, 6);
    assert.deepEqual(spots[0], [6, 5]);
    assert.deepEqual(spots[1], [-6, 5]);
    assert.deepEqual(spots[4], [6, 25]);
});
