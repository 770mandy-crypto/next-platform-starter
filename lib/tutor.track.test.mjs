// The personal track: a student picks a grade and subjects, and gets a track
// with curated units first and AI-planned units after. Checks cover every grade
// from 1 to 12, the planning failure path, and lazy lesson generation.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTutorService } from './tutor/service.js';
import { normalizeSubjects, ageBand, subjectIdFor } from './tutor/subjects.js';
import { parsePlan } from './tutor/track.js';
import { lessonId } from './tutor/generate.js';
import { GRADES } from './tutor/curriculum.js';

function memoryDb() {
    const m = new Map();
    return {
        async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
        async set(k, v) { m.set(k, structuredClone(v)); },
        async list(prefix) { return [...m.keys()].filter((k) => k.startsWith(prefix)).sort(); }
    };
}

const planJson = (topics) => JSON.stringify({
    units: [
        { title: 'יחידה ראשונה', lessons: topics.slice(0, 2) },
        { title: 'יחידה שנייה', lessons: topics.slice(2, 3) }
    ]
});

function lessonJson(topic) {
    const wrong = (n) => ({ text: `טעות ${n}`, correct: false, misconception: { id: `m-${n}`, name: `שם ${n}`, explanations: ['הסבר א לטעות.', 'הסבר ב לטעות.'] } });
    return JSON.stringify({
        title: `שיעור: ${topic}`,
        summary: 'תקציר.',
        teaching: ['פסקה א.', 'פסקה ב.'],
        slides: [{ title: 'א', bullets: ['נקודה'] }, { title: 'ב', bullets: ['נקודה'] }, { title: 'ג', bullets: ['נקודה'] }],
        questions: Array.from({ length: 7 }, (_, i) => ({
            prompt: `שאלה ${i + 1} על ${topic}?`, hint: 'רמז.',
            choices: [{ text: `נכונה ${i + 1}`, correct: true }, wrong(i + 1)]
        }))
    });
}

// Dispatches on the prompt: planning requests get a plan, lesson requests get a lesson.
function fakeLlm({ failPlanFor = null } = {}) {
    const calls = [];
    return {
        calls,
        messages: {
            create: async (args) => {
                calls.push(args);
                const isPlan = args.system.includes('מתכנן');
                if (isPlan) {
                    const label = args.messages[0].content.match(/מקצוע: (.*)/)[1];
                    if (failPlanFor && label === failPlanFor) throw new Error('model down');
                    return { content: [{ type: 'text', text: planJson([`${label} נושא 1`, `${label} נושא 2`, `${label} נושא 3`]) }] };
                }
                const topic = args.messages[0].content.match(/נושא השיעור: (.*)/)[1];
                return { content: [{ type: 'text', text: lessonJson(topic) }] };
            }
        }
    };
}

test('subjects: presets map to their ids, custom labels get stable ids, and limits are enforced', () => {
    const list = normalizeSubjects(['מתמטיקה', 'גמרא', 'היסטוריה של ישראל', 'מתמטיקה']);
    assert.deepEqual(list.map((s) => s.id), ['math', 'gemara', subjectIdFor('היסטוריה של ישראל')]);
    assert.equal(subjectIdFor('היסטוריה של ישראל'), subjectIdFor(' היסטוריה של ישראל '));
    assert.throws(() => normalizeSubjects([]), /לפחות מקצוע/);
    assert.throws(() => normalizeSubjects(['a', 'b', 'c', 'd', 'e', 'f', 'g']), /עד 6/);
});

test('age bands: every grade falls in exactly one band, with a clear label', () => {
    const bands = GRADES.map((g) => ageBand(g).id);
    assert.deepEqual(bands, ['early', 'early', 'middle', 'middle', 'middle', 'older', 'older', 'older', 'older', 'teen', 'teen', 'teen']);
});

test('plan output is checked: a plan without units is refused', () => {
    assert.throws(() => parsePlan('{"units": []}'));
    assert.equal(parsePlan(planJson(['a b c', 'd e f', 'g h i'])).units.length, 2);
});

test('track, no AI: curated units come first, and a subject without them asks for AI', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    const track = await tutor.savePlan('s1', { grade: 1, subjects: ['מתמטיקה', 'היסטוריה'] });
    const math = track.subjects.find((s) => s.id === 'math');
    const history = track.subjects.find((s) => s.id !== 'math');
    assert.equal(math.units[0].title, 'מספרים עד 20');
    assert.equal(math.units[0].lessons.length, 3);
    assert.equal(math.needsAi, false);
    assert.equal(history.needsAi, true);
    assert.equal(history.units.length, 0);
    assert.equal(math.progress, 0);
});

test('track, every grade 1-12: each curated lesson of the grade opens, and grades without curated math say so', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    for (const grade of GRADES) {
        const track = await tutor.savePlan(`g${grade}`, { grade, subjects: ['מתמטיקה'] });
        assert.equal(track.grade, grade);
        const math = track.subjects[0];
        assert.ok(math, `grade ${grade} has a math subject`);
        if (math.units.length === 0) {
            assert.equal(math.needsAi, true, `grade ${grade} without curated math must say it needs AI`);
            continue;
        }
        for (const unit of math.units) {
            unit.lessons.forEach((lesson, index) => {
                assert.ok(lesson.ready, `grade ${grade}: ${lesson.title} is ready`);
            });
            const opened = await tutor.openTrackLesson(`g${grade}`, { subjectId: 'math', unitId: unit.id, index: 0 });
            assert.equal(opened.id, unit.lessons[0].id);
            const view = await tutor.lesson(`g${grade}`, opened.id);
            assert.ok(view.slides.length >= 1 && view.teaching.length >= 1, `grade ${grade}: lesson body present`);
        }
    }
});

test('track with AI: planned units are added after curated ones, per subject', async () => {
    const llm = fakeLlm();
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    const track = await tutor.savePlan('s2', { grade: 8, subjects: ['גמרא', 'מתמטיקה'] });
    assert.equal(llm.calls.length, 2, 'one planning call per subject');
    const gemara = track.subjects.find((s) => s.id === 'gemara');
    assert.equal(gemara.units.length, 2);
    assert.equal(gemara.units[0].lessons[0].kind, 'ai');
    assert.equal(gemara.units[0].lessons[0].id, lessonId({ grade: 8, subject: 'gemara', topic: 'גמרא נושא 1' }));
    const math = track.subjects.find((s) => s.id === 'math');
    assert.equal(math.units[0].lessons[0].kind, 'curated');
    assert.equal(math.units.at(-1).lessons[0].kind, 'ai');
    assert.equal(gemara.needsAi, false);
    assert.equal(gemara.planError, null);
});

test('track with AI: a planning failure affects only its subject', async () => {
    const llm = fakeLlm({ failPlanFor: 'משנה' });
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    const track = await tutor.savePlan('s3', { grade: 6, subjects: ['מתמטיקה', 'משנה'] });
    const mishna = track.subjects.find((s) => s.id === 'mishna');
    assert.ok(mishna.planError);
    assert.equal(mishna.units.length, 0);
    const math = track.subjects.find((s) => s.id === 'math');
    assert.equal(math.planError, null);
    assert.ok(math.units.length >= 1);
});

test('lessons: a planned lesson is written on first open, then reused without another model call', async () => {
    const llm = fakeLlm();
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    await tutor.savePlan('s4', { grade: 8, subjects: ['גמרא'] });
    const before = llm.calls.length;
    const first = await tutor.openTrackLesson('s4', { subjectId: 'gemara', unitId: 'ai-gemara-0', index: 0 });
    assert.equal(llm.calls.length, before + 1);
    const view = await tutor.lesson('s4', first.id);
    assert.equal(view.title, 'שיעור: גמרא נושא 1');
    const second = await tutor.openTrackLesson('s4', { subjectId: 'gemara', unitId: 'ai-gemara-0', index: 0 });
    assert.equal(second.id, first.id);
    assert.equal(llm.calls.length, before + 1, 'no second generation');
    const track = await tutor.currentTrack('s4');
    assert.equal(track.subjects[0].units[0].lessons[0].ready, true);
});

test('lessons: without AI, a planned lesson cannot open and says why', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    await tutor.savePlan('s5', { grade: 8, subjects: ['גמרא'] });
    await assert.rejects(tutor.openTrackLesson('s5', { subjectId: 'gemara', unitId: 'x', index: 0 }), /לא נמצא/);
});

test('progress: mastered lessons move the subject progress bar', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    await tutor.savePlan('s6', { grade: 1, subjects: ['מתמטיקה'] });
    const lesson = 'math.count-20';
    const concept = (await import('./tutor/content.js')).getConcept(lesson);
    let sessionId = (await tutor.start('s6', lesson)).sessionId;
    // three correct, unhinted answers in two sittings
    for (let sitting = 0; sitting < 2; sitting += 1) {
        for (let i = 0; i < (sitting === 0 ? 2 : 1); i += 1) {
            const item = concept.practice[i + sitting * 2];
            await tutor.answer('s6', sessionId, item.choices.findIndex((c) => c.correct));
        }
        if (sitting === 0) sessionId = (await tutor.start('s6', lesson)).sessionId;
    }
    const track = await tutor.currentTrack('s6');
    const math = track.subjects[0];
    assert.equal(math.mastered, 1);
    assert.ok(math.progress > 0 && math.progress < 1);
});
