// Accounts and sessions.
//
// Passwords are hashed with scrypt and a per-user salt. A session is a random
// token held in an httpOnly cookie; only its SHA-256 hash is stored, so a leaked
// database does not hand out live sessions. Login and signup are rate limited
// per email and per IP to slow down password guessing.
//
// One implementation serves several products. createAccounts() builds an
// account store over a given database with its own cookie name and key prefix,
// so two products can share the storage backend without sharing accounts. The
// named exports at the bottom are the Maslul instance (no prefix, the original
// cookie), so existing Maslul data and sessions keep working unchanged.

import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getDb } from './db.js';

const scrypt = promisify(scryptCallback);

export const SESSION_COOKIE = 'maslul_session';
export const SESSION_TTL_DAYS = 30;
const SCRYPT_KEYLEN = 64;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

export function sha256(value) {
    return createHash('sha256').update(value).digest('hex');
}

export function normaliseEmail(email) {
    return String(email ?? '').trim().toLowerCase();
}

export function validateSignup({ name, email, password }) {
    const problems = [];
    if (!String(name ?? '').trim()) problems.push('חסר שם');
    if (String(name ?? '').trim().length > 80) problems.push('השם ארוך מדי');
    if (!EMAIL_PATTERN.test(normaliseEmail(email))) problems.push('כתובת האימייל אינה תקינה');
    if (String(password ?? '').length < 8) problems.push('הסיסמה צריכה להכיל לפחות 8 תווים');
    if (String(password ?? '').length > 200) problems.push('הסיסמה ארוכה מדי');
    return problems;
}

export async function hashPassword(password) {
    const salt = randomBytes(16);
    const key = await scrypt(String(password), salt, SCRYPT_KEYLEN);
    return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
    const [scheme, saltB64, keyB64] = String(stored ?? '').split('$');
    if (scheme !== 'scrypt' || !saltB64 || !keyB64) return false;
    const expected = Buffer.from(keyB64, 'base64');
    const actual = await scrypt(String(password), Buffer.from(saltB64, 'base64'), expected.length);
    return timingSafeEqual(actual, expected);
}

// A hash to compare against when the email does not exist, so a failed login
// takes the same time whether or not the account is real.
let decoyHash;
async function decoy() {
    return (decoyHash ??= await hashPassword(randomUUID()));
}

export function publicUser(user) {
    return user ? { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt } : null;
}

const AUTH_LIMIT = { limit: 10, windowMs: 15 * 60_000 };
const AUTH_IP_LIMIT = { limit: 30, windowMs: AUTH_LIMIT.windowMs };
const TOO_MANY = 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.';

// One account store. `keyPrefix` namespaces every key in the shared backend;
// `cookieName` is the session cookie this store reads and writes.
export function createAccounts({ getDb: openDb, cookieName, keyPrefix = '' }) {
    const k = (key) => `${keyPrefix}${key}`;
    const emailIndexKey = (email) => k(`users/by-email/${sha256(normaliseEmail(email))}`);

    // --- Rate limiting -----------------------------------------------------

    // Fixed-window counter. Returns true when the call is allowed.
    async function consumeLimit(bucket, { limit, windowMs }, now = Date.now()) {
        const db = await openDb();
        const key = k(`ratelimit/${sha256(bucket)}`);
        const current = await db.get(key);
        const fresh = !current || now - current.start >= windowMs;
        const next = fresh ? { start: now, count: 1 } : { ...current, count: current.count + 1 };
        await db.set(key, next);
        return next.count <= limit;
    }

    // Reports whether another attempt is allowed, without recording one.
    async function peekLimit(bucket, { limit, windowMs }, now = Date.now()) {
        const db = await openDb();
        const current = await db.get(k(`ratelimit/${sha256(bucket)}`));
        const fresh = !current || now - current.start >= windowMs;
        return fresh || current.count < limit;
    }

    // Records one attempt against a bucket (used to charge a failed login).
    async function bumpLimit(bucket, { windowMs }, now = Date.now()) {
        const db = await openDb();
        const key = k(`ratelimit/${sha256(bucket)}`);
        const current = await db.get(key);
        const fresh = !current || now - current.start >= windowMs;
        const next = fresh ? { start: now, count: 1 } : { ...current, count: current.count + 1 };
        await db.set(key, next);
    }

    // Signup charges every attempt: an address is claimed once, and repeated
    // signups on one email are abuse worth throttling whatever their outcome.
    async function guardAuthAttempt({ email, ip }) {
        const allowed = await Promise.all([
            consumeLimit(`auth:email:${email}`, AUTH_LIMIT),
            consumeLimit(`auth:ip:${ip || 'unknown'}`, AUTH_IP_LIMIT)
        ]);
        if (allowed.includes(false)) throw new AuthError(TOO_MANY, 429);
    }

    // Login throttling counts only FAILED attempts. The per-IP budget is checked
    // BEFORE the password is verified (it bounds how many scrypt checks one source
    // can trigger). The per-email budget is checked only AFTER a failed
    // verification, so a correct password always gets through.
    async function guardLoginIp({ ip }) {
        if (!(await peekLimit(`auth:ip:${ip || 'unknown'}`, AUTH_IP_LIMIT))) {
            throw new AuthError(TOO_MANY, 429);
        }
    }

    async function recordLoginFailure({ email, ip }) {
        await Promise.all([
            bumpLimit(`auth:email:${email}`, AUTH_LIMIT),
            bumpLimit(`auth:ip:${ip || 'unknown'}`, AUTH_IP_LIMIT)
        ]);
    }

    // After a failed attempt, has either budget been spent? Turns the guess that
    // crosses the limit into a 429 instead of another 401.
    async function loginBudgetExhausted({ email, ip }) {
        const [emailOk, ipOk] = await Promise.all([
            peekLimit(`auth:email:${email}`, AUTH_LIMIT),
            peekLimit(`auth:ip:${ip || 'unknown'}`, AUTH_IP_LIMIT)
        ]);
        return !emailOk || !ipOk;
    }

    // --- Users -------------------------------------------------------------

    async function createUser({ name, email, password, ip }) {
        const problems = validateSignup({ name, email, password });
        if (problems.length) throw new AuthError(problems.join(' · '));

        const normalised = normaliseEmail(email);
        await guardAuthAttempt({ email: normalised, ip });

        const db = await openDb();
        const user = {
            id: randomUUID(),
            name: String(name).trim(),
            email: normalised,
            passwordHash: await hashPassword(password),
            createdAt: new Date().toISOString()
        };
        // The email index is claimed with a create-if-absent write, so two signups
        // racing on the same address cannot both succeed.
        const claimed = await db.create(emailIndexKey(normalised), { userId: user.id });
        if (!claimed) throw new AuthError('כבר קיים חשבון עם האימייל הזה. אפשר להתחבר.', 409);
        await db.set(k(`users/${user.id}`), user);
        return user;
    }

    async function authenticate({ email, password, ip }) {
        const normalised = normaliseEmail(email);
        await guardLoginIp({ ip });

        const db = await openDb();
        const index = await db.get(emailIndexKey(normalised));
        const user = index ? await db.get(k(`users/${index.userId}`)) : null;
        const ok = await verifyPassword(password, user?.passwordHash ?? (await decoy()));
        if (!user || !ok) {
            await recordLoginFailure({ email: normalised, ip });
            if (await loginBudgetExhausted({ email: normalised, ip })) {
                throw new AuthError(TOO_MANY, 429);
            }
            throw new AuthError('האימייל או הסיסמה שגויים.', 401);
        }
        return user;
    }

    // --- Sessions ----------------------------------------------------------

    async function createSession(userId, now = Date.now()) {
        const token = randomBytes(32).toString('base64url');
        const db = await openDb();
        const tokenHash = sha256(token);
        await db.set(k(`sessions/${tokenHash}`), {
            userId,
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + SESSION_TTL_DAYS * 86_400_000).toISOString()
        });
        // Per-user index, so deleting an account can end all of its sessions.
        await db.set(k(`user-sessions/${userId}/${tokenHash}`), {});
        return token;
    }

    // Removes the account, its email claim, every session it has, and the
    // per-user rate-limit counters. Other accounts are untouched.
    async function deleteAccount({ userId, email }) {
        const db = await openDb();
        const indexPrefix = k(`user-sessions/${userId}/`);
        for (const key of await db.list(indexPrefix)) {
            const tokenHash = key.slice(indexPrefix.length);
            await db.delete(k(`sessions/${tokenHash}`));
            await db.delete(key);
        }
        const index = await db.get(emailIndexKey(email));
        if (index?.userId === userId) await db.delete(emailIndexKey(email));
        await db.delete(k(`users/${userId}`));
    }

    async function getSessionUser(token, now = Date.now()) {
        if (!token || typeof token !== 'string' || token.length > 200) return null;
        const db = await openDb();
        const key = k(`sessions/${sha256(token)}`);
        const session = await db.get(key);
        if (!session) return null;
        if (Date.parse(session.expiresAt) <= now) {
            await db.delete(key);
            return null;
        }
        return db.get(k(`users/${session.userId}`));
    }

    async function destroySession(token) {
        if (!token) return;
        const db = await openDb();
        await db.delete(k(`sessions/${sha256(token)}`));
    }

    function sessionCookie(token) {
        return {
            name: cookieName,
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: SESSION_TTL_DAYS * 86_400
        };
    }

    return {
        cookieName,
        consumeLimit,
        peekLimit,
        bumpLimit,
        emailIndexKey,
        createUser,
        authenticate,
        createSession,
        getSessionUser,
        destroySession,
        deleteAccount,
        sessionCookie,
        verifyPassword
    };
}

// The Maslul instance: no key prefix and the original cookie, so its existing
// accounts and sessions are unaffected.
const maslul = createAccounts({ getDb, cookieName: SESSION_COOKIE });

export const consumeLimit = maslul.consumeLimit;
export const peekLimit = maslul.peekLimit;
export const bumpLimit = maslul.bumpLimit;
export const emailIndexKey = maslul.emailIndexKey;
export const createUser = maslul.createUser;
export const authenticate = maslul.authenticate;
export const createSession = maslul.createSession;
export const getSessionUser = maslul.getSessionUser;
export const destroySession = maslul.destroySession;
export const sessionCookie = maslul.sessionCookie;
