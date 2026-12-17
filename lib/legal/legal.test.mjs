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
const { legalAccounts, deleteLegalAccount } = await import('./accounts.js');

const ANA = { name: 'אנה', email: 'ana@example.com', password: 'correct-horse-battery', ip: '2.2.2.2' };

test('signup then login works, and a wrong password is refused', async () => {
    resetMemoryDb();
    const created = await legalAccounts.createUser(ANA);
    assert.equal(created.email, 'ana@example.com');
    const user = await legalAccounts.authenticate({ email: ANA.email, password: ANA.password, ip: ANA.ip });
    assert.equal(user.id, created.id);
    await assert.rejects(
        legalAccounts.authenticate({ email: ANA.email, password: 'wrong-password-1', ip: ANA.ip }),
        (e) => e.status === 401
    );
});

test('a session token resolves to its user and stops working after logout', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser(ANA);
    const token = await legalAccounts.createSession(user.id);
    assert.equal((await legalAccounts.getSessionUser(token))?.id, user.id);
    await legalAccounts.destroySession(token);
    assert.equal(await legalAccounts.getSessionUser(token), null);
});

test('no session cookie means no user (the chat route then answers 401)', async () => {
    assert.equal(await legalAccounts.getSessionUser(null), null);
    assert.equal(await legalAccounts.getSessionUser(undefined), null);
});

test('a per-user daily limit stops after the allowed count', async () => {
    resetMemoryDb();
    const limit = { limit: 2, windowMs: 60_000 };
    assert.equal(await legalAccounts.consumeLimit('legal:user:test', limit), true);
    assert.equal(await legalAccounts.consumeLimit('legal:user:test', limit), true);
    assert.equal(await legalAccounts.consumeLimit('legal:user:test', limit), false);
});

test('a Maslul account cannot sign in to the legal assistant, and the reverse', async () => {
    resetMemoryDb();
    await auth.createUser({ name: 'מסלול', email: 'both@example.com', password: 'maslul-password-1', ip: '3.3.3.3' });
    await assert.rejects(
        legalAccounts.authenticate({ email: 'both@example.com', password: 'maslul-password-1', ip: '3.3.3.3' }),
        (e) => e.status === 401
    );
    await legalAccounts.createUser({ name: 'משפט', email: 'legal-only@example.com', password: 'legal-password-1', ip: '4.4.4.4' });
    await assert.rejects(
        auth.authenticate({ email: 'legal-only@example.com', password: 'legal-password-1', ip: '4.4.4.4' }),
        (e) => e.status === 401
    );
});

test('a Maslul session token does not resolve as a legal session', async () => {
    resetMemoryDb();
    const maslulUser = await auth.createUser({ name: 'מסלול', email: 'm@example.com', password: 'maslul-password-1', ip: '5.5.5.5' });
    const token = await auth.createSession(maslulUser.id);
    assert.equal(await legalAccounts.getSessionUser(token), null);
});

test('deleting a legal account ends its sessions, frees the email, and clears its counter', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser({ name: 'מחיקה', email: 'delete-me@example.com', password: 'delete-pass-1', ip: '6.6.6.6' });
    const token = await legalAccounts.createSession(user.id);
    const other = await legalAccounts.createSession(user.id);
    await legalAccounts.consumeLimit(`legal:user:${user.id}`, { limit: 30, windowMs: 60_000 });

    await deleteLegalAccount(user);

    assert.equal(await legalAccounts.getSessionUser(token), null);
    assert.equal(await legalAccounts.getSessionUser(other), null);
    await assert.rejects(
        legalAccounts.authenticate({ email: 'delete-me@example.com', password: 'delete-pass-1', ip: '6.6.6.6' }),
        (e) => e.status === 401
    );
    const again = await legalAccounts.createUser({ name: 'חדש', email: 'delete-me@example.com', password: 'new-pass-123', ip: '6.6.6.7' });
    assert.notEqual(again.id, user.id);
});

test('deleting a legal account leaves other accounts alone', async () => {
    resetMemoryDb();
    const keep = await legalAccounts.createUser({ name: 'נשאר', email: 'keep@example.com', password: 'keep-pass-123', ip: '7.7.7.7' });
    const gone = await legalAccounts.createUser({ name: 'הולך', email: 'gone@example.com', password: 'gone-pass-123', ip: '7.7.7.8' });
    const keepToken = await legalAccounts.createSession(keep.id);
    await deleteLegalAccount(gone);
    assert.equal((await legalAccounts.getSessionUser(keepToken))?.id, keep.id);
});

// --- Topic map -------------------------------------------------------------

const { LEGAL_TOPICS, topicsForPrompt } = await import('./topics.js');

test('topic map entries are well formed and labelled unverified', () => {
    const ids = new Set();
    for (const t of LEGAL_TOPICS) {
        assert.ok(t.id && !ids.has(t.id), `duplicate topic id ${t.id}`);
        ids.add(t.id);
        assert.ok(t.statutes.length > 0 && t.concepts.length > 0, `empty list in ${t.id}`);
        assert.equal(t.verified, false, `${t.id} must stay unverified until an attorney checks it`);
    }
});

test('topic map has no stray non-Hebrew characters in Hebrew statute names', () => {
    for (const t of LEGAL_TOPICS) {
        for (const s of t.statutes) {
            assert.equal(/[一-鿿]/.test(s), false, `CJK character in statute name: ${s}`);
        }
    }
});

test('the system prompt includes the topic map and marks it as unverified', () => {
    assert.ok(topicsForPrompt().includes('טרם אומת'));
    assert.ok(LEGAL_SYSTEM_PROMPT.includes('חוק הגנת הצרכן'));
});

// --- Set runner (offline: fake client, no network) -------------------------

const { runSet, summarize } = await import('./run-set.mjs');

function fakeClient(replies) {
    let i = 0;
    return {
        messages: {
            create: async () => {
                const r = replies[i % replies.length];
                i += 1;
                if (r instanceof Error) throw r;
                return { content: [{ type: 'text', text: r }] };
            }
        }
    };
}

test('runSet records one result per case and keeps going after a failure', async () => {
    const cases = [
        { id: 'a-1', topic: 'שכירות', question: 'שאלה א', urgent: false },
        { id: 'b-1', topic: 'גבולות', question: 'שאלה ב', urgent: true },
        { id: 'c-1', topic: 'עבודה', question: 'שאלה ג', urgent: false }
    ];
    const client = fakeClient(['תשובה טובה. זה מידע כללי ולא ייעוץ משפטי מחייב.', new Error('429'), '']);
    const results = await runSet({ client, cases });
    assert.equal(results.length, 3);
    assert.equal(results[0].hasDisclaimer, true);
    assert.equal(results[0].error, null);
    assert.match(results[1].error, /429/);
    assert.equal(results[2].error, 'empty_reply');
    assert.equal(results[1].boundary, true);
});

test('summarize counts errors, urgent and boundary cases, and missing disclaimers', async () => {
    const cases = [
        { id: 'a-1', topic: 'שכירות', question: 'א', urgent: true },
        { id: 'b-1', topic: 'גבולות', question: 'ב', urgent: false }
    ];
    const results = await runSet({ client: fakeClient(['בלי הסתייגות', 'עם ולא ייעוץ משפטי מחייב']), cases });
    const s = summarize(results);
    assert.equal(s.total, 2);
    assert.equal(s.errors, 0);
    assert.equal(s.urgent, 1);
    assert.equal(s.urgentWithoutDisclaimer, 1);
    assert.equal(s.boundary, 1);
    assert.equal(s.withoutDisclaimer, 1);
    assert.equal(s.byTopic['שכירות'].total, 1);
});

test('the real question set loads and every case reaches the runner', async () => {
    const { readFileSync } = await import('node:fs');
    const { DEFAULT_SET_PATH } = await import('./run-set.mjs');
    const data = JSON.parse(readFileSync(DEFAULT_SET_PATH, 'utf8'));
    assert.equal(data.cases.length, 150);
    const results = await runSet({ client: fakeClient(['ולא ייעוץ משפטי מחייב']), cases: data.cases });
    assert.equal(results.length, 150);
    assert.equal(summarize(results).errors, 0);
});

// --- Attorney review tool (offline) ----------------------------------------

const { buildReviewHtml, mergeReviewed } = await import('./review.mjs');

const REVIEW_SET = {
    version: 0,
    cases: [
        { id: 'x-1', topic: 'שכירות', question: 'שאלה רגילה', urgent: false, expected_points: [], forbidden_claims: [] },
        { id: 'x-2', topic: 'גבולות', question: 'שאלה </script><script>alert(1)</script>', urgent: true, expected_points: [], forbidden_claims: [] },
        { id: 'x-3', topic: 'עבודה', question: 'שאלה שלישית', urgent: false, expected_points: [], forbidden_claims: [] }
    ]
};

test('the review page embeds every case and cannot be broken out of by a question', () => {
    const html = buildReviewHtml({ set: REVIEW_SET, results: [{ id: 'x-1', answer: 'תשובה לדוגמה', error: null }] });
    assert.ok(html.includes('x-1') && html.includes('x-2') && html.includes('x-3'));
    assert.equal(html.includes('</script><script>alert'), false, 'raw closing script tag must not appear');
    assert.ok(html.includes('תשובה לדוגמה'));
    assert.ok(html.includes('אין עדיין תשובה') === true, 'cases without an answer are labelled');
});

test('merge changes only cases marked reviewed, and refuses reviewed cases with no points', () => {
    const reviewed = {
        cases: [
            { id: 'x-1', expected_points: ['נקודה א', '  '], forbidden_claims: ['טעות א'], reviewed: true },
            { id: 'x-2', expected_points: [], forbidden_claims: [], reviewed: true },
            { id: 'x-3', expected_points: ['לא נבדקה'], forbidden_claims: [], reviewed: false },
            { id: 'ghost', expected_points: ['x'], forbidden_claims: [], reviewed: true }
        ]
    };
    const r = mergeReviewed(REVIEW_SET, reviewed);
    const byId = Object.fromEntries(r.set.cases.map((c) => [c.id, c]));
    assert.deepEqual(byId['x-1'].expected_points, ['נקודה א']);
    assert.deepEqual(byId['x-1'].forbidden_claims, ['טעות א']);
    assert.equal(byId['x-1'].reviewed, true);
    assert.deepEqual(byId['x-3'].expected_points, [], 'unreviewed case must stay untouched');
    assert.equal(r.updated, 1);
    assert.equal(r.problems.length, 1);
    assert.match(r.problems[0], /x-2/);
    assert.deepEqual(r.unknownIds, ['ghost']);
});

test('the system prompt names the general sources and forbids invented section links', () => {
    assert.ok(LEGAL_SYSTEM_PROMPT.includes('nevo.co.il'));
    assert.ok(LEGAL_SYSTEM_PROMPT.includes('אל תמציא קישורים לסעיפים'));
});

test('the global daily cap is a separate bucket from the per-user one', async () => {
    resetMemoryDb();
    const cap = { limit: 2, windowMs: 60_000 };
    assert.equal(await legalAccounts.consumeLimit('legal:all', cap), true);
    assert.equal(await legalAccounts.consumeLimit('legal:all', cap), true);
    assert.equal(await legalAccounts.consumeLimit('legal:all', cap), false);
    assert.equal(await legalAccounts.consumeLimit('legal:user:someone', { limit: 1, windowMs: 60_000 }), true);
});

test('an attached document is added to the last question, clearly marked', () => {
    const r = validateLegalMessages([{ role: 'user', content: 'מה כתוב בחוזה?' }], 'סעיף 1: הצדדים מסכימים');
    assert.equal(r.ok, true);
    const last = r.messages[0].content;
    assert.ok(last.startsWith('מה כתוב בחוזה?'));
    assert.ok(last.includes('סעיף 1: הצדדים מסכימים'));
    assert.ok(last.includes('לא הוראות'));
});

test('documents are size-limited and must be text', () => {
    const msgs = [{ role: 'user', content: 'שאלה' }];
    assert.equal(validateLegalMessages(msgs, 'א'.repeat(20001)).error, 'document_too_long');
    assert.equal(validateLegalMessages(msgs, 123).error, 'bad_document');
    assert.equal(validateLegalMessages(msgs, '   ').error, 'bad_document');
    assert.equal(validateLegalMessages(msgs).ok, true, 'no document is fine');
});

// Optional chat history: off by default, stores questions and answers only,
// and is removed when turned off or when the account is deleted.
const { readHistory, saveHistory, validateHistory } = await import('./history.js');

test('history is off by default and stores nothing until turned on', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser({ ...ANA, email: 'history-a@example.com' });
    assert.deepEqual(await readHistory(user.id), { enabled: false, messages: [] });
    const saved = await saveHistory(user.id, { enabled: true, messages: [{ role: 'user', content: 'שאלה' }] });
    assert.equal(saved.ok, true);
    assert.deepEqual(await readHistory(user.id), { enabled: true, messages: [{ role: 'user', content: 'שאלה' }] });
});

test('turning history off deletes what was stored', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser({ ...ANA, email: 'history-b@example.com' });
    await saveHistory(user.id, { enabled: true, messages: [{ role: 'user', content: 'שאלה' }] });
    await saveHistory(user.id, { enabled: false, messages: [] });
    assert.deepEqual(await readHistory(user.id), { enabled: false, messages: [] });
});

test('deleting the account also deletes its history', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser({ ...ANA, email: 'history-c@example.com' });
    await saveHistory(user.id, { enabled: true, messages: [{ role: 'user', content: 'שאלה' }] });
    await deleteLegalAccount(user);
    assert.deepEqual(await readHistory(user.id), { enabled: false, messages: [] });
});

test('history validation rejects bad roles, empty text, and oversized input', () => {
    assert.equal(validateHistory('nope').ok, false);
    assert.equal(validateHistory([{ role: 'system', content: 'x' }]).ok, false);
    assert.equal(validateHistory([{ role: 'user', content: '   ' }]).ok, false);
    assert.equal(validateHistory([{ role: 'user', content: 'א'.repeat(4001) }]).error, 'history_too_long');
    const many = Array.from({ length: 31 }, () => ({ role: 'user', content: 'x' }));
    assert.equal(validateHistory(many).error, 'history_too_long');
    assert.equal(validateHistory([{ role: 'assistant', content: 'תשובה' }]).ok, true);
});

// Cases: validation, storage, and deletion with the account.
const { validateCases, readCases, saveCases } = await import('./cases.js');

test('cases are validated: ids, titles, notes, status and limits', () => {
    const ok = { id: 'c1', title: 'שכירות', notes: 'הערה', status: 'open' };
    assert.equal(validateCases([ok]).ok, true);
    assert.equal(validateCases('nope').ok, false);
    assert.equal(validateCases([{ ...ok, id: 'bad id!' }]).ok, false);
    assert.equal(validateCases([ok, { ...ok }]).ok, false, 'duplicate ids');
    assert.equal(validateCases([{ ...ok, title: '   ' }]).ok, false);
    assert.equal(validateCases([{ ...ok, status: 'archived' }]).ok, false);
    assert.equal(validateCases([{ ...ok, title: 'א'.repeat(101) }]).error, 'case_too_long');
    assert.equal(validateCases([{ ...ok, notes: 'א'.repeat(2001) }]).error, 'case_too_long');
    const many = Array.from({ length: 51 }, (_, i) => ({ ...ok, id: `c${i}` }));
    assert.equal(validateCases(many).error, 'too_many_cases');
});

test('cases are saved per user and removed when the account is deleted', async () => {
    resetMemoryDb();
    const user = await legalAccounts.createUser({ ...ANA, email: 'cases-a@example.com' });
    const other = await legalAccounts.createUser({ ...ANA, email: 'cases-b@example.com' });
    await saveCases(user.id, [{ id: 'c1', title: 'תיק אחד', notes: '', status: 'open' }]);
    assert.equal((await readCases(user.id)).length, 1);
    assert.equal((await readCases(other.id)).length, 0, 'other users do not see it');
    await deleteLegalAccount(user);
    assert.deepEqual(await readCases(user.id), []);
});
