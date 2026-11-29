// A student's learning track: for each chosen subject, a short ordered list of
// units. Curated units come first (they are checked by hand). If AI is
// configured, Claude plans the rest of the subject for this grade and age, and
// each planned lesson is written the first time a student opens it.

import { z } from 'zod';
import { ageBand } from './subjects.js';

export const MAX_AI_UNITS = 4;
export const LESSONS_PER_UNIT = 3;

const PlanSchema = z.object({
    units: z.array(z.object({
        title: z.string().min(2).max(60),
        lessons: z.array(z.string().min(3).max(120)).min(1).max(LESSONS_PER_UNIT)
    })).min(2).max(MAX_AI_UNITS)
});

export function planPrompt({ grade, subjectLabel }) {
    const band = ageBand(grade);
    return [
        `כיתה: ${grade} (${band.label})`,
        `מקצוע: ${subjectLabel}`,
        `סגנון לגיל הזה: ${band.guidance}`,
        '',
        'תכננו מסלול לימוד למקצוע הזה לתלמיד בכיתה הזו: בין 2 ל-4 יחידות לפי הסדר הלימודי הנכון, בכל יחידה 1-3 שיעורים.',
        'כל שיעור הוא נושא קצר וברור שאפשר ללמד בשיעור אחד (עד 120 תווים).',
        'החזירו JSON בלבד בצורה: { "units": [{ "title": string, "lessons": string[] }] }.'
    ].join('\n');
}

export function parsePlan(text) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('no JSON in plan output');
    return PlanSchema.parse(JSON.parse(text.slice(start, end + 1)));
}

export async function planSubject({ client, grade, subjectLabel, model = 'claude-sonnet-5-5' }) {
    const response = await client.messages.create({
        model,
        max_tokens: 1500,
        system: 'את/ה מתכנן/ת מסלולי לימוד לתלמידים בישראל, בעברית, לפי תוכנית הלימודים. החזר/י JSON בלבד.',
        messages: [{ role: 'user', content: planPrompt({ grade, subjectLabel }) }]
    });
    const text = response.content.find((b) => b.type === 'text')?.text ?? '';
    return parsePlan(text);
}
