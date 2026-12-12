// Offline checks for the stock watchlist: ticker parsing and the quote summary.
import assert from 'node:assert/strict';
import test from 'node:test';

import { MAX_WATCHLIST, parseSymbols, rangeChange, summariseQuote } from './watchlist.js';

test('parseSymbols reads commas and spaces, uppercases, and drops junk and repeats', () => {
    assert.deepEqual(parseSymbols('aapl, msft  nvda'), ['AAPL', 'MSFT', 'NVDA']);
    assert.deepEqual(parseSymbols('AAPL,AAPL,teva.ta'), ['AAPL', 'TEVA.TA']);
    assert.deepEqual(parseSymbols('bad;ticker <script> AAPL'), ['AAPL']);
    assert.deepEqual(parseSymbols(undefined), []);
});

test('parseSymbols caps the list length', () => {
    const many = Array.from({ length: 40 }, (_, i) => `S${i}`).join(',');
    assert.equal(parseSymbols(many).length, MAX_WATCHLIST);
});

const candles = Array.from({ length: 40 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, close: 100 + i }));

test('summariseQuote measures the change against the previous close', () => {
    const q = summariseQuote({ symbol: 'AAPL', currency: 'USD', price: 150, previousClose: 100, fiftyTwoWeekHigh: 160, fiftyTwoWeekLow: 90, candles });
    assert.equal(q.price, 150);
    assert.equal(q.change, 50);
    assert.equal(q.changePct, 50);
    assert.equal(q.high52, 160);
    assert.equal(q.low52, 90);
    assert.equal(q.sparkline.length, 30);
    assert.equal(q.asOf, '2026-11-40');
});

test('summariseQuote falls back to the last two candles when no previous close is given', () => {
    const q = summariseQuote({ symbol: 'X', candles });
    assert.equal(q.price, 139);
    assert.equal(q.change, 1);
    assert.ok(Math.abs(q.changePct - (1 / 138) * 100) < 1e-9);
});

test('summariseQuote leaves the change empty when there is no base to compare with', () => {
    const q = summariseQuote({ symbol: 'X', price: 10, candles: [{ date: '2026-01-01', close: 10 }] });
    assert.equal(q.change, null);
    assert.equal(q.changePct, null);
});

test('rangeChange measures from the first day on or after the cutoff', () => {
    const daily = Array.from({ length: 120 }, (_, i) => {
        const d = new Date(Date.UTC(2026, 0, 1 + i));
        return { date: d.toISOString().slice(0, 10), close: 100 + i };
    });
    const r = rangeChange(daily, 30);
    assert.equal(r.to, daily[119].date);
    assert.equal(r.from, daily[119 - 30].date);
    assert.equal(r.change, 30);
});

test('rangeChange returns nulls when the history does not reach back far enough', () => {
    const short = [{ date: '2026-03-01', close: 10 }, { date: '2026-03-05', close: 12 }];
    const r = rangeChange(short, 365);
    assert.equal(r.change, null);
    assert.equal(r.changePct, null);
});
