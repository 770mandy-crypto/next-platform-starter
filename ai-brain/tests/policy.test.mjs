import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkExecutable, requiresApproval } from '../lib/policy.js';

test('internal actions need no approval', () => {
  assert.equal(requiresApproval('research_topic'), false);
  assert.deepEqual(checkExecutable('research_topic', undefined), { ok: true });
});

test('external actions are blocked without approval', () => {
  assert.equal(requiresApproval('send_email'), true);
  assert.deepEqual(checkExecutable('send_email', { status: 'pending' }), { ok: false, reason: 'approval_required' });
  assert.deepEqual(checkExecutable('publish_post', undefined), { ok: false, reason: 'approval_required' });
});

test('approved external action is allowed', () => {
  assert.deepEqual(checkExecutable('send_email', { status: 'approved' }), { ok: true });
});

test('unknown actions are always refused', () => {
  assert.deepEqual(checkExecutable('delete_everything', { status: 'approved' }), { ok: false, reason: 'unknown_action' });
  assert.throws(() => requiresApproval('nope'));
});
