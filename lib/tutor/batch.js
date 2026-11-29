// Batch lesson drafting for the curriculum. Takes an outline (grade, subject,
// topics), asks the model for each lesson, checks it, and returns drafts. Drafts
// are for teacher review and are not shown to students until promoted.
//
// Nothing here calls the network by itself: the caller supplies the client and
// the writer, which keeps this testable and lets the script decide where drafts go.

import { generateLesson, lessonId, toConcept } from './generate.js';
import { ageBand } from './subjects.js';

export function outlineEntries(outline) {
    const out = [];
    for (const row of outline) {
        if (!Number.isInteger(row.grade) || row.grade < 1 || row.grade > 12) throw new Error(`bad grade in outline: ${row.grade}`);
        if (!row.subject || !row.subjectLabel || !Array.isArray(row.topics)) throw new Error(`bad outline row for grade ${row.grade}`);
        for (const topic of row.topics) out.push({ grade: row.grade, subject: row.subject, subjectLabel: row.subjectLabel, topic });
    }
    return out;
}

// existing: Set of lesson ids already drafted or published, so reruns only fill gaps.
export async function draftBatch({ client, outline, existing = new Set(), write, log = () => {} }) {
    const report = { drafted: [], skipped: [], failed: [] };
    for (const entry of outlineEntries(outline)) {
        const id = lessonId(entry);
        if (existing.has(id)) {
            report.skipped.push(id);
            continue;
        }
        try {
            const lesson = await generateLesson({ client, grade: entry.grade, subject: entry.subject, subjectLabel: entry.subjectLabel, topic: entry.topic });
            const concept = toConcept(lesson, { id, grade: entry.grade, subject: entry.subject, topic: entry.topic });
            const draft = {
                id,
                review: 'draft',
                grade: entry.grade,
                band: ageBand(entry.grade).id,
                subject: entry.subject,
                subjectLabel: entry.subjectLabel,
                topic: entry.topic,
                concept
            };
            await write(id, draft);
            report.drafted.push(id);
            log(`drafted ${id} (${entry.subjectLabel}, כיתה ${entry.grade}: ${entry.topic})`);
        } catch (error) {
            report.failed.push({ id, topic: entry.topic, error: String(error.message).slice(0, 300) });
            log(`failed ${entry.topic}: ${error.message}`);
        }
    }
    return report;
}
