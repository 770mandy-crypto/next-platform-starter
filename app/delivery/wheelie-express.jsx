'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BIKES, newGame, step, WHEELIE_FLIP } from 'lib/delivery/engine';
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
    const fresh = { money: 0, bike: 'scooter', owned: ['scooter'] };
    try {
        return { ...fresh, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') };
    } catch {
        return fresh;
    }
}
function storeSave(save) {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {}
}

function snapshot(game) {
    const o = game.order;
    const target = o.carrying ? o.drop : o.pickup;
    return {
        money: game.money,
        delivered: game.delivered,
        wanted: game.wanted,
        speed: Math.round(Math.abs(game.player.speed) * 3.6),
        wheelie: game.player.wheelie / WHEELIE_FLIP,
        task: o.carrying ? `מסרו ${o.food} ללקוח` : `אספו ${o.food}`,
        left: o.carrying ? Math.ceil(o.limit - o.time) : null,
        distance: Math.round(Math.hypot(target.x - game.player.x, target.z - game.player.z)),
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
            step(game, { gas: has('gas'), brake: has('brake'), wheelie: has('wheelie'), steer: has('left') - has('right') }, dt);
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

    const choose = (bike) => {
        const owned = save.owned.includes(bike.id);
        if (!owned && save.money < bike.price) return;
        const next = {
            money: save.money - (owned ? 0 : bike.price),
            bike: bike.id,
            owned: owned ? save.owned : [...save.owned, bike.id]
        };
        setSave(next);
        storeSave(next);
        gameRef.current.bike = bike;
        gameRef.current.money = next.money;
    };

    return (
        <main className="fixed inset-0 overflow-hidden select-none">
            <canvas ref={canvasRef} className="h-full w-full touch-none" />

            <div className={phase === 'playing' ? 'pointer-events-none absolute inset-0' : 'hidden'}>
                <div className="absolute top-2 right-2 max-w-[55%] space-y-1 rounded-xl bg-black/55 p-3 text-sm">
                    <div className="text-xl font-bold">₪{hud?.money ?? 0}</div>
                    <div>
                        {hud?.task} · {hud?.distance} מ׳{hud?.left !== null && hud && ` · ${hud.left > 0 ? `${hud.left} שנ׳ לבונוס` : 'בלי בונוס'}`}
                    </div>
                    <div>משלוחים: {hud?.delivered ?? 0}</div>
                    {hud?.wanted > 0 && <div className="text-lg">{'🚨'.repeat(hud.wanted)}</div>}
                </div>
                <div className="absolute top-2 left-2 flex flex-col items-start gap-2" dir="ltr">
                    <canvas ref={mapRef} width={220} height={220} className="h-28 w-28 rounded-xl border-2 border-white/50 sm:h-44 sm:w-44" />
                    <button type="button" onClick={() => setPhase('menu')} className="pointer-events-auto rounded-lg bg-black/55 px-3 py-2">
                        ⏸ תפריט
                    </button>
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
                            <Pad name="wheelie" label="🤸" hint="רווח" held={held} className="h-20 w-20 border-amber-300" />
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
                                    אספו בעיגול הירוק, מסרו באדום. ווילי מוסיף טיפ, אבל לא ליד שוטרים, ולא גבוה מדי. כדי לברוח מהמשטרה
                                    התרחקו ממנה כמה שניות.
                                </p>
                                <div className="text-xl font-bold">₪{save?.money ?? 0}</div>
                                <div className="grid grid-cols-3 gap-2">
                                    {BIKES.map((bike) => (
                                        <button
                                            key={bike.id}
                                            type="button"
                                            onClick={() => choose(bike)}
                                            disabled={!save || (!save.owned.includes(bike.id) && save.money < bike.price)}
                                            className={`rounded-xl border-2 p-2 disabled:opacity-40 ${save?.bike === bike.id ? 'border-emerald-400' : 'border-slate-600'}`}
                                        >
                                            <div className="font-bold">{bike.name}</div>
                                            <div className="text-xs">{save?.owned.includes(bike.id) ? 'שלך' : `₪${bike.price}`}</div>
                                        </button>
                                    ))}
                                </div>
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
