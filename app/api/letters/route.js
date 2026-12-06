import { NextResponse } from 'next/server';
import { consumeLimit } from 'lib/pilot/auth';
import { clientIp, HttpError, requireUser } from 'lib/pilot/http';
import { MAX_BODY_BYTES, parseLetterRequest, RequestError } from 'lib/letters/request';
import { isWriterConfigured, writeLetter } from 'lib/letters/writer';
import { listLetters, saveLetter } from 'lib/letters/store';
import { ndjsonResponse } from 'lib/research/response';

export const dynamic = 'force-dynamic';

// Letters per address per day: caps the cost of anonymous abuse.
const DAILY_LIMIT = () => Number(process.env.LETTERS_DAILY_LIMIT) || 8;
// Letters per account per day, whatever the address.
const ACCOUNT_DAILY_LIMIT = () => Number(process.env.LETTERS_ACCOUNT_DAILY_LIMIT) || 20;
const DAY = 24 * 60 * 60_000;

const fail = (message, status) => NextResponse.json({ error: message }, { status });

// Lists the signed-in user's saved letters, newest first.
export async function GET(request) {
    try {
        const user = await requireUser(request);
        return NextResponse.json({ letters: await listLetters(user.id) });
    } catch (error) {
        if (error instanceof HttpError) return fail(error.message, error.status);
        console.error('Letters list failed:', error);
        return fail('השירות לא זמין כרגע. נסו שוב בעוד כמה דקות.', 503);
    }
}

// Writes one letter for a signed-in user. Everything that can refuse runs first
// and answers with a JSON error; then the research and the letter stream as
// newline-delimited JSON events (see lib/letters/writer.js). The finished letter
// is saved to the account before its event reaches the browser.
export async function POST(request) {
    let user;
    try {
        user = await requireUser(request);
    } catch (error) {
        return fail(error.message, error.status ?? 401);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail('הבקשה גדולה מדי. נסו קובץ מצורף קטן יותר.', 413);
    let input;
    try {
        input = parseLetterRequest(JSON.parse(raw || '{}'));
    } catch (error) {
        if (error instanceof RequestError) return fail(error.message, error.status);
        return fail('הבקשה לא תקינה.', 400);
    }
    if (!isWriterConfigured()) return fail('כותב המכתבים עדיין לא מחובר: חסר מפתח ANTHROPIC_API_KEY בהגדרות האתר.', 503);
    try {
        const [byAddress, byAccount] = await Promise.all([
            consumeLimit(`letters:${clientIp(request)}`, { limit: DAILY_LIMIT(), windowMs: DAY }),
            consumeLimit(`letters:user:${user.id}`, { limit: ACCOUNT_DAILY_LIMIT(), windowMs: DAY })
        ]);
        if (!byAddress || !byAccount) return fail('הגעתם למכסת המכתבים היומית. אפשר לנסות שוב מחר.', 429);
    } catch (error) {
        console.error('Letters rate limit unavailable:', error);
        return fail('השירות לא זמין כרגע. נסו שוב בעוד כמה דקות.', 503);
    }

    async function* writeAndSave(signal) {
        for await (const event of writeLetter({ input, signal })) {
            if (event.type === 'letter') {
                try {
                    // Only the request text is kept: the attachment and the sender's name are not.
                    await saveLetter(user.id, {
                        kind: input.kind,
                        situation: input.situation,
                        recipientHint: input.recipientHint,
                        letter: event.letter
                    });
                } catch (error) {
                    // The letter is still delivered; only the saved copy is lost.
                    console.error('Saving letter failed:', error);
                }
            }
            yield event;
        }
    }
    return ndjsonResponse(request, writeAndSave, 'Letter writing');
}
