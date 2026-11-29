import { NextResponse } from 'next/server';
import { productionTutor } from 'lib/tutor/service';
import { PRESET_SUBJECTS } from 'lib/tutor/subjects';
import { consumeLimit } from 'lib/pilot/auth';
import { HttpError, readJson, requireUser, route } from 'lib/pilot/http';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;
// Daily caps per student on AI-backed actions. TUTOR_DAILY_LIMIT overrides both (for testing).
const DAILY_CAP = Number(process.env.TUTOR_DAILY_LIMIT) || null;
const GENERATE_PER_DAY = DAILY_CAP ?? 10;
const PLAN_PER_DAY = DAILY_CAP ?? 20;
const CHAT_PER_DAY = DAILY_CAP ?? 200;

const json = (value) => NextResponse.json(value, { headers: { 'cache-control': 'no-store' } });

// Teachers see the answer key on lesson pages. Listed by email in TUTOR_TEACHER_EMAILS.
function isTeacher(user) {
    const list = (process.env.TUTOR_TEACHER_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    return Boolean(user?.email) && list.includes(String(user.email).toLowerCase());
}

async function limited(bucket, limit, message, user) {
    const allowed = await consumeLimit(`${bucket}:${user.id}`, { limit, windowMs: DAY_MS });
    if (!allowed) throw new HttpError(message, 429);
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

    if (params.get('chat') === '1') {
        return json({ messages: await tutor.chatHistory(user.id) });
    }
    if (params.get('video')) {
        return json(await tutor.lessonVideo(user.id, params.get('video')));
    }
    if (params.get('lesson')) {
        return json(await tutor.lesson(user.id, params.get('lesson'), { teacher: isTeacher(user) && params.get('teacher') === '1' }));
    }
    // Start page: the student's track (null until a grade and subjects are chosen).
    return json({
        track: await tutor.currentTrack(user.id),
        presets: PRESET_SUBJECTS,
        teacher: isTeacher(user),
        aiEnabled: await tutor.aiEnabled()
    });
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
        case 'plan': {
            await limited('tutor-plan', PLAN_PER_DAY, 'הגעתם למכסת בניית המסלולים להיום.', user);
            return json(await tutor.savePlan(user.id, { grade: Number(body.grade), subjects: body.subjects, notes: body.notes }));
        }
        case 'chat': {
            await limited('tutor-chat', CHAT_PER_DAY, 'הגעתם למכסת ההודעות להיום.', user);
            return json(await tutor.chatSend(user.id, body.message));
        }
        case 'open-track-lesson': {
            await limited('tutor-gen', GENERATE_PER_DAY, 'הגעתם למכסת יצירת השיעורים להיום.', user);
            return json(await tutor.openTrackLesson(user.id, { subjectId: body.subjectId, unitId: body.unitId, index: body.index }));
        }
        case 'generate':
            await limited('tutor-gen', GENERATE_PER_DAY, 'הגעתם למכסת יצירת השיעורים להיום.', user);
            return json(await tutor.generate(user.id, { grade: Number(body.grade), subject: body.subject, subjectLabel: body.subjectLabel, topic: body.topic }));
        default:
            throw new HttpError('פעולה לא מוכרת.', 400);
    }
});
