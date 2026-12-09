import Anthropic from '@anthropic-ai/sdk';
import { LEGAL_MAX_TOKENS, LEGAL_MODEL, LEGAL_SYSTEM_PROMPT, isLegalConfigured, validateLegalMessages } from '../../../lib/legal/engine.js';

export const dynamic = 'force-dynamic';

// POST { messages: [{ role: 'user' | 'assistant', content: string }] }
// -> { text } | { error }
// No login yet: keep /legal unlinked from the public site until accounts and
// per-user rate limits exist, because every request is billed to ANTHROPIC_API_KEY.
export async function POST(request) {
    if (!isLegalConfigured()) {
        return Response.json({ error: 'not_configured' }, { status: 503 });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return Response.json({ error: 'bad_json' }, { status: 400 });
    }

    const checked = validateLegalMessages(body?.messages);
    if (!checked.ok) {
        return Response.json({ error: checked.error }, { status: 400 });
    }

    try {
        const client = new Anthropic();
        const reply = await client.messages.create({
            model: LEGAL_MODEL,
            max_tokens: LEGAL_MAX_TOKENS,
            system: LEGAL_SYSTEM_PROMPT,
            messages: checked.messages
        });
        const text = reply.content
            .filter((block) => block.type === 'text')
            .map((block) => block.text)
            .join('')
            .trim();
        if (!text) return Response.json({ error: 'empty_reply' }, { status: 502 });
        return Response.json({ text });
    } catch (err) {
        console.error('[legal] model call failed', err?.status ?? '', err?.message ?? err);
        return Response.json({ error: 'model_failed' }, { status: 502 });
    }
}
