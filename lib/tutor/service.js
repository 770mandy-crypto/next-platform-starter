// Ties the tutoring engine to storage, the curriculum, AI lesson generation,
// and the measurement design.
//
// Two arms, assigned by assignArm() from the student id:
//   tutor   - a wrong answer gets the explanation for the misconception behind
//             it, personalized by the AI explainer when one is configured.
//   control - the same items and the same feedback on the right answer, but the
//             explanation is the lesson's generic summary, the same for everyone.
//
// Tests follow a fixed schedule per lesson: pre, then post, then delayed (at
// least DELAY_DAYS after the post-test). The server decides which test is due,
// so students cannot repeat or skip a measurement.

import { getConcept, registerConcept, lessonContent } from './content.js';
import { normalizeSubjects, isSubjectId, PRESET_SUBJECTS } from './subjects.js';
import { planSubject } from './track.js';
import { chatSystemPrompt, chatReply, MAX_MESSAGE_CHARS } from './chat.js';
import { startLessonVideo, refreshLessonVideo } from './video.js';
import {
    newMastery, startSession, nextItem, requestHint, answer, explain, claudeExplainer
} from './engine.js';
import { assignArm, testScore, compareArms } from './experiment.js';
import { curatedFor, gradeOverview as curatedGradeOverview } from './curriculum.js';
import { generateLesson, lessonId, toConcept } from './generate.js';

export const EXPERIMENT_ID = 'tutor-v1';
export const DELAY_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const masteryKey = (userId, conceptId) => `tutor/mastery/${userId}/${conceptId}`;
const sessionKey = (userId, sessionId) => `tutor/session/${userId}/${sessionId}`;
const eventPrefix = (userId) => `tutor/event/${userId}/`;
const resultPrefix = (userId, conceptId) => (userId && conceptId ? `tutor/result/${userId}/${conceptId}/` : 'tutor/result/');
const lessonKey = (id) => `tutor/lesson/${id}`;
const profileKey = (userId) => `tutor/profile/${userId}`;
const trackKey = (userId) => `tutor/track/${userId}`;
const chatKey = (userId) => `tutor/chat/${userId}`;
const videoKey = (lessonId) => `tutor/video/${lessonId}`;

// Errors a student can fix (wrong input, unknown lesson) carry a status so the
// API returns the message instead of a generic server error.
export function userError(message, status = 400) {
    return Object.assign(new Error(message), { status });
}

const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16);

// Storage and clients are injected so the service can be tested offline.
export function createTutorService({
    db, ai = null, llm = null, video = null, experimentId = EXPERIMENT_ID, now = () => new Date(), delayDays = DELAY_DAYS
}) {
    const log = (userId, type, data) =>
        db.set(`${eventPrefix(userId)}${now().toISOString()}-${uid()}`, { userId, type, at: now().toISOString(), ...data });

    const armFor = (userId) => assignArm(userId, experimentId);

    // Generated lessons live in storage; load one into the registry on demand.
    async function ensureConcept(conceptId) {
        const known = getConcept(conceptId);
        if (known) return known;
        const stored = await db.get(lessonKey(conceptId));
        if (!stored) return null;
        return registerConcept(stored.concept);
    }

    async function requireConcept(conceptId) {
        const concept = await ensureConcept(conceptId);
        if (!concept) throw userError('מושג לא מוכר.');
        return concept;
    }

    const loadMastery = async (userId, conceptId) =>
        (await db.get(masteryKey(userId, conceptId))) ?? newMastery(conceptId);

    const loadSession = async (userId, sessionId) => {
        const session = await db.get(sessionKey(userId, sessionId));
        if (!session) throw userError('הסשן לא נמצא. התחילו תרגול מחדש.');
        return session;
    };

    async function lessonStatus(userId, conceptId) {
        const raw = await db.get(masteryKey(userId, conceptId));
        return raw ? { status: raw.status, attempts: raw.attempts } : { status: 'new', attempts: 0 };
    }

    // Which measurement is due for this lesson right now, or null.
    async function nextTestKind(userId, conceptId) {
        const results = await db.list(resultPrefix(userId, conceptId));
        const kinds = {};
        for (const key of results) {
            const r = await db.get(key);
            if (r && !(r.kind in kinds)) kinds[r.kind] = r;
        }
        if (!kinds.pre) return 'pre';
        if (!kinds.post) return 'post';
        if (!kinds.delayed && now() - new Date(kinds.post.at) >= delayDays * DAY_MS) return 'delayed';
        return null;
    }

    // The curriculum view for one grade and subject: curated units first, then
    // lessons the AI generated for this grade and subject.
    async function curriculum(userId, grade, subject) {
        const units = [];
        for (const u of curatedFor(grade, subject)) {
            const lessons = [];
            for (const conceptId of u.concepts) {
                const concept = await requireConcept(conceptId);
                lessons.push({ id: conceptId, title: concept.title, ...(await lessonStatus(userId, conceptId)) });
            }
            units.push({ id: u.id, title: u.title, lessons });
        }
        const generated = [];
        for (const key of await db.list('tutor/lesson/')) {
            const stored = await db.get(key);
            if (!stored || stored.grade !== grade || stored.subject !== subject) continue;
            generated.push({ id: stored.concept.id, title: stored.concept.title, topic: stored.topic, ...(await lessonStatus(userId, stored.concept.id)) });
        }
        return { grade, subject, units, generated };
    }

    async function gradeOverview() {
        return curatedGradeOverview();
    }

    // Lesson page: teaching text, slides, and the state of mastery and tests.
    // Teachers also get the answer key with the misconception behind each wrong choice.
    async function lesson(userId, conceptId, { teacher = false } = {}) {
        const concept = await requireConcept(conceptId);
        const body = lessonContent(concept);
        const view = {
            id: concept.id,
            subject: concept.subject,
            grades: concept.grades,
            title: body.title,
            teaching: body.teaching,
            slides: body.slides,
            ...(await lessonStatus(userId, conceptId)),
            testKind: await nextTestKind(userId, conceptId)
        };
        if (teacher) {
            const key = (items) => items.map((item) => ({
                id: item.id,
                prompt: item.prompt,
                choices: item.choices.map((c) => ({
                    text: c.text,
                    correct: Boolean(c.correct),
                    misconception: c.correct ? null : concept.misconceptions[c.misconception].name
                }))
            }));
            view.answerKey = { practice: key(concept.practice), test: key(concept.test) };
        }
        return view;
    }

    async function start(userId, conceptId) {
        const concept = await requireConcept(conceptId);
        const sessionId = uid();
        const next = nextItem(startSession(concept.id, { sessionId, now: now() }));
        await db.set(sessionKey(userId, sessionId), next.session);
        await log(userId, 'start', { conceptId: concept.id, sessionId, arm: armFor(userId) });
        return { sessionId, step: next.step, mastery: await loadMastery(userId, concept.id) };
    }

    async function hint(userId, sessionId) {
        const session = await loadSession(userId, sessionId);
        await requireConcept(session.conceptId);
        const r = requestHint(session);
        await db.set(sessionKey(userId, sessionId), r.session);
        await log(userId, 'hint', { conceptId: session.conceptId, sessionId, itemId: session.current.id });
        return { hint: r.hint };
    }

    async function answerItem(userId, sessionId, choiceIndex) {
        const session = await loadSession(userId, sessionId);
        const concept = await requireConcept(session.conceptId);
        const item = session.current;
        const mastery = await loadMastery(userId, session.conceptId);
        const r = answer(session, mastery, choiceIndex, { now: now() });
        await log(userId, 'answer', {
            conceptId: session.conceptId, sessionId, itemId: item.id, choiceIndex,
            correct: r.feedback.correct, hinted: r.feedback.hinted, arm: armFor(userId)
        });
        await db.set(masteryKey(userId, session.conceptId), r.mastery);

        const correctText = item.choices.find((c) => c.correct).text;
        let feedback = {
            correct: r.feedback.correct,
            hinted: Boolean(session.hinted),
            correctText: r.feedback.correct ? null : correctText
        };

        if (r.next.type === 'explain') {
            const explanation = armFor(userId) === 'tutor'
                ? await explain({ conceptId: concept.id, misconception: r.next.misconception, angle: r.next.angle, ai, profile: { userId } })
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

    // Held-out test items for the test that is due. Answers are never included.
    async function testItems(userId, conceptId) {
        const concept = await requireConcept(conceptId);
        const kind = await nextTestKind(userId, concept.id);
        if (!kind) return { kind: null, items: [] };
        return {
            kind,
            items: concept.test.map((item) => ({ id: item.id, prompt: item.prompt, choices: item.choices.map((c) => c.text) }))
        };
    }

    async function submitTest(userId, conceptId, kind, answers) {
        const concept = await requireConcept(conceptId);
        const due = await nextTestKind(userId, concept.id);
        if (kind !== due) throw userError(due ? `המבחן הבא הוא ${due}.` : 'כל המבחנים לשיעור הזה הושלמו.');
        const score = testScore(concept.id, answers, 'test');
        await db.set(`${resultPrefix(userId, concept.id)}${kind}-${now().toISOString()}-${uid()}`, {
            userId, conceptId: concept.id, kind, score, at: now().toISOString()
        });
        return { score, nextKind: await nextTestKind(userId, concept.id) };
    }

    // Asks Claude for a full lesson on grade + subject + topic, checks it, and stores it.
    async function generate(userId, { grade, subject, subjectLabel, topic }) {
        if (!Number.isInteger(grade) || grade < 1 || grade > 12) throw userError('כיתה לא תקינה.');
        if (!isSubjectId(subject)) throw userError('מקצוע לא מוכר.');
        const cleanTopic = String(topic ?? '').trim();
        if (cleanTopic.length < 3 || cleanTopic.length > 120) throw userError('הנושא צריך להיות בין 3 ל-120 תווים.');
        if (!llm) throw userError('יצירת שיעורים דורשת הגדרת ANTHROPIC_API_KEY.', 503);

        const id = lessonId({ grade, subject, topic: cleanTopic });
        const existing = await db.get(lessonKey(id));
        if (existing) return { id, title: existing.concept.title, created: false };

        const lesson = await generateLesson({ client: llm, grade, subject, subjectLabel: subjectLabel ?? subject, topic: cleanTopic });
        const concept = toConcept(lesson, { id, grade, subject, topic: cleanTopic });
        await db.set(lessonKey(id), { concept, grade, subject, topic: cleanTopic, createdBy: userId, createdAt: now().toISOString() });
        registerConcept(concept);
        await log(userId, 'generate', { conceptId: id, grade, subject });
        return { id, title: concept.title, created: true };
    }

    // Aggregate report. For each student: the gain from pre to post, averaged
    // over the lessons where both were taken. Arms are recomputed from the id.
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


    // ---- Personal track -------------------------------------------------

    // Builds the track for a grade and a list of subjects. Curated units come
    // first; when AI is configured, each subject also gets planned units. A
    // planning failure only affects that subject, and is reported in the track.
    async function savePlan(userId, { grade, subjects, notes = '' }) {
        const g = Number(grade);
        if (!Number.isInteger(g) || g < 1 || g > 12) throw userError('כיתה צריכה להיות בין 1 ל-12.');
        const list = normalizeSubjects(subjects);
        const presetIds = new Set(PRESET_SUBJECTS.map((p) => p.id));

        const built = await Promise.all(list.map(async (subject) => {
            const units = [];
            if (presetIds.has(subject.id)) {
                for (const u of curatedFor(g, subject.id)) {
                    const lessons = [];
                    for (const conceptId of u.concepts) {
                        const concept = await requireConcept(conceptId);
                        lessons.push({ kind: 'curated', id: conceptId, title: concept.title });
                    }
                    units.push({ id: u.id, title: u.title, lessons });
                }
            }
            let planError = null;
            if (llm) {
                try {
                    const plan = await planSubject({ client: llm, grade: g, subjectLabel: subject.label });
                    plan.units.forEach((u, ui) => {
                        units.push({
                            id: `ai-${subject.id}-${ui}`,
                            title: u.title,
                            lessons: u.lessons.map((topic) => ({
                                kind: 'ai',
                                topic,
                                id: lessonId({ grade: g, subject: subject.id, topic })
                            }))
                        });
                    });
                } catch (error) {
                    planError = 'לא הצלחנו לתכנן את המקצוע הזה עכשיו. נסו שוב מאוחר יותר.';
                    console.error('Tutor plan failed:', error?.message);
                }
            }
            return { id: subject.id, label: subject.label, units, planError, needsAi: units.length === 0 && !llm };
        }));

        const cleanNotes = String(notes ?? '').trim().slice(0, 2000);
        const profile = { grade: g, subjects: list, notes: cleanNotes, updatedAt: now().toISOString() };
        const track = { grade: g, subjects: built, createdAt: now().toISOString() };
        await db.set(profileKey(userId), profile);
        await db.set(trackKey(userId), track);
        await log(userId, 'plan', { grade: g, subjects: list.map((s) => s.id) });
        return currentTrack(userId);
    }

    // The track with live statuses. Null when the student has not chosen a grade yet.
    async function currentTrack(userId) {
        const profile = await db.get(profileKey(userId));
        const stored = await db.get(trackKey(userId));
        if (!profile || !stored) return null;
        const subjects = [];
        for (const subject of stored.subjects) {
            const units = [];
            for (const unit of subject.units) {
                const lessons = [];
                for (const lesson of unit.lessons) {
                    const ready = lesson.kind === 'curated' ? true : Boolean(await db.get(lessonKey(lesson.id)));
                    lessons.push({ ...lesson, ready, ...(await lessonStatus(userId, lesson.id)) });
                }
                units.push({ ...unit, lessons });
            }
            const total = units.reduce((n, u) => n + u.lessons.length, 0);
            const mastered = units.reduce((n, u) => n + u.lessons.filter((l) => l.status === 'mastered').length, 0);
            subjects.push({ ...subject, units, progress: total ? mastered / total : 0, total, mastered });
        }
        return { grade: profile.grade, subjects: subjects.map((s) => ({ ...s })), updatedAt: profile.updatedAt };
    }

    // Opens a track lesson. Curated lessons open as they are. Planned lessons are
    // written the first time a student opens them, then reused by everyone.
    async function openTrackLesson(userId, { subjectId, unitId, index }) {
        const profile = await db.get(profileKey(userId));
        const stored = await db.get(trackKey(userId));
        if (!profile || !stored) throw userError('עדיין אין מסלול. בחרו כיתה ומקצועות.');
        const subject = stored.subjects.find((s) => s.id === subjectId);
        const unit = subject?.units.find((u) => u.id === unitId);
        const lesson = unit?.lessons[Number(index)];
        if (!lesson) throw userError('השיעור לא נמצא במסלול.', 404);
        if (lesson.kind === 'curated') return { id: lesson.id };
        if (await db.get(lessonKey(lesson.id))) return { id: lesson.id };
        if (!llm) throw userError('יצירת שיעור חדש דורשת הגדרת ANTHROPIC_API_KEY.', 503);
        const result = await generate(userId, { grade: profile.grade, subject: subjectId, subjectLabel: subject.label, topic: lesson.topic });
        return { id: result.id };
    }



    // ---- Lesson videos ---------------------------------------------------

    // Returns the lesson's video, starting it the first time anyone asks. Shared per lesson.
    async function lessonVideo(userId, conceptId) {
        const concept = await requireConcept(conceptId);
        if (!video) throw userError('הסרטונים דורשים הגדרת REPLICATE_API_TOKEN.', 503);
        let job = await db.get(videoKey(concept.id));
        if (!job) {
            const body = lessonContent(concept);
            job = await startLessonVideo({
                lesson: { title: body.title, slides: body.slides, subjectLabel: concept.subject, grades: concept.grades },
                start: video.start
            });
            await log(userId, 'video-start', { conceptId: concept.id });
        } else if (job.status === 'running') {
            job = await refreshLessonVideo({ job, check: video.check });
        }
        await db.set(videoKey(concept.id), job);
        return { status: job.status, url: job.url ?? null, error: job.error ?? null };
    }

    // ---- Private chat with the teacher ----------------------------------

    async function chatHistory(userId) {
        const stored = (await db.get(chatKey(userId))) ?? { messages: [] };
        return stored.messages;
    }

    async function chatSend(userId, text) {
        const message = String(text ?? '').trim();
        if (!message) throw userError('כתבו הודעה.');
        if (message.length > MAX_MESSAGE_CHARS) throw userError(`ההודעה ארוכה מדי (עד ${MAX_MESSAGE_CHARS} תווים).`);
        const profile = await db.get(profileKey(userId));
        if (!profile) throw userError('קודם בחרו כיתה ומקצועות, ואז אפשר לדבר עם המורה.');
        if (!llm) throw userError('הצ׳אט עם המורה דורש הגדרת ANTHROPIC_API_KEY.', 503);

        const stored = (await db.get(chatKey(userId))) ?? { messages: [] };
        const track = await currentTrack(userId);
        const system = chatSystemPrompt({ profile, track, notes: profile.notes });
        const reply = await chatReply({ client: llm, system, history: stored.messages, message });
        const at = now().toISOString();
        const messages = [...stored.messages, { role: 'user', content: message, at }, { role: 'assistant', content: reply, at }].slice(-80);
        await db.set(chatKey(userId), { messages });
        await log(userId, 'chat', { chars: message.length });
        return { reply, messages };
    }

    return {
        chatHistory, chatSend, lessonVideo,
        savePlan, currentTrack, openTrackLesson, aiEnabled: async () => Boolean(llm),
        curriculum, gradeOverview, lesson, start, hint, answer: answerItem, testItems, submitTest,
        generate, report, armFor, nextTestKind
    };
}

// Production wiring: real storage, Claude for explanations and lessons when a key is set.
export async function productionTutor() {
    const { getDb } = await import('../pilot/db.js');
    let ai = null;
    let llm = null;
    if (process.env.ANTHROPIC_API_KEY) {
        const { default: Anthropic } = await import('@anthropic-ai/sdk');
        llm = new Anthropic();
        ai = claudeExplainer(llm);
    }
    let video = null;
    if (process.env.REPLICATE_API_TOKEN) {
        const providers = await import('../studio/providers.js');
        video = { start: providers.startReplicate, check: providers.checkReplicate };
    }
    return createTutorService({ db: await getDb(), ai, llm, video });
}

