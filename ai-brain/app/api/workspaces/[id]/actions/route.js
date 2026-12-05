import { proposeAction } from '@/lib/agent';

// Body: { type, params }. Internal actions run now; external ones return pending.
export async function POST(request, { params }) {
  const { id } = await params;
  const { type, params: p = {} } = await request.json().catch(() => ({}));
  try {
    const out = await proposeAction(id, type, p);
    if (out.error) return Response.json({ error: out.error }, { status: out.status });
    return Response.json(out, { status: 201 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
