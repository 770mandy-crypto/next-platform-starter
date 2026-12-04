'use client';

import { useCallback, useEffect, useState } from 'react';

// My list: tasks, reminders with a time, and shopping. Shopping items can look
// up the cheapest current price. Signed-in people only; the data is theirs.

const KIND_LABEL = { task: 'משימות', reminder: 'תזכורות', shop: 'קניות' };
const PLACEHOLDER = { task: 'מה צריך לעשות?', reminder: 'על מה להזכיר?', shop: 'מה לקנות? (למשל: מטען מקורי לאייפון 15)' };

// Ids of reminders already announced, kept per browser so one is shown once.
const SEEN_KEY = 'my-notified';
function readSeen() {
    try {
        return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
    } catch {
        return new Set();
    }
}
function writeSeen(set) {
    try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-500)));
    } catch {
        /* storage unavailable: a reminder may repeat in this session, which is harmless */
    }
}

function urlBase64ToBytes(base64) {
    const padded = base64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

const fmtWhen = (ms) => new Date(ms).toLocaleString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
const nowLocalInput = () => {
    const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 16);
};

async function api(body) {
    const url = body?.action === 'chat' ? '/api/my/chat' : '/api/my';
    const res = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'same-origin'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'שגיאה'), { status: res.status });
    return data;
}

export default function MyPage() {
    const [items, setItems] = useState(null);
    const [priceOk, setPriceOk] = useState(true);
    const [kind, setKind] = useState('task');
    const [text, setText] = useState('');
    const [dueAt, setDueAt] = useState(nowLocalInput());
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState('');
    const [needsLogin, setNeedsLogin] = useState(false);
    const [chat, setChat] = useState([]);
    const [chatText, setChatText] = useState('');

    const load = useCallback(async () => {
        try {
            const data = await api();
            setItems(data.items);
            setPriceOk(data.priceConfigured);
        } catch (e) {
            if (e.status === 401) setNeedsLogin(true);
            else setError(e.message);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // While the page is open, reminders that are due get a browser notification
    // (once each). Closed pages get nothing; background push needs a service worker.
    const [notifyOn, setNotifyOn] = useState(false);
    const [canAsk, setCanAsk] = useState(false); // read after mount only, so server and browser render the same
    useEffect(() => {
        setCanAsk(typeof Notification !== 'undefined' && Notification.permission !== 'denied');
        setNotifyOn(typeof Notification !== 'undefined' && Notification.permission === 'granted');
        const check = () => {
            if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
            const seen = readSeen();
            const now = Date.now();
            for (const item of items ?? []) {
                if (item.kind !== 'reminder' || item.done || !item.dueAt || item.dueAt > now || seen.has(item.id)) continue;
                new Notification('תזכורת', { body: item.text, tag: item.id });
                seen.add(item.id);
            }
            writeSeen(seen);
        };
        check();
        const timer = setInterval(check, 30_000);
        return () => clearInterval(timer);
    }, [items]);

    // Asks for permission, then subscribes this browser to background pushes
    // (works with the page closed) when the server has push configured.
    async function enableNotifications() {
        if (typeof Notification === 'undefined') return setError('הדפדפן הזה לא תומך בהתראות.');
        const permission = await Notification.requestPermission();
        setNotifyOn(permission === 'granted');
        if (permission !== 'granted' || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
        try {
            const setup = await fetch('/api/my/push', { credentials: 'same-origin' }).then((r) => r.json());
            if (!setup.configured) return;
            const reg = await navigator.serviceWorker.register('/my-sw.js');
            await navigator.serviceWorker.ready;
            const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(setup.publicKey) }));
            await fetch('/api/my/push', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ subscription: sub.toJSON() }),
                credentials: 'same-origin'
            });
        } catch {
            setError('לא הצלחתי להפעיל התראות ברקע. התזכורות יופיעו כשהעמוד פתוח.');
        }
    }

    // Chat with the assistant, which can change the list through its tools.
    async function send(e) {
        e.preventDefault();
        const message = chatText.trim();
        if (!message || busy) return;
        const history = chat.slice(-20);
        setChat((c) => [...c, { role: 'user', text: message }]);
        setChatText('');
        setBusy('chat');
        try {
            const data = await api({ action: 'chat', message, history });
            setChat((c) => [...c, { role: 'assistant', text: data.reply }]);
            await load();
        } catch (err) {
            setChat((c) => [...c, { role: 'assistant', text: err.message }]);
        } finally {
            setBusy(null);
        }
    }

    async function run(label, body) {
        setBusy(label);
        setError('');
        try {
            return await api(body);
        } catch (e) {
            setError(e.message);
            return null;
        } finally {
            setBusy(null);
        }
    }

    async function add(e) {
        e.preventDefault();
        const data = await run('add', { action: 'add', kind, text, dueAt: kind === 'reminder' ? new Date(dueAt).toISOString() : undefined });
        if (data) {
            setText('');
            await load();
        }
    }

    async function toggle(item) {
        if (await run('done', { action: 'done', id: item.id, done: !item.done })) await load();
    }

    async function remove(item) {
        if (await run('delete', { action: 'delete', id: item.id })) await load();
    }

    async function findPrice(item) {
        const data = await run('price', { action: 'price', id: item.id });
        if (!data) return;
        if (data.notFound) setError(`לא מצאתי מחיר אמין ל"${item.text}". נסו לנסח אחרת.`);
        await load();
    }

    if (needsLogin) {
        return (
            <main className="mx-auto max-w-xl p-6 text-center" dir="rtl">
                <p className="mb-4">כדי לראות את הרשימה שלך צריך להתחבר.</p>
                <a className="underline" href="/pilot">להתחברות</a>
            </main>
        );
    }

    const groups = Object.fromEntries(Object.keys(KIND_LABEL).map((k) => [k, []]));
    for (const item of items ?? []) groups[item.kind]?.push(item);

    return (
        <main className="mx-auto max-w-xl space-y-6 p-4 pb-16" dir="rtl">
            <h1 className="text-2xl font-bold">הרשימה שלי</h1>

            {!notifyOn && canAsk && (
                <button onClick={enableNotifications} className="w-full rounded-lg border p-2 text-sm">
                    🔔 הפעל התראות לתזכורות
                </button>
            )}

            <form onSubmit={add} className="space-y-2 rounded-xl border p-3">
                <div className="flex gap-2">
                    {Object.entries(KIND_LABEL).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setKind(k)}
                            className={`rounded-full px-3 py-1 text-sm ${kind === k ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={PLACEHOLDER[kind]}
                    maxLength={300}
                    className="w-full rounded-lg border p-2"
                />
                {kind === 'reminder' && (
                    <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="w-full rounded-lg border p-2" />
                )}
                <button disabled={busy !== null || !text.trim()} className="w-full rounded-lg bg-slate-900 p-2 text-white disabled:opacity-50">
                    {busy === 'add' ? 'מוסיף…' : 'הוספה'}
                </button>
            </form>

            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
            {items === null && !error && <p className="text-slate-500">טוען…</p>}

            {Object.entries(KIND_LABEL).map(([k, label]) =>
                groups[k].length ? (
                    <section key={k} className="space-y-2">
                        <h2 className="font-semibold">{label}</h2>
                        <ul className="space-y-2">
                            {groups[k].map((item) => (
                                <li key={item.id} className="rounded-lg border p-3">
                                    <div className="flex items-start gap-3">
                                        <input type="checkbox" checked={item.done} onChange={() => toggle(item)} className="mt-1 h-5 w-5" aria-label="סומן כבוצע" />
                                        <div className="flex-1">
                                            <p className={item.done ? 'text-slate-400 line-through' : ''}>{item.text}</p>
                                            {item.dueAt && <p className="text-sm text-slate-500">{fmtWhen(item.dueAt)}</p>}
                                            {item.price && (
                                                <p className="text-sm">
                                                    הכי זול שמצאתי: <strong>₪{item.price.price}</strong> ב{item.price.store}
                                                    {item.price.note ? ` · ${item.price.note}` : ''}{' '}
                                                    <a className="underline" href={item.price.url} target="_blank" rel="noopener noreferrer">לדף המוצר</a>
                                                </p>
                                            )}
                                        </div>
                                        <button onClick={() => remove(item)} className="text-sm text-slate-400" aria-label="מחיקה">✕</button>
                                    </div>
                                    {item.kind === 'shop' && !item.done && (
                                        <button
                                            onClick={() => findPrice(item)}
                                            disabled={!priceOk || busy !== null}
                                            className="mt-2 rounded-lg border px-3 py-1 text-sm disabled:opacity-50"
                                        >
                                            {busy === 'price' ? 'מחפש…' : 'מצא את המחיר הכי זול'}
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                ) : null
            )}


            <section className="space-y-2 rounded-xl border p-3">
                <h2 className="font-semibold">שיחה עם העוזר</h2>
                <p className="text-sm text-slate-500">למשל: "תוסיף לקניות מתנה לאמא ותמצא את המחיר הכי זול", או "תזכיר לי מחר ב-9 לשלם ארנונה".</p>
                {chat.length > 0 && (
                    <div className="max-h-80 space-y-2 overflow-y-auto">
                        {chat.map((m, i) => (
                            <p key={i} className={`rounded-lg p-2 text-sm ${m.role === 'user' ? 'bg-slate-100' : 'bg-blue-50'}`}>{m.text}</p>
                        ))}
                    </div>
                )}
                <form onSubmit={send} className="flex gap-2">
                    <input value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={2000} placeholder="כתבו לעוזר…" className="flex-1 rounded-lg border p-2" />
                    <button disabled={busy !== null || !chatText.trim()} className="rounded-lg bg-slate-900 px-4 text-white disabled:opacity-50">
                        {busy === 'chat' ? '…' : 'שלח'}
                    </button>
                </form>
            </section>

            {items && items.length === 0 && <p className="text-center text-slate-500">הרשימה ריקה. מתחילים עם משימה או קנייה.</p>}
        </main>
    );
}
