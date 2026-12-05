import { getWorkspace } from '@/lib/store';
import { generatePlan } from '@/lib/ai';
import { setPlan } from '@/lib/agent';

export async function POST(_req, { params }) {
  const { id } = await params;
  const ws = getWorkspace(id);
  if (!ws) return Response.json({ error: 'לא נמצא' }, { status: 404 });
  try {
    const { source, plan } = await generatePlan({ goal: ws.goal, context: ws.context });
    setPlan(id, plan);
    return Response.json({ source, plan });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
