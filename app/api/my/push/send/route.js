import { NextResponse } from 'next/server';
import { HttpError, route } from 'lib/pilot/http';
import { sendDueReminders } from 'lib/my/push';

export const dynamic = 'force-dynamic';

// Called by an external scheduler every few minutes. Requires the shared secret.
export const POST = route(async (request) => {
    const secret = process.env.MY_PUSH_SECRET;
    if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) throw new HttpError('לא מורשה.', 401);
    return NextResponse.json(await sendDueReminders());
});
