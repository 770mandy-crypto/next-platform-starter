import { NextResponse } from 'next/server';
import { productionTutor } from 'lib/tutor/service';
import { consumeLimit } from 'lib/pilot/auth';
import { HttpError, readJson, requireUser, route } from 'lib/pilot/http';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;
const GENERATE_PER_DAY = 10;

const json = (value) => NextResponse.json(value, { headers: { 'cache-control': 'no-store' } });

// Teachers see the answer key on lesson pages. Listed by email in TUTOR_TEACHER_EMAILS.
function isTeacher(user) {
    const list = (process.env.TUTOR_TEACHER_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    return Boolean(user?.email) && list.includes(String(user.email).toLowerCase());
}

export const GET = route(async (request) => {
    const url = new URL(request.url);
    const params = url.searchParams;

    if (params.get('report') === '1') {
        const token = process.env.TUTOR_ADMIN_TOKEN;
        if (!token || request.headers.get('x-tutor-admin') !== token) throw new HttpError('אין הרשאה.', 403);
        return json(await (await productionTutor()).report());
    }

    const user = await requireUser(request);
    const tutor = await productionTutor();

    if (params.get('lesson')) {
        return json(await tutor.lesson(user.id, params.get('lesson'), { teacher: isTeacher(user) && params.get('teacher') === '1' }));
    }
    if (params.get('grade') && params.get('subject')) {
        return json(await tutor.curriculum(user.id, Number(params.get('grade')), params.get('subject')));
    }
    return json({ grades: await tutor.gradeOverview(), teacher: isTeacher(user) });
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
            return json(await tutor.testItems(user.id, body.conceptId));
        case 'test-submit':
            return json(await tutor.submitTest(user.id, body.conceptId, body.kind, body.answers ?? []));
        case 'generate': {
            const allowed = await consumeLimit(`tutor-gen:${user.id}`, { limit: GENERATE_PER_DAY, windowMs: DAY_MS });
            if (!allowed) throw new HttpError('הגעתם למכסת יצירת השיעורים להיום.', 429);
            return json(await tutor.generate(user.id, { grade: Number(body.grade), subject: body.subject, topic: body.topic }));
        }
        default:
            throw new HttpError('פעולה לא מוכרת.', 400);
    }
});
