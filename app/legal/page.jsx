'use client';

import { useState } from 'react';

const DISCLAIMER =
    'המידע כאן הוא מידע כללי בלבד ואינו מהווה ייעוץ משפטי. השירות אינו עורך דין ואינו מחליף ייצוג משפטי. לפני החלטה חשובה, פנה לעורך דין מוסמך.';

const ERRORS = {
    not_configured: 'השירות עדיין לא הופעל.',
    model_failed: 'משהו השתבש. נסה שוב בעוד רגע.',
    too_many_messages: 'השיחה ארוכה מדי. התחל שיחה חדשה.',
    message_too_long: 'ההודעה ארוכה מדי (עד 4000 תווים).',
    empty_reply: 'לא התקבלה תשובה. נסה שוב.'
};

export default function LegalPage() {
    const [accepted, setAccepted] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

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
                body: JSON.stringify({ messages: next })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(ERRORS[data.error] ?? 'שגיאה לא צפויה.');
                setMessages(messages); // roll back the unsent question
                setInput(content);
            } else {
                setMessages([...next, { role: 'assistant', content: data.text }]);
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
                    <p>אל תשלח מספרי תעודת זהות, סיסמאות או פרטי תשלום.</p>
                </div>
                <ul style={styles.promises}>
                    <li>השירות מספק מידע כללי בלבד. הוא לא עורך דין, ואינו נותן ייעוץ משפטי מחייב.</li>
                    <li>התשובות עלולות לטעות. בדוק כל החלטה חשובה מול עורך דין או מקור רשמי.</li>
                    <li>השירות לא יבקש ממך מספרי תעודת זהות, סיסמאות או פרטי תשלום.</li>
                    <li>השירות לא יסייע בזיוף מסמכים או בהסתרת נכסים.</li>
                    <li>השאלות שאתה שולח נשלחות לספק מודל ה-AI כדי לקבל תשובה.</li>
                </ul>
                <button style={styles.button} onClick={() => setAccepted(true)}>
                    הבנתי, המשך
                </button>
            </main>
        );
    }

    return (
        <main dir="rtl" style={styles.page}>
            <h1 style={styles.h1}>עוזר מידע משפטי</h1>
            <p style={styles.small}>{DISCLAIMER}</p>

            <div style={styles.thread} aria-live="polite">
                {messages.length === 0 && <p style={styles.small}>ספר בקצרה מה קרה, ומה אתה רוצה להבין.</p>}
                {messages.map((m, i) => (
                    <div key={i} style={m.role === 'user' ? styles.userBubble : styles.assistantBubble}>
                        {m.content}
                    </div>
                ))}
                {busy && <div style={styles.assistantBubble}>חושב...</div>}
            </div>

            {error && <p style={styles.error}>{error}</p>}

            <form onSubmit={send} style={styles.form}>
                <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    rows={3}
                    maxLength={4000}
                    placeholder="כתוב את השאלה שלך..."
                    style={styles.textarea}
                />
                <button type="submit" disabled={busy || !input.trim()} style={styles.button}>
                    שלח
                </button>
            </form>
        </main>
    );
}

const styles = {
    page: { maxWidth: 720, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 },
    h1: { fontSize: 24, marginBottom: 8 },
    small: { fontSize: 14, color: '#555' },
    warning: { background: '#fff7e0', border: '1px solid #e6c200', borderRadius: 8, padding: 16, margin: '16px 0' },
    promises: { margin: '0 0 16px', paddingRight: 20, lineHeight: 1.8 },
    thread: { display: 'flex', flexDirection: 'column', gap: 12, minHeight: 240, margin: '16px 0' },
    userBubble: { alignSelf: 'flex-start', background: '#e8f0fe', borderRadius: 12, padding: '10px 14px', whiteSpace: 'pre-wrap' },
    assistantBubble: { alignSelf: 'flex-end', background: '#f3f3f3', borderRadius: 12, padding: '10px 14px', whiteSpace: 'pre-wrap' },
    form: { display: 'flex', flexDirection: 'column', gap: 8 },
    textarea: { width: '100%', padding: 10, fontSize: 16, borderRadius: 8, border: '1px solid #ccc', fontFamily: 'inherit' },
    button: { alignSelf: 'flex-start', padding: '10px 20px', fontSize: 16, borderRadius: 8, border: 'none', background: '#1a1a1a', color: '#fff', cursor: 'pointer' },
    error: { color: '#b00020' }
};
