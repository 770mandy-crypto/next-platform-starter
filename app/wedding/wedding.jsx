'use client';

import { useEffect, useState } from 'react';
import { VENUE_ADDRESS, wazeLink } from 'lib/wedding/venue.js';

// The design image carries the title, families, date and button artwork, so
// the page is that image with clickable areas placed over the four buttons.
// Positions are percentages of the image's own size (1672 x 941).
//
// Gallery, details and RSVP open in a dialog over the image. Location opens
// Waze straight away.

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
                    autoFocus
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
                    <span>כמה מקומות? (כולל אתכם)</span>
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

// ---------- Dialog ----------

const DIALOG_TITLES = {
    rsvp: 'אישור הגעה',
    gallery: 'גלריה',
    details: 'פרטי האירוע'
};

function Dialog({ kind, onClose }) {
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="backdrop" onClick={onClose}>
            <section
                className="dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="dialog-title"
                onClick={(e) => e.stopPropagation()}
            >
                <button type="button" className="close" onClick={onClose} aria-label="סגירה">
                    ×
                </button>
                <h2 id="dialog-title">{DIALOG_TITLES[kind]}</h2>

                {kind === 'rsvp' && (
                    <>
                        <p className="muted">נא לאשר הגעה עד התאריך שייקבע בהמשך.</p>
                        <RsvpForm />
                    </>
                )}

                {kind === 'gallery' && (
                    <>
                        <div className="gallery-grid">
                            {Array.from({ length: 6 }, (_, i) => (
                                <div key={i} className="gallery-tile" />
                            ))}
                        </div>
                        <p className="muted">התמונות יתווספו בקרוב.</p>
                    </>
                )}

                {kind === 'details' && (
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
                )}
            </section>
        </div>
    );
}

// ---------- Page ----------

const ACTIONS = [
    { id: 'gallery', label: 'גלריה', className: 'hit-gallery' },
    { id: 'details', label: 'פרטי האירוע', className: 'hit-details' },
    { id: 'rsvp', label: 'אישור הגעה', className: 'hit-rsvp' },
    { id: 'location', label: 'מיקום האירוע', className: 'hit-location' }
];

export default function Wedding() {
    const [open, setOpen] = useState(null);
    const close = () => setOpen(null);

    function choose(id) {
        if (id === 'location') {
            // Opens the Waze app straight away. The venue is the destination
            // once VENUE_ADDRESS is set; until then Waze opens without one.
            const url = VENUE_ADDRESS ? wazeLink(VENUE_ADDRESS) : 'https://waze.com/ul';
            window.open(url, '_blank', 'noopener');
            return;
        }
        setOpen(id);
    }

    return (
        <main className="wedding">
            <section className="stage">
                <h1 className="visually-hidden">החתונה של לוי צרבינסקי ופראדי רוט</h1>
                <img className="stage-image" src="/wedding/bg.png" alt="" width="1672" height="941" />
                {ACTIONS.map(({ id, label, className }) => (
                    <button
                        key={id}
                        type="button"
                        className={`hit ${className}`}
                        aria-label={label}
                        onClick={() => choose(id)}
                    />
                ))}
            </section>

            {open && <Dialog kind={open} onClose={close} />}
        </main>
    );
}
