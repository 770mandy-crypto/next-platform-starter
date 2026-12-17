'use client';

// Document analysis screen. A signed-in user pastes or attaches a text document
// (.txt, up to 20,000 characters). The model returns a structured reading for a
// lawyer to check. Nothing is saved, and the chat history is not touched.

import { useEffect, useState } from 'react';

const MAX_FILE_BYTES = 60 * 1024;
const MAX_CHARS = 20000;

const ANALYZE_ERRORS = {
    not_configured: 'השירות עדיין לא הופעל.',
    daily_limit: 'הגעת למכסת השאלות היומית. נסה שוב מחר.',
    service_busy: 'השירות עמוס כרגע. נסה שוב מאוחר יותר.',
    document_too_long: 'המסמך ארוך מדי (עד 20,000 תווים).',
    bad_document: 'המסמך לא תקין.',
    model_failed: 'משהו השתבש. נסה שוב בעוד רגע.',
    empty_reply: 'לא התקבלה תשובה. נסה שוב.'
};

const INSTRUCTION =
    'קרא את המסמך המצורף ותן קריאה מובנית שלו, בעברית, בחמישה חלקים בלבד: ' +
    '1) סיכום קצר של מה המסמך; ' +
    '2) סעיפים שכדאי לבדוק לפני חתימה, עם הסבר בשפה פשוטה; ' +
    '3) תאריכים, מועדים וסכומים שמופיעים במסמך; ' +
    '4) פרטים שחסרים או לא ברורים; ' +
    '5) שאלות להציג לעורך דין. ' +
    'אל תשפוט אם המסמך חוקי או תקין, ואל תמציא סעיפי חוק או פסיקה. ' +
    'בראש התשובה ציין שזו קריאה כללית שצריך לבדוק מול עורך דין לפני חתימה.';

export default function AnalyzePage() {
    const [user, setUser] = useState(null);
    const [checked, setChecked] = useState(false);
    const [text, setText] = useState('');
    const [fileName, setFileName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState('');

    useEffect(() => {
        fetch('/api/legal/auth/me')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => setUser(d?.user ?? null))
            .catch(() => setUser(null))
            .finally(() => setChecked(true));
    }, []);

    async function attach(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.txt') && file.type !== 'text/plain') {
            setError('אפשר לצרף רק קובץ טקסט (.txt). להעתיק את הטקסט לתוך השדה.');
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setError('הקובץ גדול מדי. עד 60 קילובייט.');
            return;
        }
        const content = (await file.text()).trim();
        if (!content) {
            setError('הקובץ ריק.');
            return;
        }
        setError('');
        setFileName(file.name);
        setText(content);
    }

    async function analyze(event) {
        event.preventDefault();
        const doc = text.trim();
        if (!doc || busy) return;
        if (doc.length > MAX_CHARS) {
            setError('המסמך ארוך מדי. עד 20,000 תווים.');
            return;
        }
        setBusy(true);
        setError('');
        setResult('');
        try {
            const res = await fetch('/api/legal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: [{ role: 'user', content: INSTRUCTION }], document: doc })
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 401) {
                setUser(null);
                return;
            }
            if (!res.ok) {
                setError(ANALYZE_ERRORS[data.error] ?? 'שגיאה לא צפויה.');
                return;
            }
            setResult(data.text);
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
        } finally {
            setBusy(false);
        }
    }

    if (!checked) {
        return <main dir="rtl" style={styles.page}><p style={styles.muted}>טוען...</p></main>;
    }

    if (!user) {
        return (
            <main dir="rtl" style={styles.page}>
                <h1 style={styles.h1}>ניתוח מסמך</h1>
                <p style={styles.muted}>כדי לנתח מסמך צריך להתחבר לחשבון.</p>
                <a href="/legal" style={styles.primaryLink}>להתחברות</a>
            </main>
        );
    }

    return (
        <main dir="rtl" style={styles.page} className="lg-rise">
            <div style={styles.topbar}>
                <h1 style={styles.h1}>ניתוח מסמך</h1>
                <a href="/legal" style={styles.ghostLink}>חזרה לשיחה</a>
            </div>
            <p style={styles.muted}>
                העוזר קורא את המסמך ומציג קריאה כללית: סיכום, סעיפים לבדיקה, מועדים ושאלות לעורך דין. זה לא ייעוץ ולא
                אישור של המסמך. המסמך נשלח למודל ה-AI ולא נשמר אצלנו. אל תעלו מסמך עם מספרי זהות או פרטי חשבון.
            </p>

            <form onSubmit={analyze} style={styles.form}>
                <label style={styles.attach}>
                    {fileName ? `נבחר: ${fileName}` : 'בחר קובץ טקסט (.txt)'}
                    <input type="file" accept=".txt,text/plain" onChange={attach} style={{ display: 'none' }} />
                </label>
                <textarea
                    value={text}
                    onChange={(e) => {
                        setText(e.target.value);
                        setFileName('');
                    }}
                    rows={10}
                    placeholder="או הדביקו כאן את הטקסט של המסמך (עד 20,000 תווים)."
                    style={styles.textarea}
                    className="lg-input"
                />
                <p style={styles.muted}>{text.length.toLocaleString('he-IL')} / {MAX_CHARS.toLocaleString('he-IL')} תווים</p>
                <button type="submit" disabled={busy || !text.trim()} style={styles.button} className="lg-btn">
                    {busy ? 'מנתח...' : 'נתח מסמך'}
                </button>
            </form>

            {error && <p style={styles.error}>{error}</p>}

            {result && (
                <section style={styles.result} className="lg-rise">
                    <p style={styles.warn}>קריאה כללית. לבדוק מול עורך דין לפני חתימה.</p>
                    <div style={styles.draft}>{result}</div>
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
    attach: { alignSelf: 'flex-start', padding: '10px 16px', fontSize: 14, borderRadius: 10, border: '1px solid #3a3a42', color: '#f2efe8', cursor: 'pointer' },
    textarea: { width: '100%', padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', fontFamily: 'inherit' },
    button: { alignSelf: 'flex-start', padding: '10px 22px', fontSize: 16, fontWeight: 700, borderRadius: 10, border: 'none', background: 'linear-gradient(90deg, #e7c173, #d4a64a)', color: '#1a1406', cursor: 'pointer' },
    ghostLink: { color: '#f2efe8', fontSize: 14, textDecoration: 'none', border: '1px solid #3a3a42', borderRadius: 10, padding: '6px 12px' },
    primaryLink: { display: 'inline-block', marginTop: 12, color: '#1a1406', background: '#d4a64a', padding: '10px 20px', borderRadius: 10, textDecoration: 'none', fontWeight: 700 },
    error: { color: '#ff8a8f' },
    result: { marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 },
    warn: { fontSize: 14, color: '#d4a64a', margin: 0 },
    draft: { whiteSpace: 'pre-wrap', background: '#17171b', border: '1px solid #3a3020', borderRadius: 12, padding: 16 }
};
