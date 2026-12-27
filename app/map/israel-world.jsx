'use client';

import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { VEHICLES } from '../../lib/map-drive';
import { BOUNDS } from '../../lib/map-world';
import { PLACES } from './places';
import { STYLE } from './style';

const MODES = {
    map: { label: 'מפה', icon: '🗺️' },
    walk: { label: 'הליכה', icon: '🚶' },
    drive: { label: 'נהיגה', icon: '🚗' },
    fly: { label: 'טיסה', icon: '✈️' }
};

const KEYS = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    KeyD: 'right',
    ArrowLeft: 'turnLeft',
    ArrowRight: 'turnRight',
    ShiftLeft: 'run',
    ShiftRight: 'run',
    Space: 'handbrake'
};

const HELP = {
    map: 'גוררים כדי לזוז, גלגלת לזום, כפתור ימני לסיבוב. בוחרים הליכה, נהיגה או טיסה כדי להיכנס לעולם.',
    walk: 'W A S D להליכה, Shift לריצה, חצים או גרירה להסתכל, גלגלת לזום.',
    drive: 'W גז, S ברקס ורוורס, A D היגוי, רווח בלם יד, E/Q הילוך למעלה/למטה, M אוטומט/ידני, H צופר, C מצלמה, N לילה.',
    fly: 'A D פנייה, W להאיץ, S להאט, Shift טורבו.'
};

const panel = 'rounded-2xl bg-slate-900/85 shadow-lg';

export function IsraelWorld() {
    const box = useRef(null);
    const game = useRef(null);
    const modeRef = useRef('map');
    const [mode, setMode] = useState('map');
    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');
    const [vehicle, setVehicle] = useState('sedan');
    const [color, setColor] = useState('#dc2626');
    const [character, setCharacter] = useState(0);
    const [choices, setChoices] = useState({ colors: [], characters: [] });
    const [muted, setMuted] = useState(false);
    const [night, setNight] = useState(false);
    const [hud, setHud] = useState({ speed: 0, gear: 1, rpm: 0, automatic: true, offroad: false });

    useEffect(() => {
        let map;
        let cancelled = false;
        let cleanup = () => {};

        (async () => {
            // The map and 3D libraries need a browser, so they load after the page does.
            const [{ default: maplibregl }, { createGame, COLORS, CHARACTERS }] = await Promise.all([
                import('maplibre-gl'),
                import('./game')
            ]);
            if (cancelled) return;
            // Needed once per page load, so that Hebrew names read right to left.
            if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
                maplibregl.setRTLTextPlugin('/vendor/mapbox-gl-rtl-text.min.js', false);
            }
            try {
                map = new maplibregl.Map({
                    container: box.current,
                    style: STYLE,
                    center: [35.2343, 31.7767],
                    zoom: 16,
                    pitch: 60,
                    bearing: 60,
                    maxPitch: 85,
                    maxZoom: 21.5,
                    maxBounds: [
                        [BOUNDS[0] - 2, BOUNDS[1] - 1.5],
                        [BOUNDS[2] + 2, BOUNDS[3] + 1.5]
                    ],
                    hash: true,
                    canvasContextAttributes: { antialias: true },
                    attributionControl: { compact: true }
                });
            } catch {
                setError('הדפדפן לא הצליח להפעיל גרפיקה תלת ממדית (WebGL).');
                return;
            }
            map.on('error', (event) => {
                if (event.sourceId === 'osm' && !map.isSourceLoaded('osm')) {
                    setError('לא הצלחתי לטעון את נתוני המפה. בדקו את החיבור לאינטרנט ורעננו.');
                }
            });
            map.on('load', () => {
                game.current = createGame(map, { onHud: setHud });
                setChoices({ colors: COLORS, characters: CHARACTERS });
                setReady(true);
            });

            // While playing, dragging looks around and the wheel moves the camera.
            const canvas = map.getCanvas();
            let drag = null;
            const playing = () => modeRef.current !== 'map';
            const down = (e) => {
                if (!playing()) return;
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
                canvas.setPointerCapture(e.pointerId);
            };
            const drift = (e) => {
                if (drag?.id !== e.pointerId) return;
                game.current?.look(e.clientX - drag.x, e.clientY - drag.y);
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
            };
            const up = () => (drag = null);
            const wheel = (e) => {
                if (!playing()) return;
                e.preventDefault();
                game.current?.zoom(-e.deltaY * 0.002);
            };
            canvas.addEventListener('pointerdown', down);
            canvas.addEventListener('pointermove', drift);
            canvas.addEventListener('pointerup', up);
            canvas.addEventListener('pointercancel', up);
            canvas.addEventListener('wheel', wheel, { passive: false });
        })();

        const onKey = (pressed) => (e) => {
            if (modeRef.current === 'map' || !game.current || e.ctrlKey || e.metaKey) return;
            const key = KEYS[e.code];
            if (key) {
                e.preventDefault();
                game.current.press(key, pressed);
            } else if (pressed && !e.repeat) {
                if (e.code === 'KeyE') game.current.shift(1);
                if (e.code === 'KeyQ') game.current.shift(-1);
                if (e.code === 'KeyM') game.current.toggleAutomatic();
                if (e.code === 'KeyH') game.current.horn();
                if (e.code === 'KeyC') game.current.nextCamera();
                if (e.code === 'KeyN') setNight(game.current.toggleNight());
            }
        };
        const keyDown = onKey(true);
        const keyUp = onKey(false);
        const releaseAll = () => game.current?.releaseAll();
        window.addEventListener('keydown', keyDown);
        window.addEventListener('keyup', keyUp);
        window.addEventListener('blur', releaseAll);
        cleanup = () => {
            window.removeEventListener('keydown', keyDown);
            window.removeEventListener('keyup', keyUp);
            window.removeEventListener('blur', releaseAll);
        };

        return () => {
            cancelled = true;
            cleanup();
            game.current?.destroy();
            game.current = null;
            map?.remove();
        };
    }, []);

    const changeMode = (next) => {
        modeRef.current = next;
        setMode(next);
        game.current?.setMode(next);
    };

    // Buttons give the keyboard back to the game, so Space never "clicks" them again.
    const tap = (action) => (e) => {
        e.currentTarget.blur();
        action();
    };

    const hold = (key) => ({
        onPointerDown: (e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            game.current?.press(key, true);
        },
        onPointerUp: () => game.current?.press(key, false),
        onPointerCancel: () => game.current?.press(key, false),
        onContextMenu: (e) => e.preventDefault()
    });

    const moveStick = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const clamp = (v) => Math.max(-1, Math.min(1, v));
        game.current?.stick(
            clamp((e.clientX - rect.left - rect.width / 2) / (rect.width / 2)),
            clamp((e.clientY - rect.top - rect.height / 2) / (rect.height / 2))
        );
    };

    const pedal = 'flex h-16 w-16 touch-none select-none items-center justify-center rounded-full border-2 border-white/60 text-sm font-bold';

    return (
        <main className="relative h-full w-full">
            {/* MapLibre sets position: relative on its container, so the size lives on a wrapper. */}
            <div className="absolute inset-0">
                <div ref={box} dir="ltr" className="h-full w-full touch-none" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-start gap-2 p-3">
                <div className="flex flex-wrap gap-2">
                    <div className={`pointer-events-auto flex gap-1 p-1 ${panel}`}>
                        {Object.entries(MODES).map(([id, { label, icon }]) => (
                            <button
                                key={id}
                                type="button"
                                disabled={!ready}
                                onClick={tap(() => changeMode(id))}
                                aria-pressed={mode === id}
                                className={`rounded-xl px-3 py-2 text-sm font-bold disabled:opacity-50 ${mode === id ? 'bg-amber-400 text-slate-900' : 'hover:bg-white/10'}`}
                            >
                                {icon} {label}
                            </button>
                        ))}
                    </div>
                    <select
                        onChange={(e) => {
                            game.current?.jump(PLACES[e.target.value]);
                            e.target.blur();
                            e.target.value = '';
                        }}
                        defaultValue=""
                        disabled={!ready}
                        aria-label="קפיצה למקום"
                        className={`pointer-events-auto px-3 py-3 text-sm font-bold ${panel}`}
                    >
                        <option value="" disabled>
                            📍 לאן קופצים?
                        </option>
                        {PLACES.map(([name], i) => (
                            <option key={name} value={i}>
                                {name}
                            </option>
                        ))}
                    </select>
                </div>

                {mode !== 'map' && (
                    <div className={`pointer-events-auto flex max-w-full flex-wrap items-center gap-2 p-2 text-sm ${panel}`}>
                        {mode === 'drive' &&
                            Object.entries(VEHICLES).map(([id, { label, icon }]) => (
                                <button
                                    key={id}
                                    type="button"
                                    aria-pressed={vehicle === id}
                                    onClick={tap(() => {
                                        setVehicle(id);
                                        game.current?.setVehicle(id);
                                    })}
                                    className={`rounded-xl px-2 py-1 font-bold ${vehicle === id ? 'bg-amber-400 text-slate-900' : 'hover:bg-white/10'}`}
                                >
                                    {icon} {label}
                                </button>
                            ))}
                        {(mode === 'walk' || (mode === 'drive' && vehicle === 'bike')) &&
                            choices.characters.map(({ label, shirt }, i) => (
                                <button
                                    key={label}
                                    type="button"
                                    aria-pressed={character === i}
                                    onClick={tap(() => {
                                        setCharacter(i);
                                        game.current?.setCharacter(i);
                                    })}
                                    style={{ borderColor: shirt }}
                                    className={`rounded-xl border-2 px-2 py-1 font-bold ${character === i ? 'bg-white text-slate-900' : ''}`}
                                >
                                    {label}
                                </button>
                            ))}
                        {mode !== 'walk' &&
                            choices.colors.map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-label={`צבע ${value}`}
                                    aria-pressed={color === value}
                                    onClick={tap(() => {
                                        setColor(value);
                                        game.current?.setColor(value);
                                    })}
                                    style={{ background: value }}
                                    className={`h-7 w-7 rounded-full border-2 ${color === value ? 'border-amber-400' : 'border-white/40'}`}
                                />
                            ))}
                        <button type="button" onClick={tap(() => game.current?.nextCamera())} className="rounded-xl bg-white/15 px-2 py-1">
                            🎥 מצלמה
                        </button>
                        <button type="button" onClick={tap(() => setNight(game.current?.toggleNight() ?? false))} className="rounded-xl bg-white/15 px-2 py-1">
                            {night ? '☀️ יום' : '🌙 לילה'}
                        </button>
                        {mode !== 'fly' && (
                            <button type="button" onClick={tap(() => game.current?.startDelivery())} className="rounded-xl bg-white/15 px-2 py-1">
                                📦 משלוח
                            </button>
                        )}
                        <button type="button" aria-label="קול" onClick={tap(() => setMuted(game.current?.toggleSound() ?? false))}>
                            {muted ? '🔇' : '🔊'}
                        </button>
                    </div>
                )}
            </div>

            {mode !== 'map' && (
                <div
                    onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        moveStick(e);
                    }}
                    onPointerMove={(e) => e.buttons && moveStick(e)}
                    onPointerUp={() => game.current?.stick(0, 0)}
                    onPointerCancel={() => game.current?.stick(0, 0)}
                    className="absolute bottom-24 left-4 flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 border-white/60 bg-slate-900/50 text-3xl"
                >
                    🕹️
                </div>
            )}

            {mode !== 'map' && mode !== 'fly' && (
                <div role="status" className={`pointer-events-none absolute right-3 top-40 px-3 py-2 text-sm font-bold sm:top-28 ${panel}`}>
                    <div>🪙 {hud.shekels ?? 0} ₪</div>
                    {hud.target && (
                        <div className="flex items-center gap-2 text-amber-300">
                            <span className="inline-block text-2xl" style={{ transform: `rotate(${hud.target.turn}deg)` }}>
                                ⬆
                            </span>
                            {hud.target.meters} מ׳ למשלוח
                        </div>
                    )}
                </div>
            )}

            {mode === 'drive' && (
                <div dir="ltr" className={`absolute bottom-24 right-3 w-52 p-3 text-center ${panel}`}>
                    <div className="flex items-end justify-between">
                        <div>
                            <span className="text-5xl font-black tabular-nums">{hud.speed}</span>
                            <span className="ms-1 text-xs">קמ״ש</span>
                        </div>
                        <div className="text-4xl font-black text-amber-400">{hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : hud.gear}</div>
                    </div>
                    <div className="my-2 h-3 overflow-hidden rounded-full bg-white/15">
                        <div className={`h-full ${hud.rpm > 0.85 ? 'bg-red-500' : 'bg-emerald-400'}`} style={{ width: `${hud.rpm * 100}%` }} />
                    </div>
                    <div className="flex justify-between gap-1 text-sm font-bold">
                        <button type="button" onClick={tap(() => game.current?.shift(-1))} className="rounded-lg bg-white/15 px-3 py-1">
                            − Q
                        </button>
                        <button type="button" onClick={tap(() => game.current?.toggleAutomatic())} className="rounded-lg bg-white/15 px-2 py-1">
                            {hud.automatic ? 'אוטומט' : 'ידני'}
                        </button>
                        <button type="button" onClick={tap(() => game.current?.shift(1))} className="rounded-lg bg-white/15 px-3 py-1">
                            E +
                        </button>
                    </div>
                    <div className="mt-2 flex justify-between gap-1">
                        <button type="button" {...hold('down')} className={`${pedal} bg-red-600/80`}>
                            ברקס
                        </button>
                        <button type="button" aria-label="צופר" onClick={tap(() => game.current?.horn())} className="text-2xl">
                            📢
                        </button>
                        <button type="button" {...hold('up')} className={`${pedal} bg-emerald-600/80`}>
                            גז
                        </button>
                    </div>
                    {hud.offroad && <div className="mt-1 text-xs text-amber-300">ירדתם מהכביש</div>}
                </div>
            )}

            <p className="pointer-events-none absolute bottom-10 left-3 hidden max-w-[70%] rounded-xl sm:block bg-slate-900/80 px-3 py-2 text-xs leading-5">
                {HELP[mode]}
            </p>

            {(error || !ready) && (
                <div role="status" className="pointer-events-none absolute inset-x-0 top-24 mx-auto w-fit rounded-xl bg-slate-900/90 px-4 py-2 text-sm">
                    {error || 'טוען את הארץ...'}
                </div>
            )}
        </main>
    );
}
