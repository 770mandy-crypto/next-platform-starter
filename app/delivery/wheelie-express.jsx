'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { action, arrivalIn, atHub, atShop, cancelPack, chooseOrder, COUNTER, gearLimit, JOBS, leaveKitchen, pack, ROLES, seal, serve, setRole, LINES, newGame, objective, setCourier, step, STOPS, useVehicle, VEHICLES, WHEELIE_FLIP } from 'lib/delivery/engine';
import { createScene, drawMap } from './scene';
import { createSound } from './sound';
import { kitchenChoose, kitchenNext, kitchenOven, kitchenTap } from 'lib/delivery/kitchen';
import Kitchen from './kitchen';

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
const PRESSES = { KeyE: 'action', Enter: 'action', KeyX: 'shiftUp', KeyZ: 'shiftDown' };

// The save lives in this browser only; the game still runs if storage is blocked.
function loadSave() {
    const fresh = { money: 0, vehicle: 'cruiser', courier: false, manual: false, role: 'all' };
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
    const p = game.player;
    const driving = !game.inside && (p.mode === 'bike' || p.mode === 'car');
    const from = game.inside || p;
    const to = game.inside && goal.target.place === game.inside.place ? COUNTER : goal.target;
    const o = game.order;
    const spot = (s) => s.place?.name || 'ברחוב';
    return {
        gear: driving ? p.gear : null,
        rpm: driving ? Math.min(1, Math.abs(p.speed) / gearLimit(game.vehicle, p.mode, p.gear).top) : 0,
        manual: game.manual,
        inside: !!game.inside,
        packing: game.packing && { ...game.packing, packed: [...game.packing.packed] },
        arrest: Math.ceil(game.arrest),
        // A copy, so React sees every change the kitchen makes.
        kitchen: game.kitchen && { ...game.kitchen, made: { ...game.kitchen.made } },
        hint: goal.hint,
        offers:
            game.courier && !o.carrying && !game.mission
                ? game.offers.map((x) => ({
                      name: `${JOBS[x.type].icon} ${JOBS[x.type].name}`,
                      text: `${x.item}: ${spot(x.pickup)} ← ${spot(x.drop)}`,
                      meters: Math.round(Math.hypot(x.drop.x - x.pickup.x, x.drop.z - x.pickup.z)),
                      pay: JOBS[x.type].pay
                  }))
                : null,
        money: game.money,
        delivered: game.delivered,
        missions: game.missions,
        wanted: game.wanted,
        mode: game.player.mode,
        speed: Math.round(Math.abs(game.player.speed) * 3.6),
        wheelie: game.player.wheelie / WHEELIE_FLIP,
        task: goal.text,
        left: goal.left === null ? null : Math.ceil(goal.left),
        distance: Math.round(Math.hypot(to.x - from.x, to.z - from.z)),
        action: action(game)?.label,
        hub: atHub(game),
        courier: game.courier,
        found: game.found,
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
    const pressed = useRef({}); // one-off buttons, consumed by the next step
    const drag = useRef(null);
    const [orders, setOrders] = useState(false);
    const [save, setSave] = useState(null);
    const [phase, setPhase] = useState('menu'); // menu | playing
    const [hud, setHud] = useState(null);
    const [error, setError] = useState(false);
    const [ready, setReady] = useState(false);
    const [night, setNight] = useState(false);
    const [muted, setMuted] = useState(false);
    const [radio, setRadio] = useState(false);
    const soundRef = useRef(null);
    const mutedRef = useRef(false);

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
            soundRef.current?.close();
            soundRef.current = null;
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);

    useEffect(() => {
        const keys = held.current;
        const down = (e) => {
            if (e.code === 'Escape') setPhase('menu');
            if (PRESSES[e.code] && !e.repeat) pressed.current[PRESSES[e.code]] = true;
            if (e.code === 'KeyH' && !e.repeat && !mutedRef.current) soundRef.current?.horn();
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
            const next = { money: game.money, vehicle: old.vehicle, courier: game.courier, manual: game.manual, role: game.role };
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
        let lastGear = gameRef.current.player.gear;
        const has = (action) =>
            held.current.has(`pad:${action}`) || Object.entries(KEYS).some(([code, a]) => a === action && held.current.has(`key:${code}`));
        const loop = (now) => {
            const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
            last = now;
            const game = gameRef.current;
            const input = { gas: has('gas'), brake: has('brake'), wheelie: has('wheelie'), steer: has('left') - has('right'), ...pressed.current };
            pressed.current = {};
            step(game, input, dt);
            sceneRef.current.draw(game, dt);
            const { mode, speed, gear } = game.player;
            const moving = !game.inside && (mode === 'bike' || mode === 'car');
            // The note climbs through each gear and drops on the shift.
            const rpm = moving ? Math.min(1, Math.abs(speed) / gearLimit(game.vehicle, mode, gear).top) : 0;
            const kind = mode === 'car' ? 'car' : game.vehicle.sound >= 65 ? 'four' : 'twin';
            if (moving && gear !== lastGear && !mutedRef.current) soundRef.current?.shift(gear > lastGear);
            lastGear = gear;
            soundRef.current?.engine(!mutedRef.current && moving, kind, game.vehicle.sound, rpm, input.gas);
            const near = game.wanted ? Math.min(...game.cops.map((c) => Math.hypot(c.x - game.player.x, c.z - game.player.z))) : Infinity;
            soundRef.current?.siren(mutedRef.current || game.inside ? 0 : Math.max(0, 1 - near / 110));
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
            soundRef.current?.engine(false, 'twin', 50, 0, false);
            soundRef.current?.music(false);
            setRadio(false);
            soundRef.current?.siren(0);
            held.current.clear();
            bank();
        };
    }, [phase, bank]);

    // Applies a change made with a button while the loop may be stopped.
    const refresh = () => {
        const game = gameRef.current;
        setHud((old) => old && snapshot(game));
        sceneRef.current?.draw(game, 0.016);
    };

    const choose = (vehicle) => {
        const next = { money: gameRef.current.money, vehicle: vehicle.id, courier: gameRef.current.courier, manual: gameRef.current.manual, role: gameRef.current.role };
        setSave(next);
        storeSave(next);
        useVehicle(gameRef.current, vehicle.id);
        refresh();
    };

    const shift = () => {
        const game = gameRef.current;
        setCourier(game, !game.courier);
        const next = { money: game.money, vehicle: game.vehicle.id, courier: game.courier, manual: game.manual, role: game.role };
        setSave(next);
        storeSave(next);
        refresh();
    };

    const gearbox = () => {
        const game = gameRef.current;
        game.manual = !game.manual;
        const next = { money: game.money, vehicle: game.vehicle.id, courier: game.courier, manual: game.manual, role: game.role };
        setSave(next);
        storeSave(next);
        refresh();
    };

    const chooseRole = (role) => {
        const game = gameRef.current;
        setRole(game, role);
        const next = { money: game.money, vehicle: game.vehicle.id, courier: game.courier, manual: game.manual, role: game.role };
        setSave(next);
        storeSave(next);
        refresh();
    };
    const toggleRadio = () => {
        if (mutedRef.current) return;
        setRadio(!radio);
        soundRef.current?.music(!radio);
    };

    const toggleNight = () => {
        setNight(!night);
        sceneRef.current?.setNight(!night);
    };

    const toggleMute = () => {
        mutedRef.current = !muted;
        setMuted(!muted);
        if (!muted) {
            soundRef.current?.music(false);
            setRadio(false);
        }
    };

    return (
        <main className="fixed inset-0 overflow-hidden select-none">
            {/* Dragging across the view looks around. */}
            <canvas
                ref={canvasRef}
                className="h-full w-full touch-none"
                onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = e.clientX;
                }}
                onPointerMove={(e) => {
                    if (drag.current === null) return;
                    sceneRef.current?.look(e.clientX - drag.current);
                    drag.current = e.clientX;
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
            />

            <div className={phase === 'playing' ? 'pointer-events-none absolute inset-0' : 'hidden'}>
                <div className="absolute top-2 right-2 max-w-[55%] space-y-1 rounded-xl bg-black/55 p-3 text-sm">
                    <div className="text-xl font-bold">₪{hud?.money ?? 0}</div>
                    <div>
                        {hud?.task} · {hud?.distance} מ׳{hud?.left !== null && hud && ` · ${hud.left > 0 ? `${hud.left} שנ׳` : 'בלי בונוס'}`}
                    </div>
                    <div>
                        משלוחים: {hud?.delivered ?? 0} · משימות: {hud?.missions ?? 0} · 🪙 {hud?.found ?? 0}
                    </div>
                    {hud?.hint && <div className="text-sky-200">{hud.hint}</div>}
                    {hud?.bus && <div className="text-amber-200">{hud.bus}</div>}
                    {hud?.offers && (
                        <button type="button" onClick={(e) => { e.currentTarget.blur(); setOrders(!orders); }} className="pointer-events-auto mt-1 rounded-lg bg-orange-500 px-3 py-1 font-bold text-slate-950">
                            📋 הזמנות
                        </button>
                    )}
                    {hud?.wanted > 0 && <div className="text-lg">{'🚨'.repeat(hud.wanted)}</div>}
                </div>
                <div className="absolute top-2 left-2 flex flex-col items-start gap-2" dir="ltr">
                    <canvas ref={mapRef} width={220} height={220} className="h-28 w-28 rounded-xl border-2 border-white/50 sm:h-44 sm:w-44" />
                    <button type="button" onClick={() => setPhase('menu')} className="pointer-events-auto rounded-lg bg-black/55 px-3 py-2">
                        ⏸ תפריט
                    </button>
                    {[
                        [night ? '☀️' : '🌙', night ? 'יום' : 'לילה', toggleNight],
                        [muted ? '🔇' : '🔊', muted ? 'להפעיל קול' : 'להשתיק', toggleMute],
                        [radio ? '🎶' : '📻', 'רדיו', toggleRadio],
                        ['📯', 'צופר', () => !mutedRef.current && soundRef.current?.horn()]
                    ].map(([icon, name, press]) => (
                        <button
                            key={name}
                            type="button"
                            aria-label={name}
                            onClick={(e) => {
                                e.currentTarget.blur();
                                press();
                            }}
                            className="pointer-events-auto h-11 w-11 rounded-full bg-black/55 text-xl"
                        >
                            {icon}
                        </button>
                    ))}
                </div>
                <div className="absolute bottom-64 left-3 flex flex-col items-start gap-2 sm:inset-x-0 sm:bottom-20 sm:flex-row sm:justify-center">
                    {hud?.action && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.currentTarget.blur();
                                pressed.current.action = true;
                            }}
                            className="pointer-events-auto rounded-full border-2 border-white/70 bg-sky-600/90 px-5 py-3 font-bold"
                        >
                            {hud.action} <span className="text-xs opacity-80 pointer-coarse:hidden">(E)</span>
                        </button>
                    )}
                    {hud?.hub && (
                        <button type="button" onClick={(e) => { e.currentTarget.blur(); shift(); }} className="pointer-events-auto rounded-full bg-orange-500 px-5 py-3 font-bold text-slate-950">
                            {hud.courier ? '👋 לסיים משמרת' : '📦 להיות משלוחן'}
                        </button>
                    )}
                    {hud?.shop && (
                        <button type="button" onClick={() => setPhase('menu')} className="pointer-events-auto rounded-full bg-amber-400 px-5 py-3 font-bold text-slate-950">
                            🏪 לבחור רכב
                        </button>
                    )}
                </div>
                {hud?.kitchen && (
                    <Kitchen
                        k={hud.kitchen}
                        {...Object.fromEntries(
                            Object.entries({
                                onTap: (game) => kitchenTap(game.kitchen),
                                onChoose: (game, id) => kitchenChoose(game.kitchen, id),
                                onOven: (game) => kitchenOven(game.kitchen),
                                onNext: (game) => kitchenNext(game.kitchen),
                                onServe: serve,
                                onLeave: leaveKitchen
                            }).map(([name, run]) => [
                                name,
                                (id) => {
                                    const game = gameRef.current;
                                    if (game.kitchen) run(game, id);
                                    refresh();
                                }
                            ])
                        )}
                    />
                )}
                {hud?.packing && (
                    <div className="pointer-events-auto absolute inset-x-3 top-[18%] z-20 mx-auto max-w-sm space-y-3 rounded-2xl border-2 border-orange-400 bg-slate-900/95 p-4 text-center">
                        <div className="text-lg font-bold">📦 אורזים את ההזמנה</div>
                        <div className="flex flex-wrap justify-center gap-2 text-sm">
                            {hud.packing.need.map((item) => (
                                <span key={item} className={`rounded-lg px-2 py-1 ${hud.packing.packed.includes(item) ? 'bg-emerald-600' : 'bg-slate-700'}`}>
                                    {hud.packing.packed.includes(item) ? '✔ ' : ''}
                                    {item}
                                </span>
                            ))}
                        </div>
                        <div className="text-xs text-slate-300">לחצו על הפריטים שבהזמנה כדי להכניס אותם לארגז</div>
                        <div className="grid grid-cols-3 gap-2">
                            {hud.packing.options.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    disabled={hud.packing.packed.includes(item)}
                                    onClick={(e) => {
                                        e.currentTarget.blur();
                                        pack(gameRef.current, item);
                                        refresh();
                                    }}
                                    className="rounded-xl border border-slate-500 py-3 text-sm font-bold active:scale-95 disabled:opacity-30"
                                >
                                    <span className="block text-2xl">{item.split(' ')[0]}</span>
                                    {item.split(' ').slice(1).join(' ')}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            disabled={hud.packing.packed.length < hud.packing.need.length}
                            onClick={(e) => {
                                e.currentTarget.blur();
                                seal(gameRef.current);
                                refresh();
                            }}
                            className="w-full rounded-xl bg-orange-500 p-3 font-bold text-slate-950 disabled:opacity-40"
                        >
                            לסגור את החבילה
                        </button>
                        <button type="button" onClick={() => { cancelPack(gameRef.current); refresh(); }} className="text-sm text-slate-400 underline">
                            אחר כך
                        </button>
                    </div>
                )}
                {hud?.arrest > 0 && (
                    <div className="absolute inset-x-0 top-1/4 z-20 text-center">
                        <div className="mx-auto w-fit rounded-2xl bg-blue-900/90 px-8 py-4 text-3xl font-bold">🚓 נעצרת!</div>
                        <div className="mx-auto mt-2 w-fit rounded-lg bg-black/70 px-3 py-1">משתחררים בעוד {hud.arrest}…</div>
                    </div>
                )}
                {orders && hud?.offers && (
                    <div className="pointer-events-auto absolute inset-x-3 top-1/4 z-10 mx-auto max-w-sm space-y-2 rounded-2xl bg-slate-900/95 p-3">
                        <div className="text-center font-bold">בחרו משלוח</div>
                        {hud.offers.map((o, i) => (
                            <button
                                key={i}
                                type="button"
                                onClick={(e) => {
                                    e.currentTarget.blur();
                                    chooseOrder(gameRef.current, i);
                                    setOrders(false);
                                    refresh();
                                }}
                                className="block w-full rounded-xl border border-slate-600 p-2 text-right"
                            >
                                <span className="block font-bold">{o.name} · תשלום ×{o.pay}</span>
                                <span className="block text-sm text-slate-300">{o.text} · {o.meters} מ׳</span>
                            </button>
                        ))}
                        <button type="button" onClick={() => setOrders(false)} className="w-full rounded-xl bg-slate-700 p-2">סגירה</button>
                    </div>
                )}
                <div className="absolute inset-x-0 top-[38%] space-y-1 px-4 text-center" aria-live="polite">
                    {hud?.messages.map((m) => (
                        <div key={`${m.at}${m.text}`} className="mx-auto w-fit rounded-lg bg-black/65 px-3 py-1 font-bold">
                            {m.text}
                        </div>
                    ))}
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" dir="ltr">
                    <div className="flex flex-col items-start gap-2">
                        {hud?.manual && hud.gear && (
                            <div className="flex gap-2">
                                {[['shiftDown', '−', 'Z'], ['shiftUp', '+', 'X']].map(([name, label, key]) => (
                                    <button
                                        key={name}
                                        type="button"
                                        aria-label={name === 'shiftUp' ? 'להעלות הילוך' : 'להוריד הילוך'}
                                        onPointerDown={(e) => {
                                            e.preventDefault();
                                            pressed.current[name] = true;
                                        }}
                                        className="pointer-events-auto h-14 w-20 touch-none rounded-2xl border-2 border-sky-300 bg-black/50 font-bold active:bg-white/30"
                                    >
                                        <span className="text-xl">⚙️{label}</span>
                                        <span className="block text-[10px] pointer-coarse:hidden">{key}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    <div className="flex gap-2">
                        <Pad name="left" label="◀" hint="← / A" held={held} className="h-20 w-20" />
                        <Pad name="right" label="▶" hint="→ / D" held={held} className="h-20 w-20" />
                    </div>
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
                    {hud?.gear && (
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-black/60" dir="ltr">
                            <div className={`h-full ${hud.rpm > 0.93 ? 'bg-red-500' : 'bg-emerald-400'}`} style={{ width: `${hud.rpm * 100}%` }} />
                        </div>
                    )}
                    <div className="rounded-lg bg-black/55 px-3 text-sm">
                        {hud?.speed ?? 0} קמ״ש{hud?.gear ? ` · הילוך ${hud.gear}${hud.manual ? '' : ' (אוטומט)'}` : ''}
                    </div>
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
                                    עולם פתוח: אופנועים כבדים ומכוניות, הכול בחינם. רוצים משלוחים? הפכו למשלוחנים. יש גם מונית, מרוץ,
                                    כלב אבוד, שריפות, מרדפים, עיתונים ועוד. במסעדות מכינים פיצה, המבורגר, סושי וגלידה לפי ההזמנה. נכנסים לבניינים ברגל, גוררים את המסך כדי להסתכל מסביב. E פעולה, X/Z
                                    הילוכים, H צופר.
                                </p>
                                <div className="text-xl font-bold">₪{save?.money ?? 0}</div>
                                <button
                                    type="button"
                                    disabled={!ready}
                                    onClick={shift}
                                    aria-pressed={!!save?.courier}
                                    className={`w-full rounded-xl border-2 p-3 font-bold ${save?.courier ? 'border-orange-400 bg-orange-500/20' : 'border-slate-600'}`}
                                >
                                    📦 {save?.courier ? 'אני משלוחן (לחצו לסיום המשמרת)' : 'להיות משלוחן'}
                                </button>
                                <button type="button" disabled={!ready} onClick={gearbox} className="w-full rounded-xl border-2 border-slate-600 p-3 font-bold">
                                    ⚙️ הילוכים: {save?.manual ? 'ידני' : 'אוטומטי'} (לחצו להחלפה)
                                </button>
                                <div className="grid grid-cols-3 gap-2" role="group" aria-label="סוג השליח">
                                    {Object.entries(ROLES).map(([id, role]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            disabled={!ready}
                                            aria-pressed={(save?.role || 'all') === id}
                                            onClick={() => chooseRole(id)}
                                            className={`rounded-xl border-2 p-2 text-sm font-bold ${(save?.role || 'all') === id ? 'border-orange-400 bg-orange-500/20' : 'border-slate-600'}`}
                                        >
                                            <span className="block text-2xl">{role.icon}</span>
                                            {role.name}
                                        </button>
                                    ))}
                                </div>
                                {['bike', 'car'].map((type) => (
                                    <div key={type}>
                                        <div className="mb-1 text-right font-bold">{type === 'bike' ? '🏍️ אופנועים' : '🚗 מכוניות'} · חינם</div>
                                        <div className="grid grid-cols-4 gap-2">
                                            {VEHICLES.filter((v) => v.type === type).map((v) => (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    onClick={() => choose(v)}
                                                    disabled={!ready}
                                                    className={`rounded-xl border-2 p-2 text-sm ${save?.vehicle === v.id ? 'border-emerald-400' : 'border-slate-600'}`}
                                                >
                                                    <span className="mx-auto mb-1 block h-2 w-8 rounded" style={{ background: `#${v.color.toString(16).padStart(6, '0')}` }} />
                                                    <span className="block font-bold">{v.name}</span>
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
                                        // Browsers only start audio from a tap or click.
                                        soundRef.current ||= createSound();
                                        soundRef.current?.resume();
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
