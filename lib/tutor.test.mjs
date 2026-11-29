// Offline checks for the tutor: content integrity, the mastery rule, the
// explanation loop and the measurement harness.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CONCEPTS, validateContent, getConcept } from './tutor/content.js';
import {
    newMastery, startSession, nextItem, requestHint, answer, explain,
    STREAK_TO_MASTER, isReviewDue
} from './tutor/engine.js';
import { assignArm, testScore, compareArms, MIN_PER_ARM } from './tutor/experiment.js';

const at = (iso) => new Date(iso);
const wrongIndex = (item) => item.choices.findIndex((c) => !c.correct);
const rightIndex = (item) => item.choices.findIndex((c) => c.correct);

test('content: every concept is well-formed and every wrong answer has a misconception', () => {
    assert.deepEqual(validateContent(), []);
});

test('content: grade bands cover the K-12 range the product targets', () => {
    const bands = CONCEPTS.map((c) => c.grades);
    assert.ok(bands.every(([from, to]) => from >= 1 && to <= 12));
});

test('engine: wrong answer names the misconception and asks for an explanation', () => {
    const concept = getConcept('math.fractions-add');
    let s = startSession(concept.id, { sessionId: 's1' });
    ({ session: s } = nextItem(s));
    const item = s.current;
    const r = answer(s, newMastery(concept.id), wrongIndex(item));
    assert.equal(r.next.type, 'explain');
    assert.equal(r.next.misconception, item.choices[wrongIndex(item)].misconception);
    assert.equal(r.mastery.streak, 0);
});

test('engine: mastery needs 3 unhinted correct answers across 2 sittings', () => {
    const id = 'math.negative-add';
    let mastery = newMastery(id);
    // Three correct answers, all in one sitting: not enough.
    let s = startSession(id, { sessionId: 'A' });
    for (let i = 0; i < STREAK_TO_MASTER; i += 1) {
        ({ session: s } = nextItem(s));
        const r = answer(s, mastery, rightIndex(s.current));
        s = r.session; mastery = r.mastery;
    }
    assert.equal(mastery.streak, 3);
    assert.equal(mastery.status, 'learning', 'one sitting alone must not master the concept');

    // A second sitting with one more correct answer completes mastery.
    let s2 = startSession(id, { sessionId: 'B', now: at('2026-01-02') });
    ({ session: s2 } = nextItem(s2));
    const r = answer(s2, mastery, rightIndex(s2.current), { now: at('2026-01-02T10:00:00Z') });
    assert.equal(r.next.type, 'mastered');
    assert.equal(r.mastery.status, 'mastered');
    assert.ok(isReviewDue(r.mastery, at('2026-01-04')));
    assert.ok(!isReviewDue(r.mastery, at('2026-01-02T12:00:00Z')));
});

test('engine: a hinted correct answer does not count toward mastery', () => {
    const id = 'science.force-acceleration';
    let s = startSession(id, { sessionId: 'A' });
    ({ session: s } = nextItem(s));
    ({ session: s } = requestHint(s));
    const r = answer(s, newMastery(id), rightIndex(s.current));
    assert.equal(r.feedback.hinted, true);
    assert.equal(r.mastery.streak, 0);
});

test('engine: a wrong answer resets the streak', () => {
    const id = 'math.place-value';
    let mastery = { ...newMastery(id), streak: 2, streakSessions: ['A'] };
    let s = startSession(id, { sessionId: 'A' });
    ({ session: s } = nextItem(s));
    const r = answer(s, mastery, wrongIndex(s.current));
    assert.equal(r.mastery.streak, 0);
    assert.deepEqual(r.mastery.streakSessions, []);
});

test('engine: practice items are not repeated until the pool is used up', () => {
    const id = 'math.place-value';
    let s = startSession(id, { sessionId: 'A' });
    const pool = getConcept(id).practice.length;
    const ids = [];
    for (let i = 0; i < pool; i += 1) {
        ({ session: s } = nextItem(s));
        ids.push(s.current.id);
    }
    assert.equal(new Set(ids).size, pool);
});

test('engine: the student never receives the answer key', () => {
    const { step } = nextItem(startSession('math.place-value', { sessionId: 'A' }));
    assert.ok(step.item.choices.every((c) => typeof c === 'string'));
    assert.equal('correct' in step.item, false);
});

test('explain: curated text cycles through angles, and an AI explainer overrides it', async () => {
    const curated = await explain({ conceptId: 'math.place-value', misconception: 'reads-digits-as-units', angle: 1 });
    const second = await explain({ conceptId: 'math.place-value', misconception: 'reads-digits-as-units', angle: 2 });
    assert.equal(curated.source, 'curated');
    assert.notEqual(curated.text, second.text);

    const ai = await explain({ conceptId: 'math.place-value', misconception: 'reads-digits-as-units', angle: 1, ai: async () => 'הסבר אישי' });
    assert.deepEqual(ai, { text: 'הסבר אישי', source: 'ai' });
});

test('explain: an AI failure falls back to the curated explanation', async () => {
    const r = await explain({
        conceptId: 'math.place-value', misconception: 'reads-digits-as-units', angle: 1,
        ai: async () => { throw new Error('down'); }
    });
    assert.equal(r.source, 'curated');
});

test('experiment: assignment is stable and roughly balanced', () => {
    assert.equal(assignArm('student-42', 'exp-1'), assignArm('student-42', 'exp-1'));
    let tutor = 0;
    for (let i = 0; i < 2000; i += 1) if (assignArm(`s${i}`, 'exp-1') === 'tutor') tutor += 1;
    assert.ok(tutor > 900 && tutor < 1100, `tutor arm share off: ${tutor}/2000`);
});

test('experiment: testScore uses only held-out items and counts correct answers', () => {
    const concept = getConcept('math.fractions-add');
    const answers = concept.test.map((item) => ({ itemId: item.id, choiceIndex: rightIndex(item) }));
    assert.equal(testScore(concept.id, answers), 1);
    assert.equal(testScore(concept.id, [{ itemId: concept.practice[0].id, choiceIndex: 0 }]), 0);
});

test('experiment: a small sample is never reported as conclusive', () => {
    const tutor = Array.from({ length: 10 }, () => 0.3);
    const control = Array.from({ length: 10 }, () => 0.1);
    assert.equal(compareArms(tutor, control).enoughData, false);
    assert.equal(compareArms(tutor, control).conclusive, false);
});

test('experiment: a clear, large sample is conclusive', () => {
    const tutor = Array.from({ length: MIN_PER_ARM }, (_, i) => 0.3 + (i % 3) * 0.05);
    const control = Array.from({ length: MIN_PER_ARM }, (_, i) => 0.1 + (i % 3) * 0.05);
    const r = compareArms(tutor, control);
    assert.ok(Math.abs(r.difference - 0.2) < 1e-9);
    assert.ok(r.ci95[0] > 0);
    assert.equal(r.conclusive, true);
    assert.ok(r.cohensD > 2);
});
