import { NextResponse } from 'next/server';
import { chatWithList, isAssistantConfigured } from 'lib/my/assistant';
import { HttpError, clip, readJson, requireUser, route } from 'lib/pilot/http';

export const dynamic = 'force-dynamic';

export const POST = route(async (request) => {
    const user = await requireUser(request);
    const body = await readJson(request);
    const message = clip(body?.message, 2000);
    if (!message) throw new HttpError('כתבו הודעה.', 400);
    if (!isAssistantConfigured()) throw new HttpError('העוזר דורש מפתח Claude בהגדרות האתר.', 503);
    const history = (Array.isArray(body?.history) ? body.history : [])
        .filter((t) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.text === 'string')
        .map((t) => ({ role: t.role, text: t.text.slice(0, 2000) }));
    const reply = await chatWithList(user.id, history, message);
    return NextResponse.json({ reply });
});
