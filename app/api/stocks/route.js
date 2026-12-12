import { NextResponse } from 'next/server';
import { fetchHistory } from 'lib/prices';
import { parseSymbols, summariseQuote } from 'lib/watchlist';

export const dynamic = 'force-dynamic';

// GET /api/stocks?symbols=AAPL,MSFT
// Returns one row per symbol that could be read, and a list of the ones that
// could not, so a single bad ticker does not blank the whole watchlist.
export async function GET(request) {
    const symbols = parseSymbols(request.nextUrl.searchParams.get('symbols') ?? '');
    if (symbols.length === 0) {
        return NextResponse.json({ error: 'לא נבחרו מניות תקינות.' }, { status: 400 });
    }

    const results = await Promise.allSettled(symbols.map((symbol) => fetchHistory(symbol)));
    const quotes = [];
    const failures = [];
    results.forEach((result, index) => {
        if (result.status === 'fulfilled') quotes.push(summariseQuote(result.value));
        else failures.push({ symbol: symbols[index], error: result.reason?.message ?? 'שגיאה' });
    });

    return NextResponse.json({ quotes, failures, fetchedAt: new Date().toISOString() });
}
