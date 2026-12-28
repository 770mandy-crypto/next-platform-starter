'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CHARACTERS } from 'lib/ride/characters';
import { Controls, Speedometer, Status, SteerRing, Title, Toolbar, VEHICLE_CHOICES, WheelieCounter } from './hud';

const SKY_ORDER = ['day', 'evening', 'night'];
const SKY_ICON = { day: '☀️', evening: '🌇', night: '🌙' };

export function Ride() {
    const canvasRef = useRef(null);
    const mapRef = useRef(null);
    const rideRef = useRef(null);
    const audioRef = useRef(null);
    const input = useRef({ keys: new Set(), stick: null, touchPedal: false, touchBrake: false, touchWheelie: false });
    const [phase, setPhase] = useState('loading'); // loading | title | flight | riding | error
    const [hud, setHud] = useState({ kmh: 0, street: '', job: null, left: 0, money: 0, dist: 0, wheelie: 0, tilt: 0, foot: false, away: 0 });
    const [vehicle, setVehicle] = useState('city');
    const [rider, setRider] = useState(CHARACTERS[0].id);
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
            if (e.type === 'step') audio?.step();
            if (e.type === 'crash') {
                audio?.crash();
                say(e.kind === 'flip' ? 'התהפכת אחורה! 🙃 לשחרר את הווילי לפני הקצה' : 'אאוץ׳! קמים וממשיכים');
            }
            if (e.type === 'wheelie') say(`ווילי של ${e.metres} מטר! +$${e.total}`);
            if (e.type === 'landmark') say(`📍 ${e.place.title} · ${e.place.name}`);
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
                const [{ createRide }, models, city] = await Promise.all([
                    import('lib/ride/engine'),
                    import('lib/ride/models').then((m) => m.loadModels()),
                    fetch('/ride/city.json').then((r) => {
                        if (!r.ok) throw new Error(`map ${r.status}`);
                        return r.json();
                    })
                ]);
                await document.fonts?.ready;
                if (dead) return;
                ride = createRide(canvasRef.current, city, { onEvent, lowPower: matchMedia('(pointer: coarse)').matches, models });
                rideRef.current = ride;
                resize();
                setPhase('title');

                let last = performance.now();
                let hudTimer = 0;
                const tick = (dt) => {
                    ride.update(dt, readInput(input.current, ride.onFoot));
                    ride.render(dt);
                    audioRef.current?.wind(ride.state.mode === 'riding' ? Math.abs(ride.bike.speed) : 4);
                    hudTimer -= dt;
                    if (hudTimer <= 0) {
                        hudTimer = 0.1;
                        const { state, bike } = ride;
                        const at = ride.where();
                        setHud({ tilt: bike.crash ? 0 : bike.wheelie, foot: ride.onFoot, away: Math.round(Math.hypot(bike.x - at.x, bike.y - at.y)), kmh: Math.round(Math.abs(at.speed) * 3.6), street: ride.street() ?? '', job: state.job, left: Math.ceil(state.jobLeft), money: state.money, dist: state.job ? Math.round(Math.hypot(state.job.x - at.x, state.job.y - at.y)) : 0, wheelie: Math.round(bike.wheelieRun) });
                        if (mapRef.current) ride.minimap(mapRef.current);
                    }
                };
                // ?capture lets a script drive the game frame by frame.
                if (capture) window.__ride = { ride, tick, input: input.current };
                else {
                    // Three slow seconds in a row and the heavy effects are dropped.
                    let slow = 0;
                    let lightened = false;
                    const loop = (now) => {
                        const gap = (now - last) / 1000;
                        slow = gap > 0.036 && gap < 0.5 ? slow + gap : Math.max(0, slow - gap);
                        if (!lightened && slow > 3) {
                            lightened = true;
                            ride.lighten();
                        }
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
        rider: (id) => {
            rideRef.current?.choose(id);
            setRider(id);
        },
        vehicle: (kind = VEHICLE_CHOICES[(VEHICLE_CHOICES.findIndex((c) => c.kind === vehicle) + 1) % VEHICLE_CHOICES.length].kind) => {
            rideRef.current?.ride(kind);
            setVehicle(kind);
        },
        view: () => rideRef.current?.toggleView(),
        foot: () => {
            const done = rideRef.current?.toggleFoot();
            if (done === 'fast') say('צריך להאט כדי לרדת');
            if (done === 'far') say('הכלי רחוק. נקודה טורקיז במפה, או ״להביא״');
            if (done === 'off') say('ברגל! הולכים, רצים וקופצים');
        },
        call: () => rideRef.current?.callRide(),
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
            if (e.code === 'KeyB' || (e.code === 'Space' && !rideRef.current?.onFoot)) actions.current.bell();
            if (e.code === 'KeyV') actions.current.view();
            if (e.code === 'KeyE') actions.current.foot();
            if (e.code === 'KeyR') actions.current.call();
            if (e.code === 'KeyK') actions.current.vehicle();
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

            {phase === 'title' && <Title riders={CHARACTERS} rider={rider} onRider={(id) => actions.current.rider(id)} vehicle={vehicle} onVehicle={(kind) => actions.current.vehicle(kind)} onStart={start} touch={touch} />}
            {phase === 'flight' && <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm font-bold drop-shadow">לחיצה לדילוג</p>}

            {riding && (
                <>
                    <Status hud={hud} />
                    <Toolbar
                        items={[
                            ['פעמון', '🔔', () => actions.current.bell()],
                            ['להחליף כלי', VEHICLE_CHOICES.find((c) => c.kind === vehicle).icon, () => actions.current.vehicle()],
                            ['מצלמה', '🎥', () => actions.current.view()],
                            ['שליחויות', '📦', () => actions.current.jobs()],
                            ['יום או לילה', SKY_ICON[sky], () => actions.current.sky()],
                            ['מוזיקה', music ? '🎵' : '🔇', () => actions.current.music()]
                        ]}
                    />
                    <canvas ref={mapRef} width={220} height={220} className={`pointer-events-none absolute left-4 size-28 rounded-full shadow-xl ring-2 ring-white/70 sm:size-40 ${touch ? 'top-16' : 'bottom-4'}`} />
                    <Speedometer kmh={hud.kmh} touch={touch} />
                    <WheelieCounter metres={hud.wheelie} tilt={hud.tilt} />
                    <Controls touch={touch} hold={hold} wheelie={hud.wheelie} foot={hud.foot} away={hud.away} onFoot={() => actions.current.foot()} onCall={() => actions.current.call()} />
                </>
            )}
            {stick && <SteerRing stick={stick} />}
            {toast && (
                <p key={toast.id} role="status" className="pointer-events-none absolute left-1/2 top-52 w-max max-w-[90%] -translate-x-1/2 rounded-2xl bg-black/65 px-5 py-2 text-center text-sm font-bold sm:top-20">
                    {toast.text}
                </p>
            )}
        </div>
    );
}

function readInput({ keys, stick, touchPedal, touchBrake, touchWheelie, touchRun }, foot) {
    const has = (...codes) => codes.some((c) => keys.has(c));
    const turn = stick ? Math.max(-1, Math.min(1, (stick.x - stick.ox) / 55)) : (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    // On foot the wheelie button jumps and the brake button runs.
    return {
        pedal: touchPedal || touchRun || (touchWheelie && !foot) || has('KeyW', 'ArrowUp') ? 1 : 0,
        brake: (touchBrake && !foot) || has('KeyS', 'ArrowDown') ? 1 : 0,
        sprint: touchRun || has('ShiftLeft', 'ShiftRight'),
        wheelie: touchWheelie || has('KeyF'),
        jump: foot && (touchWheelie || has('KeyF', 'Space')),
        turn
    };
}

function Center({ children }) {
    return <div className="absolute inset-0 grid place-items-center p-6 text-center text-lg font-bold">{children}</div>;
}
