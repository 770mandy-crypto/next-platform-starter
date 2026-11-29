// Builds one self-contained HTML page with every curated lesson: slides,
// teaching text, a practice quiz with feedback, and a test. No server and no AI.
//   node scripts/build-lesson-player.mjs <out-file>
import { promises as fs } from 'node:fs';
import { CONCEPTS, lessonContent } from '../lib/tutor/content.js';

const out = process.argv[2] ?? 'lesson-player.html';
const SUBJECT_LABEL = { math: 'מתמטיקה', science: 'מדעים', hebrew: 'עברית', english: 'אנגלית' };

const lessons = CONCEPTS.map((c) => {
    const body = lessonContent(c);
    const pick = (item) => ({
        id: item.id,
        prompt: item.prompt,
        hint: item.hint ?? '',
        choices: item.choices.map((ch) => ({
            text: ch.text,
            correct: Boolean(ch.correct),
            misconception: ch.correct ? null : c.misconceptions[ch.misconception].name,
            explanation: ch.correct ? null : c.misconceptions[ch.misconception].explanations[0]
        }))
    });
    return {
        id: c.id,
        title: body.title,
        subject: SUBJECT_LABEL[c.subject] ?? c.subject,
        grades: c.grades,
        teaching: body.teaching,
        slides: body.slides,
        practice: c.practice.map(pick),
        test: c.test.map(pick)
    };
});

const data = JSON.stringify(lessons).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>שיעורים מוכנים</title>
<style>
:root { color-scheme: light; --bg:#f6f7fb; --fg:#101828; --muted:#5b6478; --card:#ffffff; --line:#d9deea; --accent:#0a6ea8; --good:#0f7a4a; --bad:#b42318; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#0b1220; --fg:#e6ecf7; --muted:#9aa6bd; --card:#131c2e; --line:#26324a; --accent:#5cc3f2; --good:#4ade80; --bad:#f87171; color-scheme: dark; } }
:root[data-theme="dark"] { --bg:#0b1220; --fg:#e6ecf7; --muted:#9aa6bd; --card:#131c2e; --line:#26324a; --accent:#5cc3f2; --good:#4ade80; --bad:#f87171; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 system-ui, "Segoe UI", Arial, sans-serif; padding: max(16px, env(safe-area-inset-top,0px)) max(16px, env(safe-area-inset-right,0px)) max(24px, env(safe-area-inset-bottom,0px)) max(16px, env(safe-area-inset-left,0px)); }
main { max-width: 760px; margin: 0 auto; min-width: 0; }
h1 { font-size: 1.6rem; margin: 0 0 4px; text-wrap: balance; }
h2 { font-size: 1.25rem; margin: 0 0 8px; text-wrap: balance; }
.muted { color: var(--muted); font-size: .9rem; }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
button, select { font: inherit; color: var(--fg); background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 8px 14px; cursor: pointer; }
button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
button:disabled { opacity: .45; cursor: default; }
button:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 16px; margin: 12px 0; min-width: 0; }
.lessons { display: grid; gap: 8px; margin-top: 12px; }
.lessons button { text-align: start; width: 100%; }
.slide { min-height: 180px; }
.slide ul { padding-inline-start: 1.2em; margin: 8px 0 0; }
.choice { display: block; width: 100%; text-align: start; margin: 6px 0; }
.choice.right { border-color: var(--good); color: var(--good); }
.choice.wrong { border-color: var(--bad); color: var(--bad); }
.choice small { display: block; color: var(--muted); font-size: .85rem; }
.feedback { margin-top: 10px; padding: 10px 12px; border-radius: 10px; background: var(--bg); }
.tabs { display: flex; gap: 6px; flex-wrap: wrap; margin: 12px 0; }
.tabs button[aria-pressed="true"] { background: var(--accent); color: #fff; border-color: var(--accent); }
.nav { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; }
@media (prefers-reduced-motion: no-preference) { .card { transition: border-color .2s; } }
</style>
</head>
<body>
<main>
  <h1>שיעורים מוכנים</h1>
  <p class="muted">שקפים, הסבר, תרגול עם משוב, ומבחן. הכול נטען בדפדפן, בלי שרת ובלי AI.</p>
  <div class="row">
    <label class="muted" for="grade">כיתה</label>
    <select id="grade"></select>
    <label class="muted" for="subject">מקצוע</label>
    <select id="subject"></select>
    <span class="row" style="margin-inline-start:auto">
      <button id="theme" type="button" aria-pressed="false">מצב מורה</button>
    </span>
  </div>
  <div id="list" class="lessons" aria-live="polite"></div>
  <section id="view" hidden></section>
</main>
<script>
const LESSONS = ${data};
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, kids = []) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'text') n.textContent = v; else if (k === 'cls') n.className = v; else n.setAttribute(k, v); }
  for (const k of kids) n.append(k);
  return n;
};
let teacher = false;
let current = null;

function gradeLabel(g) { return g[0] === g[1] ? 'כיתה ' + g[0] : 'כיתות ' + g[0] + '–' + g[1]; }
function uniq(a) { return [...new Set(a)]; }

function fillFilters() {
  const grades = uniq(LESSONS.flatMap((l) => [l.grades[0], l.grades[1]])).sort((a, b) => a - b);
  const subjects = uniq(LESSONS.map((l) => l.subject));
  $('grade').replaceChildren(el('option', { value: '', text: 'כל הכיתות' }), ...grades.map((g) => el('option', { value: g, text: 'כיתה ' + g })));
  $('subject').replaceChildren(el('option', { value: '', text: 'כל המקצועות' }), ...subjects.map((s) => el('option', { value: s, text: s })));
}

function filtered() {
  const g = $('grade').value ? Number($('grade').value) : null;
  const s = $('subject').value;
  return LESSONS.filter((l) => (g === null || (g >= l.grades[0] && g <= l.grades[1])) && (!s || l.subject === s));
}

function renderList() {
  $('view').hidden = true;
  $('list').hidden = false;
  const items = filtered();
  const cards = items.map((l) => el('button', { type: 'button', cls: 'card' }, [
    el('strong', { text: l.title }),
    el('div', { cls: 'muted', text: l.subject + ' · ' + gradeLabel(l.grades) })
  ]));
  cards.forEach((b, i) => { b.onclick = () => openLesson(items[i]); });
  $('list').replaceChildren(...(cards.length ? cards : [el('p', { cls: 'muted', text: 'אין שיעורים לסינון הזה.' })]));
}

function openLesson(lesson) {
  current = lesson;
  $('list').hidden = true;
  $('view').hidden = false;
  showTab('slides');
  window.scrollTo(0, 0);
}

function showTab(tab) {
  const l = current;
  const tabs = el('div', { cls: 'tabs' }, [
    tabBtn('slides', 'שקפים'), tabBtn('teaching', 'הסבר'), tabBtn('practice', 'תרגול'), tabBtn('test', 'מבחן')
  ]);
  const back = el('button', { type: 'button', text: '← לכל השיעורים' });
  back.onclick = renderList;
  const head = el('div', {}, [back, el('h1', { text: l.title }), el('p', { cls: 'muted', text: l.subject + ' · ' + gradeLabel(l.grades) })]);
  const body = tab === 'slides' ? slides() : tab === 'teaching' ? teaching() : tab === 'practice' ? quiz(l.practice, 'practice') : quiz(l.test, 'test');
  $('view').replaceChildren(head, tabs, body);
  tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });
  function tabBtn(id, label) {
    const b = el('button', { type: 'button', text: label });
    b.dataset.tab = id;
    b.setAttribute('aria-pressed', String(id === tab));
    return b;
  }
}

function slides() {
  let i = 0;
  const card = el('div', { cls: 'card slide' });
  const counter = el('span', { cls: 'muted' });
  const prev = el('button', { type: 'button', text: 'הקודם' });
  const next = el('button', { type: 'button', cls: 'primary', text: 'הבא' });
  const draw = () => {
    const s = current.slides[i];
    card.replaceChildren(el('h2', { text: s.title }), el('ul', {}, s.bullets.map((b) => el('li', { text: b }))));
    counter.textContent = 'שקף ' + (i + 1) + ' מתוך ' + current.slides.length;
    prev.disabled = i === 0;
    next.textContent = i === current.slides.length - 1 ? 'לתרגול' : 'הבא';
  };
  prev.onclick = () => { i = Math.max(0, i - 1); draw(); };
  next.onclick = () => { if (i === current.slides.length - 1) showTab('practice'); else { i += 1; draw(); } };
  draw();
  return el('div', {}, [card, el('div', { cls: 'nav' }, [prev, counter, next])]);
}

function teaching() {
  return el('div', { cls: 'card' }, current.teaching.map((p) => el('p', { text: p })));
}

function quiz(items, kind) {
  const wrap = el('div', {});
  let index = 0;
  let score = 0;
  let answered = false;
  const show = () => {
    wrap.replaceChildren();
    if (index >= items.length) {
      wrap.append(el('div', { cls: 'card' }, [
        el('h2', { text: kind === 'test' ? 'סיימתם את המבחן' : 'סיימתם את התרגול' }),
        el('p', { text: 'ענו נכון על ' + score + ' מתוך ' + items.length + '.' })
      ]));
      return;
    }
    const q = items[index];
    const card = el('div', { cls: 'card' });
    card.append(el('p', { text: (index + 1) + '. ' + q.prompt }));
    if (kind === 'practice' && q.hint) card.append(el('p', { cls: 'muted', text: 'רמז: ' + q.hint }));
    q.choices.forEach((c, ci) => {
      const label = c.text + (teacher && !c.correct ? ' — טעות: ' + c.misconception : '') + (teacher && c.correct ? ' — נכונה' : '');
      const b = el('button', { type: 'button', cls: 'choice', text: label });
      b.onclick = () => {
        if (answered) return;
        answered = true;
        if (c.correct) { score += 1; b.classList.add('right'); }
        else {
          b.classList.add('wrong');
          card.querySelectorAll('.choice')[q.choices.findIndex((x) => x.correct)].classList.add('right');
        }
        if (kind === 'practice') {
          const fb = el('div', { cls: 'feedback' }, [
            el('strong', { text: c.correct ? 'נכון!' : 'לא בדיוק.' }),
            ...(c.correct ? [] : [el('p', { text: c.explanation })])
          ]);
          card.append(fb);
        }
        const nextBtn = el('button', { type: 'button', cls: 'primary', text: 'לשאלה הבאה' });
        nextBtn.onclick = () => { index += 1; answered = false; show(); };
        card.append(el('div', { cls: 'nav' }, [nextBtn]));
      };
      card.append(b);
    });
    if (kind === 'test') {
      const skip = el('button', { type: 'button', cls: 'choice', text: 'דלגו לשאלה הבאה' });
      skip.onclick = () => { if (!answered) { index += 1; show(); } };
      card.append(skip);
    }
    wrap.append(card);
  };
  show();
  return wrap;
}

$('grade').onchange = renderList;
$('subject').onchange = renderList;
$('theme').onclick = () => {
  teacher = !teacher;
  $('theme').setAttribute('aria-pressed', String(teacher));
  $('theme').textContent = teacher ? 'מצב תלמיד' : 'מצב מורה';
  if (current) showTab(document.querySelector('.tabs [aria-pressed="true"]')?.dataset.tab ?? 'slides');
};
fillFilters();
renderList();
</script>
</body>
</html>
`;

await fs.writeFile(out, html, 'utf8');
console.log(`wrote ${out}: ${lessons.length} lessons, ${Math.round(html.length / 1024)} KB`);
