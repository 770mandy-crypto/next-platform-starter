// Research jobs: one record per goal, kept in the site's key-value store, so
// any server instance can answer a status request. Same pattern as creator jobs.
//
//   omnibrain-jobs/{id}   { id, status, goal, createdAt, updatedAt, result, error }
//
// status: queued → running → done | failed | error

import { randomUUID } from 'node:crypto';
import { getDb } from '../pilot/db.js';
import { researchGoal } from './research.js';

const key = (id) => `omnibrain-jobs/${id}`;
const ID_PATTERN = /^[0-9a-f-]{36}$/;

export async function createGoalJob(goal, now = Date.now()) {
    const db = await getDb();
    const job = { id: randomUUID(), status: 'queued', goal, createdAt: now, updatedAt: now, result: null, error: null };
    await db.set(key(job.id), job);
    return job;
}

export async function getGoalJob(id) {
    if (!ID_PATTERN.test(String(id || ''))) return null;
    const db = await getDb();
    return db.get(key(id));
}

// Runs a queued goal and records the outcome. Never throws.
export async function runGoalJob(id, options = {}) {
    const db = await getDb();
    const job = await db.get(key(id));
    if (!job) return null;
    await db.set(key(id), { ...job, status: 'running', updatedAt: Date.now() });
    try {
        const result = await researchGoal(job.goal, options);
        const done = { ...job, status: result.status === 'done' ? 'done' : 'failed', result, updatedAt: Date.now() };
        await db.set(key(id), done);
        return done;
    } catch (error) {
        console.error('Research job failed:', error);
        const failed = { ...job, status: 'error', error: 'the research stopped unexpectedly', updatedAt: Date.now() };
        await db.set(key(id), failed);
        return failed;
    }
}
