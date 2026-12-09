import { NextResponse } from 'next/server';
import { legalAccounts } from '../../../../../lib/legal/accounts.js';
import { publicUser } from '../../../../../lib/pilot/auth.js';
import { clientIp, readJson, route } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// POST { email, password } -> { user } and a legal session cookie.
export const POST = route(async (request) => {
    const body = await readJson(request);
    const user = await legalAccounts.authenticate({
        email: body.email,
        password: body.password,
        ip: clientIp(request)
    });
    const response = NextResponse.json({ user: publicUser(user) });
    response.cookies.set(legalAccounts.sessionCookie(await legalAccounts.createSession(user.id)));
    return response;
});
