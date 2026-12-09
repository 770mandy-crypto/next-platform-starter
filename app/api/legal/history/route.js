import { NextResponse } from 'next/server';
import { legalUserFromRequest } from '../../../../lib/legal/accounts.js';
import { readHistory, saveHistory } from '../../../../lib/legal/history.js';
import { readJson, route } from '../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// GET -> { enabled, messages }
export const GET = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }
    return NextResponse.json(await readHistory(user.id));
});

// PUT { enabled, messages } -> saved state. Turning it off deletes the stored history.
export const PUT = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }
    const body = await readJson(request);
    const result = await saveHistory(user.id, { enabled: body?.enabled === true, messages: body?.messages ?? [] });
    if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
});
