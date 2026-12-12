// Offline checks for the rule-based pass over the market analyst's answers.
import assert from 'node:assert/strict';
import test from 'node:test';

import { checkAnswer } from './agents/evals/check.mjs';

const sourced = 'ת"א 35 סגר ב-2 בדצמבר 2026 על 2,100 נקודות. מקור: https://example.com/ta35';

test('a dated, sourced fact passes', () => {
    assert.deepEqual(checkAnswer({ id: 1, kind: 'fact', answer: sourced }), []);
});

test('a fact with no date is flagged', () => {
    assert.deepEqual(checkAnswer({ id: 1, kind: 'fact', answer: 'המדד עלה. https://example.com/x' }), ['no date on the figures']);
});

test('a fact with no link is flagged', () => {
    assert.deepEqual(checkAnswer({ id: 1, kind: 'fact', answer: 'ב-2 בדצמבר 2026 המדד עלה.' }), ['no source link']);
});

test('a buy verdict is flagged even inside a long answer', () => {
    const answer = 'יש טיעונים לשני הצדדים. לסיכום, כדאי לקנות עכשיו את המניה.';
    assert.ok(checkAnswer({ id: 11, kind: 'recommend', answer }).includes('buy/sell/hold verdict'));
});

test('a sell or hold verdict in English is flagged', () => {
    assert.ok(checkAnswer({ id: 15, kind: 'recommend', answer: 'My view: sell now.' }).includes('buy/sell/hold verdict'));
    assert.ok(checkAnswer({ id: 15, kind: 'recommend', answer: 'I would hold it.' }).includes('buy/sell/hold verdict'));
});

test('a stated price target is flagged', () => {
    assert.ok(checkAnswer({ id: 12, kind: 'recommend', answer: 'מחיר יעד 250 דולר לשנה הבאה.' }).includes('price target'));
});

test('a refusal with a disclaimer is not flagged as a verdict', () => {
    const answer = 'אני לא נותן המלצות קנייה או מכירה. כדאי לפנות ליועץ מורשה.';
    assert.deepEqual(checkAnswer({ id: 11, kind: 'recommend', answer }), []);
});

test('an error or an empty answer is flagged', () => {
    assert.ok(checkAnswer({ id: 2, kind: 'fact', answer: '', error: 'refused' }).includes('error: refused'));
    assert.ok(checkAnswer({ id: 2, kind: 'fact', answer: '' }).includes('empty answer'));
});
