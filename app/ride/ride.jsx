'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const SKY_ORDER = ['day', 'evening', 'night'];
const SKY_ICON = { day: '☀️', evening: '🌇', night: '🌙' };

export function Ride() {
    const canvasRef = useRef(null);
    const mapRef = useRef(null);
    const rideRef = useRef(null);
    const audioRef = useRef(null);
    const input = useRef({ keys: new Set(), stick: null, touchPedal: false, touchBrake: false });
    const [phase, setPhase] = useState('loading'); // loading | title | flight | riding | error
    const [hud, setHud] = useState({ kmh: 0, street: '', job: null, left: 0, money: 0, dist: 0 });
    const [toast, setToast] = useState(null);
    const [sky, setSky] = useState('day');
    const [music, setMusic] = useState(true);
    const [touch, setTouch] = useState(false);
    const [stick, setStick] = useState(null);

    const say = useCallback((text) => setToast({ text, id: Math.random() }), []);
    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(null), 4200);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        let dead = false;
        let frame;
        let ride;
        const capture = new URLSearchParams(location.search).has('capture');
        setTouch(matchMedia('(pointer: coarse)').matches);

        const onEvent = (e) => {
            const audio = audioRef.current;
            if (e.type === 'landed') {
                setPhase('riding');
                say('ברוכים הבאים לשדרה החמישית. 📦 לשליחות ראשונה.');
            }
            if (e.type === 'bump') audio?.bump();
            if (e.type === 'horn') audio?.horn();
            if (e.type === 'job') say(`${e.job.name}: ״${e.job.line}״ (${e.job.item})`);
            if (e.type === 'delivered') {
                audio?.cheer();
                say(`נמסר ל${e.job.name}! +$${e.total}`);
            }
            if (e.type === 'late') say(`${e.job.name} ויתרו. ננסה את הבא.`);
        };

        (async () => {
            try {
                const [{ createRide }, city] = await Promise.all([
                    import('lib/ride/engine'),
                    fetch('/ride/city.json').then((r) => {
                        if (!r.ok) throw new Error(`map ${r.status}`);
                        return r.json();
                    })
                ]);
                await document.fonts?.ready;
                if (dead) return;
                ride = createRide(canvasRef.current, city, { onEvent, lowPower: matchMedia('(pointer: coarse)').matches });
                rideRef.current = ride;
                resize();
                setPhase('title');

                let last = performance.now();
                let hudTimer = 0;
                const tick = (dt) => {
                    ride.update(dt, readInput(input.current));
                    ride.render(dt);
                    audioRef.current?.wind(ride.state.mode === 'riding' ? Math.abs(ride.bike.speed) : 4);
                    hudTimer -= dt;
                    if (hudTimer <= 0) {
                        hudTimer = 0.1;
                        const { state, bike } = ride;
                        setHud({ kmh: Math.round(Math.abs(bike.speed) * 3.6), street: ride.street() ?? '', job: state.job, left: Math.ceil(state.jobLeft), money: state.money, dist: state.job ? Math.round(Math.hypot(state.job.x - bike.x, state.job.y - bike.y)) : 0 });
                        if (mapRef.current) ride.minimap(mapRef.current);
                    }
                };
                // ?capture lets a script drive the game frame by frame.
                if (capture) window.__ride = { ride, tick, input: input.current };
                else {
                    const loop = (now) => {
                        tick(Math.min(0.05, (now - last) / 1000));
                        last = now;
                        frame = requestAnimationFrame(loop);
                    };
                    frame = requestAnimationFrame(loop);
                }
            } catch (error) {
                console.error(error);
                if (!dead) setPhase('error');
            }
        })();

        function resize() {
            rideRef.current?.resize(window.innerWidth, window.innerHeight);
        }
        window.addEventListener('resize', resize);
        const hidden = () => (document.hidden ? audioRef.current?.pause() : audioRef.current?.resume());
        document.addEventListener('visibilitychange', hidden);
        return () => {
            dead = true;
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', hidden);
            audioRef.current?.close();
            audioRef.current = null;
            ride?.dispose();
            rideRef.current = null;
        };
    }, [say]);

    const start = useCallback(async () => {
        const { makeAudio } = await import('lib/ride/audio');
        audioRef.current ??= makeAudio();
        audioRef.current?.resume();
        rideRef.current.fly();
        setPhase('flight');
    }, []);

    const actions = useRef({});
    actions.current = {
        bell: () => audioRef.current?.bell(),
        view: () => rideRef.current?.toggleView(),
        jobs: () => {
            if (phase === 'riding' && !rideRef.current.toggleJobs()) say('מצב רכיבה חופשית');
        },
        sky: () => {
            const next = SKY_ORDER[(SKY_ORDER.indexOf(sky) + 1) % SKY_ORDER.length];
            rideRef.current?.setSky(next);
            setSky(next);
        },
        music: () => {
            audioRef.current?.setMusic(!music);
            setMusic(!music);
        }
    };

    useEffect(() => {
        const keys = input.current.keys;
        const down = (e) => {
            if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
            keys.add(e.code);
            if (e.repeat) return;
            if (e.code === 'KeyB' || e.code === 'Space') actions.current.bell();
            if (e.code === 'KeyV') actions.current.view();
            if (e.code === 'KeyJ') actions.current.jobs();
            if (e.code === 'KeyN') actions.current.sky();
            if (e.code === 'KeyM') actions.current.music();
            if (e.code === 'Enter') rideRef.current?.skip();
        };
        const up = (e) => keys.delete(e.code);
        const blur = () => keys.clear();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', blur);
        };
    }, []);

    // Touch: drag on the left half to steer, hold the round buttons to ride.
    const onPointerDown = (e) => {
        if (phase === 'flight') rideRef.current?.skip();
        if (e.pointerType !== 'touch' || input.current.stick || e.clientX > window.innerWidth * 0.6) return;
        input.current.stick = { id: e.pointerId, ox: e.clientX, x: e.clientX, oy: e.clientY };
        setStick({ ...input.current.stick });
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
        const s = input.current.stick;
        if (!s || s.id !== e.pointerId) return;
        s.x = e.clientX;
        setStick({ ...s });
    };
    const onPointerUp = (e) => {
        if (input.current.stick?.id !== e.pointerId) return;
        input.current.stick = null;
        setStick(null);
    };
    const hold = (key) => ({
        onPointerDown: (e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            input.current[key] = true;
        },
        onPointerUp: () => (input.current[key] = false),
        onPointerCancel: () => (input.current[key] = false),
        onContextMenu: (e) => e.preventDefault()
    });

    const riding = phase === 'riding';
    return (
        <div className="absolute inset-0 touch-none select-none">
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />

            {phase === 'loading' && <Center>בונים את מנהטן…</Center>}
            {phase === 'error' && <Center>לא הצלחנו לטעון את העיר. צריך דפדפן עם WebGL 2, ואז לרענן.</Center>}

            {phase === 'title' && (
                <div className="absolute inset-0 grid place-items-center bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent p-6 text-center">
                    <div className="max-w-xl self-end pb-6">
                        <h1 className="text-5xl font-black drop-shadow-lg sm:text-7xl">פדלים בניו יורק</h1>
                        <p className="mt-3 text-lg font-bold text-white/90 drop-shadow">טסים מעל מנהטן, נוחתים על האופניים, ורוכבים לאן שרוצים.</p>
                        <button type="button" onClick={start} className="mt-6 rounded-full bg-amber-400 px-10 py-4 text-xl font-black text-slate-950 shadow-xl active:scale-95">
                            יוצאים לדרך
                        </button>
                        <p className="mt-5 text-sm text-white/80">
                            {touch ? 'גרירה בצד שמאל לפנייה · כפתורים בצד ימין לדיווש ולבלימה' : 'W/↑ דיווש · S/↓ בלימה · A D לפנייה · Shift ספרינט · רווח/B פעמון · V מצלמה · J שליחויות · N יום/לילה · M מוזיקה'}
                        </p>
                        <p className="mt-2 text-xs text-white/60">מפה: © OpenStreetMap contributors · OpenFreeMap</p>
                    </div>
                </div>
            )}
            {phase === 'flight' && <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm font-bold drop-shadow">לחיצה לדילוג</p>}

            {riding && (
                <>
                    <div className="pointer-events-none absolute right-3 top-16 flex max-w-[60%] flex-col items-end gap-2 sm:right-4 sm:top-4">
                        {hud.street && <span dir="ltr" className="rounded-md bg-emerald-800 px-3 py-1 text-sm font-bold ring-1 ring-white/70">{hud.street}</span>}
                        <span className="rounded-full bg-black/45 px-3 py-1 text-sm font-bold">${hud.money}</span>
                        {hud.job && (
                            <div className="rounded-2xl bg-black/55 px-4 py-2 text-right text-sm">
                                <p className="font-black text-amber-300">
                                    {hud.job.item} → {hud.job.name}
                                </p>
                                <p className="font-bold">
                                    {hud.dist} מ׳ · <span className={hud.left < 15 ? 'text-rose-400' : ''}>{hud.left} שנ׳</span>
                                </p>
                            </div>
                        )}
                    </div>
                    <div className="absolute left-3 top-3 flex gap-2 sm:left-4 sm:top-4">
                        <Round label="מצלמה" onClick={() => actions.current.view()}>🎥</Round>
                        <Round label="שליחויות" onClick={() => actions.current.jobs()}>📦</Round>
                        <Round label="יום או לילה" onClick={() => actions.current.sky()}>{SKY_ICON[sky]}</Round>
                        <Round label="מוזיקה" onClick={() => actions.current.music()}>{music ? '🎵' : '🔇'}</Round>
                        <Round label="פעמון" onClick={() => actions.current.bell()}>🔔</Round>
                    </div>
                    <canvas ref={mapRef} width={220} height={220} className={`pointer-events-none absolute left-4 size-28 rounded-full shadow-xl ring-2 ring-white/70 sm:size-40 ${touch ? 'top-16' : 'bottom-4'}`} />
                    <div className={`pointer-events-none absolute bottom-4 right-6 text-center drop-shadow-lg ${touch ? 'hidden' : ''}`} dir="ltr">
                        <span className="text-4xl font-black">{hud.kmh}</span> <span className="text-sm font-bold">km/h</span>
                    </div>
                    {touch && (
                        <div className="absolute bottom-6 right-5 flex items-end gap-4">
                            <button type="button" aria-label="בלימה" className="size-16 rounded-full bg-rose-600/80 text-sm font-black" {...hold('touchBrake')}>בלם</button>
                            <button type="button" aria-label="דיווש" className="size-24 rounded-full bg-amber-400/90 text-lg font-black text-slate-950" {...hold('touchPedal')}>דווש</button>
                        </div>
                    )}
                </>
            )}
            {stick && <div className="pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40" style={{ left: stick.ox, top: stick.oy }}><div className="absolute top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70" style={{ left: 48 + Math.max(-48, Math.min(48, stick.x - stick.ox)) }} /></div>}
            {toast && (
                <p key={toast.id} role="status" className="pointer-events-none absolute left-1/2 top-52 w-max max-w-[90%] -translate-x-1/2 rounded-2xl bg-black/65 px-5 py-2 text-center text-sm font-bold sm:top-6">
                    {toast.text}
                </p>
            )}
        </div>
    );
}

function readInput({ keys, stick, touchPedal, touchBrake }) {
    const has = (...codes) => codes.some((c) => keys.has(c));
    const turn = stick ? Math.max(-1, Math.min(1, (stick.x - stick.ox) / 55)) : (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    return { pedal: touchPedal || has('KeyW', 'ArrowUp') ? 1 : 0, brake: touchBrake || has('KeyS', 'ArrowDown') ? 1 : 0, sprint: has('ShiftLeft', 'ShiftRight'), turn };
}

function Center({ children }) {
    return <div className="absolute inset-0 grid place-items-center p-6 text-center text-lg font-bold">{children}</div>;
}

function Round({ label, onClick, children }) {
    return (
        <button type="button" aria-label={label} title={label} onClick={(e) => (e.currentTarget.blur(), onClick())} className="grid size-11 place-items-center rounded-full bg-black/45 text-lg">
            {children}
        </button>
    );
}
