import { NextResponse } from 'next/server';
import { getSessionUser, publicUser } from '../../../../../lib/pilot/auth.js';
import { route, sessionToken } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// GET -> { user } when signed in, otherwise { user: null }.
export const GET = route(async (request) => {
    const user = await getSessionUser(sessionToken(request));
    return NextResponse.json({ user: publicUser(user) });
});
