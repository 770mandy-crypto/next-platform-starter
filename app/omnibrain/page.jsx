'use client';

import { useEffect, useState } from 'react';

// Recent research ids are kept in this browser only, so a reload or a later
// visit can reopen them. The server keeps the records themselves.
const HISTORY_KEY = 'omnibrain-history';
const readHistory = () => {
    try {
        return JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
        return [];
    }
};
const rememberJob = (entry) => {
    const next = [entry, ...readHistory().filter((h) => h.id !== entry.id)].slice(0, 10);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
};

const STAGE_LABEL = { plan: 'תכנון', search: 'חיפוש', write: 'כתיבה', report: 'דוח' };

export default function OmnibrainPage() {
    const [goal, setGoal] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [job, setJob] = useState(null);
    const [history, setHistory] = useState([]);

    useEffect(() => {
        setHistory(readHistory());
    }, []);

    async function research(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setJob(null);
        try {
            const res = await fetch('/api/omnibrain', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ goal }),
            });
            const started = await res.json();
            if (!res.ok) throw new Error(started.error || 'המחקר נכשל.');
            setHistory(rememberJob({ id: started.id, goal }));
            setJob(await waitForJob(started.id));
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function open(entry) {
        setError('');
        setBusy(true);
        try {
            setJob(await waitForJob(entry.id));
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function waitForJob(id) {
        for (let tries = 0; tries < 150; tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            const res = await fetch(`/api/omnibrain?id=${encodeURIComponent(id)}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'המחקר נכשל.');
            if (data.status === 'done' || data.status === 'failed' || data.status === 'error') return data;
        }
        throw new Error('המחקר לוקח יותר מדי זמן. נסו שוב מאוחר יותר.');
    }

    const result = job?.result;

    return (
        <main style={{ maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }} dir="rtl">
            <h1>מחקר מונחה מטרה</h1>
            <p>כתבו מטרה במילים. המערכת מתכננת את השלבים, מחפשת מקורות, כותבת רק ממה שמצאה, ומכינה דוח עם מקורות.</p>

            <form onSubmit={research}>
                <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={2} maxLength={500}
                    placeholder="למשל: מה מצב שוק הקפה בישראל היום?" style={{ width: '100%', padding: 8, fontSize: 16 }} />
                <button type="submit" disabled={busy || !goal.trim()}>{busy ? 'מחקר… (זה יכול לקחת כמה דקות)' : 'התחל מחקר'}</button>
            </form>

            {error && <p style={{ color: '#a00' }}>{error}</p>}

            {history.length > 0 && (
                <section style={{ marginTop: 16 }}>
                    <h3>מחקרים אחרונים בדפדפן הזה</h3>
                    <ul>
                        {history.map((entry) => (
                            <li key={entry.id}>
                                <button type="button" onClick={() => open(entry)} disabled={busy}>פתח</button> {entry.goal}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {job && (
                <section style={{ marginTop: 24 }}>
                    <h2 style={{ color: job.status === 'done' ? '#070' : '#a00' }}>
                        {job.status === 'done' ? 'המחקר הושלם' : 'המחקר לא הושלם'}
                    </h2>
                    <ol>
                        {(result?.log || []).map((step, i) => (
                            <li key={i} style={{ color: step.ok ? undefined : '#a00' }}>
                                <strong>{STAGE_LABEL[step.step] || step.step}</strong>: {step.detail}
                            </li>
                        ))}
                    </ol>
                    {result?.outputs?.report && (
                        <pre style={{ background: '#f5f5f5', padding: 12, whiteSpace: 'pre-wrap' }}>{result.outputs.report}</pre>
                    )}
                </section>
            )}
        </main>
    );
}
