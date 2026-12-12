import { NextResponse } from 'next/server';
import { HttpError, requireUser, readJson, route } from 'lib/pilot/http';
import { getWatchlist, saveWatchlist } from 'lib/stocks-watchlist-store';
import { isStocksBetaUser } from 'lib/stocks-beta';

async function betaUser(request) {
    const user = await requireUser(request);
    if (!isStocksBetaUser(user)) throw new HttpError('השמירה בחשבון זמינה לבטא בלבד.', 403);
    return user;
}

export const dynamic = 'force-dynamic';

// GET the signed-in user's watchlist, PUT a replacement list.
export const GET = route(async (request) => {
    const user = await betaUser(request);
    return NextResponse.json({ symbols: await getWatchlist(user) });
});

export const PUT = route(async (request) => {
    const user = await betaUser(request);
    const body = await readJson(request);
    const symbols = await saveWatchlist(user, body?.symbols);
    return NextResponse.json({ symbols });
});
