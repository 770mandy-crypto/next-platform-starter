// Accounts for the legal assistant. Same account code as Maslul, but a separate
// store: its own key prefix in the shared database and its own session cookie.
// A Maslul login does not sign you in here, and the reverse.

import { createAccounts, sha256 } from '../pilot/auth.js';
import { getDb } from '../pilot/db.js';
import { deleteHistory } from './history.js';
import { deleteCases } from './cases.js';

export const LEGAL_SESSION_COOKIE = 'legal_session';

export const legalAccounts = createAccounts({
    getDb,
    cookieName: LEGAL_SESSION_COOKIE,
    keyPrefix: 'legal/'
});

// The signed-in legal user for this request, or null.
export async function legalUserFromRequest(request) {
    return legalAccounts.getSessionUser(request.cookies.get(LEGAL_SESSION_COOKIE)?.value ?? null);
}

// Deletes a legal account completely: the account, its email claim, every
// session, its daily question counter and its saved history and cases (see app/api/legal/route.js).
export async function deleteLegalAccount(user) {
    await legalAccounts.deleteAccount({ userId: user.id, email: user.email });
    const db = await getDb();
    await db.delete(`legal/ratelimit/${sha256(`legal:user:${user.id}`)}`);
    await deleteHistory(user.id);
    await deleteCases(user.id);
}
