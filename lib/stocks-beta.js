// The stock app is a closed beta: only the emails listed in STOCKS_BETA_EMAILS
// (comma-separated, set in the environment, never in the code) can keep a
// watchlist on their account or ask for explanations, which cost AI calls.
// Sign-up for the rest of the site is untouched.

import { normaliseEmail } from './pilot/auth.js';

export function betaEmails(env = process.env.STOCKS_BETA_EMAILS) {
    if (!env) return new Set();
    return new Set(
        env
            .split(',')
            .map((email) => normaliseEmail(email))
            .filter(Boolean)
    );
}

export function isStocksBetaUser(user, env) {
    if (!user?.email) return false;
    return betaEmails(env).has(normaliseEmail(user.email));
}
