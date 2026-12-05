// The agent may only use actions listed here. The server decides whether an
// action needs approval; neither the model nor the browser can skip it.

export const ACTIONS = {
  research_topic: { kind: 'internal', label: 'מחקר נושא' },
  create_plan: { kind: 'internal', label: 'בניית תוכנית' },
  create_content: { kind: 'internal', label: 'כתיבת תוכן (טיוטה)' },
  send_email: { kind: 'external', label: 'שליחת מייל' },
  schedule_event: { kind: 'external', label: 'קביעת אירוע' },
  publish_post: { kind: 'external', label: 'פרסום פוסט' },
};

export function getAction(type) {
  return Object.prototype.hasOwnProperty.call(ACTIONS, type) ? ACTIONS[type] : null;
}

export function requiresApproval(type) {
  const a = getAction(type);
  if (!a) throw new Error(`פעולה לא מוכרת: ${type}`);
  return a.kind === 'external';
}

// Called before any action runs. Unknown actions are always refused.
export function checkExecutable(type, approval) {
  const a = getAction(type);
  if (!a) return { ok: false, reason: 'unknown_action' };
  if (a.kind === 'external' && approval?.status !== 'approved') {
    return { ok: false, reason: 'approval_required' };
  }
  return { ok: true };
}
