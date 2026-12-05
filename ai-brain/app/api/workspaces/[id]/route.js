import { getWorkspace } from '@/lib/store';
import { listAudit } from '@/lib/store';

export async function GET(_req, { params }) {
  const { id } = await params;
  const ws = getWorkspace(id);
  if (!ws) return Response.json({ error: 'לא נמצא' }, { status: 404 });
  return Response.json({ workspace: ws, audit: listAudit(id) });
}
