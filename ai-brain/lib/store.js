// Temporary in-memory store. It resets when the server restarts and is shared
// by everyone, because there is no login yet. Supabase replaces this module.
import { randomUUID } from 'crypto';

const g = globalThis;
g.__aiBrain ??= { workspaces: new Map(), audit: [] };
const db = g.__aiBrain;

export function createWorkspace({ name, goal = '', context = '' }) {
  const ws = {
    id: randomUUID(),
    name: name || 'פרויקט חדש',
    goal,
    context,
    memory: [],
    plan: null,
    research: [],
    approvals: [],
    createdAt: new Date().toISOString(),
  };
  db.workspaces.set(ws.id, ws);
  return ws;
}

export function listWorkspaces() {
  return [...db.workspaces.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getWorkspace(id) {
  return db.workspaces.get(id) ?? null;
}

export function updateWorkspace(id, patch) {
  const ws = db.workspaces.get(id);
  if (!ws) return null;
  Object.assign(ws, patch);
  return ws;
}

export function addAudit(entry) {
  db.audit.push({ ...entry, at: new Date().toISOString() });
  if (db.audit.length > 500) db.audit.shift();
}

export function listAudit(workspaceId) {
  return db.audit.filter((e) => e.workspaceId === workspaceId);
}
