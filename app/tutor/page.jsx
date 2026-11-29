'use client';

import { useEffect, useState } from 'react';

const STATUS_LABEL = { new: 'חדש', learning: 'בתרגול', mastered: 'שלוט' };
const STATUS_STYLE = {
    new: 'bg-slate-700 text-slate-200',
    learning: 'bg-amber-500/15 text-amber-300',
    mastered: 'bg-emerald-500/15 text-emerald-300'
};

async function api(body) {
    const response = await fetch('/api/tutor', {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `שגיאה ${response.status}`);
    return data;
}

export default function TutorPage() {
    const [concepts, setConcepts] = useState(null);
    const [error, setError] = useState(null);
    const [active, setActive] = useState(null); // { conceptId, sessionId, item, upcoming, feedback, hint, mastered }
    const [busy, setBusy] = useState(false);

    const refresh = () => api().then((d) => setConcepts(d.concepts)).catch((e) => setError(e.message));
    useEffect(() => { refresh(); }, []);

    async function begin(conceptId) {
        setBusy(true); setError(null);
        try {
            const d = await api({ action: 'start', conceptId });
            setActive({ conceptId, sessionId: d.sessionId, item: d.step.item, feedback: null, hint: null, mastered: false });
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    async function choose(choiceIndex) {
        setBusy(true); setError(null);
        try {
            const d = await api({ action: 'answer', sessionId: active.sessionId, choiceIndex });
            setActive((a) => ({
                ...a,
                feedback: d.feedback,
                upcoming: d.step ? d.step.item : null,
                hint: null,
                mastered: d.mastered
            }));
            refresh();
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    // The next question only appears after the student has read the feedback.
    function nextQuestion() {
        setActive((a) => ({ ...a, item: a.upcoming, upcoming: null, feedback: null }));
    }

    async function askHint() {
        try {
            const d = await api({ action: 'hint', sessionId: active.sessionId });
            setActive((a) => ({ ...a, hint: d.hint }));
        } catch (e) { setError(e.message); }
    }

    const current = active;
    const concept = concepts?.find((c) => c.id === current?.conceptId);

    return (
        <main className="mx-auto max-w-2xl px-4 py-10 space-y-6">
            <header>
                <h1 className="text-2xl font-bold">מורה אישי</h1>
                <p className="text-slate-400 text-sm mt-1">בוחרים נושא, עונים על שאלות. כשטועים, המורה מסביר את הטעות ולא רק את התשובה.</p>
            </header>

            {error && <p role="alert" className="rounded-lg bg-rose-500/15 text-rose-300 px-4 py-2 text-sm">{error}</p>}

            {!current && (
                <ul className="grid gap-3">
                    {concepts === null && !error && <li className="text-slate-400">טוען...</li>}
                    {concepts?.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 p-4">
                            <div>
                                <p className="font-semibold">{c.title}</p>
                                <p className="text-xs text-slate-400">כיתות {c.grades[0]}–{c.grades[1]}</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[c.status] ?? STATUS_STYLE.new}`}>
                                    {STATUS_LABEL[c.status] ?? c.status}
                                </span>
                                <button
                                    type="button"
                                    disabled={busy || c.status === 'mastered'}
                                    onClick={() => begin(c.id)}
                                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                                >
                                    {c.status === 'mastered' ? 'נלמד' : 'להתחיל'}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {current && (
                <section className="rounded-xl border border-slate-800 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-400">{concept?.title}</p>
                        <button type="button" className="text-sm text-slate-400 underline" onClick={() => { setActive(null); refresh(); }}>
                            חזרה לנושאים
                        </button>
                    </div>

                    {current.mastered ? (
                        <div className="space-y-3">
                            <p className="text-lg font-semibold text-emerald-300">שלטתם בנושא. כל הכבוד!</p>
                            <p className="text-sm text-slate-400">תענו נכון שלוש פעמים ברצף בלי רמז, בשני מפגשים נפרדים.</p>
                        </div>
                    ) : (
                        <>
                            <p className="text-lg">{current.item?.prompt}</p>
                            {!current.feedback && (
                                <>
                                    <div className="grid gap-2">
                                        {current.item?.choices.map((text, i) => (
                                            <button
                                                key={`${current.item.id}-${i}`}
                                                type="button"
                                                disabled={busy}
                                                onClick={() => choose(i)}
                                                className="rounded-lg border border-slate-700 px-4 py-2 text-start hover:border-sky-500 disabled:opacity-50"
                                            >
                                                {text}
                                            </button>
                                        ))}
                                    </div>
                                    {current.hint ? (
                                        <p className="text-sm text-amber-300">רמז: {current.hint}</p>
                                    ) : (
                                        <button type="button" onClick={askHint} className="text-sm text-slate-400 underline">צריך רמז</button>
                                    )}
                                </>
                            )}
                            {current.feedback && (
                                <div className="space-y-3">
                                    <p className={current.feedback.correct ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                                        {current.feedback.correct ? 'נכון!' : `לא בדיוק. התשובה הנכונה: ${current.feedback.correctText}`}
                                    </p>
                                    {current.feedback.explanation && (
                                        <p className="rounded-lg bg-slate-900 p-4 leading-relaxed">{current.feedback.explanation}</p>
                                    )}
                                    {current.upcoming && (
                                        <button type="button" onClick={nextQuestion} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium">
                                            לשאלה הבאה
                                        </button>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </section>
            )}
        </main>
    );
}
