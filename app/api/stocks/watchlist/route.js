import { NextResponse } from 'next/server';
import { requireUser, readJson, route } from 'lib/pilot/http';
import { getWatchlist, saveWatchlist } from 'lib/stocks-watchlist-store';

export const dynamic = 'force-dynamic';

// GET the signed-in user's watchlist, PUT a replacement list.
export const GET = route(async (request) => {
    const user = await requireUser(request);
    return NextResponse.json({ symbols: await getWatchlist(user) });
});

export const PUT = route(async (request) => {
    const user = await requireUser(request);
    const body = await readJson(request);
    const symbols = await saveWatchlist(user, body?.symbols);
    return NextResponse.json({ symbols });
});
