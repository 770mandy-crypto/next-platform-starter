// Writes a full lesson with Claude: teaching text, a slide deck, and a quiz.
// The output is checked against a schema and against the tutor's own rules
// (exactly one right answer per question, every wrong answer names its
// misconception) before it is turned into a concept the engine can run.
// A lesson that fails the checks is never stored.

import { createHash } from 'node:crypto';
import { z } from 'zod';
import { validateContent } from './content.js';
import { ageBand } from './subjects.js';

export const LESSON_MODEL = 'claude-sonnet-5-5';
export const PRACTICE_COUNT = 4;
export const TEST_COUNT = 3;

const Misconception = z.object({
    id: z.string().regex(/^[a-z][a-z0-9-]{2,40}$/),
    name: z.string().min(2).max(120),
    explanations: z.array(z.string().min(5)).min(2).max(3)
});

const Choice = z.object({
    text: z.string().min(1).max(120),
    correct: z.boolean(),
    misconception: Misconception.optional()
});

const Question = z.object({
    prompt: z.string().min(3).max(300),
    hint: z.string().min(3).max(200),
    choices: z.array(Choice).min(2).max(4)
});

export const LessonSchema = z.object({
    title: z.string().min(2).max(80),
    summary: z.string().min(5).max(300),
    teaching: z.array(z.string().min(5)).min(2).max(8),
    slides: z.array(z.object({ title: z.string().min(1).max(60), bullets: z.array(z.string().min(1)).min(1).max(6) })).min(3).max(8),
    questions: z.array(Question).length(PRACTICE_COUNT + TEST_COUNT)
}).superRefine((lesson, ctx) => {
    lesson.questions.forEach((q, i) => {
        const correct = q.choices.filter((c) => c.correct).length;
        if (correct !== 1) ctx.addIssue({ code: 'custom', path: ['questions', i], message: 'exactly one correct choice is required' });
        q.choices.forEach((c, j) => {
            if (!c.correct && !c.misconception) ctx.addIssue({ code: 'custom', path: ['questions', i, 'choices', j], message: 'wrong choice needs a misconception' });
        });
    });
    const texts = new Set(lesson.questions.map((q) => q.prompt));
    if (texts.size !== lesson.questions.length) ctx.addIssue({ code: 'custom', path: ['questions'], message: 'questions must be distinct' });
});

const SYSTEM = [
    'את/ה כותב/ת שיעורים לתלמידים בישראל, בעברית, לפי תוכנית הלימודים.',
    'החזר/י JSON בלבד, בלי טקסט לפני או אחרי, בהתאם לסכמה שתתואר.',
    'שאלות 1-4 הן תרגול. שאלות 5-7 הן מבחן על אותו נושא, עם מספרים וניסוחים אחרים.',
    'בכל שאלה בדיוק תשובה נכונה אחת. לכל תשובה שגויה יש "misconception": טעות נפוצה אמיתית שתלמידים עושים, עם שם קצר וההסבר שמתקן אותה (שני משפטים, כל אחד בדוגמה מחיי היומיום).',
    'השיעור מתאים לגיל הכיתה, קצר ומדויק. השקפים הם תקציר ברור של השיעור.'
].join('\n');

function promptFor({ grade, subjectLabel, topic }) {
    const band = ageBand(grade);
    return [
        `כיתה: ${grade} (${band.label})`,
        `מקצוע: ${subjectLabel}`,
        `סגנון לגיל הזה: ${band.guidance}`,
        `נושא השיעור: ${topic}`,
        '',
        'סכמה:',
        '{ "title": string, "summary": string, "teaching": string[] (2-8 פסקאות),',
        '  "slides": [{ "title": string, "bullets": string[] }] (3-8 שקפים),',
        '  "questions": [{ "prompt": string, "hint": string,',
        '     "choices": [{ "text": string, "correct": boolean, "misconception"?: { "id": string (אנגלית, מקפים), "name": string, "explanations": string[2] } }] }] (בדיוק 7 שאלות) }'
    ].join('\n');
}

export function parseLessonJson(text) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('no JSON object in the model output');
    return JSON.parse(text.slice(start, end + 1));
}

// Calls the model, checks the result, and retries once with the reasons.
export async function generateLesson({ client, grade, subject, subjectLabel = subject, topic, model = LESSON_MODEL, maxAttempts = 2 }) {
    if (!client) throw Object.assign(new Error('lesson generation needs ANTHROPIC_API_KEY'), { status: 503 });
    let messages = [{ role: 'user', content: promptFor({ grade, subjectLabel, topic }) }];
    let lastError = null;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const response = await client.messages.create({ model, max_tokens: 6000, system: SYSTEM, messages });
        const text = response.content.find((b) => b.type === 'text')?.text ?? '';
        try {
            return LessonSchema.parse(parseLessonJson(text));
        } catch (error) {
            lastError = error;
            messages = [
                ...messages,
                { role: 'assistant', content: text || '(empty)' },
                { role: 'user', content: `הפלט לא עבר בדיקה: ${String(error.message).slice(0, 800)}. החזר/י את ה-JSON המתוקן בלבד.` }
            ];
        }
    }
    throw new Error(`lesson could not be generated: ${lastError?.message ?? 'unknown error'}`);
}

export function lessonId({ grade, subject, topic }) {
    const digest = createHash('sha256').update(`${grade}|${subject}|${topic.trim()}`).digest('hex').slice(0, 12);
    return `gen.g${grade}.${subject}.${digest}`;
}

// Turns a checked lesson into the concept shape the engine and tutor use.
export function toConcept(lesson, { id, grade, subject, topic }) {
    const misconceptions = {};
    const usedIds = new Set();
    const keyFor = (m) => {
        let key = m.id;
        let n = 2;
        while (usedIds.has(key)) key = `${m.id}-${n++}`;
        usedIds.add(key);
        return key;
    };
    const questionsToItems = (questions, prefix) => questions.map((q, i) => ({
        id: `${id}-${prefix}${i + 1}`,
        prompt: q.prompt,
        hint: q.hint,
        choices: q.choices.map((c) => {
            if (c.correct) return { text: c.text, correct: true };
            const key = keyFor(c.misconception);
            misconceptions[key] = misconceptions[key] ?? { name: c.misconception.name, explanations: c.misconception.explanations };
            return { text: c.text, misconception: key };
        })
    }));
    const concept = {
        id,
        subject,
        grades: [grade, grade],
        title: lesson.title,
        lesson: lesson.summary,
        teaching: lesson.teaching,
        slides: lesson.slides,
        generatedFrom: topic,
        misconceptions,
        practice: questionsToItems(lesson.questions.slice(0, PRACTICE_COUNT), 'p'),
        test: questionsToItems(lesson.questions.slice(PRACTICE_COUNT), 't')
    };
    const problems = validateContent([concept]);
    if (problems.length) throw new Error(`generated lesson failed checks: ${problems.join('; ')}`);
    return concept;
}
