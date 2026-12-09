import { NextResponse } from 'next/server';
import { createSession, createUser, publicUser, sessionCookie } from '../../../../../lib/pilot/auth.js';
import { clientIp, readJson, route } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// POST { name, email, password } -> 201 { user } and a session cookie.
export const POST = route(async (request) => {
    const body = await readJson(request);
    const user = await createUser({
        name: body.name,
        email: body.email,
        password: body.password,
        ip: clientIp(request)
    });
    const response = NextResponse.json({ user: publicUser(user) }, { status: 201 });
    response.cookies.set(sessionCookie(await createSession(user.id)));
    return response;
});
