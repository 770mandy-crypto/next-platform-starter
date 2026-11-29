// Ties the tutoring engine to storage and to the measurement design.
//
// Two arms, assigned by assignArm() from the student id:
//   tutor   - diagnosis-based: a wrong answer gets the explanation for the
//             misconception behind it, and the AI explainer personalizes it.
//   control - same items and same feedback on the right answer, but the
//             explanation is the concept's generic lesson, the same for every
//             student. Comparing the two arms isolates the adaptive part.

import { CONCEPTS, getConcept } from './content.js';
import {
    newMastery, startSession, nextItem, requestHint, answer, explain,
    claudeExplainer
} from './engine.js';
import { assignArm, testScore, compareArms } from './experiment.js';

export const EXPERIMENT_ID = 'tutor-v1';

const masteryKey = (userId, conceptId) => `tutor/mastery/${userId}/${conceptId}`;
const sessionKey = (userId, sessionId) => `tutor/session/${userId}/${sessionId}`;
const eventPrefix = (userId) => `tutor/event/${userId}/`;
const resultPrefix = () => 'tutor/result/';

const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16);

// Storage is injected so the service can be tested with the in-memory backend.
export function createTutorService({ db, ai = null, experimentId = EXPERIMENT_ID, now = () => new Date() }) {
    const log = (userId, type, data) =>
        db.set(`${eventPrefix(userId)}${now().toISOString()}-${uid()}`, { userId, type, at: now().toISOString(), ...data });

    const loadMastery = async (userId, conceptId) =>
        (await db.get(masteryKey(userId, conceptId))) ?? newMastery(conceptId);

    const loadSession = async (userId, sessionId) => {
        const session = await db.get(sessionKey(userId, sessionId));
        if (!session) throw new Error('הסשן לא נמצא. התחילו תרגול מחדש.');
        return session;
    };

    const armFor = (userId) => assignArm(userId, experimentId);

    async function course(userId) {
        const out = [];
        for (const c of CONCEPTS) {
            const m = await loadMastery(userId, c.id);
            out.push({
                id: c.id,
                subject: c.subject,
                title: c.title,
                grades: c.grades,
                status: m.status,
                attempts: m.attempts
            });
        }
        return out;
    }

    async function start(userId, conceptId) {
        const concept = getConcept(conceptId);
        if (!concept) throw new Error('מושג לא מוכר.');
        const sessionId = uid();
        let session = startSession(conceptId, { sessionId, now: now() });
        const next = nextItem(session);
        session = next.session;
        await db.set(sessionKey(userId, sessionId), session);
        await log(userId, 'start', { conceptId, sessionId, arm: armFor(userId) });
        return { sessionId, step: next.step, mastery: await loadMastery(userId, conceptId) };
    }

    async function hint(userId, sessionId) {
        const session = await loadSession(userId, sessionId);
        const r = requestHint(session);
        await db.set(sessionKey(userId, sessionId), r.session);
        await log(userId, 'hint', { conceptId: session.conceptId, sessionId, itemId: session.current.id });
        return { hint: r.hint };
    }

    async function answerItem(userId, sessionId, choiceIndex) {
        const session = await loadSession(userId, sessionId);
        const concept = getConcept(session.conceptId);
        const item = session.current;
        const mastery = await loadMastery(userId, session.conceptId);
        const r = answer(session, mastery, choiceIndex, { now: now() });
        await log(userId, 'answer', {
            conceptId: session.conceptId, sessionId, itemId: item.id, choiceIndex,
            correct: r.feedback.correct, hinted: r.feedback.hinted, arm: armFor(userId)
        });
        await db.set(masteryKey(userId, session.conceptId), r.mastery);

        const correctText = item.choices.find((c) => c.correct).text;
        let feedback = { correct: r.feedback.correct, hinted: Boolean(session.hinted), correctText: r.feedback.correct ? null : correctText };

        if (r.next.type === 'explain') {
            const arm = armFor(userId);
            const explanation = arm === 'tutor'
                ? await explain({ conceptId: session.conceptId, misconception: r.next.misconception, angle: r.next.angle, ai, profile: { userId } })
                : { text: concept.lesson, source: 'lesson' };
            feedback = { ...feedback, explanation: explanation.text, explanationSource: explanation.source };
        }

        if (r.next.type === 'mastered') {
            await db.set(sessionKey(userId, sessionId), r.session);
            return { feedback, mastered: true, mastery: r.mastery };
        }

        const following = nextItem(r.session);
        await db.set(sessionKey(userId, sessionId), following.session);
        return { feedback, mastered: false, step: following.step, mastery: r.mastery };
    }

    // Held-out test items. Students never see the answer key here either.
    async function testItems(userId, conceptId) {
        const concept = getConcept(conceptId);
        if (!concept) throw new Error('מושג לא מוכר.');
        return concept.test.map((item) => ({ id: item.id, prompt: item.prompt, choices: item.choices.map((c) => c.text) }));
    }

    async function submitTest(userId, conceptId, kind, answers) {
        if (!['pre', 'post', 'delayed'].includes(kind)) throw new Error('סוג מבחן לא תקין.');
        const score = testScore(conceptId, answers, 'test');
        await db.set(`${resultPrefix()}${userId}/${conceptId}/${kind}-${now().toISOString()}-${uid()}`, {
            userId, conceptId, kind, score, at: now().toISOString()
        });
        return { score };
    }

    // Aggregate report. For each student, the gain is post minus pre, averaged
    // over the concepts where both were taken. Arms are recomputed from the
    // student id, so the report uses the same assignment the app used.
    async function report() {
        const keys = await db.list(resultPrefix());
        const byUser = new Map();
        for (const key of keys) {
            const r = await db.get(key);
            if (!r) continue;
            const perConcept = byUser.get(r.userId) ?? new Map();
            const entry = perConcept.get(r.conceptId) ?? {};
            if (!(r.kind in entry)) entry[r.kind] = r.score;
            perConcept.set(r.conceptId, entry);
            byUser.set(r.userId, perConcept);
        }
        const gains = { tutor: [], control: [] };
        for (const [userId, perConcept] of byUser) {
            const deltas = [];
            for (const entry of perConcept.values()) {
                if (entry.pre !== undefined && entry.post !== undefined) deltas.push(entry.post - entry.pre);
            }
            if (!deltas.length) continue;
            gains[armFor(userId)].push(deltas.reduce((a, b) => a + b, 0) / deltas.length);
        }
        return { experimentId, students: byUser.size, ...compareArms(gains.tutor, gains.control) };
    }

    return { course, start, hint, answer: answerItem, testItems, submitTest, report, armFor };
}

// Production wiring: real storage, and the Claude explainer when a key is set.
export async function productionTutor() {
    const { getDb } = await import('../pilot/db.js');
    let ai = null;
    if (process.env.ANTHROPIC_API_KEY) {
        const { default: Anthropic } = await import('@anthropic-ai/sdk');
        ai = claudeExplainer(new Anthropic());
    }
    return createTutorService({ db: await getDb(), ai });
}
