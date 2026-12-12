// Saves a signed-in user's watchlist in the same store as their account, so the
// list follows them to every device. Anonymous visitors keep theirs in the
// browser instead; see components/stocks/watchlist.jsx.

import { getDb } from './pilot/db.js';
import { MAX_WATCHLIST, parseSymbols } from './watchlist.js';

const key = (userId) => `stocks/${userId}`;

export async function getWatchlist(user) {
    const db = await getDb();
    const saved = await db.get(key(user.id));
    return Array.isArray(saved?.symbols) ? saved.symbols.slice(0, MAX_WATCHLIST) : [];
}

// Accepts a list or a string, cleans it the same way the page does, and
// stores it. Returns what was saved.
export async function saveWatchlist(user, input) {
    const symbols = Array.isArray(input) ? parseSymbols(input.join(',')) : parseSymbols(String(input ?? ''));
    const db = await getDb();
    await db.set(key(user.id), { symbols, updatedAt: new Date().toISOString() });
    return symbols;
}
