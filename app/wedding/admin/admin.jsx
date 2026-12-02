'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatWhen, rsvpCsv } from 'lib/wedding/csv.js';

// The host's view of the RSVPs: totals, the list, and an Excel download.
// It asks for the password (WEDDING_ADMIN_KEY on Netlify) once and keeps it
// on this device, then refreshes the list every 20 seconds.

const KEY_STORAGE = 'wedding-admin-key';
const REFRESH_MS = 20000;

const FILTERS = [
    { id: 'all', label: 'כולם' },
    { id: 'yes', label: 'מגיעים' },
    { id: 'no', label: 'לא מגיעים' }
];

function readStoredKey() {
    try {
        return localStorage.getItem(KEY_STORAGE) || '';
    } catch {
        return '';
    }
}

export default function Admin() {
    const [key, setKey] = useState('');
    const [draft, setDraft] = useState('');
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all');
    const [updatedAt, setUpdatedAt] = useState(null);

    useEffect(() => setKey(readStoredKey()), []);

    const load = useCallback(async () => {
        if (!key) return;
        try {
            const response = await fetch('/api/wedding/rsvp', { headers: { 'x-admin-key': key }, cache: 'no-store' });
            if (response.status === 401) {
                setError('הסיסמה שגויה.');
                setKey('');
                try {
                    localStorage.removeItem(KEY_STORAGE);
                } catch {}
                return;
            }
            if (response.status === 404) {
                setError('עוד לא הוגדרה סיסמה באתר. הוסיפו את WEDDING_ADMIN_KEY בהגדרות Netlify.');
                return;
            }
            if (!response.ok) throw new Error(String(response.status));
            setData(await response.json());
            setUpdatedAt(new Date());
            setError('');
        } catch {
            setError('לא הצלחנו לטעון את הרשימה. ננסה שוב בעוד רגע.');
        }
    }, [key]);

    useEffect(() => {
        if (!key) return;
        load();
        const timer = setInterval(load, REFRESH_MS);
        return () => clearInterval(timer);
    }, [key, load]);

    function signIn(event) {
        event.preventDefault();
        const value = draft.trim();
        if (!value) return;
        try {
            localStorage.setItem(KEY_STORAGE, value);
        } catch {}
        setError('');
        setKey(value);
        setDraft('');
    }

    function signOut() {
        try {
            localStorage.removeItem(KEY_STORAGE);
        } catch {}
        setKey('');
        setData(null);
    }

    function download() {
        const blob = new Blob([rsvpCsv(data.people)], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `wedding-rsvp-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Released later: revoking at once can cost the file its name.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    if (!key) {
        return (
            <main className="admin">
                <form className="admin-card admin-login" onSubmit={signIn}>
                    <h1>אישורי הגעה</h1>
                    <label className="field">
                        <span>סיסמה</span>
                        <input type="password" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus required />
                    </label>
                    <button type="submit" className="submit">
                        כניסה
                    </button>
                    {error && <p className="notice err">{error}</p>}
                </form>
            </main>
        );
    }

    const people = data?.people ?? [];
    const shown = people.filter((p) => filter === 'all' || (filter === 'yes' ? p.attending : !p.attending));

    return (
        <main className="admin">
            <header className="admin-head">
                <h1>אישורי הגעה</h1>
                <div className="admin-actions">
                    <button type="button" className="admin-btn" onClick={load}>
                        רענון
                    </button>
                    <button type="button" className="admin-btn admin-btn-main" onClick={download} disabled={!people.length}>
                        הורדה לאקסל
                    </button>
                    <button type="button" className="admin-btn" onClick={signOut}>
                        יציאה
                    </button>
                </div>
            </header>

            {error && <p className="notice err">{error}</p>}

            {data && (
                <>
                    <section className="admin-totals" aria-label="סיכום">
                        <div className="total total-main">
                            <strong>{data.attendingGuests}</strong>
                            <span>אנשים מגיעים</span>
                        </div>
                        <div className="total">
                            <strong>{data.attendingParties}</strong>
                            <span>אישרו הגעה</span>
                        </div>
                        <div className="total">
                            <strong>{data.declined}</strong>
                            <span>לא מגיעים</span>
                        </div>
                        <div className="total">
                            <strong>{data.responses}</strong>
                            <span>סה״כ תשובות</span>
                        </div>
                    </section>

                    <div className="admin-card">
                        <div className="admin-filters" role="group" aria-label="סינון">
                            {FILTERS.map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    className={filter === f.id ? 'chip chip-on' : 'chip'}
                                    aria-pressed={filter === f.id}
                                    onClick={() => setFilter(f.id)}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        {shown.length ? (
                            <div className="admin-table-wrap">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>שם</th>
                                            <th>מגיע/ה?</th>
                                            <th>כמה</th>
                                            <th>עודכן</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {shown.map((p) => (
                                            <tr key={p.id}>
                                                <td>{p.name}</td>
                                                <td className={p.attending ? 'yes' : 'no'}>{p.attending ? 'מגיע/ה' : 'לא מגיע/ה'}</td>
                                                <td>{p.attending ? p.guests : 0}</td>
                                                <td>{formatWhen(p.createdAt)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="muted">עוד אין תשובות{filter !== 'all' ? ' בסינון הזה' : ''}.</p>
                        )}
                    </div>

                    {updatedAt && (
                        <p className="muted admin-updated">
                            מתעדכן אוטומטית. עודכן לאחרונה: {updatedAt.toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                        </p>
                    )}
                </>
            )}
        </main>
    );
}
