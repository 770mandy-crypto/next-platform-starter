// What is drawn over the city: the title card, the buttons and the readouts.

const glass = 'border border-white/15 bg-slate-950/55 shadow-lg backdrop-blur-md';
export const VEHICLE_CHOICES = [
    { kind: 'bike', icon: '🚲', name: 'אופניים', note: 'מהירים, עד 47 קמ״ש' },
    { kind: 'scooter', icon: '🛴', name: 'קורקינט', note: 'זריז בפניות ובזינוק' }
];

export function Title({ vehicle, onVehicle, onStart, touch }) {
    return (
        <div className="absolute inset-0 flex items-end justify-center overflow-y-auto bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent p-5 text-center">
            <div className="w-full max-w-xl">
                <p className="text-xs font-black tracking-[0.4em] text-amber-300" dir="ltr">NEW YORK CITY</p>
                <h1 className="mt-1 bg-gradient-to-b from-white to-amber-200 bg-clip-text text-5xl font-black leading-tight text-transparent drop-shadow-lg sm:text-7xl">פדלים בניו יורק</h1>
                <p className="mt-2 font-bold text-white/90 sm:text-lg">מוושינגטון סקוור עד טיימס סקוור, ברחובות האמיתיים.</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                    {VEHICLE_CHOICES.map((c) => (
                        <button
                            key={c.kind}
                            type="button"
                            aria-pressed={vehicle === c.kind}
                            onClick={() => onVehicle(c.kind)}
                            className={`rounded-3xl p-3 transition ${vehicle === c.kind ? 'border-2 border-amber-300 bg-amber-300/25 shadow-[0_0_28px_#fbbf2466]' : glass}`}
                        >
                            <span className="block text-4xl">{c.icon}</span>
                            <span className="block text-lg font-black">{c.name}</span>
                            <span className="block text-xs text-white/75">{c.note}</span>
                        </button>
                    ))}
                </div>
                <button type="button" onClick={onStart} className="mt-4 w-full rounded-full bg-gradient-to-l from-amber-300 to-orange-500 py-4 text-2xl font-black text-slate-950 shadow-xl active:scale-95">
                    יוצאים לדרך
                </button>
                <p className="mt-3 text-sm text-white/80">
                    {touch ? 'אגודל שמאל מסובב את הכידון · מימין: דיווש, בלם וווילי' : 'W/↑ דיווש · S/↓ בלימה · A D פנייה · Shift ספרינט · F ווילי · K להחליף כלי · B פעמון · V מצלמה · J שליחויות · N יום/לילה · M מוזיקה'}
                </p>
                <p className="mt-2 text-[11px] text-white/55">מפה: © OpenStreetMap contributors · OpenFreeMap</p>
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

// Pedal, brake and wheelie. On a computer only the wheelie button is shown.
export function Controls({ touch, hold, wheelie }) {
    return (
        <div className={`absolute flex items-end gap-3 ${touch ? 'bottom-6 right-4' : 'bottom-6 right-36'}`}>
            <button type="button" aria-label="ווילי" className={`size-20 rounded-full border-2 border-white/50 text-sm font-black shadow-xl ${wheelie > 0 ? 'scale-95 bg-fuchsia-500' : 'bg-fuchsia-600/85'}`} {...hold('touchWheelie')}>
                <span className="block text-2xl">🤸</span>
                ווילי
            </button>
            {touch && (
                <>
                    <button type="button" aria-label="בלימה" className="size-16 rounded-full border-2 border-white/40 bg-rose-600/85 text-sm font-black shadow-xl" {...hold('touchBrake')}>
                        בלם
                    </button>
                    <button type="button" aria-label="דיווש" className="size-24 rounded-full border-2 border-white/60 bg-gradient-to-b from-amber-300 to-orange-500 text-xl font-black text-slate-950 shadow-xl" {...hold('touchPedal')}>
                        דווש
                    </button>
                </>
            )}
        </div>
    );
}

export function WheelieCounter({ metres }) {
    if (metres < 1) return null;
    return (
        <div className="pointer-events-none absolute inset-x-0 top-[40%] text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
            <p className="text-sm font-black text-fuchsia-300">ווילי!</p>
            <p className="text-5xl font-black">{metres} מ׳</p>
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
