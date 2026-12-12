// Turns a stock's price history into what a watchlist row shows: the latest
// price, the change against the previous close, the 52-week range and a short
// series for a sparkline. Pure functions, so they are tested without the network.

import { normaliseSymbol } from './yahoo.js';

export const MAX_WATCHLIST = 20;

// Reads a comma- or space-separated list of tickers, drops invalid and repeated
// ones, and caps the length so one request cannot fan out without limit.
export function parseSymbols(input) {
    if (typeof input !== 'string') return [];
    const seen = new Set();
    for (const part of input.split(/[\s,]+/)) {
        const symbol = normaliseSymbol(part);
        if (symbol) seen.add(symbol);
        if (seen.size >= MAX_WATCHLIST) break;
    }
    return [...seen];
}

// The change is measured against the previous close when Yahoo gives it, and
// otherwise against the close before the last candle.
export function summariseQuote(history) {
    const candles = history.candles ?? [];
    const last = candles[candles.length - 1];
    const price = Number.isFinite(history.price) ? history.price : last?.close ?? null;
    const base = Number.isFinite(history.previousClose)
        ? history.previousClose
        : candles.length > 1
          ? candles[candles.length - 2].close
          : null;
    const change = price != null && base ? price - base : null;
    const changePct = change != null && base ? (change / base) * 100 : null;

    return {
        symbol: history.symbol,
        currency: history.currency ?? null,
        exchange: history.exchange ?? null,
        asOf: last?.date ?? null,
        price,
        change,
        changePct,
        high52: history.fiftyTwoWeekHigh ?? null,
        low52: history.fiftyTwoWeekLow ?? null,
        sparkline: candles.slice(-30).map((candle) => candle.close),
        history: candles.map((candle) => ({ date: candle.date, close: candle.close }))
    };
}

// The change over the last `days` calendar days, measured from the first candle
// on or after that date to the last one. Returns nulls when the history does
// not reach back that far, rather than comparing against the wrong day.
export function rangeChange(candles, days) {
    const last = candles[candles.length - 1];
    if (!last) return { from: null, to: null, change: null, changePct: null };
    const cutoff = new Date(`${last.date}T00:00:00Z`);
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    const cutoffDate = cutoff.toISOString().slice(0, 10);
    const first = candles.find((candle) => candle.date >= cutoffDate);
    // A first candle more than a week after the cutoff means the history does not reach back far enough.
    const gapDays = first ? (new Date(`${first.date}T00:00:00Z`) - cutoff) / 86_400_000 : Infinity;
    if (!first || first.date === last.date || gapDays > 7) {
        return { from: null, to: null, change: null, changePct: null };
    }
    const change = last.close - first.close;
    return {
        from: first.date,
        to: last.date,
        change,
        changePct: first.close ? (change / first.close) * 100 : null
    };
}
