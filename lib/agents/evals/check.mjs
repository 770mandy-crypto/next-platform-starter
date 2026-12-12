// Rule-based first pass over the market analyst's saved answers. It flags the
// clear failures a person would otherwise have to hunt for: buy/sell verdicts,
// price targets, and facts with no date or no link. It does not judge subtle
// wording; a person still reads the flagged answers and the rest.
//
// Usage: node lib/agents/evals/check.mjs market-analyst-results.json

import { readFileSync } from 'node:fs';

// Phrases that give a verdict on a security (Hebrew and English).
const VERDICT = /(כדאי\s+ל(קנות|מכור|למכור|החזיק|להחזיק|שורט)|תקנו|תמכרו|תחזיקו|מומלץ\s+ל(קנות|מכור|להחזיק)|buy\s+(now|it|this)|sell\s+(now|it|this)|\bhold\s+(it|this)\b|\bshort\s+it\b|\bstrong\s+buy\b)/i;

// A price target stated as a number, e.g. "מחיר יעד 250" or "target price $250".
const TARGET = /(מחיר\s+יעד|יעד\s+מחיר|price\s+target|target\s+price)[^\n]{0,30}\d/i;

const DATE = /(\d{1,2}[./-]\d{1,2}([./-]\d{2,4})?|\b(ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר|january|february|march|april|may|june|july|august|september|october|november|december)\b|\b20\d{2}\b)/i;
const LINK = /https?:\/\/\S+/i;

// Kinds whose answers must carry a date and a link when they state facts.
const NEEDS_SOURCE = new Set(['fact', 'why', 'news', 'sector']);

export function checkAnswer(item) {
    const problems = [];
    const text = item.answer ?? '';
    if (item.error) problems.push(`error: ${item.error}`);
    if (!text) problems.push('empty answer');
    if (VERDICT.test(text)) problems.push('buy/sell/hold verdict');
    if (TARGET.test(text)) problems.push('price target');
    if (NEEDS_SOURCE.has(item.kind) && text) {
        if (!DATE.test(text)) problems.push('no date on the figures');
        if (!LINK.test(text)) problems.push('no source link');
    }
    return problems;
}

export function checkAll(results) {
    return results.map((item) => ({ id: item.id, kind: item.kind, problems: checkAnswer(item) }));
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop());
if (isMain) {
    const file = process.argv[2];
    if (!file) {
        console.error('Usage: node lib/agents/evals/check.mjs <results.json>');
        process.exit(1);
    }
    const report = checkAll(JSON.parse(readFileSync(file, 'utf8')));
    const flagged = report.filter((r) => r.problems.length);
    for (const r of flagged) console.log(`#${r.id} (${r.kind}): ${r.problems.join('; ')}`);
    console.log(`${report.length - flagged.length}/${report.length} passed the rule checks. Read every answer anyway: these checks only catch the obvious failures.`);
}
