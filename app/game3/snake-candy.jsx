'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const COLS = 20;
const ROWS = 20;
const CELL = 24;
const W = COLS * CELL;
const H = ROWS * CELL;
const CANDY_COUNT = 5;
const START_LENGTH = 4;
const MIN_LENGTH = 3;
const BEST_KEY = 'snake-candy-best';

const COLORS = [
    { name: 'אדום', fill: '#ef4444' },
    { name: 'כחול', fill: '#3b82f6' },
    { name: 'ירוק', fill: '#22c55e' },
    { name: 'צהוב', fill: '#facc15' },
];
const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
};
const KEY_DIR = {
    arrowup: 'up', w: 'up',
    arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left',
    arrowright: 'right', d: 'right',
};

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

function randomColor() {
    return Math.floor(Math.random() * COLORS.length);
}

function isOccupied(g, x, y) {
    return g.snake.some((s) => s.x === x && s.y === y) || g.candies.some((c) => c.x === x && c.y === y);
}

function refillCandies(g) {
    let attempts = 0;
    while (g.candies.length < CANDY_COUNT && attempts < 1000) {
        attempts++;
        const x = Math.floor(Math.random() * COLS);
        const y = Math.floor(Math.random() * ROWS);
        if (isOccupied(g, x, y)) continue;
        // Half the candies match the color that is needed next, so the goal stays reachable.
        const color = Math.random() < 0.5 ? g.queue[0] : randomColor();
        g.candies.push({ x, y, color });
    }
}

function newGame(best = 0) {
    const cx = Math.floor(COLS / 2);
    const cy = Math.floor(ROWS / 2);
    const g = {
        status: 'ready', // ready | playing | paused | over
        snake: Array.from({ length: START_LENGTH }, (_, i) => ({ x: cx - i, y: cy })),
        dir: DIRS.right,
        nextDir: DIRS.right,
        queue: [randomColor(), randomColor(), randomColor()], // colors to eat, in order
        candies: [],
        score: 0,
        acc: 0,
        best,
    };
    refillCandies(g);
    return g;
}

function endGame(g) {
    g.status = 'over';
    if (g.score > g.best) {
        g.best = g.score;
        writeBest(g.best);
    }
}

function stepInterval(g) {
    return Math.max(70, 150 - g.score * 3);
}

function step(g) {
    g.dir = g.nextDir;
    const head = g.snake[0];
    const nx = head.x + g.dir.x;
    const ny = head.y + g.dir.y;

    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || g.snake.some((s) => s.x === nx && s.y === ny)) {
        endGame(g);
        return;
    }

    const snake = [{ x: nx, y: ny }, ...g.snake];
    const ci = g.candies.findIndex((c) => c.x === nx && c.y === ny);

    if (ci === -1) {
        snake.pop(); // plain move: same length
    } else {
        const candy = g.candies[ci];
        g.candies.splice(ci, 1);
        if (candy.color === g.queue[0]) {
            // Right candy in the right order: grow by one and move on to the next color.
            g.score += 1;
            g.queue.shift();
            g.queue.push(randomColor());
        } else {
            // Wrong candy: shrink by one.
            snake.pop();
            snake.pop();
        }
    }

    g.snake = snake;
    if (g.snake.length < MIN_LENGTH) {
        endGame(g);
        return;
    }
    refillCandies(g);
}

function draw(ctx, g) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let i = 1; i < COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL, 0);
        ctx.lineTo(i * CELL, H);
        ctx.stroke();
    }
    for (let j = 1; j < ROWS; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * CELL);
        ctx.lineTo(W, j * CELL);
        ctx.stroke();
    }

    for (const c of g.candies) {
        const cx = c.x * CELL + CELL / 2;
        const cy = c.y * CELL + CELL / 2;
        ctx.save();
        ctx.shadowColor = COLORS[c.color].fill;
        ctx.shadowBlur = 12;
        ctx.fillStyle = COLORS[c.color].fill;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Body from tail to head, so the head is drawn on top.
    for (let i = g.snake.length - 1; i >= 0; i--) {
        const s = g.snake[i];
        ctx.fillStyle = i === 0 ? '#67e8f9' : '#0891b2';
        ctx.beginPath();
        ctx.roundRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4, 6);
        ctx.fill();
    }
}

export function SnakeCandy() {
    const canvasRef = useRef(null);
    const gRef = useRef(newGame());
    const pointerStart = useRef(null);
    const [ui, setUi] = useState({ status: 'ready', score: 0, best: 0, queue: [] });

    const setDirection = useCallback((name) => {
        const g = gRef.current;
        const d = DIRS[name];
        if (!d || g.status !== 'playing') return;
        // Ignore a turn straight back into the body, compared with the direction the snake is moving now.
        if (d.x === -g.dir.x && d.y === -g.dir.y) return;
        g.nextDir = d;
    }, []);

    const start = useCallback(() => {
        const best = gRef.current.best;
        const g = newGame(best);
        g.status = 'playing';
        gRef.current = g;
        setUi({ status: 'playing', score: 0, best, queue: [...g.queue] });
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

    // Keyboard: arrows/WASD turn, Space or Enter starts/restarts, P or Escape pauses.
    useEffect(() => {
        const down = (e) => {
            const key = e.key === ' ' ? 'space' : e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space'].includes(key)) e.preventDefault();
            if (KEY_DIR[key]) setDirection(KEY_DIR[key]);
            if (key === 'space' || key === 'enter') {
                const s = gRef.current.status;
                if (s === 'ready' || s === 'over') start();
            }
            if (key === 'p' || key === 'escape') togglePause();
        };
        window.addEventListener('keydown', down);
        return () => window.removeEventListener('keydown', down);
    }, [setDirection, start, togglePause]);

    // Game loop: the snake moves on a timer, the canvas redraws every frame.
    useEffect(() => {
        const ctx = canvasRef.current.getContext('2d');
        let raf;
        let last = performance.now();
        let shownKey = '';

        const frame = (now) => {
            const dt = Math.min(100, now - last);
            last = now;
            const g = gRef.current;
            if (g.status === 'playing') {
                g.acc += dt;
                const interval = stepInterval(g);
                while (g.acc >= interval && g.status === 'playing') {
                    g.acc -= interval;
                    step(g);
                }
            }
            draw(ctx, g);

            const key = [g.status, g.score, g.best, g.queue.join(',')].join('|');
            if (key !== shownKey) {
                shownKey = key;
                setUi({ status: g.status, score: g.score, best: g.best, queue: [...g.queue] });
            }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, []);

    // Swipe on the canvas turns the snake (touch and mouse).
    const onPointerDown = (e) => {
        pointerStart.current = { x: e.clientX, y: e.clientY };
        const s = gRef.current.status;
        if (s === 'ready' || s === 'over') start();
    };
    const onPointerUp = (e) => {
        const p = pointerStart.current;
        pointerStart.current = null;
        if (!p) return;
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
        if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 'right' : 'left');
        else setDirection(dy > 0 ? 'down' : 'up');
    };

    const { status, score, best, queue } = ui;
    const nextColor = queue.length ? COLORS[queue[0]] : null;
    const padBtn = 'flex h-14 w-14 items-center justify-center rounded-xl bg-slate-800 text-xl hover:bg-slate-700 active:bg-slate-600 select-none touch-none';

    return (
        <div className="flex w-full flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between rounded-xl bg-slate-900/70 px-4 py-2 text-base font-semibold">
                <span>ניקוד: {score}</span>
                <span className="flex items-center gap-2">
                    הבא:
                    {nextColor && (
                        <span
                            className="inline-block h-4 w-4 rounded-full"
                            style={{ background: nextColor.fill }}
                            aria-label={nextColor.name}
                        />
                    )}
                    {nextColor && <span>{nextColor.name}</span>}
                </span>
                <span className="text-amber-300">שיא: {best}</span>
            </div>

            <div className="relative w-full max-w-[480px]">
                <canvas
                    ref={canvasRef}
                    width={W}
                    height={H}
                    onPointerDown={onPointerDown}
                    onPointerUp={onPointerUp}
                    className="block h-auto w-full touch-none select-none rounded-2xl border border-slate-800"
                    aria-label="אזור המשחק: הזיזו את הנחש בחצים, ב-WASD או בהחלקה"
                />

                {status !== 'playing' && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/70 p-6 text-center">
                        <div className="flex flex-col items-center gap-3">
                            {status === 'ready' && (
                                <>
                                    <h2 className="text-2xl font-bold">מוכנים?</h2>
                                    <p className="text-slate-300">אספו ממתקים לפי הסדר שמופיע למעלה.</p>
                                    <p className="text-sm text-slate-400">ממתק בצבע לא נכון מקצר את הנחש. אם הנחש נהיה קצר מדי או פוגע בעצמו, המשחק נגמר.</p>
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
                                {status === 'paused' ? 'המשיכו' : status === 'over' ? 'שחקו שוב' : 'התחילו'}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* On-screen controls for phones. */}
            <div dir="ltr" className="grid grid-cols-3 gap-2" aria-label="כפתורי כיוון">
                <span />
                <button type="button" className={padBtn} onPointerDown={() => setDirection('up')} aria-label="למעלה">▲</button>
                <span />
                <button type="button" className={padBtn} onPointerDown={() => setDirection('left')} aria-label="שמאלה">◀</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('down')} aria-label="למטה">▼</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('right')} aria-label="ימינה">▶</button>
            </div>
        </div>
    );
}
