import { NextResponse } from 'next/server';
import { deleteLegalAccount, legalAccounts, legalUserFromRequest, LEGAL_SESSION_COOKIE } from '../../../../../lib/legal/accounts.js';
import { readJson, route } from '../../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// Re-entering the password is required, so an unattended open session cannot
// delete the account. Attempts are limited as well.
const DELETE_LIMIT = { limit: 5, windowMs: 15 * 60_000 };

// POST { password } -> { ok: true } and clears the legal session cookie.
export const POST = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }

    if (!(await legalAccounts.consumeLimit(`legal:delete:${user.id}`, DELETE_LIMIT))) {
        return NextResponse.json({ error: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.' }, { status: 429 });
    }

    const body = await readJson(request);
    const ok = await legalAccounts.verifyPassword(String(body?.password ?? ''), user.passwordHash);
    if (!ok) {
        return NextResponse.json({ error: 'הסיסמה שגויה.' }, { status: 401 });
    }

    await deleteLegalAccount(user);
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ name: LEGAL_SESSION_COOKIE, value: '', path: '/', maxAge: 0 });
    return response;
});
