'use client';

import { useState } from 'react';
import { VENUE_ADDRESS, wazeLink } from 'lib/wedding/venue.js';

// The design image carries the title, families, date and button artwork, so
// the page is that image with clickable areas placed over the four buttons.
// Positions are percentages of the image's own size (1672 x 941).
const ACTIONS = [
    { id: 'gallery', label: 'גלריה', className: 'hit-gallery' },
    { id: 'details', label: 'פרטי האירוע', className: 'hit-details' },
    { id: 'rsvp', label: 'אישור הגעה', className: 'hit-rsvp' },
    { id: 'location', label: 'מיקום האירוע', className: 'hit-location' }
];

const GUEST_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

// ---------- RSVP form ----------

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

// ---------- Panels shown under the image ----------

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
                        <dt>שעה</dt>
                        <dd>תעודכן בהמשך</dd>
                    </div>
                </dl>
            </section>
        );
    }
    if (tab === 'location') {
        return (
            <section className="panel" aria-label="מיקום האירוע">
                <h2>מיקום האירוע</h2>
                {VENUE_ADDRESS ? (
                    <>
                        <p className="muted">{VENUE_ADDRESS}</p>
                        <p className="muted">
                            <a className="waze-link" href={wazeLink(VENUE_ADDRESS)} target="_blank" rel="noopener">
                                ניווט ב-Waze
                            </a>
                        </p>
                    </>
                ) : (
                    <p className="muted">הכתובת תעודכן בהמשך.</p>
                )}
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

    function choose(id) {
        // The location button goes straight to Waze once the address is known.
        if (id === 'location' && VENUE_ADDRESS) {
            window.open(wazeLink(VENUE_ADDRESS), '_blank', 'noopener');
        }
        setTab(id);
    }

    return (
        <main className="wedding">
            <section className="stage" aria-label="דף החתונה">
                <h1 className="visually-hidden">החתונה של לוי צרבינסקי ופראדי רוט</h1>
                <img className="stage-image" src="/wedding/bg.png" alt="" width="1672" height="941" />
                {ACTIONS.map(({ id, label, className }) => (
                    <button
                        key={id}
                        type="button"
                        className={`hit ${className}`}
                        aria-label={label}
                        aria-pressed={tab === id}
                        onClick={() => choose(id)}
                    />
                ))}
            </section>

            <div className="panel-area">
                <Panel tab={tab} />
            </div>
        </main>
    );
}
