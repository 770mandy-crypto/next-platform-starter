import { decideApproval } from '@/lib/agent';

// Body: { decision: 'approve' | 'reject' }
export async function POST(request, { params }) {
  const { id, aid } = await params;
  const { decision } = await request.json().catch(() => ({}));
  try {
    const out = await decideApproval(id, aid, decision);
    if (out.error) return Response.json({ error: out.error }, { status: out.status });
    return Response.json(out);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 502 });
  }
}
