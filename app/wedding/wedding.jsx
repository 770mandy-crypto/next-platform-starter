'use client';

import { useState } from 'react';

// ---------- Decorative pieces (drawn in SVG/CSS; no photos needed) ----------

function Bloom({ x, y, size = 90, turn = 0 }) {
    return (
        <svg
            className="bloom"
            viewBox="0 0 100 100"
            aria-hidden="true"
            style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, transform: `rotate(${turn}deg)` }}
        >
            <path d="M50 52 C 20 40, 22 8, 50 6 C 78 8, 80 40, 50 52Z" fill="#fffdf7" />
            <path d="M50 52 C 92 44, 96 72, 72 84 C 58 90, 48 66, 50 52Z" fill="#f7efe0" />
            <path d="M50 52 C 26 60, 6 46, 14 24 C 24 14, 42 34, 50 52Z" fill="#fbf4e6" />
            <path d="M50 52 C 36 92, 14 84, 18 66 C 22 56, 42 58, 50 52Z" fill="#fffdf7" />
            <path d="M50 52 C 66 92, 84 80, 80 62 C 76 54, 58 56, 50 52Z" fill="#f4eadb" />
            <circle cx="50" cy="52" r="9" fill="#d4ae62" />
            <circle cx="50" cy="52" r="4" fill="#f3dca0" />
            <path d="M48 70 C 30 96, 8 92, 6 98 C 28 100, 50 94, 52 72Z" fill="#8fa37a" opacity="0.8" />
        </svg>
    );
}

function Candle({ x, y, height = 46 }) {
    return (
        <div className="candle" style={{ left: `${x}%`, top: `${y}%`, height }} aria-hidden="true">
            <span className="flame" />
        </div>
    );
}

function Rings({ className = '', id }) {
    const gradientId = `gold-${id}`;
    return (
        <svg className={`rings ${className}`} viewBox="0 0 120 80" aria-hidden="true">
            <defs>
                <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#fff0c2" />
                    <stop offset="0.5" stopColor="#c9a04e" />
                    <stop offset="1" stopColor="#8a6a2c" />
                </linearGradient>
            </defs>
            <circle cx="42" cy="40" r="26" fill="none" stroke={`url(#${gradientId})`} strokeWidth="6" />
            <circle cx="78" cy="40" r="26" fill="none" stroke={`url(#${gradientId})`} strokeWidth="6" />
        </svg>
    );
}

// Stroke icons used on the buttons.
const iconProps = { width: 34, height: 34, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

const CameraIcon = () => (
    <svg {...iconProps}>
        <path d="M3 8h3l2-3h8l2 3h3v11H3z" />
        <circle cx="12" cy="13" r="3.6" />
    </svg>
);
const InfoIcon = () => (
    <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6" />
        <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
    </svg>
);
const CheckIcon = () => (
    <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.3l2.8 2.7L16 9.6" />
    </svg>
);
const PinIcon = () => (
    <svg {...iconProps}>
        <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.4" />
    </svg>
);
const CalendarIcon = () => (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#b8924a" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
);

const ACTIONS = [
    { id: 'gallery', label: 'גלריה', Icon: CameraIcon },
    { id: 'details', label: 'פרטי האירוע', Icon: InfoIcon },
    { id: 'rsvp', label: 'אישור הגעה', Icon: CheckIcon },
    { id: 'location', label: 'מיקום האירוע', sub: 'יעודכן בהמשך', Icon: PinIcon }
];

// ---------- RSVP form ----------

const GUEST_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

function RsvpForm() {
    const [name, setName] = useState('');
    const [attending, setAttending] = useState(null);
    const [guests, setGuests] = useState('1');
    const [status, setStatus] = useState({ kind: 'idle', text: '' });

    async function submit(event) {
        event.preventDefault();
        setStatus({ kind: 'sending', text: '' });
        try {
            const response = await fetch('/api/wedding/rsvp', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, attending, guests: Number(guests) })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setStatus({ kind: 'error', text: data.error || 'משהו השתבש, נסו שוב.' });
                return;
            }
            const saved = data.rsvp;
            setStatus({
                kind: 'done',
                text: saved.attending
                    ? `תודה ${saved.name}! נרשמו ${saved.guests} מגיעים. נשמח לראותכם.`
                    : `תודה ${saved.name}, התשובה נשמרה.`
            });
            setName('');
            setAttending(null);
            setGuests('1');
        } catch {
            setStatus({ kind: 'error', text: 'אין חיבור לשרת כרגע, נסו שוב.' });
        }
    }

    const sending = status.kind === 'sending';

    return (
        <form className="rsvp-form" onSubmit={submit}>
            <label className="field">
                <span>שם מלא</span>
                <input
                    type="text"
                    value={name}
                    maxLength={60}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="השם שלכם"
                    required
                />
            </label>

            <fieldset className="choice">
                <legend>האם תגיעו?</legend>
                <div className="choice-row">
                    <button
                        type="button"
                        className={attending === true ? 'chip chip-on' : 'chip'}
                        aria-pressed={attending === true}
                        onClick={() => setAttending(true)}
                    >
                        מגיע/ה
                    </button>
                    <button
                        type="button"
                        className={attending === false ? 'chip chip-on' : 'chip'}
                        aria-pressed={attending === false}
                        onClick={() => setAttending(false)}
                    >
                        לא מגיע/ה
                    </button>
                </div>
            </fieldset>

            {attending === true && (
                <label className="field">
                    <span>כמה מגיעים? (כולל אתכם)</span>
                    <select value={guests} onChange={(e) => setGuests(e.target.value)}>
                        {GUEST_OPTIONS.map((n) => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                </label>
            )}

            <button type="submit" className="submit" disabled={sending}>
                {sending ? 'שולחים...' : 'שליחת אישור'}
            </button>

            {status.kind === 'done' && <p className="notice ok" role="status">{status.text}</p>}
            {status.kind === 'error' && <p className="notice err" role="alert">{status.text}</p>}
        </form>
    );
}

// ---------- Panels shown under the buttons ----------

function Panel({ tab }) {
    if (tab === 'gallery') {
        return (
            <section className="panel" aria-label="גלריה">
                <h2>גלריה</h2>
                <div className="gallery-grid">
                    {Array.from({ length: 6 }, (_, i) => (
                        <div key={i} className="gallery-tile" />
                    ))}
                </div>
                <p className="muted">התמונות יתווספו בקרוב.</p>
            </section>
        );
    }
    if (tab === 'details') {
        return (
            <section className="panel" aria-label="פרטי האירוע">
                <h2>פרטי האירוע</h2>
                <dl className="details">
                    <div>
                        <dt>תאריך</dt>
                        <dd>ט״ז שבט</dd>
                    </div>
                    <div>
                        <dt>שעה ומיקום</dt>
                        <dd>יעודכנו בהמשך</dd>
                    </div>
                </dl>
            </section>
        );
    }
    if (tab === 'location') {
        return (
            <section className="panel" aria-label="מיקום האירוע">
                <h2>מיקום האירוע</h2>
                <p className="muted">מיקום האירוע יעודכן בהמשך.</p>
            </section>
        );
    }
    return (
        <section className="panel" aria-label="אישור הגעה">
            <h2>אישור הגעה</h2>
            <p className="muted">נא לאשר הגעה עד התאריך שייקבע בהמשך.</p>
            <RsvpForm />
        </section>
    );
}

// ---------- Page ----------

export default function Wedding() {
    const [tab, setTab] = useState('rsvp');

    return (
        <main className="wedding">
            <section className="hero" aria-label="כותרת">
                <div className="swag" aria-hidden="true" />
                <div className="drape drape-left" aria-hidden="true" />
                <div className="drape drape-right" aria-hidden="true" />
                <div className="post post-left" aria-hidden="true" />
                <div className="post post-right" aria-hidden="true" />
                <Bloom x={-2} y={-3} size={150} turn={-20} />
                <Bloom x={12} y={-6} size={110} turn={30} />
                <Bloom x={-3} y={38} size={130} turn={10} />
                <Bloom x={5} y={62} size={90} />
                <Bloom x={86} y={-4} size={120} turn={40} />
                <Bloom x={93} y={44} size={140} turn={-15} />
                <Bloom x={82} y={70} size={100} />
                <Candle x={18} y={68} height={60} />
                <Candle x={22} y={74} height={44} />
                <Candle x={76} y={70} height={56} />
                <Candle x={80} y={76} height={42} />

                <header className="title-block">
                    <div className="bh">ב״ה</div>
                    <Rings id="top" />
                    <p className="kicker">החתונה של</p>
                    <h1 className="names">
                        לוי צרבינסקי <span className="amp">&amp;</span> פראדי רוט
                    </h1>
                    <div className="flourish" aria-hidden="true" />
                </header>

                <div className="families">
                    <div className="family">
                        <span className="family-label">משפחת החתן</span>
                        <div className="plate">
                            <p>האב: שי</p>
                            <p>האם: קרן</p>
                        </div>
                    </div>
                    <div className="date">
                        <CalendarIcon />
                        <div className="date-pill">ט״ז שבט</div>
                    </div>
                    <div className="family">
                        <span className="family-label">משפחת הכלה</span>
                        <div className="plate">
                            <p>האב: נועם</p>
                            <p>האם: גילי</p>
                        </div>
                    </div>
                </div>
            </section>

            <section className="floor">
                <nav className="actions" aria-label="תפריט">
                    {ACTIONS.map(({ id, label, sub, Icon }) => (
                        <button
                            key={id}
                            type="button"
                            className={tab === id ? 'action action-on' : 'action'}
                            aria-pressed={tab === id}
                            onClick={() => setTab(id)}
                        >
                            <Icon />
                            <span className="action-label">{label}</span>
                            {sub && <span className="action-sub">{sub}</span>}
                        </button>
                    ))}
                </nav>

                <Panel tab={tab} />

                <Rings className="floor-rings" id="floor" />
            </section>
        </main>
    );
}
