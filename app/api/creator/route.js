import { after, NextResponse } from 'next/server';
import { consumeLimit } from 'lib/pilot/auth';
import { clientIp } from 'lib/pilot/http';
import { createCreatorJob, getCreatorJob, runCreatorJob } from 'lib/creator/jobs';

export const dynamic = 'force-dynamic';

const MAX_DESCRIPTION_CHARS = 1000;
// Each build can make several paid model calls, so it is limited per address per day.
const DAILY_LIMIT = () => Number(process.env.CREATOR_DAILY_LIMIT) || 5;

const fail = (message, status) => NextResponse.json({ error: message }, { status });

// Starts a build. Answers at once with a job id; the page polls GET for the result.
export async function POST(request) {
    let body;
    try {
        body = await request.json();
    } catch {
        return fail('הבקשה לא תקינה.', 400);
    }
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    if (!description) return fail('תארו את המוצר במילים כלשהן.', 400);
    if (description.length > MAX_DESCRIPTION_CHARS) return fail(`התיאור ארוך מדי (עד ${MAX_DESCRIPTION_CHARS} תווים).`, 413);

    try {
        if (!(await consumeLimit(`creator:${clientIp(request)}`, { limit: DAILY_LIMIT(), windowMs: 24 * 60 * 60_000 }))) {
            return fail('הגעתם למכסת הבניות היומית. אפשר לנסות שוב מחר.', 429);
        }
    } catch (error) {
        console.error('Creator rate limit unavailable:', error);
        return fail('השירות לא זמין כרגע. נסו שוב בעוד כמה דקות.', 503);
    }

    try {
        const job = await createCreatorJob(description);
        after(() => runCreatorJob(job.id));
        return NextResponse.json({ id: job.id, status: job.status }, { status: 202 });
    } catch (error) {
        console.error('Creator job could not be created:', error);
        return fail('הבנייה נכשלה. נסו שוב.', 500);
    }
}

// Reads a job: its status, and the result once it has finished.
export async function GET(request) {
    const id = new URL(request.url).searchParams.get('id');
    const job = await getCreatorJob(id);
    if (!job) return fail('לא נמצאה בנייה כזו.', 404);
    return NextResponse.json(job);
}
