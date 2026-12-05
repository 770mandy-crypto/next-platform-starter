import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, getWorkspace } from '../lib/store.js';
import { proposeAction, decideApproval } from '../lib/agent.js';
import { fallbackPlan } from '../lib/ai.js';

test('external action waits for approval and does not run before it', async () => {
  const ws = createWorkspace({ goal: 'למכור שעונים' });
  const { approval } = await proposeAction(ws.id, 'send_email', { to: 'a@b.c', subject: 'hi', body: 'x' });
  assert.equal(approval.status, 'pending');
  assert.equal(approval.result, undefined);

  const done = await decideApproval(ws.id, approval.id, 'approve');
  assert.equal(done.approval.status, 'done');
  assert.match(done.approval.result.note, /לא נשלח/);
});

test('rejected action never runs', async () => {
  const ws = createWorkspace({ goal: 'x' });
  const { approval } = await proposeAction(ws.id, 'publish_post', { text: 'hi' });
  const out = await decideApproval(ws.id, approval.id, 'reject');
  assert.equal(out.approval.status, 'rejected');
  assert.equal(out.approval.result, undefined);
});

test('an approval can be decided only once', async () => {
  const ws = createWorkspace({ goal: 'x' });
  const { approval } = await proposeAction(ws.id, 'schedule_event', { title: 't', start: 'now' });
  await decideApproval(ws.id, approval.id, 'approve');
  const again = await decideApproval(ws.id, approval.id, 'approve');
  assert.equal(again.status, 409);
});

test('unknown action is refused', async () => {
  const ws = createWorkspace({ goal: 'x' });
  const out = await proposeAction(ws.id, 'wire_money', {});
  assert.equal(out.status, 400);
});

test('fallback plan has milestones and mentions the goal', () => {
  const p = fallbackPlan('לפתוח עסק');
  assert.ok(p.milestones.length >= 3);
  assert.match(p.note, /לפתוח עסק/);
  assert.ok(getWorkspace(createWorkspace({ goal: 'y' }).id));
});
