import { createWorkspace, listWorkspaces } from '@/lib/store';

export async function GET() {
  return Response.json({ workspaces: listWorkspaces() });
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  if (!body.goal || typeof body.goal !== 'string') {
    return Response.json({ error: 'צריך מטרה' }, { status: 400 });
  }
  const ws = createWorkspace({ name: body.name, goal: body.goal.slice(0, 2000), context: String(body.context || '').slice(0, 2000) });
  return Response.json({ workspace: ws }, { status: 201 });
}
