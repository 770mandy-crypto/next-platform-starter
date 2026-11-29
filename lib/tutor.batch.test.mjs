// The batch drafter: fills gaps only, writes drafts for review, and keeps going
// when one lesson fails.
import assert from 'node:assert/strict';
import test from 'node:test';
import { draftBatch, outlineEntries } from './tutor/batch.js';
import { lessonId } from './tutor/generate.js';
import { promises as fs } from 'node:fs';

const lessonJson = (topic) => JSON.stringify({
    title: `שיעור: ${topic}`, summary: 'תקציר.', teaching: ['פסקה א.', 'פסקה ב.'],
    slides: [{ title: 'א', bullets: ['נקודה'] }, { title: 'ב', bullets: ['נקודה'] }, { title: 'ג', bullets: ['נקודה'] }],
    questions: Array.from({ length: 7 }, (_, i) => ({
        prompt: `שאלה ${i + 1} על ${topic}?`, hint: 'רמז.',
        choices: [{ text: 'נכונה', correct: true }, { text: 'טעות', correct: false, misconception: { id: `m-${i}`, name: 'שם', explanations: ['הסבר א.', 'הסבר ב.'] } }]
    }))
});

function fakeClient({ failOn = null } = {}) {
    return {
        messages: {
            create: async (args) => {
                const topic = args.messages[0].content.match(/נושא השיעור: (.*)/)[1];
                if (failOn && topic === failOn) return { content: [{ type: 'text', text: 'not json' }] };
                return { content: [{ type: 'text', text: lessonJson(topic) }] };
            }
        }
    };
}

const outline = [
    { grade: 1, subject: 'math', subjectLabel: 'מתמטיקה', topics: ['מספרים עד 100', 'צורות גיאומטריות'] },
    { grade: 12, subject: 'math', subjectLabel: 'מתמטיקה', topics: ['סדרות חשבוניות'] }
];

test('outline: each topic becomes one entry, and bad rows are refused', () => {
    assert.equal(outlineEntries(outline).length, 3);
    assert.throws(() => outlineEntries([{ grade: 13, subject: 'math', subjectLabel: 'x', topics: [] }]));
});

test('batch: writes a draft per topic, marked for review, with a checked concept inside', async () => {
    const written = new Map();
    const report = await draftBatch({ client: fakeClient(), outline, write: async (id, d) => written.set(id, d) });
    assert.equal(report.drafted.length, 3);
    assert.equal(report.failed.length, 0);
    for (const [id, draft] of written) {
        assert.equal(draft.review, 'draft');
        assert.equal(draft.concept.id, id);
        assert.equal(draft.concept.practice.length, 4);
    }
    assert.equal(written.get(lessonId({ grade: 12, subject: 'math', topic: 'סדרות חשבוניות' })).band, 'teen');
});

test('batch: reruns skip lessons that already exist, so only the gaps are drafted', async () => {
    const existing = new Set([lessonId({ grade: 1, subject: 'math', topic: 'מספרים עד 100' })]);
    const report = await draftBatch({ client: fakeClient(), outline, existing, write: async () => {} });
    assert.equal(report.skipped.length, 1);
    assert.equal(report.drafted.length, 2);
});

test('batch: one bad lesson is reported and does not stop the others', async () => {
    const report = await draftBatch({ client: fakeClient({ failOn: 'צורות גיאומטריות' }), outline, write: async () => {} });
    assert.equal(report.failed.length, 1);
    assert.equal(report.failed[0].topic, 'צורות גיאומטריות');
    assert.equal(report.drafted.length, 2);
});

test('outline file: covers all grades 1-12 for math', async () => {
    const data = JSON.parse(await fs.readFile(new URL('./tutor/outline.json', import.meta.url), 'utf8'));
    const grades = data.map((row) => row.grade).sort((a, b) => a - b);
    assert.deepEqual(grades, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.ok(outlineEntries(data).length >= 36);
});
