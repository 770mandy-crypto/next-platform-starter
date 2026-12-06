// Run: node scripts/run-law-eval.mjs [answers.json]
// Grades saved answers (a JSON object: question id -> answer text) against the
// test questions and the ingested corpus. Questions without an answer fail.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { gradeQuestion } from '../lib/law-corpus/eval.js';
import { splitSections } from '../lib/law-corpus/sections.js';

const root = path.resolve(import.meta.dirname, '..', 'docs', 'law-corpus');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'sources.json'), 'utf8'));
const questions = JSON.parse(await fs.readFile(path.join(root, 'eval', 'questions.json'), 'utf8')).questions;

const corpus = [];
for (const law of manifest.laws) {
    if (law.status !== 'fetched') continue;
    corpus.push(...splitSections(law.id, await fs.readFile(path.join(root, 'texts', `${law.id}.txt`), 'utf8')));
}

const answersPath = process.argv[2];
const answers = answersPath ? JSON.parse(await fs.readFile(answersPath, 'utf8')) : {};
const results = questions.map((q) => gradeQuestion(q, answers[q.id] ?? null, corpus));
for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}${r.checks.filter((c) => !c.pass).map((c) => `  (${c.reason})`).join('')}`);
}
const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed} of ${results.length} passed. Corpus sections loaded: ${corpus.length}.`);
