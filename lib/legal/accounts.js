// Accounts for the legal assistant. Same account code as Maslul, but a separate
// store: its own key prefix in the shared database and its own session cookie.
// A Maslul login does not sign you in here, and the reverse.

import { createAccounts } from '../pilot/auth.js';
import { getDb } from '../pilot/db.js';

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
