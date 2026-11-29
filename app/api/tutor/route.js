import { NextResponse } from 'next/server';
import { productionTutor } from 'lib/tutor/service';
import { HttpError, readJson, requireUser, route } from 'lib/pilot/http';

export const dynamic = 'force-dynamic';

const json = (value) => NextResponse.json(value, { headers: { 'cache-control': 'no-store' } });

// Learner endpoints (signed in). The report is for the researcher and needs
// TUTOR_ADMIN_TOKEN sent as the x-tutor-admin header.
export const GET = route(async (request) => {
    const url = new URL(request.url);
    if (url.searchParams.get('report') === '1') {
        const token = process.env.TUTOR_ADMIN_TOKEN;
        if (!token || request.headers.get('x-tutor-admin') !== token) throw new HttpError('אין הרשאה.', 403);
        return json(await (await productionTutor()).report());
    }
    const user = await requireUser(request);
    return json({ concepts: await (await productionTutor()).course(user.id) });
});

export const POST = route(async (request) => {
    const user = await requireUser(request);
    const body = await readJson(request);
    const tutor = await productionTutor();
    switch (body?.action) {
        case 'start':
            return json(await tutor.start(user.id, body.conceptId));
        case 'hint':
            return json(await tutor.hint(user.id, body.sessionId));
        case 'answer':
            return json(await tutor.answer(user.id, body.sessionId, Number(body.choiceIndex)));
        case 'test-items':
            return json({ items: await tutor.testItems(user.id, body.conceptId) });
        case 'test-submit':
            return json(await tutor.submitTest(user.id, body.conceptId, body.kind, body.answers ?? []));
        default:
            throw new HttpError('פעולה לא מוכרת.', 400);
    }
});
