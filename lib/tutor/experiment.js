// Measurement for the claim "students learn better with the tutor".
//
// Design: students are assigned to 'tutor' or 'control' by a stable hash of
// their id, so the assignment is random-looking but reproducible and needs no
// stored state. Learning is measured as the gain from a pre-test to a
// post-test (and a delayed test weeks later), using held-out test items.

import { createHash } from 'node:crypto';
import { getConcept } from './content.js';

export const MIN_PER_ARM = 30;

export function assignArm(studentId, experimentId) {
    const digest = createHash('sha256').update(`${experimentId}:${studentId}`).digest();
    return digest[0] % 2 === 0 ? 'tutor' : 'control';
}

// Share of held-out items answered correctly. `answers` is [{ itemId, choiceIndex }].
export function testScore(conceptId, answers, testKind = 'test') {
    const items = getConcept(conceptId)[testKind];
    const byId = new Map(items.map((item) => [item.id, item]));
    let correct = 0;
    for (const { itemId, choiceIndex } of answers) {
        const item = byId.get(itemId);
        if (item?.choices[choiceIndex]?.correct) correct += 1;
    }
    return correct / items.length;
}

export function gain(pre, post) {
    return post - pre;
}

function summarize(values) {
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const variance = n > 1 ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
    return { n, mean, variance };
}

// Compares learning gains between arms. Reports the difference, its 95% CI
// (normal approximation), and Cohen's d. Refuses to call a result conclusive
// below MIN_PER_ARM students per arm.
export function compareArms(treatmentGains, controlGains) {
    const t = summarize(treatmentGains);
    const c = summarize(controlGains);
    const diff = t.mean - c.mean;
    const se = Math.sqrt(t.variance / t.n + c.variance / c.n);
    const pooledSd = Math.sqrt(((t.n - 1) * t.variance + (c.n - 1) * c.variance) / (t.n + c.n - 2));
    const enoughData = Math.min(t.n, c.n) >= MIN_PER_ARM;
    return {
        treatment: { n: t.n, meanGain: t.mean },
        control: { n: c.n, meanGain: c.mean },
        difference: diff,
        ci95: [diff - 1.96 * se, diff + 1.96 * se],
        cohensD: pooledSd === 0 ? 0 : diff / pooledSd,
        enoughData,
        conclusive: enoughData && diff - 1.96 * se > 0
    };
}
