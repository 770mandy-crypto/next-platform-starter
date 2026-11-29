// Lesson videos: the prompt follows the lesson's own slides, a video is started
// once per lesson and shared, and it is polled until it finishes or fails.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTutorService } from './tutor/service.js';
import { videoPrompt, startLessonVideo, refreshLessonVideo } from './tutor/video.js';

function memoryDb() {
    const m = new Map();
    return {
        async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
        async set(k, v) { m.set(k, structuredClone(v)); },
        async list(prefix) { return [...m.keys()].filter((k) => k.startsWith(prefix)).sort(); }
    };
}

function fakeVideo({ result = { status: 'running' }, finish = { status: 'done', url: 'https://cdn.example/clip.mp4' } } = {}) {
    const calls = { start: [], check: 0 };
    return {
        calls,
        start: async (model, fields) => { calls.start.push({ model, fields }); return { providerId: 'p1', ...result }; },
        check: async () => { calls.check += 1; return finish; }
    };
}

test('prompt: built from the lesson title and slide bullets, with a level for the age', () => {
    const p = videoPrompt({ title: 'חיבור עד 10', slides: [{ title: 'א', bullets: ['3 תפוחים + 4 תפוחים'] }], subjectLabel: 'math', grades: [1, 1] });
    assert.match(p, /חיבור עד 10/);
    assert.match(p, /3 תפוחים/);
    assert.match(p, /young children/);
    assert.match(p, /no text on screen/);
});

test('start: a finished job is returned as done, a running one keeps its id', async () => {
    const quick = await startLessonVideo({ lesson: { title: 't', slides: [{ title: 'a', bullets: ['b'] }], subjectLabel: 'math', grades: [5, 5] }, start: async () => ({ providerId: 'x', status: 'done', url: 'u' }) });
    assert.equal(quick.status, 'done');
    const slow = await startLessonVideo({ lesson: { title: 't', slides: [{ title: 'a', bullets: ['b'] }], subjectLabel: 'math', grades: [5, 5] }, start: async () => ({ providerId: 'x', status: 'running' }) });
    assert.equal(slow.status, 'running');
    assert.equal(slow.providerId, 'x');
});

test('refresh: polls a running job, and leaves finished or failed jobs alone', async () => {
    const check = async () => ({ status: 'done', url: 'https://cdn.example/a.mp4' });
    const done = await refreshLessonVideo({ job: { status: 'running', providerId: 'p' }, check });
    assert.equal(done.status, 'done');
    assert.equal(done.url, 'https://cdn.example/a.mp4');
    const failed = await refreshLessonVideo({ job: { status: 'running', providerId: 'p' }, check: async () => ({ status: 'failed', error: 'boom' }) });
    assert.equal(failed.status, 'failed');
    const untouched = await refreshLessonVideo({ job: { status: 'done', url: 'u' }, check });
    assert.equal(untouched.url, 'u');
});

test('service: without a video provider, the request says what is missing', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    await assert.rejects(tutor.lessonVideo('u1', 'math.count-20'), /REPLICATE_API_TOKEN/);
});

test('service: a lesson video starts once, then is shared with every student', async () => {
    const video = fakeVideo();
    const tutor = createTutorService({ db: memoryDb(), video, experimentId: 'x' });
    const first = await tutor.lessonVideo('u1', 'math.count-20');
    assert.equal(first.status, 'running');
    assert.equal(video.calls.start.length, 1);
    assert.match(video.calls.start[0].fields.prompt, /ספירה עד 20|Educational/);

    const again = await tutor.lessonVideo('u2', 'math.count-20');
    assert.equal(video.calls.start.length, 1, 'no second video for the same lesson');
    assert.equal(again.status, 'done');
    assert.equal(again.url, 'https://cdn.example/clip.mp4');
});

test('service: a failed video is reported, not retried silently', async () => {
    const video = fakeVideo({ result: { status: 'failed', error: 'no credit' }, finish: null });
    const tutor = createTutorService({ db: memoryDb(), video, experimentId: 'x' });
    const r = await tutor.lessonVideo('u1', 'math.count-20');
    assert.equal(r.status, 'failed');
    assert.equal(r.error, 'no credit');
});
