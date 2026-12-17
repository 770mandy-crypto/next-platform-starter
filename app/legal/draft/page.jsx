'use client';

// Drafting screen for the legal assistant. It reuses the chat endpoint: the
// request is a drafting instruction, and the reply is shown as a draft to check
// with a lawyer. Nothing here is saved, and it does not change the chat history.

import { useEffect, useState } from 'react';

const DRAFT_TYPES = [
    { id: 'letter', label: 'מכתב פנייה', hint: 'פנייה רשמית לגורם, לחברה או לרשות' },
    { id: 'warning', label: 'מכתב התראה', hint: 'דרישה לתיקון או לתשלום, עם מועד להשלמה' },
    { id: 'summary', label: 'סיכום הסכמות', hint: 'סיכום בכתב של מה שסוכם בין הצדדים' }
];

const DRAFT_ERRORS = {
    not_configured: 'השירות עדיין לא הופעל.',
    daily_limit: 'הגעת למכסת השאלות היומית. נסה שוב מחר.',
    service_busy: 'השירות עמוס כרגע. נסה שוב מאוחר יותר.',
    message_too_long: 'הפרטים ארוכים מדי (עד 4000 תווים).',
    model_failed: 'משהו השתבש. נסה שוב בעוד רגע.',
    empty_reply: 'לא התקבלה טיוטה. נסה שוב.'
};

export default function DraftPage() {
    const [user, setUser] = useState(null);
    const [checked, setChecked] = useState(false);
    const [type, setType] = useState(DRAFT_TYPES[0].id);
    const [details, setDetails] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [draft, setDraft] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        fetch('/api/legal/auth/me')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => setUser(d?.user ?? null))
            .catch(() => setUser(null))
            .finally(() => setChecked(true));
    }, []);

    async function generate(event) {
        event.preventDefault();
        const text = details.trim();
        if (!text || busy) return;
        const selected = DRAFT_TYPES.find((t) => t.id === type);
        const instruction =
            `נסח טיוטה של ${selected.label} (${selected.hint}) לפי הפרטים הבאים. ` +
            'סמן בראש הטיוטה שזו טיוטה לבדיקה של עורך דין לפני שימוש. ' +
            'השאר מקומות למילוי בסוגריים מרובעים, למשל [שם מלא], ואל תמציא שמות, תאריכים או סכומים שלא נמסרו. ' +
            'אם חסר פרט חשוב, ציין אותו בסוף.\n\nפרטים:\n' + text;

        setBusy(true);
        setError('');
        setCopied(false);
        try {
            const res = await fetch('/api/legal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: [{ role: 'user', content: instruction }] })
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 401) {
                setUser(null);
                return;
            }
            if (!res.ok) {
                setError(DRAFT_ERRORS[data.error] ?? 'שגיאה לא צפויה.');
                return;
            }
            setDraft(data.text);
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
        } finally {
            setBusy(false);
        }
    }

    async function copyDraft() {
        try {
            await navigator.clipboard.writeText(draft);
            setCopied(true);
        } catch {
            setError('ההעתקה לא הצליחה. סמן את הטקסט והעתק ידנית.');
        }
    }

    if (!checked) {
        return <main dir="rtl" style={styles.page}><p style={styles.muted}>טוען...</p></main>;
    }

    if (!user) {
        return (
            <main dir="rtl" style={styles.page}>
                <h1 style={styles.h1}>ניסוח טיוטה</h1>
                <p style={styles.muted}>כדי לנסח טיוטה צריך להתחבר לחשבון.</p>
                <a href="/legal" style={styles.primaryLink}>להתחברות</a>
            </main>
        );
    }

    return (
        <main dir="rtl" style={styles.page} className="lg-rise">
            <div style={styles.topbar}>
                <h1 style={styles.h1}>ניסוח טיוטה</h1>
                <a href="/legal" style={styles.ghostLink}>חזרה לשיחה</a>
            </div>
            <p style={styles.muted}>
                הטיוטה נוצרת על ידי מודל ה-AI לפי הפרטים שתכתבו. היא לא נשמרת אצלנו, וצריך לבדוק אותה מול עורך דין לפני
                שימוש. אל תכניסו מספרי זהות, סיסמאות או פרטי חשבון בנק.
            </p>

            <form onSubmit={generate} style={styles.form}>
                <div style={styles.typeRow} role="radiogroup" aria-label="סוג המסמך">
                    {DRAFT_TYPES.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            role="radio"
                            aria-checked={type === t.id}
                            onClick={() => setType(t.id)}
                            style={type === t.id ? styles.typeOn : styles.type}
                            className="lg-card"
                        >
                            <strong>{t.label}</strong>
                            <span style={styles.typeHint}>{t.hint}</span>
                        </button>
                    ))}
                </div>
                <textarea
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    rows={6}
                    maxLength={4000}
                    placeholder="ספרו מה קרה, מי הצדדים, מה אתם רוצים שהמסמך יבקש, ומה המועדים (עד 4000 תווים)."
                    style={styles.textarea}
                    className="lg-input"
                />
                <button type="submit" disabled={busy || !details.trim()} style={styles.button} className="lg-btn">
                    {busy ? 'מנסח...' : 'צור טיוטה'}
                </button>
            </form>

            {error && <p style={styles.error}>{error}</p>}

            {draft && (
                <section style={styles.result} className="lg-rise">
                    <p style={styles.warn}>טיוטה לבדיקה של עורך דין. לא מסמך סופי.</p>
                    <div style={styles.draft}>{draft}</div>
                    <div style={styles.row}>
                        <button type="button" onClick={copyDraft} style={styles.ghostButton}>
                            {copied ? 'הועתק' : 'העתק'}
                        </button>
                    </div>
                </section>
            )}
        </main>
    );
}

const styles = {
    page: { minHeight: '100vh', background: '#0c0c0e', color: '#f2efe8', maxWidth: 760, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 },
    topbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderBottom: '1px solid #2a2a30', paddingBottom: 12 },
    h1: { fontSize: 26, color: '#d4a64a', margin: '8px 0' },
    muted: { fontSize: 14, color: '#a7a29a' },
    form: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 },
    typeRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 },
    type: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, textAlign: 'right', padding: 14, borderRadius: 12, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', cursor: 'pointer', fontFamily: 'inherit' },
    typeOn: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, textAlign: 'right', padding: 14, borderRadius: 12, border: '1px solid #d4a64a', background: '#211d12', color: '#f2efe8', cursor: 'pointer', fontFamily: 'inherit' },
    typeHint: { fontSize: 13, color: '#a7a29a' },
    textarea: { width: '100%', padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', fontFamily: 'inherit' },
    button: { alignSelf: 'flex-start', padding: '10px 22px', fontSize: 16, fontWeight: 700, borderRadius: 10, border: 'none', background: 'linear-gradient(90deg, #e7c173, #d4a64a)', color: '#1a1406', cursor: 'pointer' },
    ghostButton: { padding: '8px 16px', fontSize: 14, borderRadius: 10, border: '1px solid #3a3a42', background: 'transparent', color: '#f2efe8', cursor: 'pointer' },
    ghostLink: { color: '#f2efe8', fontSize: 14, textDecoration: 'none', border: '1px solid #3a3a42', borderRadius: 10, padding: '6px 12px' },
    primaryLink: { display: 'inline-block', marginTop: 12, color: '#1a1406', background: '#d4a64a', padding: '10px 20px', borderRadius: 10, textDecoration: 'none', fontWeight: 700 },
    error: { color: '#ff8a8f' },
    result: { marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 },
    warn: { fontSize: 14, color: '#d4a64a', margin: 0 },
    draft: { whiteSpace: 'pre-wrap', background: '#17171b', border: '1px solid #3a3020', borderRadius: 12, padding: 16 },
    row: { display: 'flex', gap: 8 }
};
