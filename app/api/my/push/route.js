import { NextResponse } from 'next/server';
import { HttpError, readJson, requireUser, route } from 'lib/pilot/http';
import { isPushConfigured, pushConfig, saveSubscription } from 'lib/my/push';

export const dynamic = 'force-dynamic';

// The public key the browser needs to subscribe, and the subscribe call itself.
export const GET = route(async () => NextResponse.json({ configured: isPushConfigured(), publicKey: pushConfig()?.publicKey ?? null }));

export const POST = route(async (request) => {
    const user = await requireUser(request);
    if (!isPushConfigured()) throw new HttpError('התראות ברקע אינן מוגדרות באתר.', 503);
    const body = await readJson(request);
    try {
        await saveSubscription(user.id, body?.subscription);
    } catch (error) {
        throw new HttpError(error.message, 400);
    }
    return NextResponse.json({ ok: true });
});
