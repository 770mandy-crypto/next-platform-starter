// The tutoring loop, as pure state transitions. No I/O here: the caller stores
// the session and mastery records, and supplies an optional AI explainer.
//
//   item -> right answer -> next item
//                 \-> wrong answer -> explain the misconception -> next item
//
// Mastery means: STREAK_TO_MASTER correct answers in a row, given without a
// hint, spread over at least SESSIONS_TO_MASTER separate sittings. A hint
// still counts as learning, but it does not count toward mastery.

import { getConcept } from './content.js';

export const STREAK_TO_MASTER = 3;
export const SESSIONS_TO_MASTER = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

export function newMastery(conceptId) {
    return {
        conceptId,
        status: 'learning',
        streak: 0,
        streakSessions: [],
        attempts: 0,
        misconceptions: {},
        masteredAt: null,
        nextReviewAt: null
    };
}

export function startSession(conceptId, { sessionId, now = new Date() }) {
    if (!getConcept(conceptId)) throw new Error(`Unknown concept: ${conceptId}`);
    return {
        conceptId,
        sessionId,
        startedAt: now.toISOString(),
        seen: [],
        current: null,
        hinted: false,
        angle: 0
    };
}

// Show the next practice item the student has not seen yet. When the pool is
// used up it cycles, so a student who keeps going never hits a dead end.
export function nextItem(session) {
    const pool = getConcept(session.conceptId).practice;
    const unseen = pool.filter((item) => !session.seen.includes(item.id));
    const item = (unseen.length ? unseen : pool)[0];
    return {
        session: { ...session, seen: [...session.seen, item.id], current: item, hinted: false },
        step: { type: 'item', item: publicItem(item) }
    };
}

// The student never sees which choice is correct or which misconception a
// distractor stands for.
export function publicItem(item) {
    return { id: item.id, prompt: item.prompt, choices: item.choices.map((c) => c.text) };
}

export function requestHint(session) {
    if (!session.current) throw new Error('No item is open');
    return {
        session: { ...session, hinted: true },
        hint: session.current.hint
    };
}

export function answer(session, mastery, choiceIndex, { now = new Date() } = {}) {
    const item = session.current;
    if (!item) throw new Error('No item is open');
    const choice = item.choices[choiceIndex];
    if (!choice) throw new Error(`Choice ${choiceIndex} does not exist`);

    const m = { ...mastery, attempts: mastery.attempts + 1 };

    if (choice.correct) {
        if (!session.hinted) {
            m.streak += 1;
            m.streakSessions = [...new Set([...m.streakSessions, session.sessionId])];
        }
        const mastered = m.streak >= STREAK_TO_MASTER && m.streakSessions.length >= SESSIONS_TO_MASTER;
        if (mastered && m.status !== 'mastered') {
            m.status = 'mastered';
            m.masteredAt = now.toISOString();
            m.nextReviewAt = new Date(now.getTime() + DAY_MS).toISOString();
        }
        return {
            session: { ...session, current: null },
            mastery: m,
            feedback: { correct: true, hinted: session.hinted },
            next: mastered ? { type: 'mastered' } : { type: 'next' }
        };
    }

    // Wrong answer: the streak resets, and the mistake is named so it can be explained.
    const { misconception } = choice;
    m.streak = 0;
    m.streakSessions = [];
    m.status = 'learning';
    m.misconceptions = { ...m.misconceptions, [misconception]: (m.misconceptions[misconception] ?? 0) + 1 };

    const s = { ...session, current: null, angle: session.angle + 1 };
    return {
        session: s,
        mastery: m,
        feedback: { correct: false },
        next: { type: 'explain', misconception, angle: s.angle }
    };
}

// Explanation for one misconception. `angle` changes on each new wrong answer,
// so the student gets a different way in each time. With an AI explainer the
// text is personal; without one, or if the AI fails, the curated text is used.
export async function explain({ conceptId, misconception, angle, ai, profile }) {
    const concept = getConcept(conceptId);
    const m = concept.misconceptions[misconception];
    const fallback = m.explanations[(angle - 1) % m.explanations.length];
    if (!ai) return { text: fallback, source: 'curated' };
    try {
        const text = (await ai({ concept, misconception: m, angle, profile }))?.trim();
        return text ? { text, source: 'ai' } : { text: fallback, source: 'curated' };
    } catch {
        return { text: fallback, source: 'curated' };
    }
}

// Claude-backed explainer. Injected, so the engine stays testable offline.
export function claudeExplainer(client, { model = 'claude-sonnet-5-5' } = {}) {
    return async ({ concept, misconception, angle, profile }) => {
        const response = await client.messages.create({
            model,
            max_tokens: 400,
            system: [
                'את/ה מורה סבלני/ת. כותבים לתלמיד בעברית פשוטה, בקצרה (עד 4 משפטים).',
                'מטרה: לתקן את הטעות הספציפית שהתלמיד עשה, לא להציף בחומר נוסף.',
                'אל תחשוף את התשובה הנכונה לתרגיל הבא. השתמש/י בדוגמה מחיי היומיום.'
            ].join('\n'),
            messages: [{
                role: 'user',
                content: [
                    `נושא: ${concept.title} (כיתות ${concept.grades[0]}-${concept.grades[1]})`,
                    `הטעות: ${misconception.name}`,
                    `זווית הסבר מספר ${angle} (אם זו כבר הפעם השנייה, הסבירו אחרת מהפעם הקודמת).`,
                    profile?.interests ? `תחומי עניין של התלמיד: ${profile.interests}` : '',
                    `הסבר מבוסס לעזרה: ${misconception.explanations[0]}`
                ].filter(Boolean).join('\n')
            }]
        });
        return response.content.find((b) => b.type === 'text')?.text ?? '';
    };
}

// A mastered concept is due again after a day.
export function isReviewDue(mastery, now = new Date()) {
    return mastery.status === 'mastered' && mastery.nextReviewAt !== null && new Date(mastery.nextReviewAt) <= now;
}
