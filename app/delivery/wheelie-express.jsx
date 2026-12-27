'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { action, arrivalIn, atShop, LINES, newGame, objective, step, STOPS, useVehicle, VEHICLES, WHEELIE_FLIP } from 'lib/delivery/engine';
import { createScene, drawMap } from './scene';

const SAVE_KEY = 'wheelie-express-save';
const KEYS = {
    ArrowUp: 'gas',
    KeyW: 'gas',
    ArrowDown: 'brake',
    KeyS: 'brake',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'wheelie'
};

// The save lives in this browser only; the game still runs if storage is blocked.
function loadSave() {
    const fresh = { money: 0, vehicle: 'scooter', owned: ['scooter'] };
    try {
        const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
        // Older saves called the chosen vehicle "bike".
        return { ...fresh, ...saved, vehicle: saved.vehicle || saved.bike || fresh.vehicle };
    } catch {
        return fresh;
    }
}
function storeSave(save) {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {}
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

// What a passenger wants to know: when the bus comes, or where it goes next.
function busInfo(game) {
    const p = game.player;
    if (p.mode === 'bus') {
        const line = LINES.find((l) => l.id === p.line);
        const bus = game.buses.find((b) => b.line === p.line);
        if (bus.stop) return `🚌 תחנת ${bus.stop.name}`;
        const next = [...line.stops].sort((a, b) => arrivalIn(a, game.time) - arrivalIn(b, game.time))[0];
        return `🚌 התחנה הבאה: ${next.name} (${clock(arrivalIn(next, game.time))})`;
    }
    const stop = STOPS.find((s) => Math.hypot(s.shelter.x - p.x, s.shelter.z - p.z) < 14);
    if (!stop) return null;
    const wait = arrivalIn(stop, game.time);
    return `🚏 ${stop.name} · קו ${stop.line} ${wait === 0 ? 'בתחנה עכשיו!' : `מגיע בעוד ${clock(wait)}`}`;
}

function snapshot(game) {
    const goal = objective(game);
    return {
        money: game.money,
        delivered: game.delivered,
        missions: game.missions,
        wanted: game.wanted,
        mode: game.player.mode,
        speed: Math.round(Math.abs(game.player.speed) * 3.6),
        wheelie: game.player.wheelie / WHEELIE_FLIP,
        task: goal.text,
        left: goal.left === null ? null : Math.ceil(goal.left),
        distance: Math.round(Math.hypot(goal.target.x - game.player.x, goal.target.z - game.player.z)),
        action: action(game)?.label,
        shop: atShop(game),
        bus: busInfo(game),
        messages: game.messages.map((m) => ({ ...m }))
    };
}

// One button for finger and mouse alike. Each pointer is tracked separately, so
// gas, steering and wheelie can all be held together on a phone.
function Pad({ name, label, hint, held, className }) {
    const press = (e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current.add(`pad:${name}`);
    };
    const release = () => held.current.delete(`pad:${name}`);
    return (
        <button
            type="button"
            aria-label={hint}
            onPointerDown={press}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(e) => e.preventDefault()}
            className={`pointer-events-auto flex touch-none flex-col items-center justify-center rounded-full border-2 border-white/60 bg-black/40 font-bold select-none active:bg-white/30 ${className}`}
        >
            <span className="text-2xl">{label}</span>
            <span className="text-[10px] opacity-80 pointer-coarse:hidden">{hint}</span>
        </button>
    );
}

export function WheelieExpress() {
    const canvasRef = useRef(null);
    const mapRef = useRef(null);
    const gameRef = useRef(null);
    const sceneRef = useRef(null);
    const held = useRef(new Set());
    const pressed = useRef(false); // the action button, consumed by the next step
    const [save, setSave] = useState(null);
    const [phase, setPhase] = useState('menu'); // menu | playing
    const [hud, setHud] = useState(null);
    const [error, setError] = useState(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const loaded = loadSave();
        setSave(loaded);
        gameRef.current = newGame(loaded);
        // Development only: lets automated checks reach the game state.
        if (process.env.NODE_ENV === 'development') window.__wheelie = gameRef.current;
        let gone = false;
        const resize = () => sceneRef.current?.resize();
        createScene(canvasRef.current)
            .then((scene) => {
                if (gone) return scene.dispose();
                sceneRef.current = scene;
                resize();
                scene.draw(gameRef.current, 0.016);
                setReady(true);
                window.addEventListener('resize', resize);
            })
            .catch((e) => {
                console.error(e);
                if (!gone) setError(true);
            });
        return () => {
            gone = true;
            window.removeEventListener('resize', resize);
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);

    useEffect(() => {
        const keys = held.current;
        const down = (e) => {
            if (e.code === 'Escape') setPhase('menu');
            if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) pressed.current = true;
            if (!KEYS[e.code]) return;
            e.preventDefault();
            keys.add(`key:${e.code}`);
        };
        const up = (e) => keys.delete(`key:${e.code}`);
        const lost = () => {
            keys.clear();
            setPhase('menu');
        };
        const hidden = () => document.hidden && lost();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', lost);
        document.addEventListener('visibilitychange', hidden);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', lost);
            document.removeEventListener('visibilitychange', hidden);
        };
    }, []);

    const bank = useCallback(() => {
        const game = gameRef.current;
        setSave((old) => {
            const next = { ...old, money: game.money };
            storeSave(next);
            return next;
        });
    }, []);

    useEffect(() => {
        if (phase !== 'playing') return;
        let frame;
        let last = performance.now();
        let shown = 0;
        let money = gameRef.current.money;
        const has = (action) =>
            held.current.has(`pad:${action}`) || Object.entries(KEYS).some(([code, a]) => a === action && held.current.has(`key:${code}`));
        const loop = (now) => {
            const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
            last = now;
            const game = gameRef.current;
            const input = { gas: has('gas'), brake: has('brake'), wheelie: has('wheelie'), steer: has('left') - has('right'), action: pressed.current };
            pressed.current = false;
            step(game, input, dt);
            sceneRef.current.draw(game, dt);
            drawMap(mapRef.current, game);
            if (now - shown > 80) {
                shown = now;
                setHud(snapshot(game));
                if (game.money !== money) {
                    money = game.money;
                    bank();
                }
            }
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(frame);
            held.current.clear();
            bank();
        };
    }, [phase, bank]);

    const choose = (vehicle) => {
        const owned = save.owned.includes(vehicle.id);
        if (!owned && save.money < vehicle.price) return;
        const next = {
            money: save.money - (owned ? 0 : vehicle.price),
            vehicle: vehicle.id,
            owned: owned ? save.owned : [...save.owned, vehicle.id]
        };
        setSave(next);
        storeSave(next);
        const game = gameRef.current;
        game.money = next.money;
        useVehicle(game, vehicle.id);
        setHud((old) => old && snapshot(game));
        sceneRef.current?.draw(game, 0.016);
    };

    return (
        <main className="fixed inset-0 overflow-hidden select-none">
            <canvas ref={canvasRef} className="h-full w-full touch-none" />

            <div className={phase === 'playing' ? 'pointer-events-none absolute inset-0' : 'hidden'}>
                <div className="absolute top-2 right-2 max-w-[55%] space-y-1 rounded-xl bg-black/55 p-3 text-sm">
                    <div className="text-xl font-bold">₪{hud?.money ?? 0}</div>
                    <div>
                        {hud?.task} · {hud?.distance} מ׳{hud?.left !== null && hud && ` · ${hud.left > 0 ? `${hud.left} שנ׳` : 'בלי בונוס'}`}
                    </div>
                    <div>
                        משלוחים: {hud?.delivered ?? 0} · משימות: {hud?.missions ?? 0}
                    </div>
                    {hud?.bus && <div className="text-amber-200">{hud.bus}</div>}
                    {hud?.wanted > 0 && <div className="text-lg">{'🚨'.repeat(hud.wanted)}</div>}
                </div>
                <div className="absolute top-2 left-2 flex flex-col items-start gap-2" dir="ltr">
                    <canvas ref={mapRef} width={220} height={220} className="h-28 w-28 rounded-xl border-2 border-white/50 sm:h-44 sm:w-44" />
                    <button type="button" onClick={() => setPhase('menu')} className="pointer-events-auto rounded-lg bg-black/55 px-3 py-2">
                        ⏸ תפריט
                    </button>
                </div>
                <div className="absolute bottom-28 left-3 flex flex-col items-start gap-2 sm:inset-x-0 sm:bottom-20 sm:flex-row sm:justify-center">
                    {hud?.action && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.currentTarget.blur();
                                pressed.current = true;
                            }}
                            className="pointer-events-auto rounded-full border-2 border-white/70 bg-sky-600/90 px-5 py-3 font-bold"
                        >
                            {hud.action} <span className="text-xs opacity-80 pointer-coarse:hidden">(E)</span>
                        </button>
                    )}
                    {hud?.shop && (
                        <button type="button" onClick={() => setPhase('menu')} className="pointer-events-auto rounded-full bg-amber-400 px-5 py-3 font-bold text-slate-950">
                            🏪 לקנות
                        </button>
                    )}
                </div>
                <div className="absolute inset-x-0 top-[38%] space-y-1 px-4 text-center" aria-live="polite">
                    {hud?.messages.map((m) => (
                        <div key={`${m.at}${m.text}`} className="mx-auto w-fit rounded-lg bg-black/65 px-3 py-1 font-bold">
                            {m.text}
                        </div>
                    ))}
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" dir="ltr">
                    <div className="flex gap-2">
                        <Pad name="left" label="◀" hint="← / A" held={held} className="h-20 w-20" />
                        <Pad name="right" label="▶" hint="→ / D" held={held} className="h-20 w-20" />
                    </div>
                    <div className="flex items-end gap-2">
                        <Pad name="brake" label="🛑" hint="↓ / S" held={held} className="h-16 w-16" />
                        <div className="flex flex-col items-center gap-2">
                            {hud?.mode === 'bike' && <Pad name="wheelie" label="🤸" hint="רווח" held={held} className="h-20 w-20 border-amber-300" />}
                            <Pad name="gas" label="⛽" hint="↑ / W" held={held} className="h-24 w-24 border-emerald-300" />
                        </div>
                    </div>
                </div>
                <div className="absolute inset-x-0 bottom-52 flex flex-col items-center gap-1 sm:bottom-6">
                    {hud?.wheelie > 0 && (
                        <div className="h-3 w-40 overflow-hidden rounded-full bg-black/60" dir="ltr">
                            <div className={`h-full ${hud.wheelie > 0.75 ? 'bg-red-500' : 'bg-amber-300'}`} style={{ width: `${hud.wheelie * 100}%` }} />
                        </div>
                    )}
                    <div className="rounded-lg bg-black/55 px-3 text-sm">{hud?.speed ?? 0} קמ״ש</div>
                </div>
            </div>

            {phase === 'menu' && (
                <div className="absolute inset-0 overflow-y-auto bg-slate-950/70 p-4">
                    <div className="mx-auto my-4 max-w-md space-y-4 rounded-2xl bg-slate-900 p-5 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/models/poster.jpg" alt="" className="aspect-video w-full rounded-xl object-cover" />
                        <h1>🛵 ווילי אקספרס</h1>
                        {error ? (
                            <p>לא הצלחנו לטעון את התלת־ממד. רעננו את הדף, או נסו דפדפן אחר.</p>
                        ) : (
                            <>
                                <p className="text-sm text-slate-300">
                                    עולם פתוח: משלוחים, מונית, מרוץ וכלב אבוד. אפשר לרדת מהרכב (E) ולהסתובב ברחוב, לעלות על אוטובוס
                                    בתחנה, ולקנות רכבים בחנות שבפארק המרכזי.
                                </p>
                                <div className="text-xl font-bold">₪{save?.money ?? 0}</div>
                                {['bike', 'car'].map((type) => (
                                    <div key={type}>
                                        <div className="mb-1 text-right font-bold">{type === 'bike' ? '🛵 אופנועים' : '🚗 מכוניות'}</div>
                                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                            {VEHICLES.filter((v) => v.type === type).map((v) => (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    onClick={() => choose(v)}
                                                    disabled={!ready || !save || (!save.owned.includes(v.id) && save.money < v.price)}
                                                    className={`rounded-xl border-2 p-2 text-sm disabled:opacity-40 ${save?.vehicle === v.id ? 'border-emerald-400' : 'border-slate-600'}`}
                                                >
                                                    <span className="mx-auto mb-1 block h-2 w-8 rounded" style={{ background: `#${v.color.toString(16).padStart(6, '0')}` }} />
                                                    <span className="block font-bold">{v.name}</span>
                                                    <span className="block text-xs">{save?.owned.includes(v.id) ? 'שלך' : `₪${v.price}`}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    disabled={!ready}
                                    onClick={(e) => {
                                        e.currentTarget.blur();
                                        setPhase('playing');
                                    }}
                                    className="w-full rounded-xl bg-emerald-500 py-3 text-xl font-bold text-slate-950"
                                >
                                    {!ready ? 'טוען את העולם…' : hud ? 'ממשיכים' : 'יוצאים למשלוח'}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
}
