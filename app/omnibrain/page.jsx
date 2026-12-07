'use client';

import { useState } from 'react';

const STAGE_LABEL = { plan: 'תכנון', search: 'חיפוש', write: 'כתיבה', report: 'דוח' };

export default function OmnibrainPage() {
    const [goal, setGoal] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [job, setJob] = useState(null);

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
            setJob(await waitForJob(started.id));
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
