// End-to-end checks for the tutor service against the in-memory store:
// the learner loop, the two arms, and the experiment report.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTutorService } from './tutor/service.js';
import { assignArm, MIN_PER_ARM } from './tutor/experiment.js';
import { getConcept } from './tutor/content.js';

const EXP = 'tutor-test';

function memoryDb() {
    const m = new Map();
    return {
        async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
        async set(k, v) { m.set(k, structuredClone(v)); },
        async list(prefix) { return [...m.keys()].filter((k) => k.startsWith(prefix)).sort(); }
    };
}

// Find a student id that lands in the wanted arm, so tests do not depend on luck.
function studentIn(arm) {
    for (let i = 0; ; i += 1) if (assignArm(`st${i}`, EXP) === arm) return `st${i}`;
}

const wrongIdx = (item) => item.choices.findIndex((c) => !c.correct);
const rightIdx = (item) => item.choices.findIndex((c) => c.correct);

test('learner loop: a wrong answer returns an explanation, and the arm decides its source', async () => {
    const db = memoryDb();
    const ai = async () => 'הסבר אישי לתלמיד';
    const tutor = createTutorService({ db, ai, experimentId: EXP });
    const tutorStudent = studentIn('tutor');
    const { sessionId, step } = await tutor.start(tutorStudent, 'math.place-value');
    assert.equal(step.type, 'item');
    const item = getConcept('math.place-value').practice[0];
    const r = await tutor.answer(tutorStudent, sessionId, wrongIdx(item));
    assert.equal(r.feedback.correct, false);
    assert.equal(r.feedback.explanation, 'הסבר אישי לתלמיד');
    assert.equal(r.feedback.explanationSource, 'ai');
    assert.equal(r.feedback.correctText, item.choices[rightIdx(item)].text);
});

test('control arm: the same mistake gets the generic lesson, not the misconception explanation', async () => {
    const db = memoryDb();
    const tutor = createTutorService({ db, ai: async () => 'should not be used', experimentId: EXP });
    const controlStudent = studentIn('control');
    const { sessionId } = await tutor.start(controlStudent, 'math.place-value');
    const item = getConcept('math.place-value').practice[0];
    const r = await tutor.answer(controlStudent, sessionId, wrongIdx(item));
    assert.equal(r.feedback.explanation, getConcept('math.place-value').lesson);
    assert.equal(r.feedback.explanationSource, 'lesson');
});

test('learner loop: three correct unhinted answers in two sittings reach mastery', async () => {
    const db = memoryDb();
    const tutor = createTutorService({ db, experimentId: EXP });
    const s = studentIn('tutor');
    const concept = getConcept('math.place-value');
    const before = await tutor.curriculum(s, 2, 'math');
    assert.equal(before.units[0].lessons[0].status, 'new');

    let { sessionId } = await tutor.start(s, concept.id);
    let r = null;
    for (let i = 0; i < 2; i += 1) {
        const item = concept.practice[i];
        r = await tutor.answer(s, sessionId, rightIdx(item));
    }
    // Second sitting
    ({ sessionId } = await tutor.start(s, concept.id));
    const last = concept.practice[2];
    r = await tutor.answer(s, sessionId, rightIdx(last));
    assert.equal(r.mastered, true);
});

test('hints are logged and do not count toward mastery', async () => {
    const db = memoryDb();
    const tutor = createTutorService({ db, experimentId: EXP });
    const s = studentIn('tutor');
    const { sessionId } = await tutor.start(s, 'math.place-value');
    const h = await tutor.hint(s, sessionId);
    assert.ok(h.hint);
    const item = getConcept('math.place-value').practice[0];
    const r = await tutor.answer(s, sessionId, rightIdx(item));
    assert.equal(r.feedback.hinted, true);
    assert.equal(r.mastery.streak, 0);
});

test('unknown sessions and concepts are refused', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: EXP });
    await assert.rejects(tutor.start('x', 'nope.nope'));
    await assert.rejects(tutor.answer('x', 'missing', 0));
});

test('test answers never reveal the key, and submitted scores are stored', async () => {
    const db = memoryDb();
    const tutor = createTutorService({ db, experimentId: EXP });
    const { kind, items } = await tutor.testItems('x', 'math.place-value');
    assert.equal(kind, 'pre');
    assert.ok(items.every((i) => i.choices.every((c) => typeof c === 'string')));
    const concept = getConcept('math.place-value');
    const answers = concept.test.map((item) => ({ itemId: item.id, choiceIndex: rightIdx(item) }));
    const { score } = await tutor.submitTest('x', 'math.place-value', 'pre', answers);
    assert.equal(score, 1);
    await assert.rejects(tutor.submitTest('x', 'math.place-value', 'bogus', answers));
});

test('report: compares post-minus-pre gains by arm, and is not conclusive at small n', async () => {
    const db = memoryDb();
    const tutor = createTutorService({ db, experimentId: EXP });
    const concept = getConcept('math.place-value');
    const answersFor = (n) => concept.test.map((item, i) => ({ itemId: item.id, choiceIndex: i < n ? rightIdx(item) : wrongIdx(item) }));
    const tStudent = studentIn('tutor');
    const cStudent = studentIn('control');
    await tutor.submitTest(tStudent, concept.id, 'pre', answersFor(0));
    await tutor.submitTest(tStudent, concept.id, 'post', answersFor(3));
    await tutor.submitTest(cStudent, concept.id, 'pre', answersFor(1));
    await tutor.submitTest(cStudent, concept.id, 'post', answersFor(2));
    const r = await tutor.report();
    assert.equal(r.students, 2);
    assert.equal(r.treatment.n, 1);
    assert.equal(r.control.n, 1);
    assert.ok(Math.abs(r.treatment.meanGain - 1) < 1e-9);
    assert.ok(Math.abs(r.control.meanGain - 1 / 3) < 1e-9);
    assert.equal(r.enoughData, false);
    assert.equal(r.conclusive, false);
    assert.ok(MIN_PER_ARM >= 30);
});
