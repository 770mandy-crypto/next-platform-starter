// What is drawn over the city: the title card, the buttons and the readouts.

import { FLIP_ANGLE, WHEELIE_ANGLE } from 'lib/ride/sim';

const glass = 'border border-white/15 bg-slate-950/55 shadow-lg backdrop-blur-md';
export const VEHICLE_CHOICES = [
    { kind: 'city', icon: '🚲', name: 'עירוני', note: 'סל פרחים, נוח ומהיר' },
    { kind: 'bmx', icon: '🚴', name: 'BMX', note: 'זריז, מושלם לווילי' },
    { kind: 'classic', icon: '🛴', name: 'קלאסי', note: 'קורקינט קליל' },
    { kind: 'offroad', icon: '🛵', name: 'שטח', note: 'חשמלי, הכי מהיר' },
    { kind: 'stunt', icon: '🤸', name: 'טריקים', note: 'פניות חדות' }
];

export function Title({ riders, rider, onRider, vehicle, onVehicle, onStart, touch }) {
    const chosen = VEHICLE_CHOICES.find((c) => c.kind === vehicle);
    return (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 text-center sm:p-5">
            <div className="drop-shadow-[0_3px_10px_rgba(20,10,50,0.85)]">
                <p className="text-xs font-black tracking-[0.4em] text-amber-200" dir="ltr">NEW YORK CITY</p>
                <h1 className="bg-gradient-to-b from-white to-amber-200 bg-clip-text text-4xl font-black leading-tight text-transparent sm:text-6xl">פדלים בניו יורק</h1>
            </div>
            <div className={`pointer-events-auto mx-auto w-full max-w-xl rounded-3xl p-3 ${glass}`}>
                <div className="grid grid-cols-6 gap-1">
                    {riders.map((c) => (
                        <button key={c.id} type="button" aria-pressed={rider === c.id} onClick={() => onRider(c.id)} className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 ${rider === c.id ? 'bg-white/20 ring-2 ring-amber-300' : ''}`}>
                            <span className="grid size-9 place-items-center rounded-full border-2 border-white/70" style={{ background: c.top }}>
                                <span className="size-4 rounded-full" style={{ background: c.helmet ?? c.cap }} />
                            </span>
                            <span className="text-xs font-bold">{c.name}</span>
                        </button>
                    ))}
                </div>
                <div className="mt-2 grid grid-cols-5 gap-1">
                    {VEHICLE_CHOICES.map((c) => (
                        <button key={c.kind} type="button" aria-pressed={vehicle === c.kind} onClick={() => onVehicle(c.kind)} className={`rounded-2xl py-1.5 ${vehicle === c.kind ? 'bg-amber-300/30 ring-2 ring-amber-300' : 'bg-white/5'}`}>
                            <span className="block text-2xl">{c.icon}</span>
                            <span className="block text-xs font-black">{c.name}</span>
                        </button>
                    ))}
                </div>
                <p className="mt-1 text-xs text-white/75">{chosen.note}</p>
                <button type="button" onClick={onStart} className="mt-2 w-full rounded-full bg-gradient-to-l from-amber-300 to-orange-500 py-3 text-xl font-black text-slate-950 shadow-xl active:scale-95">
                    יוצאים לדרך
                </button>
                <p className="mt-2 text-[11px] text-white/70 [@media(max-height:760px)]:hidden">
                    {touch ? 'אגודל שמאל מסובב · מימין: דיווש, בלם, ווילי ולרדת להליכה' : 'W/↑ דיווש · S/↓ בלימה · A D פנייה · Shift ספרינט · F ווילי · E לרדת/לעלות · K להחליף כלי · B פעמון · V מצלמה · J שליחויות · N יום/לילה · M מוזיקה'}
                </p>
                <p className="text-[10px] text-white/50">מפה: © OpenStreetMap contributors · OpenFreeMap</p>
            </div>
        </div>
    );
}

export function Toolbar({ items }) {
    return (
        <div className={`absolute left-3 top-3 flex gap-1 rounded-full p-1 ${glass}`}>
            {items.map(([label, icon, action]) => (
                <button key={label} type="button" aria-label={label} title={label} onClick={(e) => (e.currentTarget.blur(), action())} className="grid size-11 place-items-center rounded-full text-lg hover:bg-white/15 active:scale-90">
                    {icon}
                </button>
            ))}
        </div>
    );
}

export function Status({ hud }) {
    return (
        <div className="pointer-events-none absolute right-3 top-16 flex max-w-[60%] flex-col items-end gap-2 sm:right-4 sm:top-4">
            {hud.street && (
                <span dir="ltr" className="rounded-md border border-white/80 bg-[#0b6b43] px-3 py-1 text-sm font-bold shadow-lg">
                    {hud.street}
                </span>
            )}
            <span className={`rounded-full px-4 py-1 text-base font-black text-emerald-300 ${glass}`}>${hud.money}</span>
            {hud.job && (
                <div className={`rounded-2xl px-4 py-2 text-right text-sm ${glass}`}>
                    <p className="font-black text-amber-300">
                        {hud.job.item} ← {hud.job.name}
                    </p>
                    <p className="font-bold">
                        {hud.dist} מ׳ · <span className={hud.left < 15 ? 'text-rose-400' : ''}>{hud.left} שנ׳</span>
                    </p>
                </div>
            )}
        </div>
    );
}

export function Speedometer({ kmh, touch }) {
    const share = Math.min(1, kmh / 47);
    return (
        <div dir="ltr" className={`pointer-events-none absolute bottom-4 right-4 size-28 ${touch ? 'hidden' : ''}`}>
            <svg viewBox="0 0 100 100" className="size-full rotate-[135deg]" aria-hidden="true">
                <circle cx="50" cy="50" r="44" fill="rgb(2 6 23 / 0.55)" />
                <circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff22" strokeWidth="7" strokeDasharray="188.5 251.3" strokeLinecap="round" />
                <circle cx="50" cy="50" r="40" fill="none" stroke="#fbbf24" strokeWidth="7" strokeDasharray={`${188.5 * share} 251.3`} strokeLinecap="round" />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
                <span className="text-3xl font-black leading-none">{kmh}</span>
                <span className="text-[11px] font-bold text-white/70">km/h</span>
            </div>
        </div>
    );
}

// Get on or off, wheelie, and on a phone the pedal and brake. On foot the
// buttons become jump, run and walk.
export function Controls({ touch, hold, wheelie, foot, away, onFoot, onCall }) {
    const small = 'size-16 rounded-full border-2 border-white/40 text-sm font-black shadow-xl';
    return (
        <div className={`absolute flex flex-col items-end gap-3 ${touch ? 'bottom-6 right-4' : 'bottom-6 right-36'}`}>
            <div className="flex gap-3">
                {foot && away > 3 && (
                    <button type="button" onClick={(e) => (e.currentTarget.blur(), onCall())} className={`${small} bg-slate-800/85`}>
                        <span className="block text-lg">📣</span>להביא
                    </button>
                )}
                <button type="button" onClick={(e) => (e.currentTarget.blur(), onFoot())} className={`${small} bg-teal-600/90`}>
                    <span className="block text-lg">{foot ? '🚲' : '🚶'}</span>
                    {foot ? 'לעלות' : 'לרדת'}
                </button>
            </div>
            <div className="flex items-end gap-3">
                <button type="button" aria-label={foot ? 'קפיצה' : 'ווילי'} className={`size-20 rounded-full border-2 border-white/50 text-sm font-black shadow-xl ${wheelie > 0 ? 'scale-95 bg-fuchsia-500' : 'bg-fuchsia-600/85'}`} {...hold('touchWheelie')}>
                    <span className="block text-2xl">{foot ? '⤴️' : '🤸'}</span>
                    {foot ? 'קפוץ' : 'ווילי'}
                </button>
                {touch && (
                    <>
                        {foot ? (
                            <button key="run" type="button" className={`${small} bg-sky-600/90`} {...hold('touchRun')}>
                                רוץ
                            </button>
                        ) : (
                            <button key="brake" type="button" aria-label="בלימה" className={`${small} bg-rose-600/85`} {...hold('touchBrake')}>
                                בלם
                            </button>
                        )}
                        <button type="button" aria-label={foot ? 'הליכה' : 'דיווש'} className="size-24 rounded-full border-2 border-white/60 bg-gradient-to-b from-amber-300 to-orange-500 text-xl font-black text-slate-950 shadow-xl" {...hold('touchPedal')}>
                            {foot ? 'לך' : 'דווש'}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

// The distance of a wheelie, and how close it is to going over.
export function WheelieCounter({ metres, tilt }) {
    if (tilt < 0.15) return null;
    const share = Math.min(1, tilt / FLIP_ANGLE);
    const danger = tilt > (WHEELIE_ANGLE + FLIP_ANGLE) / 2;
    return (
        <div className="pointer-events-none absolute inset-x-0 top-[40%] text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
            <p className={`text-sm font-black ${danger ? 'text-rose-400' : 'text-fuchsia-300'}`}>{danger ? 'לשחרר! מתהפכים' : 'ווילי!'}</p>
            <p className="text-5xl font-black">{metres} מ׳</p>
            <div dir="ltr" className="mx-auto mt-1 h-3 w-48 overflow-hidden rounded-full border border-white/60 bg-black/50">
                <div className={`h-full ${danger ? 'bg-rose-500' : 'bg-emerald-400'}`} style={{ width: `${share * 100}%` }} />
            </div>
        </div>
    );
}

export function SteerRing({ stick }) {
    return (
        <div className="pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40" style={{ left: stick.ox, top: stick.oy }}>
            <div className="absolute top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70" style={{ left: 48 + Math.max(-48, Math.min(48, stick.x - stick.ox)) }} />
        </div>
    );
}
