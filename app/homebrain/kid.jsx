'use client';

// The child's side: character, levels, confetti and birthdays.

import { useEffect, useRef, useState } from 'react';

// Mirrors AVATARS in lib/homebrain/home.js.
const AVATARS = ['🦁', '🦊', '🐼', '🦄', '🐯', '🐸', '🐙', '🦖'];
const PER_LEVEL = 50;
const COLORS = ['#7c3aed', '#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#ec4899'];

export function AvatarPicker({ current, send, busy }) {
    const [open, setOpen] = useState(false);
    if (!open && current) {
        return (
            <button className="hb-link" onClick={() => setOpen(true)}>
                החלפת דמות
            </button>
        );
    }
    return (
        <div className="hb-card hb-picker">
            <h3>בחרו דמות</h3>
            {AVATARS.map((avatar) => (
                <button
                    key={avatar}
                    aria-pressed={avatar === current}
                    disabled={busy}
                    onClick={async () => (await send({ action: 'chooseAvatar', avatar })) && setOpen(false)}
                >
                    {avatar}
                </button>
            ))}
        </div>
    );
}

export function Level({ points }) {
    const level = Math.floor(points / PER_LEVEL) + 1;
    const into = points % PER_LEVEL;
    return (
        <>
            {/* The key restarts the jump animation whenever the number changes. */}
            <p className="hb-points">
                <span key={points} className="hb-jump">
                    ⭐ {points} נקודות
                </span>
                {' · '}רמה {level}
            </p>
            <div className="hb-bar" role="progressbar" aria-label="התקדמות לרמה הבאה" aria-valuemin={0} aria-valuemax={PER_LEVEL} aria-valuenow={into}>
                <div style={{ width: `${(into / PER_LEVEL) * 100}%` }} />
            </div>
            <small>עוד {PER_LEVEL - into} נקודות לרמה {level + 1}</small>
        </>
    );
}

// Confetti whenever the points go up while the screen is open.
export function Celebrate({ points }) {
    const last = useRef(points);
    const [burst, setBurst] = useState(null);

    useEffect(() => {
        const gained = points - last.current;
        const levelled = Math.floor(points / PER_LEVEL) > Math.floor(last.current / PER_LEVEL);
        last.current = points;
        if (gained > 0) setBurst({ id: points, gained, levelled });
    }, [points]);

    useEffect(() => {
        if (!burst) return;
        const timer = setTimeout(() => setBurst(null), 2200);
        return () => clearTimeout(timer);
    }, [burst]);

    if (!burst) return null;
    return (
        <div key={burst.id} className="hb-party" role="status">
            {Array.from({ length: 40 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${(i % 8) * 0.06}s` }} />
            ))}
            <strong>
                <bdi dir="ltr">+{burst.gained}</bdi>
                {burst.levelled && <span>עליתם רמה! 🎉</span>}
            </strong>
        </div>
    );
}

export function Birthday({ view }) {
    const { me, members } = view;
    const celebrating = members.filter((m) => m.birthdayToday && (me.role === 'admin' || m.id === me.id));
    if (!celebrating.length) return null;
    return (
        <div className="hb-birthday">
            <div aria-hidden="true">🎈 🎂 🎁 🎈</div>
            {celebrating.map((m) => (
                <p key={m.id}>
                    {m.id === me.id ? `יום הולדת שמח, ${m.name}!` : `היום יום ההולדת של ${m.name}!`}
                    {m.role === 'child' && <small>בונוס 50 נקודות</small>}
                </p>
            ))}
        </div>
    );
}
