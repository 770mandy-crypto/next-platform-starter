'use client';

import { useEffect, useRef, useState } from 'react';

const DISCLAIMER =
    'המידע כאן הוא מידע כללי בלבד ואינו מהווה ייעוץ משפטי. השירות אינו עורך דין ואינו מחליף ייצוג משפטי. לפני החלטה חשובה, פנה לעורך דין מוסמך.';

const PROMISES = [
    'השירות מספק מידע כללי בלבד. הוא לא עורך דין, ואינו נותן ייעוץ משפטי מחייב.',
    'התשובות עלולות לטעות. בדוק כל החלטה חשובה מול עורך דין או מקור רשמי.',
    'השירות לא יבקש ממך מספרי תעודת זהות, סיסמאות או פרטי תשלום.',
    'השירות לא יסייע בזיוף מסמכים או בהסתרת נכסים.',
    'השאלות שאתה שולח נשלחות לספק מודל ה-AI כדי לקבל תשובה.'
];

// Keep in step with LEGAL_DAILY_LIMIT in app/api/legal/route.js.
const DAILY_LIMIT = 30;

const MAX_DOC_FILE_BYTES = 60 * 1024;
const MAX_DOC_CHARS = 20000;

// Ordinary questions, shown to help a first-time visitor start. Clicking one only
// fills the input; the visitor still sends it.
const EXAMPLE_QUESTIONS = [
    'הבעלים רוצה להעלות לי את השכירות. מה מותר לו?',
    'קיבלתי פסק דין לפני שלושה שבועות. מתי אני צריך להגיש ערעור?',
    'המעסיק פיטר אותי כשהייתי בהריון. זה חוקי?'
];

// Chat errors come back as codes; auth errors come back as Hebrew messages.
const CHAT_ERRORS = {
    not_configured: 'השירות עדיין לא הופעל.',
    model_failed: 'משהו השתבש. נסה שוב בעוד רגע.',
    too_many_messages: 'השיחה ארוכה מדי. התחל שיחה חדשה.',
    message_too_long: 'ההודעה ארוכה מדי (עד 4000 תווים).',
    daily_limit: 'הגעת למכסת השאלות היומית. נסה שוב מחר.',
    service_busy: 'השירות עמוס כרגע. נסה שוב מאוחר יותר.',
    empty_reply: 'לא התקבלה תשובה. נסה שוב.'
};

export default function LegalPage() {
    const [user, setUser] = useState(null);
    const [checked, setChecked] = useState(false); // has /me answered yet?

    useEffect(() => {
        fetch('/api/legal/auth/me')
            .then((res) => res.json())
            .then((data) => setUser(data.user ?? null))
            .catch(() => setUser(null))
            .finally(() => setChecked(true));
    }, []);

    async function logout() {
        await fetch('/api/legal/auth/logout', { method: 'POST' });
        setUser(null);
    }

    if (!checked) return <main dir="rtl" style={styles.page}><p>טוען...</p></main>;
    if (!user) return <AuthForm onSignedIn={setUser} />;
    return <Assistant user={user} onLogout={logout} />;
}

function AuthForm({ onSignedIn }) {
    const [mode, setMode] = useState('login'); // 'login' | 'signup'
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        const body = mode === 'signup' ? { name, email, password } : { email, password };
        try {
            const res = await fetch(`/api/legal/auth/${mode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error ?? 'שגיאה לא צפויה.');
            } else {
                onSignedIn(data.user);
            }
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <main dir="rtl" style={styles.authWrap} className="lg-stagger">
            <section style={styles.authBrand} aria-hidden="false">
                <div style={styles.scale}>⚖</div>
                <h2 style={styles.brandTitle}>עוזר מידע משפטי</h2>
                <p style={styles.brandText}>
                    הסבר בשפה פשוטה על הדין הישראלי, עזרה בהבנת מסמכים ודרכי פעולה ראשונות. לא מחליף עורך דין.
                </p>
            </section>

            <section style={styles.authCard}>
            <div style={styles.tabs}>
                <button type="button" onClick={() => setMode('login')} style={mode === 'login' ? styles.tabOn : styles.tab}>
                    התחברות
                </button>
                <button type="button" onClick={() => setMode('signup')} style={mode === 'signup' ? styles.tabOn : styles.tab}>
                    הרשמה
                </button>
            </div>
            <h1 style={styles.h1}>{mode === 'signup' ? 'יצירת חשבון' : 'ברוכים הבאים'}</h1>
            <p style={styles.small}>התחברו לחשבונכם כדי להתחיל.</p>

            <form onSubmit={submit} style={styles.form} className="lg-form">
                {mode === 'signup' && (
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="שם"
                        autoComplete="name"
                        required
                        style={styles.input}
                    />
                )}
                <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="אימייל"
                    autoComplete="email"
                    required
                    style={styles.input}
                />
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'סיסמה (לפחות 8 תווים)' : 'סיסמה'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 8 : undefined}
                    style={styles.input}
                />
                {error && <p style={styles.error}>{error}</p>}
                <button type="submit" disabled={busy} style={styles.button} className="lg-btn">
                    {mode === 'signup' ? 'הרשמה' : 'התחברות'}
                </button>
            </form>
            <p style={styles.authNote}>
                מידע כללי בלבד. לא ייעוץ משפטי מחייב. במקרים משפטיים מורכבים, פנו לעורך דין.
            </p>
            </section>
        </main>
    );
}

function Assistant({ user, onLogout }) {
    const [accepted, setAccepted] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [doc, setDoc] = useState(null); // { name, text } of an attached .txt or pasted file
    const [voiceOk, setVoiceOk] = useState(false);
    const [listening, setListening] = useState(false);
    const recognitionRef = useRef(null);
    const [historyOn, setHistoryOn] = useState(false); // off by default: nothing is stored unless the user turns it on
    const [historyNote, setHistoryNote] = useState('');

    useEffect(() => {
        setVoiceOk(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
        return () => recognitionRef.current?.abort();
    }, []);

    // Voice input: the browser's own speech recognition, Hebrew. The text goes into the question box.
    function toggleVoice() {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) return;
        if (listening) {
            recognitionRef.current?.stop();
            return;
        }
        const rec = new SR();
        rec.lang = 'he-IL';
        rec.interimResults = true;
        rec.continuous = false;
        const base = input.trim() ? `${input.trim()} ` : '';
        rec.onresult = (event) => {
            let text = '';
            for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
            setInput(base + text);
        };
        rec.onend = () => setListening(false);
        rec.onerror = () => {
            setListening(false);
            setError('לא הצלחתי לזהות את הקול. אפשר לנסות שוב או להקליד.');
        };
        recognitionRef.current = rec;
        setListening(true);
        rec.start();
    }

    // Load saved history when the assistant opens (empty when history is off).
    useEffect(() => {
        let cancelled = false;
        fetch('/api/legal/history')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (!cancelled && d) {
                    setHistoryOn(d.enabled);
                    setMessages(d.messages ?? []);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    // Saves the visible conversation (questions and answers only, never documents).
    async function persistHistory(enabled, list) {
        try {
            const res = await fetch('/api/legal/history', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled, messages: list })
            });
            if (!res.ok) {
                setHistoryNote('השמירה לא הצליחה. השיחה נשארת רק בדף הזה.');
                return false;
            }
            setHistoryNote('');
            return true;
        } catch {
            setHistoryNote('השמירה לא הצליחה. השיחה נשארת רק בדף הזה.');
            return false;
        }
    }

    async function toggleHistory(event) {
        const enabled = event.target.checked;
        setHistoryOn(enabled);
        await persistHistory(enabled, enabled ? messages : []);
    }

    async function clearConversation() {
        setMessages([]);
        setError('');
        if (historyOn) await persistHistory(true, []);
    }

    async function attach(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.txt') && file.type !== 'text/plain') {
            setError('אפשר לצרף רק קובץ טקסט (.txt). לקבצי PDF או Word העתק את הטקסט לתוך השיחה.');
            return;
        }
        if (file.size > MAX_DOC_FILE_BYTES) {
            setError('הקובץ גדול מדי. עד 60 קילובייט.');
            return;
        }
        const text = (await file.text()).trim();
        if (!text) {
            setError('הקובץ ריק.');
            return;
        }
        if (text.length > MAX_DOC_CHARS) {
            setError('המסמך ארוך מדי. עד 20,000 תווים.');
            return;
        }
        setError('');
        setDoc({ name: file.name, text });
    }

    async function send(event) {
        event.preventDefault();
        const content = input.trim();
        if (!content || busy) return;

        const next = [...messages, { role: 'user', content }];
        setMessages(next);
        setInput('');
        setBusy(true);
        setError('');

        try {
            const res = await fetch('/api/legal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: next, document: doc?.text ?? null })
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 401) {
                onLogout();
                return;
            }
            if (!res.ok) {
                setError(CHAT_ERRORS[data.error] ?? data.error ?? 'שגיאה לא צפויה.');
                setMessages(messages); // roll back the unsent question
                setInput(content);
            } else {
                const finished = [...next, { role: 'assistant', content: data.text }];
                setMessages(finished);
                if (historyOn) await persistHistory(true, finished);
            }
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
            setMessages(messages);
            setInput(content);
        } finally {
            setBusy(false);
        }
    }

    if (!accepted) {
        return (
            <main dir="rtl" style={styles.page}>
                <h1 style={styles.h1}>עוזר מידע משפטי</h1>
                <div style={styles.warning}>
                    <p>{DISCLAIMER}</p>
                    <ul style={styles.promises}>
                        {PROMISES.map((p) => (
                            <li key={p}>{p}</li>
                        ))}
                    </ul>
                    <p>
                        <a href="/legal/privacy">מדיניות הפרטיות</a>
                    </p>
                </div>
                <button style={styles.button} onClick={() => setAccepted(true)}>
                    הבנתי, המשך
                </button>
            </main>
        );
    }

    return (
        <main dir="rtl" style={styles.page} className="lg-rise">
            <div style={styles.topbar}>
                <div>
                    <h1 style={styles.h1}>עוזר מידע משפטי</h1>
                    <span style={styles.status}>מחובר</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <a href="/legal/draft" style={styles.tab}>ניסוח טיוטה</a>
                    <a href="/legal/analyze" style={styles.tab}>ניתוח מסמך</a>
                    <a href="/legal/cases" style={styles.tab}>תיקים</a>
                    <button onClick={onLogout} style={styles.tab}>
                        התנתק ({user.name})
                    </button>
                </div>
            </div>
            <p style={styles.small}>{DISCLAIMER}</p>

            <div style={styles.small}>
                <label>
                    <input type="checkbox" checked={historyOn} onChange={toggleHistory} /> שמור את השיחה בחשבון שלי
                </label>
                <p style={styles.small}>
                    כבוי כברירת מחדל. כשהוא פעיל, השאלות והתשובות נשמרות בחשבון שלך (לא המסמכים שצירפת). אפשר לכבות
                    בכל רגע, והכיבוי מוחק את מה שנשמר.
                </p>
                {historyNote && <p style={styles.error}>{historyNote}</p>}
                {messages.length > 0 && (
                    <button type="button" onClick={clearConversation} style={styles.tab}>
                        נקה שיחה
                    </button>
                )}
            </div>

            <div style={styles.thread} aria-live="polite">
                {messages.length === 0 && (
                    <div>
                        <p style={styles.small}>ספר בקצרה מה קרה, ומה אתה רוצה להבין. עד {DAILY_LIMIT} שאלות ביום.</p>
                        <p style={styles.small}>או התחל מאחת השאלות האלה:</p>
                        <div style={styles.examples}>
                            {EXAMPLE_QUESTIONS.map((q) => (
                                <button key={q} type="button" onClick={() => setInput(q)} style={styles.example}>
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {messages.map((m, i) => (
                    <div key={i} className="lg-rise" style={m.role === 'user' ? styles.userBubble : styles.assistantBubble}>
                        {m.content}
                    </div>
                ))}
                {busy && (
                    <div style={styles.assistantBubble} aria-label="העוזר מקליד">
                        <span className="lg-typing"><span /><span /><span /></span>
                    </div>
                )}
            </div>

            {error && <p style={styles.error}>{error}</p>}

            <form onSubmit={send} style={styles.form}>
                {doc ? (
                    <div style={styles.docChip}>
                        <span>מסמך מצורף: {doc.name} ({doc.text.length.toLocaleString('he-IL')} תווים)</span>
                        <button type="button" onClick={() => setDoc(null)} style={styles.linkButton}>הסר</button>
                        <p style={styles.small}>
                            המסמך יישלח לספק מודל ה-AI יחד עם השאלה, ולא יישמר אצלנו. אל תצרף מסמך עם מספרי זהות, סיסמאות או פרטי חשבון.
                        </p>
                    </div>
                ) : null}
                <div style={styles.quickRow} role="group" aria-label="קיצורי דרך">
                    <button type="button" className="lg-card" style={styles.quick} onClick={() => setInput('הסבר לי בשפה פשוטה את הזכויות שלי במצב הזה: ')}>
                        <strong>קבל ייעוץ כללי</strong>
                        <span style={styles.quickHint}>הסבר בשפה פשוטה</span>
                    </button>
                    <a className="lg-card" style={styles.quick} href="/legal/draft">
                        <strong>נסח מכתב</strong>
                        <span style={styles.quickHint}>טיוטה לבדיקה</span>
                    </a>
                    <a className="lg-card" style={styles.quick} href="/legal/analyze">
                        <strong>נתח מסמך</strong>
                        <span style={styles.quickHint}>קריאה כללית של טקסט</span>
                    </a>
                    <button type="button" className="lg-card" style={styles.quick} onClick={() => setInput('איזה סוג מקורות כדאי לחפש בנושא הזה, ואיפה (נבו, תקדין, אתר הממשלה)? ')}>
                        <strong>מצא מקורות</strong>
                        <span style={styles.quickHint}>הכוונה לחיפוש, לא פסיקה מאומתת</span>
                    </button>
                </div>
                <div style={styles.inputBar}>
                    {!doc && (
                        <label style={styles.attachRound} title="צרף מסמך (.txt)" aria-label="צרף מסמך (.txt)">
                            +
                            <input type="file" accept=".txt,text/plain" onChange={attach} style={{ display: 'none' }} />
                        </label>
                    )}
                    {voiceOk && (
                        <button
                            type="button"
                            onClick={toggleVoice}
                            className="lg-btn"
                            aria-label={listening ? 'עצור הקלטה' : 'הקלט שאלה'}
                            aria-pressed={listening}
                            style={listening ? styles.micOn : styles.mic}
                        >
                            🎙
                        </button>
                    )}
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        rows={1}
                        maxLength={4000}
                        placeholder="כתוב את השאלה שלך..."
                        style={styles.inputText}
                    />
                    <button type="submit" disabled={busy || !input.trim()} style={styles.sendRound} className="lg-btn" aria-label="שלח">
                        ➤
                    </button>
                </div>
            </form>

            <DeleteAccount onDeleted={onLogout} />
        </main>
    );
}

function DeleteAccount({ onDeleted }) {
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function remove(event) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/legal/auth/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error ?? 'שגיאה לא צפויה.');
            } else {
                onDeleted();
            }
        } catch {
            setError('אין חיבור לשרת. נסה שוב.');
        } finally {
            setBusy(false);
        }
    }

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} style={styles.linkButton}>
                מחק את החשבון שלי
            </button>
        );
    }

    return (
        <form onSubmit={remove} style={styles.deleteBox}>
            <p>
                המחיקה סופית: החשבון, כל הסשנים שלו ומונה השאלות היומי יימחקו. השיחות לא נשמרות אצלנו, ולכן אין מה
                למחוק מהן. כדי לאשר, הקלד את הסיסמה.
            </p>
            <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="סיסמה"
                autoComplete="current-password"
                required
                style={styles.input}
            />
            {error && <p style={styles.error}>{error}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" disabled={busy || !password} style={styles.dangerButton}>
                    מחק לצמיתות
                </button>
                <button type="button" onClick={() => setOpen(false)} style={styles.tab}>
                    ביטול
                </button>
            </div>
        </form>
    );
}

const styles = {
    page: { minHeight: '100vh', background: '#0c0c0e', color: '#f2efe8', maxWidth: 720, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 },
    h1: { fontSize: 24, marginBottom: 8, color: '#d4a64a' },
    small: { fontSize: 14, color: '#a7a29a' },
    topbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderBottom: '1px solid #2a2a30', paddingBottom: 12 },
    warning: { background: '#2a2412', border: '1px solid #d4a64a', borderRadius: 12, padding: 16, margin: '16px 0', color: '#f2efe8' },
    promises: { margin: '8px 0 0', paddingRight: 20, lineHeight: 1.8 },
    thread: { display: 'flex', flexDirection: 'column', gap: 12, minHeight: 240, margin: '16px 0' },
    userBubble: { alignSelf: 'flex-start', background: '#17171b', border: '1px solid #2a2a30', borderRadius: 14, padding: '10px 14px', whiteSpace: 'pre-wrap' },
    assistantBubble: { alignSelf: 'flex-end', background: '#211d12', border: '1px solid #3a3020', borderRadius: 14, padding: '10px 14px', whiteSpace: 'pre-wrap' },
    form: { display: 'flex', flexDirection: 'column', gap: 8 },
    input: { padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', fontFamily: 'inherit' },
    textarea: { width: '100%', padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', fontFamily: 'inherit' },
    button: { alignSelf: 'flex-start', padding: '10px 22px', fontSize: 16, fontWeight: 600, borderRadius: 10, border: 'none', background: 'linear-gradient(90deg, #e7c173, #d4a64a)', color: '#1a1406', cursor: 'pointer' },
    tabs: { display: 'flex', gap: 8, margin: '12px 0' },
    tab: { padding: '8px 14px', borderRadius: 10, border: '1px solid #2a2a30', background: 'transparent', color: '#f2efe8', cursor: 'pointer' },
    tabOn: { padding: '8px 14px', borderRadius: 10, border: '1px solid #d4a64a', background: '#d4a64a', color: '#1a1406', cursor: 'pointer' },
    error: { color: '#ff8a8f' },
    linkButton: { marginTop: 32, background: 'none', border: 'none', color: '#ff8a8f', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 14 },
    deleteBox: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 32, padding: 16, border: '1px solid #e5484d', borderRadius: 12 },
    docChip: { display: 'flex', flexDirection: 'column', gap: 6, padding: 10, border: '1px solid #2a2a30', borderRadius: 10, background: '#17171b', fontSize: 14 },
    attach: { alignSelf: 'flex-start', padding: '8px 14px', fontSize: 14, borderRadius: 10, border: '1px solid #2a2a30', background: 'transparent', color: '#f2efe8', cursor: 'pointer' },
    examples: { display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' },
    example: { padding: '8px 12px', fontSize: 14, borderRadius: 10, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', cursor: 'pointer', textAlign: 'right', fontFamily: 'inherit' },
    authWrap: { minHeight: '100vh', background: 'radial-gradient(circle at 30% 20%, #1c2433 0%, #0c0c0e 60%)', color: '#f2efe8', display: 'flex', flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 32, padding: '32px 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 },
    authBrand: { flex: '1 1 320px', maxWidth: 460, textAlign: 'center' },
    scale: { fontSize: 72, color: '#d4a64a', lineHeight: 1 },
    brandTitle: { fontSize: 34, color: '#d4a64a', margin: '12px 0 8px' },
    brandText: { fontSize: 17, color: '#c9c4ba' },
    authCard: { flex: '1 1 340px', maxWidth: 440, background: 'rgba(23,23,27,0.9)', border: '1px solid #3a3020', borderRadius: 18, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' },
    authNote: { fontSize: 13, color: '#a7a29a', borderTop: '1px solid #2a2a30', marginTop: 20, paddingTop: 14 },
    quickRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, margin: '4px 0 8px' },
    quick: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 12px', borderRadius: 12, border: '1px solid #2a2a30', background: '#17171b', color: '#f2efe8', cursor: 'pointer', textAlign: 'right', textDecoration: 'none', fontFamily: 'inherit', fontSize: 14 },
    quickHint: { fontSize: 12, color: '#a7a29a' },
    mic: { width: 42, height: 42, borderRadius: '50%', border: '1px solid #2a2a30', background: 'transparent', color: '#f2efe8', fontSize: 18, cursor: 'pointer', flexShrink: 0 },
    micOn: { width: 42, height: 42, borderRadius: '50%', border: '1px solid #e5484d', background: '#3a1516', color: '#fff', fontSize: 18, cursor: 'pointer', flexShrink: 0 },
    status: { display: 'inline-block', marginTop: 4, fontSize: 13, color: '#7fd18b' },
    inputBar: { display: 'flex', alignItems: 'center', gap: 8, background: '#17171b', border: '1px solid #2a2a30', borderRadius: 999, padding: '6px 8px' },
    inputText: { flex: 1, minHeight: 36, maxHeight: 140, padding: '8px 4px', fontSize: 16, border: 'none', outline: 'none', background: 'transparent', color: '#f2efe8', fontFamily: 'inherit', resize: 'none' },
    attachRound: { width: 36, height: 36, borderRadius: '50%', border: '1px solid #2a2a30', color: '#f2efe8', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 20, flexShrink: 0 },
    sendRound: { width: 42, height: 42, borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg, #e7c173, #d4a64a)', color: '#1a1406', fontSize: 18, cursor: 'pointer', flexShrink: 0 },
    dangerButton: { padding: '10px 20px', fontSize: 16, borderRadius: 10, border: 'none', background: '#e5484d', color: '#fff', cursor: 'pointer' }
};
