import { NextResponse } from 'next/server';
import { destroySession, SESSION_COOKIE } from '../../../../../lib/pilot/auth.js';
import { route, sessionToken } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// POST -> ends the session on the server and clears the cookie.
export const POST = route(async (request) => {
    await destroySession(sessionToken(request));
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ name: SESSION_COOKIE, value: '', path: '/', maxAge: 0 });
    return response;
});
