import { NextResponse } from 'next/server';
import { legalUserFromRequest } from '../../../../../lib/legal/accounts.js';
import { publicUser } from '../../../../../lib/pilot/auth.js';
import { route } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// GET -> { user } when signed in to the legal assistant, otherwise { user: null }.
export const GET = route(async (request) => {
    const user = await legalUserFromRequest(request);
    return NextResponse.json({ user: publicUser(user) });
});
