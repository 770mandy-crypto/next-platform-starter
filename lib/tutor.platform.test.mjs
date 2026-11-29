// Checks for the parts added on top of the engine: the curriculum map, lesson
// pages (teaching and slides), the teacher answer key, the test schedule, and
// AI lesson generation (with a fake Claude client, so no network is needed).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTutorService } from './tutor/service.js';
import { GRADES, curatedFor, gradeOverview } from './tutor/curriculum.js';
import { getConcept, validateContent, lessonContent, CONCEPTS } from './tutor/content.js';
import { assignArm } from './tutor/experiment.js';
import { lessonId, LessonSchema, toConcept, parseLessonJson } from './tutor/generate.js';

const EXP = 'tutor-test';
function memoryDb() {
    const m = new Map();
    return {
        async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
        async set(k, v) { m.set(k, structuredClone(v)); },
        async list(prefix) { return [...m.keys()].filter((k) => k.startsWith(prefix)).sort(); }
    };
}
function clock(start = '2026-01-01T08:00:00Z') {
    let t = new Date(start).getTime();
    return { now: () => new Date(t), advanceDays: (d) => { t += d * 86400000; } };
}
function studentIn(arm) {
    for (let i = 0; ; i += 1) if (assignArm(`p${i}`, EXP) === arm) return `p${i}`;
}

// A lesson as Claude would return it, valid under LessonSchema.
function fixtureLesson(topic = 'חיבור שברים') {
    const wrong = (name, id) => ({
        text: name,
        correct: false,
        misconception: { id, name: `טעות ${id}`, explanations: ['הסבר ראשון לטעות.', 'הסבר שני לטעות.'] }
    });
    const q = (n) => ({
        prompt: `שאלה ${n} על ${topic}?`,
        hint: 'רמז קצר.',
        choices: [{ text: `תשובה נכונה ${n}`, correct: true }, wrong(`מזויפת ${n}`, `wrong-${n}`)]
    });
    return {
        title: `שיעור על ${topic}`,
        summary: 'תקציר קצר של השיעור.',
        teaching: ['פסקה ראשונה של ההוראה.', 'פסקה שנייה של ההוראה.'],
        slides: [{ title: 'שקף 1', bullets: ['נקודה'] }, { title: 'שקף 2', bullets: ['נקודה'] }, { title: 'שקף 3', bullets: ['נקודה'] }],
        questions: Array.from({ length: 7 }, (_, i) => q(i + 1))
    };
}
const fakeLlm = (texts) => {
    const calls = [];
    return {
        calls,
        messages: {
            create: async (args) => {
                calls.push(args);
                const text = texts[Math.min(calls.length - 1, texts.length - 1)];
                return { content: [{ type: 'text', text }] };
            }
        }
    };
};

test('curriculum: grades 1-12 all exist, and every curated lesson refers to a real concept', () => {
    assert.deepEqual(GRADES, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.equal(gradeOverview().length, 12);
    for (const grade of GRADES) {
        for (const subject of ['math', 'science', 'hebrew', 'english']) {
            for (const unit of curatedFor(grade, subject)) {
                for (const id of unit.concepts) assert.ok(getConcept(id), `${id} missing`);
            }
        }
    }
});

test('content: all concepts pass the structural checks, and grade 1 has full lessons', () => {
    assert.deepEqual(validateContent(), []);
    for (const id of ['math.count-20', 'math.compare-20', 'math.add-10']) {
        const c = getConcept(id);
        assert.ok(c.teaching.length >= 2 && c.slides.length >= 3, `${id} needs teaching and slides`);
        assert.equal(c.grades[0], 1);
    }
    const legacy = lessonContent(getConcept('math.place-value'));
    assert.ok(legacy.slides.length >= 1 && legacy.teaching.length >= 1, 'older lessons still get a body');
});

test('lesson page: students get teaching and slides, but no answer key', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: EXP });
    const view = await tutor.lesson('s1', 'math.count-20');
    assert.ok(view.slides.length >= 3);
    assert.equal(view.answerKey, undefined);
    assert.equal(view.status, 'new');
});

test('lesson page: teachers get the answer key with each misconception named', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: EXP });
    const view = await tutor.lesson('t1', 'math.count-20', { teacher: true });
    const first = view.answerKey.practice[0];
    assert.equal(first.choices.filter((c) => c.correct).length, 1);
    const wrong = first.choices.find((c) => !c.correct);
    assert.equal(typeof wrong.misconception, 'string');
});

test('test schedule: pre, then post, then delayed only after the delay has passed', async () => {
    const c = clock();
    const tutor = createTutorService({ db: memoryDb(), experimentId: EXP, now: c.now });
    const id = 'math.add-10';
    const answersAllRight = () => getConcept(id).test.map((item) => ({ itemId: item.id, choiceIndex: item.choices.findIndex((x) => x.correct) }));

    assert.equal((await tutor.testItems('s', id)).kind, 'pre');
    await tutor.submitTest('s', id, 'pre', answersAllRight());
    assert.equal((await tutor.testItems('s', id)).kind, 'post');
    await assert.rejects(tutor.submitTest('s', id, 'delayed', answersAllRight()), /המבחן הבא הוא post/);
    await tutor.submitTest('s', id, 'post', answersAllRight());
    assert.equal((await tutor.testItems('s', id)).kind, null, 'no delayed test right after the post-test');
    c.advanceDays(7);
    assert.equal((await tutor.testItems('s', id)).kind, 'delayed');
    await tutor.submitTest('s', id, 'delayed', answersAllRight());
    assert.equal((await tutor.testItems('s', id)).kind, null);
});

test('control arm gets the generic lesson summary as its explanation', async () => {
    const tutor = createTutorService({ db: memoryDb(), ai: async () => 'should not be used', experimentId: EXP });
    const s = studentIn('control');
    const { sessionId } = await tutor.start(s, 'math.compare-20');
    const item = getConcept('math.compare-20').practice[0];
    const r = await tutor.answer(s, sessionId, item.choices.findIndex((c) => !c.correct));
    assert.equal(r.feedback.explanation, getConcept('math.compare-20').lesson);
});

test('generation: a valid model answer is checked, stored, and can be studied right away', async () => {
    const db = memoryDb();
    const llm = fakeLlm([JSON.stringify(fixtureLesson())]);
    const tutor = createTutorService({ db, llm, experimentId: EXP });
    const r = await tutor.generate('u1', { grade: 5, subject: 'math', topic: 'חיבור שברים' });
    assert.equal(r.created, true);
    assert.match(r.id, /^gen\.g5\.math\./);
    assert.equal(llm.calls.length, 1);

    // A second request for the same topic reuses the stored lesson.
    const again = await tutor.generate('u1', { grade: 5, subject: 'math', topic: 'חיבור שברים' });
    assert.equal(again.created, false);
    assert.equal(llm.calls.length, 1);

    const cur = await tutor.curriculum('u1', 5, 'math');
    assert.equal(cur.generated.length, 1);

    const { sessionId, step } = await tutor.start('u1', r.id);
    assert.equal(step.type, 'item');
    const view = await tutor.lesson('u1', r.id);
    assert.equal(view.slides.length, 3);
});

test('generation: bad output is retried once with the reason, then fails without storing anything', async () => {
    const db = memoryDb();
    const bad = fixtureLesson();
    bad.questions[0].choices[0].correct = false; // no right answer
    const llm = fakeLlm(['not json at all', JSON.stringify(bad)]);
    const tutor = createTutorService({ db, llm, experimentId: EXP });
    await assert.rejects(tutor.generate('u1', { grade: 3, subject: 'math', topic: 'כפל' }), /could not be generated/);
    assert.equal(llm.calls.length, 2);
    assert.equal((await db.list('tutor/lesson/')).length, 0);
});

test('generation: input is checked before any model call', async () => {
    const llm = fakeLlm(['{}']);
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: EXP });
    await assert.rejects(tutor.generate('u', { grade: 13, subject: 'math', topic: 'abc' }), /כיתה/);
    await assert.rejects(tutor.generate('u', { grade: 2, subject: 'Bad Subject!', topic: 'abc' }), /מקצוע/);
    await assert.rejects(tutor.generate('u', { grade: 2, subject: 'math', topic: 'x' }), /בין 3/);
    assert.equal(llm.calls.length, 0);
    await assert.rejects(createTutorService({ db: memoryDb(), experimentId: EXP }).generate('u', { grade: 2, subject: 'math', topic: 'abc' }), /ANTHROPIC_API_KEY/);
});

test('generation: the schema rejects a question with two right answers or a wrong answer without a misconception', () => {
    const two = fixtureLesson();
    two.questions[0].choices[1].correct = true;
    assert.equal(LessonSchema.safeParse(two).success, false);
    const noMis = fixtureLesson();
    delete noMis.questions[0].choices[1].misconception;
    assert.equal(LessonSchema.safeParse(noMis).success, false);
    assert.equal(LessonSchema.safeParse(fixtureLesson()).success, true);
});

test('generation: toConcept gives unique misconception keys and a runnable concept', () => {
    const concept = toConcept(fixtureLesson(), { id: 'gen.g4.math.x', grade: 4, subject: 'math', topic: 'x' });
    assert.equal(concept.practice.length, 4);
    assert.equal(concept.test.length, 3);
    assert.deepEqual(validateContent([concept]), []);
    assert.equal(parseLessonJson('prefix {"a":1} suffix').a, 1);
    assert.match(lessonId({ grade: 4, subject: 'math', topic: 'x' }), /^gen\.g4\.math\.[a-f0-9]{12}$/);
});

test('ids: every curated concept is unique', () => {
    const ids = CONCEPTS.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
});
