import { NextResponse } from 'next/server';
import { legalAccounts, LEGAL_SESSION_COOKIE } from '../../../../../lib/legal/accounts.js';
import { route } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// POST -> ends the legal session on the server and clears its cookie.
export const POST = route(async (request) => {
    await legalAccounts.destroySession(request.cookies.get(LEGAL_SESSION_COOKIE)?.value ?? null);
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ name: LEGAL_SESSION_COOKIE, value: '', path: '/', maxAge: 0 });
    return response;
});
