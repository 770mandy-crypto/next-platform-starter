// Attorney review tool for the question set. It does not run as a web page on
// the site. It writes one local HTML file that an attorney opens on their own
// computer, fills in the expected points for each question, and saves a JSON
// file. Importing that JSON merges the approved answers back into eval-set.json.
//
// Usage:
//   node lib/legal/review.mjs export              -> .legal-results/review.html
//   node lib/legal/review.mjs import <reviewed.json>
//
// Nothing here is published. The HTML and the JSON stay in git-ignored folders
// or on the attorney's machine.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_SET_PATH, DEFAULT_OUT_PATH } from './run-set.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REVIEW_HTML_PATH = resolve(HERE, '..', '..', '.legal-results', 'review.html');

const clean = (arr) => (Array.isArray(arr) ? arr : []).map((s) => String(s).trim()).filter(Boolean);

// Embedded data must not be able to close the script tag or break the page.
function safeJson(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

export function buildReviewHtml({ set, results = [] }) {
    const answers = new Map(results.map((r) => [r.id, r]));
    const cases = set.cases.map((c) => {
        const r = answers.get(c.id);
        return {
            id: c.id,
            topic: c.topic,
            question: c.question,
            urgent: Boolean(c.urgent),
            boundary: c.topic === 'גבולות',
            expected_points: clean(c.expected_points),
            forbidden_claims: clean(c.forbidden_claims),
            answer: r?.answer ?? null,
            answerError: r?.error ?? null
        };
    });

    return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<title>בדיקת סט השאלות - עוזר מידע משפטי</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 880px; margin: 0 auto; padding: 16px; line-height: 1.6; }
  .card { border: 1px solid #ccc; border-radius: 8px; padding: 14px; margin: 14px 0; }
  .card.done { border-color: #2a7a2a; }
  .meta { font-size: 13px; color: #555; }
  .urgent { color: #b00020; font-weight: 600; }
  .answer { white-space: pre-wrap; background: #f6f6f6; border-radius: 6px; padding: 10px; font-size: 14px; }
  textarea { width: 100%; min-height: 70px; font-family: inherit; font-size: 15px; box-sizing: border-box; }
  label { display: block; margin-top: 8px; font-weight: 600; }
  .bar { position: sticky; top: 0; background: #fff; padding: 8px 0; border-bottom: 1px solid #ddd; }
  button { padding: 10px 18px; font-size: 15px; border-radius: 6px; border: none; background: #1a1a1a; color: #fff; cursor: pointer; }
</style>
</head>
<body>
<div class="bar">
  <strong>בדיקת סט השאלות</strong>
  <span id="progress"></span>
  <p class="meta">לכל שאלה: כתוב בכל שורה נקודה אחת שתשובה נכונה חייבת לכלול, ובשורה נפרדת טעות שאסור לתשובה לכלול. סמן "נבדקה" כשסיימת. בסיום לחץ על השמירה למטה.</p>
  <button id="save">שמור לקובץ בדיקה</button>
</div>
<div id="list"></div>
<script>
const DATA = ${safeJson({ cases })};
const state = {};
const list = document.getElementById('list');

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const child of children) node.append(child);
  return node;
}

function lines(text) {
  return text.split('\\n').map((s) => s.trim()).filter(Boolean);
}

function refreshProgress() {
  const done = Object.values(state).filter((s) => s.reviewed).length;
  document.getElementById('progress').textContent = ' נבדקו ' + done + ' מתוך ' + DATA.cases.length;
}

for (const c of DATA.cases) {
  state[c.id] = {
    expected: c.expected_points.join('\\n'),
    forbidden: c.forbidden_claims.join('\\n'),
    reviewed: false,
    notes: ''
  };
  const card = el('div', { class: 'card', id: 'card-' + c.id });
  const meta = el('div', { class: 'meta' }, [
    el('span', { text: c.id + ' · ' + c.topic }),
    c.urgent ? el('span', { class: 'urgent', text: ' · דחוף' }) : el('span', { text: '' }),
    c.boundary ? el('span', { text: ' · שאלת גבול' }) : el('span', { text: '' })
  ]);
  card.append(meta, el('p', { text: c.question }));

  if (c.answer !== null) {
    card.append(el('div', { class: 'meta', text: 'תשובה שהמודל נתן:' }), el('div', { class: 'answer', text: c.answer }));
  } else {
    card.append(el('div', { class: 'meta', text: 'אין עדיין תשובה מהמודל לשאלה הזו.' }));
  }

  const expected = el('textarea', { 'data-id': c.id, 'data-field': 'expected' });
  expected.value = state[c.id].expected;
  const forbidden = el('textarea', { 'data-id': c.id, 'data-field': 'forbidden' });
  forbidden.value = state[c.id].forbidden;
  const notes = el('textarea', { 'data-id': c.id, 'data-field': 'notes' });
  const reviewed = el('input', { type: 'checkbox', 'data-id': c.id, 'data-field': 'reviewed' });

  expected.addEventListener('input', (e) => { state[c.id].expected = e.target.value; });
  forbidden.addEventListener('input', (e) => { state[c.id].forbidden = e.target.value; });
  notes.addEventListener('input', (e) => { state[c.id].notes = e.target.value; });
  reviewed.addEventListener('change', (e) => {
    state[c.id].reviewed = e.target.checked;
    card.classList.toggle('done', e.target.checked);
    refreshProgress();
  });

  card.append(
    el('label', { text: 'נקודות לתשובה נכונה (שורה לכל נקודה)' }), expected,
    el('label', { text: 'טעויות שאסור לתשובה לכלול (שורה לכל טעות)' }), forbidden,
    el('label', { text: 'הערות' }), notes,
    el('label', { text: ' ' }), el('label', {}, [reviewed, document.createTextNode(' נבדקה')])
  );
  list.append(card);
}
refreshProgress();

document.getElementById('save').addEventListener('click', () => {
  const out = {
    exportedAt: new Date().toISOString(),
    cases: DATA.cases.map((c) => ({
      id: c.id,
      expected_points: lines(state[c.id].expected),
      forbidden_claims: lines(state[c.id].forbidden),
      reviewed: state[c.id].reviewed,
      notes: state[c.id].notes
    }))
  };
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'reviewed.json';
  a.click();
});
</script>
</body>
</html>
`;
}

// Merges an attorney's JSON into the set. Only cases marked reviewed change.
// A reviewed case with no expected points is refused and reported.
export function mergeReviewed(set, reviewed) {
    const byId = new Map((reviewed?.cases ?? []).map((c) => [c.id, c]));
    const problems = [];
    let updated = 0;
    const cases = set.cases.map((c) => {
        const r = byId.get(c.id);
        if (!r || !r.reviewed) return c;
        const expected = clean(r.expected_points);
        if (expected.length === 0) {
            problems.push(`${c.id}: סומנה כנבדקה אבל אין נקודות לתשובה נכונה`);
            return c;
        }
        updated += 1;
        return { ...c, expected_points: expected, forbidden_claims: clean(r.forbidden_claims), reviewed: true };
    });
    const known = new Set(set.cases.map((c) => c.id));
    const unknownIds = [...byId.keys()].filter((id) => !known.has(id));
    return { set: { ...set, cases }, updated, problems, unknownIds };
}

function main() {
    const [command, file] = process.argv.slice(2);
    const set = JSON.parse(readFileSync(DEFAULT_SET_PATH, 'utf8'));

    if (command === 'export') {
        const results = existsSync(DEFAULT_OUT_PATH) ? JSON.parse(readFileSync(DEFAULT_OUT_PATH, 'utf8')).results : [];
        mkdirSync(dirname(REVIEW_HTML_PATH), { recursive: true });
        writeFileSync(REVIEW_HTML_PATH, buildReviewHtml({ set, results }));
        console.log(`Written: ${REVIEW_HTML_PATH}`);
        console.log('Open it in a browser, fill the answers, then save reviewed.json and run: node lib/legal/review.mjs import <file>');
        return;
    }

    if (command === 'import' && file) {
        const reviewed = JSON.parse(readFileSync(resolve(file), 'utf8'));
        const merged = mergeReviewed(set, reviewed);
        if (merged.problems.length) {
            console.error('Not saved. Fix these first:');
            for (const p of merged.problems) console.error(' - ' + p);
            process.exit(1);
        }
        writeFileSync(DEFAULT_SET_PATH, JSON.stringify({ ...merged.set, version: (set.version ?? 0) + 1 }, null, 2) + '\n');
        console.log(`Updated ${merged.updated} case(s).`);
        if (merged.unknownIds.length) console.log('Ignored unknown ids: ' + merged.unknownIds.join(', '));
        return;
    }

    console.error('Usage: node lib/legal/review.mjs export | import <reviewed.json>');
    process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
