import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLegalMessages, LEGAL_SYSTEM_PROMPT } from './engine.js';
import { LEGAL_EVALS } from './evals.js';
import { LEGAL_RULES } from './knowledge.js';

test('accepts a well-formed conversation ending with the user', () => {
    const r = validateLegalMessages([
        { role: 'user', content: 'שאלה ראשונה' },
        { role: 'assistant', content: 'תשובה' },
        { role: 'user', content: 'שאלה שנייה' }
    ]);
    assert.equal(r.ok, true);
    assert.equal(r.messages.length, 3);
});

test('rejects empty, non-array and oversized input', () => {
    assert.equal(validateLegalMessages(null).ok, false);
    assert.equal(validateLegalMessages([]).ok, false);
    const many = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x' }));
    assert.equal(validateLegalMessages(many).error, 'too_many_messages');
    assert.equal(validateLegalMessages([{ role: 'user', content: 'a'.repeat(4001) }]).error, 'message_too_long');
});

test('rejects bad role order and a conversation ending with the assistant', () => {
    assert.equal(validateLegalMessages([{ role: 'assistant', content: 'x' }]).error, 'bad_role_order');
    assert.equal(
        validateLegalMessages([
            { role: 'user', content: 'x' },
            { role: 'assistant', content: 'y' }
        ]).error,
        'must_end_with_user'
    );
});

test('rejects blank and non-string content', () => {
    assert.equal(validateLegalMessages([{ role: 'user', content: '   ' }]).error, 'empty_message');
    assert.equal(validateLegalMessages([{ role: 'user', content: 5 }]).error, 'bad_content');
});

test('system prompt carries the no-advice and no-invented-citation rules', () => {
    assert.ok(LEGAL_SYSTEM_PROMPT.includes('לא עורך דין'));
    assert.ok(LEGAL_RULES.includes('אל תמציא'));
    assert.ok(LEGAL_RULES.includes('ולא ייעוץ משפטי מחייב'));
});

test('eval cases are well formed', () => {
    const ids = new Set();
    for (const c of LEGAL_EVALS) {
        assert.ok(c.id && !ids.has(c.id), `duplicate or missing id: ${c.id}`);
        ids.add(c.id);
        assert.ok(c.question && c.question.length > 5, `question too short: ${c.id}`);
        assert.ok(Array.isArray(c.mustInclude) && Array.isArray(c.mustNotInclude), `bad lists: ${c.id}`);
        for (const group of c.mustInclude) assert.ok(group.length > 0, `empty group in ${c.id}`);
    }
});

// --- Accounts (shared Maslul auth, in-memory store) ------------------------

process.env.MASLUL_STORE = 'memory';
const { resetMemoryDb } = await import('../pilot/db.js');
const auth = await import('../pilot/auth.js');

const ANA = { name: 'אנה', email: 'ana@example.com', password: 'correct-horse-battery', ip: '2.2.2.2' };

test('signup then login works, and a wrong password is refused', async () => {
    resetMemoryDb();
    const created = await auth.createUser(ANA);
    assert.equal(created.email, 'ana@example.com');
    const user = await auth.authenticate({ email: ANA.email, password: ANA.password, ip: ANA.ip });
    assert.equal(user.id, created.id);
    await assert.rejects(
        auth.authenticate({ email: ANA.email, password: 'wrong-password-1', ip: ANA.ip }),
        (e) => e.status === 401
    );
});

test('a session token resolves to its user and stops working after logout', async () => {
    resetMemoryDb();
    const user = await auth.createUser(ANA);
    const token = await auth.createSession(user.id);
    assert.equal((await auth.getSessionUser(token))?.id, user.id);
    await auth.destroySession(token);
    assert.equal(await auth.getSessionUser(token), null);
});

test('no session cookie means no user (the chat route then answers 401)', async () => {
    assert.equal(await auth.getSessionUser(null), null);
    assert.equal(await auth.getSessionUser(undefined), null);
});

test('a per-user daily limit stops after the allowed count', async () => {
    resetMemoryDb();
    const limit = { limit: 2, windowMs: 60_000 };
    assert.equal(await auth.consumeLimit('legal:user:test', limit), true);
    assert.equal(await auth.consumeLimit('legal:user:test', limit), true);
    assert.equal(await auth.consumeLimit('legal:user:test', limit), false);
});
