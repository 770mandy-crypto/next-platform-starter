import { NextResponse } from 'next/server';
import { legalUserFromRequest } from '../../../../lib/legal/accounts.js';
import { readCases, saveCases } from '../../../../lib/legal/cases.js';
import { readJson, route } from '../../../../lib/pilot/http.js';

export const dynamic = 'force-dynamic';

// GET -> { cases }
export const GET = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }
    return NextResponse.json({ cases: await readCases(user.id) });
});

// PUT { cases } -> saved list. The whole list is replaced after validation.
export const PUT = route(async (request) => {
    const user = await legalUserFromRequest(request);
    if (!user) {
        return NextResponse.json({ error: 'צריך להתחבר כדי להמשיך.' }, { status: 401 });
    }
    const body = await readJson(request);
    const result = await saveCases(user.id, body?.cases);
    if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ cases: result.cases });
});
