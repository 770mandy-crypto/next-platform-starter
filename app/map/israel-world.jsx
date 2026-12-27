'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BOUNDS, blocked, move } from '../../lib/map-world';
import { PLACES } from './places';
import { STYLE } from './style';

// speed is in meters per second; Shift triples it.
const MODES = {
    map: { label: 'מפה', icon: '🗺️' },
    walk: { label: 'הליכה', icon: '🚶', speed: 6, zoom: 19, pitch: 78, avatar: '🧍', solid: true },
    drive: { label: 'נהיגה', icon: '🚗', speed: 25, zoom: 18, pitch: 72, avatar: '🚗', solid: true },
    fly: { label: 'טיסה', icon: '✈️', speed: 350, zoom: 15, pitch: 68, avatar: '✈️' }
};

const KEYS = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'back',
    ArrowDown: 'back',
    KeyA: 'left',
    KeyD: 'right',
    ArrowLeft: 'turnLeft',
    ArrowRight: 'turnRight',
    ShiftLeft: 'run',
    ShiftRight: 'run'
};

/** Walls around the player, read from the building tiles that are already loaded. */
function wallsAround(map, [lng, lat]) {
    const near = 0.003;
    const walls = [];
    for (const { geometry, properties } of map.querySourceFeatures('osm', { sourceLayer: 'building' })) {
        // Parts that start above head height (bridges, overhangs) can be walked under.
        if (properties.render_min_height > 2) continue;
        const rings = geometry.type === 'Polygon' ? [geometry.coordinates[0]] : (geometry.coordinates ?? []).map((p) => p[0]);
        if (rings.some((ring) => ring.some(([x, y]) => Math.abs(x - lng) < near && Math.abs(y - lat) < near))) walls.push(geometry);
    }
    return walls;
}

export function IsraelWorld() {
    const box = useRef(null);
    const mapRef = useRef(null);
    const pressed = useRef(new Set());
    const stick = useRef({ x: 0, y: 0 });
    const modeRef = useRef('map');
    const [mode, setMode] = useState('map');
    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');

    const changeMode = useCallback((next) => {
        const map = mapRef.current;
        if (!map) return;
        modeRef.current = next;
        setMode(next);
        pressed.current.clear();
        const free = next === 'map';
        for (const handler of ['dragPan', 'dragRotate', 'scrollZoom', 'keyboard', 'touchZoomRotate', 'doubleClickZoom', 'touchPitch']) {
            map[handler][free ? 'enable' : 'disable']();
        }
        const { zoom, pitch } = free ? { zoom: Math.min(map.getZoom(), 16), pitch: 50 } : MODES[next];
        map.easeTo({ zoom, pitch, duration: 900 });
    }, []);

    useEffect(() => {
        let map;
        let frame;
        let cancelled = false;
        const canvasListeners = [];

        (async () => {
            const { default: maplibregl } = await import('maplibre-gl');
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
                    maxZoom: 20.5,
                    maxBounds: [
                        [BOUNDS[0] - 2, BOUNDS[1] - 1.5],
                        [BOUNDS[2] + 2, BOUNDS[3] + 1.5]
                    ],
                    hash: true,
                    attributionControl: { compact: true }
                });
            } catch {
                setError('הדפדפן לא הצליח להפעיל גרפיקה תלת ממדית (WebGL).');
                return;
            }
            mapRef.current = map;
            map.on('load', () => setReady(true));
            map.on('error', (event) => {
                if (event.sourceId === 'osm' && !map.isSourceLoaded('osm')) {
                    setError('לא הצלחתי לטעון את נתוני המפה. בדקו את החיבור לאינטרנט ורעננו.');
                }
            });

            // Outside map mode, dragging looks around and the wheel moves the camera closer or farther.
            const canvas = map.getCanvas();
            let drag = null;
            const listen = (name, handler, options) => {
                canvas.addEventListener(name, handler, options);
                canvasListeners.push(() => canvas.removeEventListener(name, handler, options));
            };
            listen('pointerdown', (e) => {
                if (modeRef.current === 'map') return;
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
                canvas.setPointerCapture(e.pointerId);
            });
            listen('pointermove', (e) => {
                if (drag?.id !== e.pointerId) return;
                map.jumpTo({
                    bearing: map.getBearing() + (e.clientX - drag.x) * 0.3,
                    pitch: Math.max(20, Math.min(85, map.getPitch() - (e.clientY - drag.y) * 0.25))
                });
                drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
            });
            listen('pointerup', () => (drag = null));
            listen('pointercancel', () => (drag = null));
            listen(
                'wheel',
                (e) => {
                    if (modeRef.current === 'map') return;
                    e.preventDefault();
                    map.jumpTo({ zoom: Math.max(12, Math.min(20.5, map.getZoom() - e.deltaY * 0.002)) });
                },
                { passive: false }
            );

            let last = performance.now();
            let walls = [];
            let wallsAt = 0;
            const tick = (now) => {
                frame = requestAnimationFrame(tick);
                const dt = Math.min(0.05, (now - last) / 1000);
                last = now;
                const current = MODES[modeRef.current];
                if (!current.speed || map.isEasing()) return;

                const has = (action) => (pressed.current.has(action) ? 1 : 0);
                const forward = has('forward') - has('back') - stick.current.y;
                const right = has('right') - has('left') + stick.current.x;
                const turn = has('turnRight') - has('turnLeft');
                if (!forward && !right && !turn) return;

                const bearing = map.getBearing() + turn * 90 * dt;
                const step = current.speed * (has('run') ? 3 : 1) * dt;
                const { lng, lat } = map.getCenter();
                const from = [lng, lat];
                let to = move(from, bearing, forward * step, right * step);
                if (current.solid) {
                    if (now - wallsAt > 700) {
                        walls = wallsAround(map, from);
                        wallsAt = now;
                    }
                    // Slide along a wall instead of stopping dead.
                    if (blocked(from, to, walls)) {
                        to = [[to[0], from[1]], [from[0], to[1]]].find((option) => !blocked(from, option, walls)) ?? from;
                    }
                }
                map.jumpTo({ center: to, bearing });
            };
            frame = requestAnimationFrame(tick);
        })();

        const onKey = (down) => (e) => {
            const action = KEYS[e.code];
            if (!action || modeRef.current === 'map') return;
            e.preventDefault();
            pressed.current[down ? 'add' : 'delete'](action);
        };
        const keyDown = onKey(true);
        const keyUp = onKey(false);
        const release = () => pressed.current.clear();
        window.addEventListener('keydown', keyDown);
        window.addEventListener('keyup', keyUp);
        window.addEventListener('blur', release);

        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
            window.removeEventListener('keydown', keyDown);
            window.removeEventListener('keyup', keyUp);
            window.removeEventListener('blur', release);
            canvasListeners.forEach((remove) => remove());
            map?.remove();
            mapRef.current = null;
        };
    }, []);

    const jump = (event) => {
        const place = PLACES[event.target.value];
        event.target.blur();
        if (!place || !mapRef.current) return;
        const [, lng, lat, bearing] = place;
        const { zoom, pitch } = MODES[modeRef.current].zoom ? MODES[modeRef.current] : { zoom: 16.5, pitch: 60 };
        mapRef.current.jumpTo({ center: [lng, lat], bearing, zoom, pitch });
    };

    const moveStick = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const clamp = (v) => Math.max(-1, Math.min(1, v));
        stick.current = {
            x: clamp((e.clientX - rect.left - rect.width / 2) / (rect.width / 2)),
            y: clamp((e.clientY - rect.top - rect.height / 2) / (rect.height / 2))
        };
    };
    const stopStick = () => (stick.current = { x: 0, y: 0 });

    return (
        <main className="relative h-full w-full">
            {/* MapLibre sets position: relative on its container, so the size lives on a wrapper. */}
            <div className="absolute inset-0">
                <div ref={box} dir="ltr" className="h-full w-full touch-none" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3">
                <div className="pointer-events-auto flex gap-1 rounded-2xl bg-slate-900/85 p-1 shadow-lg">
                    {Object.entries(MODES).map(([id, { label, icon }]) => (
                        <button
                            key={id}
                            type="button"
                            disabled={!ready}
                            onClick={(e) => {
                                e.currentTarget.blur();
                                changeMode(id);
                            }}
                            aria-pressed={mode === id}
                            className={`rounded-xl px-3 py-2 text-sm font-bold disabled:opacity-50 ${mode === id ? 'bg-amber-400 text-slate-900' : 'hover:bg-white/10'}`}
                        >
                            {icon} {label}
                        </button>
                    ))}
                </div>
                <select
                    onChange={jump}
                    defaultValue=""
                    disabled={!ready}
                    aria-label="קפיצה למקום"
                    className="pointer-events-auto rounded-2xl bg-slate-900/85 px-3 py-3 text-sm font-bold shadow-lg"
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
                <>
                    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-3/4 text-5xl drop-shadow-[0_4px_4px_rgba(0,0,0,0.7)]">
                        {MODES[mode].avatar}
                    </div>
                    <div
                        onPointerDown={(e) => {
                            e.currentTarget.setPointerCapture(e.pointerId);
                            moveStick(e);
                        }}
                        onPointerMove={(e) => e.buttons && moveStick(e)}
                        onPointerUp={stopStick}
                        onPointerCancel={stopStick}
                        className="absolute bottom-10 left-6 flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 border-white/60 bg-slate-900/50 text-3xl"
                    >
                        🕹️
                    </div>
                </>
            )}

            <p className="pointer-events-none absolute bottom-10 right-3 max-w-[55%] rounded-xl bg-slate-900/80 px-3 py-2 text-xs leading-5">
                {mode === 'map'
                    ? 'גוררים כדי לזוז, גלגלת לזום, כפתור ימני לסיבוב. לוחצים על "הליכה" כדי להיכנס לעולם.'
                    : 'W A S D לתנועה, חצים לפנייה, Shift לריצה, גרירה להסתכל, גלגלת לגובה. בטלפון: הג׳ויסטיק.'}
            </p>

            {(error || !ready) && (
                <div role="status" className="pointer-events-none absolute inset-x-0 top-24 mx-auto w-fit rounded-xl bg-slate-900/90 px-4 py-2 text-sm">
                    {error || 'טוען את הארץ...'}
                </div>
            )}
        </main>
    );
}
