// Offline checks for saving a signed-in user's watchlist.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';
const { resetMemoryDb } = await import('./pilot/db.js');
const { getWatchlist, saveWatchlist } = await import('./stocks-watchlist-store.js');
const { MAX_WATCHLIST } = await import('./watchlist.js');

test('a saved list is read back for the same user only', async () => {
    resetMemoryDb();
    const ana = { id: 'user-a' };
    const dan = { id: 'user-b' };
    assert.deepEqual(await saveWatchlist(ana, 'aapl, msft'), ['AAPL', 'MSFT']);
    assert.deepEqual(await getWatchlist(ana), ['AAPL', 'MSFT']);
    assert.deepEqual(await getWatchlist(dan), []);
});

test('saving cleans the list and caps its length', async () => {
    resetMemoryDb();
    const user = { id: 'user-c' };
    assert.deepEqual(await saveWatchlist(user, ['nvda', '<script>', 'nvda']), ['NVDA']);
    const many = Array.from({ length: 40 }, (_, i) => `S${i}`);
    assert.equal((await saveWatchlist(user, many)).length, MAX_WATCHLIST);
});

test('an empty or missing list saves as empty', async () => {
    resetMemoryDb();
    const user = { id: 'user-d' };
    assert.deepEqual(await saveWatchlist(user, undefined), []);
    assert.deepEqual(await getWatchlist(user), []);
});
