// Offline checks for the closed beta of the stock app.
import assert from 'node:assert/strict';
import test from 'node:test';

import { isStocksBetaUser } from './stocks-beta.js';

test('a listed email is in the beta, whatever its case or spacing', () => {
    const env = ' Ana@Example.com , dan@example.com ';
    assert.equal(isStocksBetaUser({ email: 'ana@example.com' }, env), true);
    assert.equal(isStocksBetaUser({ email: 'DAN@EXAMPLE.COM' }, env), true);
});

test('an unlisted email is not in the beta', () => {
    assert.equal(isStocksBetaUser({ email: 'eve@example.com' }, 'ana@example.com'), false);
});

test('the beta is closed when no list is set', () => {
    assert.equal(isStocksBetaUser({ email: 'ana@example.com' }, undefined), false);
    assert.equal(isStocksBetaUser({ email: 'ana@example.com' }, ''), false);
});

test('no user means no beta access', () => {
    assert.equal(isStocksBetaUser(null, 'ana@example.com'), false);
    assert.equal(isStocksBetaUser({}, 'ana@example.com'), false);
});
