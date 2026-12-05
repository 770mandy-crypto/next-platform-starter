'use client';

import { useState } from 'react';

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'שגיאה');
      setMessages([...next, { role: 'assistant', content: data.text }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-bold">מה המטרה שלך?</h1>
      <div className="flex flex-1 flex-col gap-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`whitespace-pre-wrap rounded-2xl p-4 ${
              m.role === 'user' ? 'bg-emerald-600/20 self-start' : 'bg-zinc-900 border border-zinc-800'
            }`}
          >
            {m.content}
          </div>
        ))}
        {busy && <div className="text-sm text-zinc-500">AI BRAIN חושב…</div>}
        {error && <div className="text-sm text-red-400">{error}</div>}
      </div>
      <form onSubmit={send} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="למשל: אני רוצה לפתוח עסק למכירת שעונים"
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-emerald-500 px-5 font-semibold text-zinc-950 disabled:opacity-50"
        >
          שלח
        </button>
      </form>
    </main>
  );
}
