import { randomUUID } from 'crypto';
import { checkExecutable, getAction, requiresApproval } from './policy.js';
import { addAudit, getWorkspace, updateWorkspace } from './store.js';
import { createContent, researchTopic } from './ai.js';

// Internal actions run now. External actions wait in the approval queue.
// External actions never send anything from the server in this version: an
// approved email, event or post is returned as a draft for the user to send.
async function runAction(type, params) {
  switch (type) {
    case 'research_topic':
      return researchTopic({ topic: params.topic, context: params.context });
    case 'create_content':
      return createContent({ brief: params.brief, context: params.context });
    case 'create_plan':
      return { draft: params };
    case 'send_email':
      return { draft: { to: params.to, subject: params.subject, body: params.body }, note: 'טיוטה בלבד. לא נשלח מהשרת.' };
    case 'schedule_event':
      return { draft: { title: params.title, start: params.start }, note: 'טיוטה בלבד. לא נקבע ביומן.' };
    case 'publish_post':
      return { draft: { text: params.text }, note: 'טיוטה בלבד. לא פורסם.' };
    default:
      throw new Error('פעולה לא מוכרת');
  }
}

export async function proposeAction(workspaceId, type, params = {}) {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { error: 'not_found', status: 404 };
  if (!getAction(type)) return { error: 'unknown_action', status: 400 };

  if (requiresApproval(type)) {
    const item = { id: randomUUID(), type, params, status: 'pending', createdAt: new Date().toISOString() };
    ws.approvals.unshift(item);
    addAudit({ workspaceId, event: 'proposed', type, approvalId: item.id });
    return { approval: item };
  }

  const result = await runAction(type, params);
  const item = { id: randomUUID(), type, params, status: 'done', result, createdAt: new Date().toISOString() };
  ws.approvals.unshift(item);
  addAudit({ workspaceId, event: 'ran', type, approvalId: item.id });
  return { approval: item };
}

export async function decideApproval(workspaceId, approvalId, decision) {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { error: 'not_found', status: 404 };
  const item = ws.approvals.find((a) => a.id === approvalId);
  if (!item) return { error: 'not_found', status: 404 };
  if (item.status !== 'pending') return { error: 'already_decided', status: 409 };

  if (decision === 'reject') {
    item.status = 'rejected';
    addAudit({ workspaceId, event: 'rejected', type: item.type, approvalId });
    return { approval: item };
  }
  if (decision !== 'approve') return { error: 'bad_decision', status: 400 };

  item.status = 'approved';
  const check = checkExecutable(item.type, item);
  if (!check.ok) return { error: check.reason, status: 403 };
  item.result = await runAction(item.type, item.params);
  item.status = 'done';
  addAudit({ workspaceId, event: 'approved_and_ran', type: item.type, approvalId });
  return { approval: item };
}

export function setPlan(workspaceId, plan) {
  return updateWorkspace(workspaceId, { plan });
}
