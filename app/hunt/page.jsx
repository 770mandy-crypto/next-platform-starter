'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

// The front door: open a room, or walk into one with its four digits.
const PRESETS = [
    { id: 'classic', label: 'קלאסי', hint: 'שכונה · 20 דקות', settings: { hunters: 1, scanIntervalSec: 120, scanDurationSec: 30, headStartSec: 60, areaRadiusM: 500, approxRadiusM: 120, catchRadiusM: 25, gameMinutes: 20 } },
    { id: 'fast', label: 'מהיר', hint: 'פארק · 10 דקות', settings: { hunters: 1, scanIntervalSec: 90, scanDurationSec: 25, headStartSec: 30, areaRadiusM: 250, approxRadiusM: 70, catchRadiusM: 20, gameMinutes: 10 } },
    { id: 'city', label: 'עיר', hint: 'מרכז עיר · 40 דקות', settings: { hunters: 2, scanIntervalSec: 180, scanDurationSec: 30, headStartSec: 120, areaRadiusM: 1500, approxRadiusM: 250, catchRadiusM: 30, gameMinutes: 40 } }
];

export default function HuntHome() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [preset, setPreset] = useState('classic');
    const [tuning, setTuning] = useState(PRESETS[0].settings);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const choosePreset = (id) => {
        setPreset(id);
        setTuning(PRESETS.find((option) => option.id === id).settings);
    };

    const tune = (key, value) => {
        setPreset('custom');
        setTuning((current) => ({ ...current, [key]: Number(value) }));
    };

    const create = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/hunt', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ name, settings: tuning })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error ?? 'פתיחת החדר נכשלה.');
            window.localStorage.setItem(`hunt:${data.code}`, JSON.stringify({ playerId: data.playerId, token: data.token, name }));
            router.push(`/hunt/${data.code}`);
        } catch (failure) {
            setError(failure.message);
            setBusy(false);
        }
    };

    const enter = (event) => {
        event.preventDefault();
        const clean = code.replace(/\D/g, '').slice(0, 4);
        if (clean.length !== 4) return setError('קוד חדר הוא ארבע ספרות.');
        router.push(`/hunt/${clean}`);
    };

    return (
        <main className="hunt-home">
            <section className="hunt-hero">
                <p className="hunt-kicker">מחבואים, גרסת 2026</p>
                <h1>
                    צַ<span>יִ</span>ד
                </h1>
                <p className="hunt-lede">
                    פותחים חדר, שולחים קישור בוואטסאפ, כולם נכנסים מהטלפון ויוצאים לשטח. הטלפון מגריל מי צייד ומי נמלט, ובין סריקה לסריקה רואים רק אזור משוער —
                    <strong> אבל כל שתי דקות נפתחת סריקה של 30 שניות שבה כולם מופיעים על המפה בנקודות אדומות, בזמן אמת.</strong>
                </p>
            </section>

            <form className="hunt-sheet" onSubmit={create}>
                <h2>פתחו חדר</h2>
                <label htmlFor="host-name">השם שלך</label>
                <input id="host-name" value={name} maxLength={20} onChange={(event) => setName(event.target.value)} placeholder="מנדי" autoComplete="nickname" required />

                <p className="hunt-label">סגנון משחק</p>
                <div className="hunt-presets">
                    {PRESETS.map((option) => (
                        <button type="button" key={option.id} className={preset === option.id ? 'on' : ''} onClick={() => choosePreset(option.id)}>
                            <strong>{option.label}</strong>
                            <span>{option.hint}</span>
                        </button>
                    ))}
                </div>

                <details className="hunt-tuning">
                    <summary>כוונון עדין {preset === 'custom' ? '(מותאם)' : ''}</summary>
                    <Tune label="ציידים בהתחלה" value={tuning.hunters} min={1} max={5} step={1} unit="" onChange={(value) => tune('hunters', value)} />
                    <Tune label="כל כמה זמן סריקה" value={tuning.scanIntervalSec} min={60} max={300} step={30} unit="שניות" onChange={(value) => tune('scanIntervalSec', value)} />
                    <Tune label="אורך הסריקה" value={tuning.scanDurationSec} min={10} max={60} step={5} unit="שניות" onChange={(value) => tune('scanDurationSec', value)} />
                    <Tune label="יתרון לנמלטים בהתחלה" value={tuning.headStartSec} min={0} max={300} step={30} unit="שניות" onChange={(value) => tune('headStartSec', value)} />
                    <Tune label="רדיוס האזור המשוער" value={tuning.approxRadiusM} min={40} max={500} step={20} unit="מטר" onChange={(value) => tune('approxRadiusM', value)} />
                    <Tune label="מרחק תפיסה" value={tuning.catchRadiusM} min={10} max={60} step={5} unit="מטר" onChange={(value) => tune('catchRadiusM', value)} />
                    <Tune label="גודל אזור המשחק" value={tuning.areaRadiusM} min={100} max={3000} step={100} unit="מטר" onChange={(value) => tune('areaRadiusM', value)} />
                    <Tune label="אורך המשחק" value={tuning.gameMinutes} min={5} max={90} step={5} unit="דקות" onChange={(value) => tune('gameMinutes', value)} />
                </details>

                <button type="submit" className="hunt-primary" disabled={busy || !name.trim()}>
                    {busy ? 'פותחים…' : 'פתחו חדר וקבלו קוד'}
                </button>
                {error && <p className="hunt-error">{error}</p>}
            </form>

            <form className="hunt-sheet" onSubmit={enter}>
                <h2>או הצטרפו לחדר קיים</h2>
                <label htmlFor="join-code">קוד החדר</label>
                <input
                    id="join-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 4))}
                    inputMode="numeric"
                    pattern="\d{4}"
                    placeholder="4704"
                    className="hunt-code-input"
                />
                <button type="submit" className="hunt-secondary">
                    כניסה
                </button>
            </form>

            <section className="hunt-sheet hunt-safety">
                <h2>לפני שיוצאים</h2>
                <ul>
                    <li>המיקום נאסף רק כשהדף פתוח ורק למשך הסיבוב, והוא נמחק כשפותחים סיבוב חדש.</li>
                    <li>מחוץ לסריקה אף שחקן לא מקבל את המיקום המדויק שלך — גם לא מאחורי הקלעים. יוצא מהשרת רק עיגול משוער.</li>
                    <li>שחקו במקום מואר ובטוח, הישארו על המדרכה, ואל תרוצו לכביש. המשחק לא שווה את זה.</li>
                    <li>צריך דפדפן עם הרשאת מיקום (Chrome או Safari בטלפון) ורשת סלולרית פתוחה.</li>
                </ul>
            </section>
        </main>
    );
}

function Tune({ label, value, min, max, step, unit, onChange }) {
    return (
        <label className="hunt-tune">
            <span>{label}</span>
            <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value)} />
            <output>
                {value} {unit}
            </output>
        </label>
    );
}
