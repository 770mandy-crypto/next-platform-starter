'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const W = 480;
const H = 640;
const PADDLE_W = 96;
const PADDLE_H = 14;
const PADDLE_Y = H - 48;
const START_LIVES = 3;
const BEST_KEY = 'catch-stars-best';

// The best score lives in this browser only. Storage can be unavailable
// (private mode, blocked site data); the game still runs without it.
function readBest() {
    try {
        return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}
function writeBest(value) {
    try {
        localStorage.setItem(BEST_KEY, String(value));
    } catch {}
}

function newGame(best = 0) {
    return {
        status: 'ready', // ready | playing | paused | over
        x: (W - PADDLE_W) / 2,
        items: [],
        score: 0,
        lives: START_LIVES,
        spawnIn: 0,
        best,
    };
}

function spawn(score) {
    const bombChance = Math.min(0.2 + score * 0.005, 0.45);
    const isBomb = Math.random() < bombChance;
    return {
        kind: isBomb ? 'bomb' : 'star',
        x: 24 + Math.random() * (W - 48),
        y: -24,
        vy: 0.9 + Math.min(score, 40) * 0.03 + Math.random() * 0.4,
        r: isBomb ? 16 : 13,
        spin: Math.random() * Math.PI,
    };
}

function update(g, dt, keys, pointerX) {
    const k = dt / 16.67; // frame-rate independent step

    // Paddle: keyboard, or follow the pointer/finger when it is on the canvas.
    const dir =
        (keys.has('arrowleft') || keys.has('a') ? -1 : 0) +
        (keys.has('arrowright') || keys.has('d') ? 1 : 0);
    if (dir) g.x += dir * 9 * k;
    if (pointerX !== null) g.x = pointerX - PADDLE_W / 2;
    g.x = Math.min(Math.max(g.x, 0), W - PADDLE_W);

    // Spawn: faster as the score grows.
    g.spawnIn -= dt;
    if (g.spawnIn <= 0) {
        g.items.push(spawn(g.score));
        g.spawnIn = Math.max(380, 950 - g.score * 22) * (0.75 + Math.random() * 0.5);
    }

    const kept = [];
    for (const it of g.items) {
        it.y += it.vy * k * 2.2;
        it.spin += 0.04 * k;

        const caught =
            it.y + it.r >= PADDLE_Y &&
            it.y - it.r <= PADDLE_Y + PADDLE_H &&
            it.x >= g.x - it.r &&
            it.x <= g.x + PADDLE_W + it.r;

        if (caught) {
            if (it.kind === 'star') g.score += 1;
            else g.lives -= 1;
            continue;
        }
        if (it.y - it.r > H) {
            // A missed star costs a life; a bomb that falls past is harmless.
            if (it.kind === 'star') g.lives -= 1;
            continue;
        }
        kept.push(it);
    }
    g.items = kept;

    if (g.lives <= 0) {
        g.lives = 0;
        g.status = 'over';
        if (g.score > g.best) {
            g.best = g.score;
            writeBest(g.best);
        }
    }
}

function starPath(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
}

function draw(ctx, g) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Paddle with a neon glow.
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(g.x, PADDLE_Y, PADDLE_W, PADDLE_H, 7);
    ctx.fill();
    ctx.restore();

    for (const it of g.items) {
        if (it.kind === 'star') {
            ctx.save();
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#fde047';
            starPath(ctx, it.x, it.y, it.r, it.spin);
            ctx.fill();
            ctx.restore();
        } else {
            ctx.save();
            ctx.fillStyle = '#1f2937';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Fuse and spark.
            ctx.strokeStyle = '#e5e7eb';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(it.x, it.y - it.r);
            ctx.lineTo(it.x + 6, it.y - it.r - 8);
            ctx.stroke();
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(it.x + 6, it.y - it.r - 9, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }
}

export function CatchStars() {
    const canvasRef = useRef(null);
    const gRef = useRef(newGame());
    const keysRef = useRef(new Set());
    const pointerRef = useRef(null); // paddle center in game coordinates, or null
    const [ui, setUi] = useState({ status: 'ready', score: 0, lives: START_LIVES, best: 0 });

    const start = useCallback(() => {
        const best = gRef.current.best;
        gRef.current = { ...newGame(best), status: 'playing' };
        setUi({ status: 'playing', score: 0, lives: START_LIVES, best });
    }, []);

    const togglePause = useCallback(() => {
        const g = gRef.current;
        if (g.status === 'playing') g.status = 'paused';
        else if (g.status === 'paused') g.status = 'playing';
        else return;
        setUi((u) => ({ ...u, status: g.status }));
    }, []);

    // Load the saved best score once the page is in the browser.
    useEffect(() => {
        const best = readBest();
        gRef.current.best = best;
        setUi((u) => ({ ...u, best }));
    }, []);

    // Keyboard: arrows/A/D move, Space or Enter starts/restarts, P or Escape pauses.
    useEffect(() => {
        const keys = keysRef.current;
        const down = (e) => {
            const key = e.key === ' ' ? 'space' : e.key.toLowerCase();
            if (['arrowleft', 'arrowright', 'space'].includes(key)) e.preventDefault();
            keys.add(key);
            if (key === 'space' || key === 'enter') {
                const s = gRef.current.status;
                if (s === 'ready' || s === 'over') start();
            }
            if (key === 'p' || key === 'escape') togglePause();
        };
        const up = (e) => keys.delete(e.key === ' ' ? 'space' : e.key.toLowerCase());
        const clear = () => keys.clear();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', clear);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', clear);
        };
    }, [start, togglePause]);

    // Game loop. Only React state is updated when the HUD values change.
    useEffect(() => {
        const ctx = canvasRef.current.getContext('2d');
        let raf;
        let last = performance.now();
        let shown = { status: '', score: -1, lives: -1, best: -1 };

        const frame = (now) => {
            const dt = Math.min(50, now - last);
            last = now;
            const g = gRef.current;
            if (g.status === 'playing') update(g, dt, keysRef.current, pointerRef.current);
            draw(ctx, g);

            if (g.status !== shown.status || g.score !== shown.score || g.lives !== shown.lives || g.best !== shown.best) {
                shown = { status: g.status, score: g.score, lives: g.lives, best: g.best };
                setUi({ ...shown });
            }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, []);

    const toGameX = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        return ((e.clientX - rect.left) * W) / rect.width;
    };

    const onPointerMove = (e) => {
        pointerRef.current = toGameX(e);
    };
    const onPointerDown = (e) => {
        pointerRef.current = toGameX(e);
        if (gRef.current.status === 'ready' || gRef.current.status === 'over') start();
    };
    const onPointerLeave = () => {
        pointerRef.current = null;
    };

    const { status, score, lives, best } = ui;
    const hearts = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, START_LIVES - lives));

    return (
        <div className="flex w-full flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between rounded-xl bg-slate-900/70 px-4 py-2 text-lg font-semibold">
                <span>ניקוד: {score}</span>
                <span className="text-rose-400" aria-label={`חיים: ${lives}`}>{hearts}</span>
                <span className="text-amber-300">שיא: {best}</span>
            </div>

            <div className="relative w-full">
                <canvas
                    ref={canvasRef}
                    width={W}
                    height={H}
                    onPointerMove={onPointerMove}
                    onPointerDown={onPointerDown}
                    onPointerLeave={onPointerLeave}
                    className="block h-auto w-full touch-none select-none rounded-2xl border border-slate-800"
                    aria-label="אזור המשחק: הזיזי את הסל עם המקשים, העכבר או המגע"
                />

                {status !== 'playing' && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/70 p-6 text-center">
                        <div className="flex flex-col items-center gap-3">
                            {status === 'ready' && (
                                <>
                                    <h2 className="text-2xl font-bold">מוכנים?</h2>
                                    <p className="text-slate-300">תופסי כוכבים, הימנעי מפצצות ואל תפספסי כוכבים.</p>
                                    <p className="text-sm text-slate-400">חצים / A-D או עכבר / מגע להזזה. רווח להתחלה, P להפסקה.</p>
                                </>
                            )}
                            {status === 'paused' && <h2 className="text-2xl font-bold">הפסקה</h2>}
                            {status === 'over' && (
                                <>
                                    <h2 className="text-2xl font-bold">נגמר המשחק</h2>
                                    <p className="text-slate-300">ניקוד: {score}</p>
                                    {score > 0 && score >= best && <p className="text-amber-300">שיא חדש!</p>}
                                </>
                            )}
                            <button
                                type="button"
                                onClick={status === 'paused' ? togglePause : start}
                                className="rounded-xl bg-cyan-400 px-6 py-2 font-bold text-slate-950 hover:bg-cyan-300"
                            >
                                {status === 'paused' ? 'המשיכי' : status === 'over' ? 'שחקי שוב' : 'התחילי'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
