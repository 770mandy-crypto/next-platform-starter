import { proposeAction } from '@/lib/agent';

export async function POST(request, { params }) {
  const { id } = await params;
  const { topic, context = '' } = await request.json().catch(() => ({}));
  if (!topic) return Response.json({ error: 'צריך נושא' }, { status: 400 });
  try {
    const out = await proposeAction(id, 'research_topic', { topic: String(topic).slice(0, 500), context });
    if (out.error) return Response.json({ error: out.error }, { status: out.status });
    return Response.json(out, { status: 201 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
