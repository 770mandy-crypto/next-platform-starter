'use client';

import { use, useEffect, useState } from 'react';

const STATUS = { pending: 'ממתין לאישור', approved: 'אושר', rejected: 'נדחה', done: 'בוצע' };

export default function WorkspacePage({ params }) {
  const { id } = use(params);
  const [ws, setWs] = useState(null);
  const [approvals, setApprovals] = useState([]);
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await fetch(`/api/workspaces/${id}`);
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    setWs(data.workspace);
    setApprovals(data.workspace.approvals);
  }

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function call(label, url, body) {
    setBusy(label);
    setError('');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'שגיאה');
      await load();
      return data;
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  if (!ws) return <main className="p-10">{error || 'טוען…'}</main>;

  const pending = approvals.filter((a) => a.status === 'pending');
  const others = approvals.filter((a) => a.status !== 'pending');

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <header>
        <p className="text-sm text-zinc-500">פרויקט</p>
        <h1 className="text-2xl font-bold">{ws.goal}</h1>
      </header>

      {error && <p className="text-red-400">{error}</p>}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">תוכנית</h2>
        <button
          onClick={() => call('plan', `/api/workspaces/${id}/plan`)}
          disabled={!!busy}
          className="self-start rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-50"
        >
          {busy === 'plan' ? 'בונה…' : ws.plan ? 'בנה מחדש' : 'בנה תוכנית'}
        </button>
        {ws.plan?.milestones?.map((m, i) => (
          <div key={i} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <h3 className="font-semibold">{m.title}</h3>
            <ul className="mt-2 list-disc pe-5 text-zinc-300">
              {m.tasks.map((t, j) => <li key={j}>{t}</li>)}
            </ul>
          </div>
        ))}
        {ws.plan?.note && <p className="text-sm text-zinc-400">{ws.plan.note}</p>}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">מחקר</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (topic.trim()) call('research', `/api/workspaces/${id}/research`, { topic }).then(() => setTopic(''));
          }}
          className="flex gap-2"
        >
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="מה לחקור?"
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 outline-none focus:border-emerald-500"
          />
          <button disabled={!!busy} className="rounded-xl bg-zinc-800 px-5 disabled:opacity-50">
            {busy === 'research' ? 'חוקר…' : 'חקור'}
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">ממתין לאישור שלך ({pending.length})</h2>
        {pending.length === 0 && <p className="text-zinc-500">אין פעולות שממתינות לאישור.</p>}
        {pending.map((a) => (
          <div key={a.id} className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-zinc-900 p-4">
            <div className="font-semibold">{a.type}</div>
            <pre className="whitespace-pre-wrap text-sm text-zinc-300">{JSON.stringify(a.params, null, 2)}</pre>
            <div className="flex gap-2">
              <button
                onClick={() => call('approve', `/api/workspaces/${id}/approvals/${a.id}`, { decision: 'approve' })}
                disabled={!!busy}
                className="rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-zinc-950"
              >
                אשר
              </button>
              <button
                onClick={() => call('reject', `/api/workspaces/${id}/approvals/${a.id}`, { decision: 'reject' })}
                disabled={!!busy}
                className="rounded-xl bg-zinc-800 px-4 py-2"
              >
                דחה
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">תוצאות</h2>
        {others.map((a) => (
          <div key={a.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex justify-between text-sm">
              <span className="font-semibold">{a.type}</span>
              <span className="text-zinc-400">{STATUS[a.status]}</span>
            </div>
            {a.result && (
              <pre className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">
                {a.result.text || JSON.stringify(a.result, null, 2)}
              </pre>
            )}
          </div>
        ))}
      </section>
    </main>
  );
}
