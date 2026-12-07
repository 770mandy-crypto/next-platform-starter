import { after, NextResponse } from 'next/server';
import { consumeLimit } from 'lib/pilot/auth';
import { clientIp } from 'lib/pilot/http';
import { createGoalJob, getGoalJob, runGoalJob } from 'lib/omnibrain/jobs';

export const dynamic = 'force-dynamic';

const MAX_GOAL_CHARS = 500;
// Each goal makes several paid model calls and searches, so it is limited per address per day.
const DAILY_LIMIT = () => Number(process.env.OMNIBRAIN_DAILY_LIMIT) || 5;

const fail = (message, status) => NextResponse.json({ error: message }, { status });

// Starts research on a goal. Answers at once with a job id; the page polls GET.
export async function POST(request) {
    let body;
    try {
        body = await request.json();
    } catch {
        return fail('הבקשה לא תקינה.', 400);
    }
    const goal = typeof body?.goal === 'string' ? body.goal.trim() : '';
    if (!goal) return fail('כתבו מה תרצו שאחקור.', 400);
    if (goal.length > MAX_GOAL_CHARS) return fail(`הבקשה ארוכה מדי (עד ${MAX_GOAL_CHARS} תווים).`, 413);

    try {
        if (!(await consumeLimit(`omnibrain:${clientIp(request)}`, { limit: DAILY_LIMIT(), windowMs: 24 * 60 * 60_000 }))) {
            return fail('הגעתם למכסה היומית. אפשר לנסות שוב מחר.', 429);
        }
    } catch (error) {
        console.error('Research rate limit unavailable:', error);
        return fail('השירות לא זמין כרגע. נסו שוב בעוד כמה דקות.', 503);
    }

    try {
        const job = await createGoalJob(goal);
        after(() => runGoalJob(job.id));
        return NextResponse.json({ id: job.id, status: job.status }, { status: 202 });
    } catch (error) {
        console.error('Research job could not be created:', error);
        return fail('המחקר נכשל. נסו שוב.', 500);
    }
}

export async function GET(request) {
    const id = new URL(request.url).searchParams.get('id');
    const job = await getGoalJob(id);
    if (!job) return fail('לא נמצא מחקר כזה.', 404);
    return NextResponse.json(job);
}
