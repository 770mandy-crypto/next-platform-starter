// The student's private AI teacher. Every reply is grounded in what the student
// told us at sign-up (grade, subjects, and notes about their materials), and
// in their track and mastery, so the teacher knows where they are.

import { ageBand } from './subjects.js';

export const CHAT_MODEL = 'claude-sonnet-5-5';
export const MAX_MESSAGE_CHARS = 1000;
export const HISTORY_TURNS = 20;

export function chatSystemPrompt({ profile, track, notes }) {
    const band = ageBand(profile.grade);
    const subjects = profile.subjects.map((s) => s.label).join(', ');
    const weak = (track?.subjects ?? []).flatMap((s) =>
        s.units.flatMap((u) => u.lessons.filter((l) => l.status === 'learning').map((l) => `${s.label}: ${l.title ?? l.topic}`))
    );
    return [
        'את/ה המורה הפרטי/ת של התלמיד/ה. מדברים בעברית, בגובה העיניים, בסבלנות.',
        `כיתה: ${profile.grade} (${band.label}). ${band.guidance}`,
        `מקצועות: ${subjects}.`,
        notes ? `מה התלמיד/ה סיפר/ה על החומר שהוא לומד (השתמשו בזה, ואל תמציאו מעבר לזה):\n${notes}` : 'לא נמסר חומר ספציפי. שאלו את התלמיד מה הוא לומד השבוע.',
        weak.length ? `שיעורים שנמצאים בתרגול כרגע: ${weak.join(' | ')}.` : '',
        'כללים: לא נותנים תשובה סופית לשאלת תרגיל מיד. שואלים שאלה מכוונת, מסבירים את הדרך, ורק אחר כך את התשובה. כשהתלמיד טועה, מחפשים את הטעות שמאחוריה.',
        'אם שאלה לא קשורה ללימודים, מחזירים בנימוס לנושא הלימוד.'
    ].filter(Boolean).join('\n');
}

export async function chatReply({ client, system, history, message, model = CHAT_MODEL }) {
    const messages = [
        ...history.slice(-HISTORY_TURNS).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: message }
    ];
    const response = await client.messages.create({ model, max_tokens: 800, system, messages });
    return response.content.find((b) => b.type === 'text')?.text?.trim() || '';
}
