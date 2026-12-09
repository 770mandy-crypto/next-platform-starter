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
