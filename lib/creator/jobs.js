// Creator jobs: one record per build, kept in the site's key-value store so any
// server instance can answer a status request. A build takes a while (several
// model calls and checks), so the page starts a job and polls it.
//
//   creator-jobs/{id}   { id, status, description, createdAt, updatedAt, result, error }
//
// status: queued → running → passed | failed | error

import { randomUUID } from 'node:crypto';
import { getDb } from '../pilot/db.js';
import { runCreator } from './pipeline.js';

const key = (id) => `creator-jobs/${id}`;
const ID_PATTERN = /^[0-9a-f-]{36}$/;

export async function createCreatorJob(description, now = Date.now()) {
    const db = await getDb();
    const job = { id: randomUUID(), status: 'queued', description, createdAt: now, updatedAt: now, result: null, error: null };
    await db.set(key(job.id), job);
    return job;
}

export async function getCreatorJob(id) {
    if (!ID_PATTERN.test(String(id || ''))) return null;
    const db = await getDb();
    return db.get(key(id));
}

// Runs the build for a queued job and records the outcome. Never throws: an
// unexpected failure is recorded as status 'error'.
export async function runCreatorJob(id, options = {}) {
    const db = await getDb();
    const job = await db.get(key(id));
    if (!job) return null;
    await db.set(key(id), { ...job, status: 'running', updatedAt: Date.now() });
    try {
        const result = await runCreator({ description: job.description, ...options });
        const status = result.passed ? 'passed' : 'failed';
        const done = { ...job, status, result, updatedAt: Date.now() };
        await db.set(key(id), done);
        return done;
    } catch (error) {
        console.error('Creator job failed:', error);
        const failed = { ...job, status: 'error', error: 'the build stopped unexpectedly', updatedAt: Date.now() };
        await db.set(key(id), failed);
        return failed;
    }
}
