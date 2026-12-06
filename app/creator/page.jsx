'use client';

import { useState } from 'react';

const EXAMPLES = ['תבנה לי מערכת לניהול חנות', 'מערכת הזמנת תורים למספרה', 'CRM for my small agency'];

const STAGE_LABEL = { plan: 'תכנון', build: 'בנייה', check: 'בדיקה', repair: 'תיקון' };

export default function CreatorPage() {
    const [description, setDescription] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const [openFile, setOpenFile] = useState('');

    async function build(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setResult(null);
        try {
            const res = await fetch('/api/creator', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ description }),
            });
            const started = await res.json();
            if (!res.ok) throw new Error(started.error || 'הבנייה נכשלה.');
            const job = await waitForJob(started.id);
            if (job.status === 'error') throw new Error(job.error);
            setResult(job.result);
            setOpenFile(Object.keys(job.result.files)[0] || '');
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    // Polls the job until it has finished; a build can take a few minutes.
    async function waitForJob(id) {
        for (let tries = 0; tries < 300; tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            const res = await fetch(`/api/creator?id=${encodeURIComponent(id)}`);
            const job = await res.json();
            if (!res.ok) throw new Error(job.error || 'הבנייה נכשלה.');
            if (job.status === 'passed' || job.status === 'failed' || job.status === 'error') return job;
        }
        throw new Error('הבנייה לוקחת יותר מדי זמן. נסו שוב מאוחר יותר.');
    }

    return (
        <main style={{ maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }} dir="rtl">
            <h1>יוצר המוצרים</h1>
            <p>תארו מוצר במילים. המערכת מתכננת, בונה, בודקת את מה שבנתה, מתקנת שגיאות מהמפרט, ומכינה חבילה להפעלה.</p>

            <form onSubmit={build}>
                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="למשל: תבנה לי מערכת לניהול חנות"
                    style={{ width: '100%', padding: 8, fontSize: 16 }}
                />
                <div style={{ margin: '8px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {EXAMPLES.map((example) => (
                        <button type="button" key={example} onClick={() => setDescription(example)}>{example}</button>
                    ))}
                </div>
                <button type="submit" disabled={busy || !description.trim()}>{busy ? 'בונה… (זה יכול לקחת כמה דקות)' : 'בנה מערכת'}</button>
            </form>

            {error && <p style={{ color: '#a00' }}>{error}</p>}

            {result && (
                <section style={{ marginTop: 24 }}>
                    <h2 style={{ color: result.passed ? '#070' : '#a00' }}>
                        {result.passed ? 'המערכת עברה את כל הבדיקות' : 'המערכת לא עברה את הבדיקות'}
                    </h2>
                    <p>{result.spec.title} · {result.rounds} סבבי בנייה ובדיקה · ישויות: {result.spec.entities.map((e) => e.name).join(', ')}</p>

                    <ol>
                        {result.log.map((step, i) => (
                            <li key={i} style={{ color: step.ok ? undefined : '#a00' }}>
                                <strong>{STAGE_LABEL[step.stage] || step.stage}</strong>
                                {step.round ? ` (סבב ${step.round})` : ''}: {step.detail}
                            </li>
                        ))}
                    </ol>

                    {result.deploy && (
                        <p>
                            להפעלה: <code>{result.deploy.start}</code> (פורט {result.deploy.port}). משתני סביבה:{' '}
                            <code>{result.deploy.env.join(', ')}</code>
                        </p>
                    )}

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '12px 0' }}>
                        {Object.keys(result.files).map((name) => (
                            <button key={name} onClick={() => setOpenFile(name)} style={{ fontWeight: openFile === name ? 700 : 400 }}>
                                {name}
                            </button>
                        ))}
                    </div>
                    <pre style={{ background: '#f5f5f5', padding: 12, overflow: 'auto', maxHeight: 480, direction: 'ltr', textAlign: 'left' }}>
                        {result.files[openFile]}
                    </pre>
                </section>
            )}
        </main>
    );
}
