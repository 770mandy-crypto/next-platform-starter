import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { LEGAL_MAX_TOKENS, LEGAL_MODEL, LEGAL_SYSTEM_PROMPT, isLegalConfigured, validateLegalMessages } from '../../../lib/legal/engine.js';
import { legalAccounts, legalUserFromRequest } from '../../../lib/legal/accounts.js';
import { readJson, route } from '../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// Questions per signed-in user per day. Every question is billed to
// ANTHROPIC_API_KEY, so this is the cap on what one account can cost.
const LEGAL_DAILY_LIMIT = { limit: 30, windowMs: 24 * 60 * 60_000 };

// Across all users, per day. A cost ceiling for the whole service, so a surge of
// sign-ups cannot run up the bill. Set LEGAL_GLOBAL_DAILY_LIMIT to change it.
const LEGAL_GLOBAL_DAILY_LIMIT = { limit: Number(process.env.LEGAL_GLOBAL_DAILY_LIMIT) || 500, windowMs: 24 * 60 * 60_000 };

// POST { messages: [{ role, content }] } -> { text } | { error }
// Requires a signed-in account (see app/api/legal/auth/*).
export const POST = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }

    if (!isLegalConfigured()) {
        return NextResponse.json({ error: 'not_configured' }, { status: 503 });
    }

    if (!(await legalAccounts.consumeLimit(`legal:user:${user.id}`, LEGAL_DAILY_LIMIT))) {
        return NextResponse.json({ error: 'daily_limit' }, { status: 429 });
    }

    if (!(await legalAccounts.consumeLimit('legal:all', LEGAL_GLOBAL_DAILY_LIMIT))) {
        return NextResponse.json({ error: 'service_busy' }, { status: 429 });
    }

    const body = await readJson(request);
    const checked = validateLegalMessages(body?.messages, body?.document);
    if (!checked.ok) {
        return NextResponse.json({ error: checked.error }, { status: 400 });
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
        if (!text) return NextResponse.json({ error: 'empty_reply' }, { status: 502 });
        return NextResponse.json({ text });
    } catch (err) {
        console.error('[legal] model call failed', err?.status ?? '', err?.message ?? err);
        return NextResponse.json({ error: 'model_failed' }, { status: 502 });
    }
});
