'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function WorkspaceList() {
  const [items, setItems] = useState([]);
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/workspaces').then((r) => r.json()).then((d) => setItems(d.workspaces || []));
  }, []);

  async function create(e) {
    e.preventDefault();
    if (!goal.trim()) return;
    const res = await fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    window.location.href = `/workspace/${data.workspace.id}`;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <h1 className="text-2xl font-bold">פרויקטים</h1>
      <form onSubmit={create} className="flex gap-2">
        <input
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="מה המטרה החדשה?"
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 outline-none focus:border-emerald-500"
        />
        <button className="rounded-xl bg-emerald-500 px-5 font-semibold text-zinc-950">צור</button>
      </form>
      {error && <p className="text-red-400">{error}</p>}
      <ul className="flex flex-col gap-3">
        {items.map((w) => (
          <li key={w.id}>
            <Link href={`/workspace/${w.id}`} className="block rounded-2xl border border-zinc-800 bg-zinc-900 p-4 hover:border-emerald-500">
              {w.goal}
            </Link>
          </li>
        ))}
        {items.length === 0 && <li className="text-zinc-500">עדיין אין פרויקטים.</li>}
      </ul>
    </main>
  );
}
