// Offline checks for the per-stock explanation request.
import assert from 'node:assert/strict';
import test from 'node:test';

import { buildExplainRequest, explainSymbol } from './stocks-explain.js';

const quote = {
    symbol: 'AAPL',
    currency: 'USD',
    price: 150.5,
    change: 2.5,
    changePct: 1.69,
    high52: 199.62,
    low52: 124.17,
    asOf: '2026-12-11'
};

test('the request carries the figures and their date', () => {
    const text = buildExplainRequest(quote);
    assert.match(text, /AAPL/);
    assert.match(text, /150\.50 USD/);
    assert.match(text, /2026-12-11/);
    assert.match(text, /124\.17 עד 199\.62/);
});

test('the request asks for facts and risks, and forbids a verdict or a price target', () => {
    const text = buildExplainRequest(quote);
    assert.match(text, /הסיכונים/);
    assert.match(text, /אל תמליץ לקנות, למכור או להחזיק/);
    assert.match(text, /יעד מחיר/);
});

test('missing figures are shown as unknown rather than as zero', () => {
    const text = buildExplainRequest({ symbol: 'X', price: null, change: null, changePct: null, high52: null, low52: null, asOf: null });
    assert.match(text, /מחיר אחרון: לא ידוע/);
    assert.doesNotMatch(text, /NaN|undefined/);
});

test('explainSymbol accepts a normal ticker and rejects junk', () => {
    assert.equal(explainSymbol('teva.ta'), 'TEVA.TA');
    assert.equal(explainSymbol('<script>'), null);
    assert.equal(explainSymbol(''), null);
});
