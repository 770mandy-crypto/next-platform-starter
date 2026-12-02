'use client';

import { useEffect, useRef, useState } from 'react';
import { VENUE_ADDRESS, wazeLink } from 'lib/wedding/venue.js';
import { createMusic } from './effects/music.js';

// The design image carries the title, families, date and button artwork, so
// the page is that image with clickable areas placed over the four buttons.
// Positions are percentages of the image's own size (1672 x 941).
//
// Gallery, details and RSVP open in a dialog over the image. Location opens
// Waze straight away.
//
// On the way in, scrolling reveals the image in the order it reads: the
// title first, then the families and date, then the buttons. Gold sparkles
// (three.js) drift over the page, and the Canon plays from the first tap.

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

// Horizontal bands of the image, top to bottom, as % of its height:
// title and rings, families and date, buttons and rings.
const BANDS = [
    [0, 34],
    [34, 58],
    [58, 100]
];
const BAND_START = [0, 0.27, 0.54]; // scroll progress where each band begins
const BAND_LENGTH = 0.26;

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export default function Wedding() {
    const [open, setOpen] = useState(null);
    const [ready, setReady] = useState(false); // all bands shown: buttons work
    const [playing, setPlaying] = useState(false);
    const introRef = useRef(null);
    const baseRef = useRef(null);
    const bandRefs = useRef([]);
    const hintRef = useRef(null);
    const sparkRef = useRef(null);
    const musicRef = useRef(null);
    const mutedRef = useRef(false);

    const close = () => setOpen(null);

    // Scroll reveal.
    useEffect(() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) introRef.current.classList.add('no-motion');

        let frame = 0;
        function update() {
            frame = 0;
            const intro = introRef.current;
            const rect = intro.getBoundingClientRect();
            const travel = intro.offsetHeight - window.innerHeight;
            const p = reduce || travel <= 0 ? 1 : clamp01(-rect.top / travel);

            bandRefs.current.forEach((el, i) => {
                const r = clamp01((p - BAND_START[i]) / BAND_LENGTH);
                el.style.opacity = r;
                el.style.transform = `translateY(${(1 - r) * 36}px) scale(${0.97 + 0.03 * r})`;
            });
            const sharp = clamp01((p - 0.78) / 0.14);
            baseRef.current.style.filter = `blur(${(1 - sharp) * 8}px) brightness(${0.4 + 0.6 * sharp}) saturate(${0.7 + 0.3 * sharp})`;
            hintRef.current.style.opacity = 1 - clamp01(p / 0.08);
            setReady(p >= 0.8);
        }
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, []);

    // three.js sparkles, loaded only in the browser and skipped for reduced motion.
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let stop = null;
        let cancelled = false;
        import('./effects/sparkles.js')
            .then(({ startSparkles }) => {
                if (!cancelled) stop = startSparkles(sparkRef.current);
            })
            .catch(() => {}); // no WebGL: the page works without sparkles
        return () => {
            cancelled = true;
            stop?.();
        };
    }, []);

    // Music: browsers allow sound only after a tap or key, so the first one
    // starts it (unless the guest turned it off with the button).
    useEffect(() => {
        const music = (musicRef.current = createMusic());
        const first = () => {
            if (!mutedRef.current && !music.playing) {
                music.start().then(() => setPlaying(true), () => {});
            }
        };
        window.addEventListener('pointerdown', first, { once: true });
        window.addEventListener('keydown', first, { once: true });
        return () => {
            window.removeEventListener('pointerdown', first);
            window.removeEventListener('keydown', first);
            music.close();
        };
    }, []);

    function toggleMusic(event) {
        event.stopPropagation();
        const music = musicRef.current;
        if (music.playing) {
            music.stop();
            mutedRef.current = true;
            setPlaying(false);
        } else {
            mutedRef.current = false;
            music.start().then(() => setPlaying(true), () => {});
        }
    }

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
            <canvas ref={sparkRef} className="sparkles" aria-hidden="true" />

            <button
                type="button"
                className="music"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={toggleMusic}
                aria-pressed={playing}
                aria-label={playing ? 'השתקת המנגינה' : 'הפעלת מנגינה'}
            >
                <span aria-hidden="true">{playing ? '♫' : '♪'}</span>
                <span className="music-label">{playing ? 'מנגינה פועלת' : 'הפעלת מנגינה'}</span>
            </button>

            <section className="intro" ref={introRef}>
                <div className="pin">
                    <div className={ready ? 'stage stage-ready' : 'stage'}>
                        <h1 className="visually-hidden">החתונה של לוי צרבינסקי ופראדי רוט</h1>
                        <img ref={baseRef} className="layer base" src="/wedding/bg.png" alt="" width="1672" height="941" />
                        {BANDS.map(([top, bottom], i) => (
                            <img
                                key={i}
                                ref={(el) => (bandRefs.current[i] = el)}
                                className="layer band"
                                src="/wedding/bg.png"
                                alt=""
                                style={{ clipPath: `inset(${top}% 0 ${100 - bottom}% 0)`, opacity: 0 }}
                            />
                        ))}
                        {ACTIONS.map(({ id, label, className }) => (
                            <button
                                key={id}
                                type="button"
                                className={`hit ${className}`}
                                aria-label={label}
                                tabIndex={ready ? 0 : -1}
                                onClick={() => choose(id)}
                            />
                        ))}
                    </div>
                    <p className="hint" ref={hintRef} aria-hidden="true">
                        גללו למטה
                        <span className="hint-arrow">↓</span>
                    </p>
                </div>
            </section>

            {open && <Dialog kind={open} onClose={close} />}
        </main>
    );
}
