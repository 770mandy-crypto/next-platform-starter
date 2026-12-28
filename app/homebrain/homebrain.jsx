'use client';

import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, House, Icon } from './art';
import { Shopping } from './lists';
import Notifications from './notifications';
import Requests from './requests';
import { AvatarPicker, Birthday, Celebrate, Level } from './kid';
import { BirthdayField, VoiceRecorder, WeeklySummary } from './parent';
import { VoiceMessages } from './voice';

const KEY = 'homebrain-session';
// The demo lives only in this tab, beside the real session and never over it.
const DEMO_KEY = 'homebrain-demo';
// Mirrors ICONS in lib/homebrain/home.js, which runs on the server only.
const ICONS = ['🐶', '🥛', '📒', '🔑', '🧹', '🎒', '🗑️', '🪴'];
const ROLES = { admin: 'מנהל הבית', child: 'ילד', pending: 'ממתין לאישור' };

async function api(session, body) {
    const response = await fetch('/api/homebrain', {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(session && { 'x-homebrain-session': session }) },
        body: body && JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({ error: 'השרת לא זמין כרגע' }));
    if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
    return data;
}

export default function HomeBrain() {
    // undefined until the browser's storage has been read.
    const [saved, setSession] = useState(undefined);
    const [demo, setDemo] = useState(null);
    const session = demo ? demo.sessions[demo.active] : saved;
    const [view, setView] = useState(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState(null);
    const [busy, setBusy] = useState(false);

    const keep = useCallback((value) => {
        if (value) localStorage.setItem(KEY, value);
        else localStorage.removeItem(KEY);
        setSession(value);
        setView(null);
        setTab(null);
    }, []);

    useEffect(() => {
        setSession(localStorage.getItem(KEY));
        setDemo(JSON.parse(sessionStorage.getItem(DEMO_KEY)));
    }, []);

    const showDemo = (value) => {
        if (value) sessionStorage.setItem(DEMO_KEY, JSON.stringify(value));
        else sessionStorage.removeItem(DEMO_KEY);
        setDemo(value);
        setView(null);
        setError('');
    };

    // Poll, so an approval or a new task shows up on the other phone.
    useEffect(() => {
        if (!session) return;
        let live = true;
        const load = () =>
            api(session)
                .then((data) => live && setView(data))
                .catch((e) => {
                    if (!live) return;
                    if (e.status === 401 && demo) showDemo(null);
                    else if (e.status === 401) keep(null);
                    else setError(e.message);
                });
        load();
        const timer = setInterval(load, 4000);
        return () => {
            live = false;
            clearInterval(timer);
        };
    }, [session, keep]); // eslint-disable-line react-hooks/exhaustive-deps

    const send = async (body) => {
        setBusy(true);
        setError('');
        try {
            const data = await api(session, body);
            if (data.sessions) {
                setTab(null);
                showDemo({ sessions: data.sessions, active: Object.keys(data.sessions)[0] });
            } else if (data.session) keep(data.session);
            else setView(data);
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const current = tab ?? (view?.me.role === 'admin' && view.tasks.length === 0 ? 'family' : 'home');

    return (
        <main className="hb-phone">
            <header className="hb-top">
                <h1>
                    צוות <span>בית</span>
                </h1>
            </header>
            {demo && (
                <div className="hb-demo">
                    <span>מצב הדגמה. צפייה בתור:</span>
                    {Object.keys(demo.sessions).map((name) => (
                        <button key={name} aria-pressed={demo.active === name} disabled={busy} onClick={() => showDemo({ ...demo, active: name })}>
                            {name}
                        </button>
                    ))}
                    <button className="hb-link" disabled={busy} onClick={() => showDemo(null)}>
                        יציאה
                    </button>
                </div>
            )}
            {error && (
                <p className="hb-error" role="alert">
                    {error}
                </p>
            )}
            {!demo && saved === null && <Welcome send={send} busy={busy} />}
            {session && !view && <p className="hb-note">טוען…</p>}
            {view?.me.role === 'pending' && (
                <section className="hb-center">
                    <Avatar name={view.me.name} size={96} />
                    <h2>שלום {view.me.name}</h2>
                    <p>הבקשה להצטרף ל{view.homeName} נשלחה. מנהל הבית צריך לאשר אותה.</p>
                    <button className="hb-secondary" onClick={() => (demo ? showDemo(null) : keep(null))}>
                        ביטול
                    </button>
                </section>
            )}
            {view && view.me.role !== 'pending' && (
                <>
                    {!demo && <Notifications session={session} send={send} />}
                    {current === 'home' && (
                        <>
                            <Birthday view={view} />
                            <Tasks view={view} send={send} busy={busy} />
                            <VoiceMessages view={view} session={session} />
                            {view.me.role === 'admin' && (
                                <>
                                    <VoiceRecorder view={view} send={send} busy={busy} />
                                    <WeeklySummary view={view} />
                                </>
                            )}
                            <Requests view={view} send={send} busy={busy} />
                        </>
                    )}
                    {current === 'family' && <Family view={view} send={send} busy={busy} leave={demo ? null : () => keep(null)} />}
                    {current === 'shopping' && (
                        <>
                            <Shopping view={view} send={send} busy={busy} />
                        </>
                    )}
                    <nav className="hb-nav">
                        {[
                            ['home', 'בית'],
                            ['shopping', 'קניות'],
                            ['family', 'משפחה']
                        ].map(([id, label]) => (
                            <button key={id} aria-current={current === id} onClick={() => setTab(id)}>
                                <Icon name={id} />
                                {label}
                            </button>
                        ))}
                    </nav>
                </>
            )}
        </main>
    );
}

function Welcome({ send, busy }) {
    const [name, setName] = useState('');
    const [homeName, setHomeName] = useState('');
    const [code, setCode] = useState('');
    const [joining, setJoining] = useState(false);

    // A scanned QR opens the page with ?join=CODE.
    useEffect(() => {
        const scanned = new URLSearchParams(window.location.search).get('join');
        if (scanned) {
            setCode(scanned);
            setJoining(true);
        }
    }, []);

    const submit = (event) => {
        event.preventDefault();
        send(joining ? { action: 'join', name, code } : { action: 'create', name, homeName });
    };

    return (
        <form className="hb-center" onSubmit={submit}>
            <House />
            <h2>{joining ? 'כניסה למשפחה שלי' : 'הרשמה לבית חדש'}</h2>
            <label className="hb-field">
                <Icon name="person" />
                <input required maxLength={40} placeholder="השם שלי" aria-label="השם שלי" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="hb-field">
                <Icon name="home" />
                {joining ? (
                    <input key="code" required maxLength={8} placeholder="קוד הבית" aria-label="קוד הבית" value={code} onChange={(e) => setCode(e.target.value)} />
                ) : (
                    <input key="home" required maxLength={40} placeholder="שם הבית" aria-label="שם הבית" value={homeName} onChange={(e) => setHomeName(e.target.value)} />
                )}
            </label>
            <button className="hb-primary" disabled={busy}>
                {joining ? 'שליחת בקשה להצטרף' : 'הרשמה ויצירת בית'}
            </button>
            <button type="button" className="hb-secondary" onClick={() => setJoining(!joining)}>
                {joining ? 'יצירת בית חדש' : 'כניסה למשפחה שלי'}
            </button>
            <button type="button" className="hb-link" disabled={busy} onClick={() => send({ action: 'demo' })}>
                סיור בתור הורה או ילד
            </button>
        </form>
    );
}

function Tasks({ view, send, busy }) {
    const { me, members, tasks } = view;
    const admin = me.role === 'admin';
    const self = members.find((member) => member.id === me.id);
    const nameOf = (id) => members.find((member) => member.id === id)?.name;

    return (
        <section>
            <div className="hb-hello">
                <Avatar name={me.name} avatar={self.avatar} size={84} />
                <div>
                    <h2>שלום {me.name}</h2>
                    {!admin && <Level points={self.points} />}
                </div>
            </div>
            {!admin && (
                <>
                    <Celebrate key={me.id} points={self.points} />
                    <AvatarPicker current={self.avatar} send={send} busy={busy} />
                </>
            )}
            {admin &&
                members
                    .filter((m) => m.role === 'child')
                    .map((m) => (
                        <p key={m.id} className="hb-points">
                            ⭐ {m.name}: {m.points} נקודות
                        </p>
                    ))}
            {tasks.length === 0 && <p className="hb-note">אין משימות כרגע 🎉</p>}
            <ul className="hb-tasks">
                {tasks.map((task) => (
                    <li key={task.id} className={task.done ? 'done' : ''}>
                        <button className="hb-task" aria-pressed={task.done} disabled={busy} onClick={() => send({ action: 'toggleTask', taskId: task.id })}>
                            <span className="hb-emoji">{task.done ? '✅' : task.icon}</span>
                            <span>
                                <strong>{task.title}</strong>
                                <small>{[admin && nameOf(task.memberId), task.when].filter(Boolean).join(' · ')}</small>
                            </span>
                        </button>
                        {admin && (
                            <button className="hb-remove" aria-label={`מחיקת ${task.title}`} disabled={busy} onClick={() => send({ action: 'removeTask', taskId: task.id })}>
                                ✕
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            {admin && <AddTask members={members} send={send} busy={busy} />}
        </section>
    );
}

function AddTask({ members, send, busy }) {
    const people = members.filter((member) => member.role !== 'pending');
    const [form, setForm] = useState({ title: '', when: '', icon: ICONS[0], memberId: '' });
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
    const memberId = form.memberId || (people.find((p) => p.role === 'child') ?? people[0]).id;

    const submit = async (event) => {
        event.preventDefault();
        if (await send({ action: 'addTask', ...form, memberId })) setForm({ ...form, title: '', when: '' });
    };

    return (
        <form className="hb-card" onSubmit={submit}>
            <h3>משימה חדשה</h3>
            <input required maxLength={40} placeholder="מה צריך לעשות?" aria-label="מה צריך לעשות" value={form.title} onChange={set('title')} />
            <input maxLength={40} placeholder="מתי או איפה?" aria-label="מתי או איפה" value={form.when} onChange={set('when')} />
            <div className="hb-row">
                <select aria-label="למי" value={memberId} onChange={set('memberId')}>
                    {people.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </select>
                <select aria-label="סמל" value={form.icon} onChange={set('icon')}>
                    {ICONS.map((icon) => (
                        <option key={icon}>{icon}</option>
                    ))}
                </select>
            </div>
            <button className="hb-primary" disabled={busy}>
                הוספה
            </button>
        </form>
    );
}

function Family({ view, send, busy, leave }) {
    const { me, members, code, homeName } = view;
    const admin = me.role === 'admin';
    const [qr, setQr] = useState('');
    const link = code && `${window.location.origin}/homebrain?join=${code}`;

    useEffect(() => {
        if (link) QRCode.toDataURL(link, { width: 440, margin: 1, color: { dark: '#0f1147' } }).then(setQr);
    }, [link]);

    const signOut = () => {
        if (window.confirm('להתנתק מהבית במכשיר הזה? באבטיפוס אין עדיין דרך לחזור לאותו משתמש.')) leave();
    };

    return (
        <section>
            <div className="hb-title">
                <Icon name="family" />
                <h2>בני המשפחה</h2>
                <small>{homeName}</small>
            </div>
            <div className="hb-card">
                {admin && (
                    <div className="hb-qr">
                        {/* A data: URL, so next/image has nothing to optimize. */}
                        {qr && <img src={qr} alt="קוד QR להצטרפות לבית" width="200" height="200" />}
                        <p>
                            סורקים כדי להצטרף, או מקלידים את הקוד <b dir="ltr">{code}</b>
                        </p>
                    </div>
                )}
                <ul className="hb-members">
                    {members.map((member) => (
                        <li key={member.id}>
                            <div className="hb-member">
                                <Avatar name={member.name} avatar={member.avatar} size={52} />
                                <span>
                                    <strong>{member.name}</strong>
                                    <small>{ROLES[member.role]}</small>
                                </span>
                            </div>
                            {admin && member.role === 'child' && <BirthdayField member={member} send={send} />}
                            {admin && member.role === 'pending' && (
                                <button className="hb-primary" disabled={busy} onClick={() => send({ action: 'approve', memberId: member.id, role: 'child' })}>
                                    אישור כילד
                                </button>
                            )}
                            {admin && member.role !== 'admin' && (
                                <button className="hb-secondary" disabled={busy} onClick={() => send({ action: 'approve', memberId: member.id, role: 'admin' })}>
                                    מינוי למנהל
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
            {leave && (
                <button className="hb-link" onClick={signOut}>
                    התנתקות
                </button>
            )}
        </section>
    );
}
