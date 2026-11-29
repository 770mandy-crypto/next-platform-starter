// Short explainer videos for lessons. One clip per lesson, generated once and
// shared by everyone who opens that lesson. The clip shows the lesson's main
// idea; it is not a substitute for the slides and the quiz.

export const VIDEO_MODEL = 'veo';

// What the clip should show, built from the lesson's own slides so it matches the text.
export function videoPrompt({ title, slides, subjectLabel, grades }) {
    const points = slides.slice(0, 3).flatMap((s) => s.bullets).slice(0, 4).join('; ');
    const level = grades[0] <= 3 ? 'for young children, very simple and friendly'
        : grades[0] <= 6 ? 'for children, clear and friendly'
        : 'for teenagers, precise and clear';
    return [
        `Educational explainer video, ${level}, about ${subjectLabel}: "${title}".`,
        `Show these ideas visually, step by step: ${points}.`,
        'Clean bright classroom-style animation, large readable shapes, no text on screen, no people speaking.'
    ].join(' ');
}

// Starts a video job. Returns the stored job record; the caller saves it.
export async function startLessonVideo({ lesson, start }) {
    const prompt = videoPrompt(lesson);
    const started = await start(VIDEO_MODEL, { prompt });
    const status = started.status === 'done' || started.status === 'failed' ? started.status : 'running';
    return { status, providerId: started.providerId ?? null, url: started.url ?? null, error: started.error ?? null };
}

// Brings a running job up to date. Finished and failed jobs are returned as they are.
export async function refreshLessonVideo({ job, check }) {
    if (!job || job.status !== 'running' || !job.providerId) return job;
    const state = await check(job.providerId);
    if (state.status === 'done') return { ...job, status: 'done', url: state.url };
    if (state.status === 'failed') return { ...job, status: 'failed', error: state.error ?? 'הסרטון נכשל.' };
    return job;
}
