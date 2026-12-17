'use client';

// Case management for the legal assistant. A case is a title and notes for one
// matter, kept in the user's account. Documents are not stored here.

import { useEffect, useState } from 'react';

const ERRORS = {
    bad_cases: 'הנתונים לא תקינים. נסה שוב.',
    too_many_cases: 'אפשר לשמור עד 50 תיקים.',
    case_too_long: 'אחד השדות ארוך מדי (כותרת עד 100 תווים, הערות עד 2000).',
};

const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export default function CasesPage() {
    const [user, setUser] = useState(null);
    const [checked, setChecked] = useState(false);
    const [cases, setCases] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [draftTitle, setDraftTitle] = useState('');
    const [draftNotes, setDraftNotes] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        fetch('/api/legal/auth/me')
            .then((r) => (r.ok ? r.json() : null))
            .then(async (d) => {
                const u = d?.user ?? null;
                setUser(u);
                if (u) {
                    const res = await fetch('/api/legal/cases');
                    if (res.ok) setCases((await res.json()).cases ?? []);
                }
            })
            .catch(() => setUser(null))
            .finally(() => setChecked(true));
    }, []);

    const selected = cases.find((c) => c.id === selectedId) ?? null;

    async function persist(next) {
        setBusy(true);
        setError('');
        setSaved(false);
        try {
            const res = await fetch('/api/legal/cases', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cases: next }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 401) {
                setUser(null);
                return false;
            }
            if (!res.ok) {
                setError(ERRORS[data.error] ?? 'השמירה לא הצליחה.');
                return false;
            }
            setCases(data.cases);
            setSaved(true);
            return true;
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function createCase(event) {
        event.preventDefault();
        const title = draftTitle.trim();
        if (!title) return;
        const item = { id: newId(), title, notes: draftNotes.trim(), status: 'open', createdAt: new Date().toISOString() };
        if (await persist([item, ...cases])) {
            setDraftTitle('');
            setDraftNotes('');
            setSelectedId(item.id);
        }
    }

    function updateSelected(patch) {
        setCases((list) => list.map((c) => (c.id === selectedId ? { ...c, ...patch } : c)));
        setSaved(false);
    }

    async function saveSelected() {
        await persist(cases);
    }

    async function deleteSelected() {
        if (!selected) return;
        if (!window.confirm('למחוק את התיק? הפעולה לא ניתנת לביטול.')) return;
        const next = cases.filter((c) => c.id !== selectedId);
        if (await persist(next)) setSelectedId(null);
    }

    if (!checked) {
        return <main dir="rtl" style={styles.page}><p style={styles.muted}>טוען...</p></main>;
    }

    if (!user) {
        return (
            <main dir="rtl" style={styles.page} className="lg-rise">
                <h1 style={styles.h1}>תיקים</h1>
                <p style={styles.muted}>כדי לנהל תיקים צריך להתחבר לחשבון.</p>
                <a href="/legal" style={styles.primaryLink}>להתחברות</a>
            </main>
        );
    }

    return (
        <main dir="rtl" style={styles.page} className="lg-rise">
            <div style={styles.topbar}>
                <h1 style={styles.h1}>תיקים</h1>
                <a href="/legal" style={styles.ghostLink}>חזרה לשיחה</a>
            </div>
            <p style={styles.muted}>
                לכל תיק כותרת והערות משלכם. התיקים נשמרים בחשבון שלכם בלבד, ונמחקים יחד עם החשבון. מסמכים לא נשמרים
                כאן: מה שצירפתם לניתוח או לטיוטה לא נשמר.
            </p>

            <form onSubmit={createCase} style={styles.card}>
                <h2 style={styles.h2}>תיק חדש</h2>
                <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    maxLength={100}
                    placeholder="כותרת, למשל: שכירות, דירה ברחוב הרצל"
                    style={styles.input}
                />
                <textarea
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    maxLength={2000}
                    rows={3}
                    placeholder="הערות, תאריכים, מה חשוב לזכור (עד 2000 תווים)"
                    style={styles.textarea}
                />
                <button type="submit" disabled={busy || !draftTitle.trim()} style={styles.button} className="lg-btn">
                    הוסף תיק
                </button>
            </form>

            {error && <p style={styles.error}>{error}</p>}

            <div style={styles.list}>
                {cases.length === 0 && <p style={styles.muted}>אין עדיין תיקים.</p>}
                {cases.map((c) => (
                    <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedId(c.id)}
                        className="lg-card"
                        style={c.id === selectedId ? styles.caseOn : styles.caseItem}
                    >
                        <strong>{c.title}</strong>
                        <span style={styles.muted}>{c.status === 'closed' ? 'סגור' : 'פתוח'}</span>
                    </button>
                ))}
            </div>

            {selected && (
                <section style={styles.card} className="lg-rise">
                    <input
                        value={selected.title}
                        maxLength={100}
                        onChange={(e) => updateSelected({ title: e.target.value })}
                        style={styles.input}
                    />
                    <textarea
                        value={selected.notes}
                        maxLength={2000}
                        rows={5}
                        onChange={(e) => updateSelected({ notes: e.target.value })}
                        style={styles.textarea}
                    />
                    <label style={styles.muted}>
                        <input
                            type="checkbox"
                            checked={selected.status === 'closed'}
                            onChange={(e) => updateSelected({ status: e.target.checked ? 'closed' : 'open' })}
                        />{' '}
                        התיק סגור
                    </label>
                    <div style={styles.row}>
                        <button type="button" onClick={saveSelected} disabled={busy} style={styles.button} className="lg-btn">
                            שמור
                        </button>
                        <a href="/legal/draft" style={styles.ghostLink}>נסח מכתב</a>
                        <a href="/legal/analyze" style={styles.ghostLink}>נתח מסמך</a>
                        <button type="button" onClick={deleteSelected} disabled={busy} style={styles.danger}>
                            מחק תיק
                        </button>
                    </div>
                    {saved && <p style={styles.muted}>נשמר.</p>}
                </section>
            )}
        </main>
    );
}

const styles = {
    page: { minHeight: '100vh', background: '#0c0c0e', color: '#f2efe8', maxWidth: 760, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 },
    topbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderBottom: '1px solid #2a2a30', paddingBottom: 12 },
    h1: { fontSize: 26, color: '#d4a64a', margin: '8px 0' },
    h2: { fontSize: 18, color: '#d4a64a', margin: '0 0 4px' },
    muted: { fontSize: 14, color: '#a7a29a' },
    card: { display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16, padding: 16, background: '#17171b', border: '1px solid #2a2a30', borderRadius: 14 },
    input: { padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #2a2a30', background: '#0c0c0e', color: '#f2efe8', fontFamily: 'inherit' },
    textarea: { width: '100%', padding: 12, fontSize: 15, borderRadius: 10, border: '1px solid #2a2a30', background: '#0c0c0e', color: '#f2efe8', fontFamily: 'inherit' },
    button: { alignSelf: 'flex-start', padding: '10px 20px', fontSize: 15, fontWeight: 700, borderRadius: 10, border: 'none', background: 'linear-gradient(90deg, #e7c173, #d4a64a)', color: '#1a1406', cursor: 'pointer' },
    danger: { padding: '10px 16px', fontSize: 15, borderRadius: 10, border: '1px solid #e5484d', background: 'transparent', color: '#ff8a8f', cursor: 'pointer' },
    ghostLink: { color: '#f2efe8', fontSize: 14, textDecoration: 'none', border: '1px solid #3a3a42', borderRadius: 10, padding: '8px 14px' },
    primaryLink: { display: 'inline-block', marginTop: 12, color: '#1a1406', background: '#d4a64a', padding: '10px 20px', borderRadius: 10, textDecoration: 'none', fontWeight: 700 },
    list: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 },
    caseItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', cursor: 'pointer', textAlign: 'right', fontFamily: 'inherit' },
    caseOn: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, border: '1px solid #d4a64a', background: '#211d12', color: '#f2efe8', cursor: 'pointer', textAlign: 'right', fontFamily: 'inherit' },
    row: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
    error: { color: '#ff8a8f' }
};
