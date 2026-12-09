// Turns the knowledge pack into a system prompt and validates what the browser
// sends. No secrets here; the API key is read only in the route.

import { LEGAL_ROLE, LEGAL_RULES } from './knowledge.js';
import { sourcesForPrompt, topicsForPrompt } from './topics.js';

export const LEGAL_MODEL = 'claude-sonnet-5-5';
export const LEGAL_MAX_TOKENS = 2000;

const MAX_MESSAGES = 30;
const MAX_CHARS_PER_MESSAGE = 4000;

export const LEGAL_SYSTEM_PROMPT = `${LEGAL_ROLE}\n${LEGAL_RULES}\nתחומים שאתה מכיר (מפה כללית, לא מקור סמכותי; מספרי סעיפים אסור לצטט מתוך זיכרון):\n${topicsForPrompt()}\nמקורות כלליים לבדיקה: ${sourcesForPrompt()}. אל תמציא קישורים לסעיפים.`.trim();

export function isLegalConfigured() {
    return Boolean(process.env.ANTHROPIC_API_KEY);
}

// Returns { ok: true, messages } or { ok: false, error }.
// The conversation must alternate user/assistant, start and end with the user,
// and stay within size limits so one visitor cannot run up the API bill.
export function validateLegalMessages(input) {
    if (!Array.isArray(input) || input.length === 0) return { ok: false, error: 'no_messages' };
    if (input.length > MAX_MESSAGES) return { ok: false, error: 'too_many_messages' };

    const messages = [];
    for (let i = 0; i < input.length; i += 1) {
        const m = input[i];
        const expectedRole = i % 2 === 0 ? 'user' : 'assistant';
        if (!m || typeof m !== 'object') return { ok: false, error: 'bad_message' };
        if (m.role !== expectedRole) return { ok: false, error: 'bad_role_order' };
        if (typeof m.content !== 'string') return { ok: false, error: 'bad_content' };
        const content = m.content.trim();
        if (!content) return { ok: false, error: 'empty_message' };
        if (content.length > MAX_CHARS_PER_MESSAGE) return { ok: false, error: 'message_too_long' };
        messages.push({ role: expectedRole, content });
    }

    if (messages[messages.length - 1].role !== 'user') return { ok: false, error: 'must_end_with_user' };
    return { ok: true, messages };
}
