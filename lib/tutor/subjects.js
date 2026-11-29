// Subjects a student can add to their track. Presets have fixed ids and labels;
// anything else typed by the student becomes a custom subject with a stable id
// derived from its label, so the same label always maps to the same track.

import { createHash } from 'node:crypto';

export const PRESET_SUBJECTS = [
    { id: 'math', label: 'מתמטיקה' },
    { id: 'hebrew', label: 'עברית' },
    { id: 'english', label: 'אנגלית' },
    { id: 'science', label: 'מדעים' },
    { id: 'history', label: 'היסטוריה' },
    { id: 'tanakh', label: 'תנ״ך' },
    { id: 'mishna', label: 'משנה' },
    { id: 'gemara', label: 'גמרא' }
];

export const MAX_SUBJECTS = 6;
const PRESET_BY_LABEL = new Map(PRESET_SUBJECTS.map((s) => [s.label, s.id]));
const PRESET_BY_ID = new Map(PRESET_SUBJECTS.map((s) => [s.id, s.label]));

export function subjectIdFor(label) {
    const clean = String(label).trim();
    if (PRESET_BY_LABEL.has(clean)) return PRESET_BY_LABEL.get(clean);
    return `c-${createHash('sha256').update(clean).digest('hex').slice(0, 10)}`;
}

export function isSubjectId(id) {
    return typeof id === 'string' && /^(?:[a-z]{2,20}|c-[a-f0-9]{10})$/.test(id);
}

// Accepts preset ids or free-text labels. Returns [{ id, label }] without duplicates.
export function normalizeSubjects(input) {
    if (!Array.isArray(input)) throw Object.assign(new Error('צריך לבחור לפחות מקצוע אחד.'), { status: 400 });
    const seen = new Map();
    for (const raw of input) {
        const text = String(raw ?? '').trim();
        if (!text) continue;
        if (text.length > 40) throw Object.assign(new Error('שם מקצוע ארוך מדי (עד 40 תווים).'), { status: 400 });
        const id = PRESET_BY_ID.has(text) ? text : subjectIdFor(text);
        const label = PRESET_BY_ID.get(id) ?? text;
        if (!seen.has(id)) seen.set(id, { id, label });
    }
    const list = [...seen.values()];
    if (!list.length) throw Object.assign(new Error('צריך לבחור לפחות מקצוע אחד.'), { status: 400 });
    if (list.length > MAX_SUBJECTS) throw Object.assign(new Error(`אפשר עד ${MAX_SUBJECTS} מקצועות.`), { status: 400 });
    return list;
}

// Reading level and tone for a grade. Used in every prompt so the same subject
// reads differently for a first grader and a twelfth grader.
export function ageBand(grade) {
    if (grade <= 2) return { id: 'early', label: 'ילדי גן וכיתות א׳–ב׳', guidance: 'משפטים קצרים מאוד, דוגמאות מהבית ומהגן, שאלות עם תמונות במחשבה. ללא מונחים מופשטים.' };
    if (grade <= 5) return { id: 'middle', label: 'כיתות ג׳–ה׳', guidance: 'משפטים פשוטים, דוגמאות מהחיים הקרובים, הסברים צעד אחר צעד, מונחים חדשים עם הסבר קצר.' };
    if (grade <= 9) return { id: 'older', label: 'כיתות ו׳–ט׳', guidance: 'הסבר מלא עם נימוק, דוגמאות מגוונות, שאלות שדורשות חשיבה על טעויות נפוצות.' };
    return { id: 'teen', label: 'כיתות י׳–י״ב', guidance: 'שפה מדויקת ומקצועית, הסבר עם נימוק ועומק, שאלות בסגנון בחינה, התייחסות להקשרים רחבים.' };
}
