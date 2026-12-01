'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const N = 10; // board is N x N x N cells
const CENTER = (N - 1) / 2;
const CANDY_COUNT = 6;
const START_LENGTH = 4;
const MIN_LENGTH = 3;
const BEST_KEY = 'snake-3d-best';

const COLORS = [
    { name: 'אדום', hex: 0xef4444 },
    { name: 'כחול', hex: 0x3b82f6 },
    { name: 'ירוק', hex: 0x22c55e },
    { name: 'צהוב', hex: 0xfacc15 },
];
// Six directions along the fixed world axes.
const DIRS = {
    right: { x: 1, y: 0, z: 0 },
    left: { x: -1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    down: { x: 0, y: -1, z: 0 },
    forward: { x: 0, y: 0, z: -1 },
    back: { x: 0, y: 0, z: 1 },
};
const KEY_DIR = {
    arrowright: 'right',
    arrowleft: 'left',
    arrowup: 'forward',
    arrowdown: 'back',
    q: 'up',
    e: 'down',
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
function same(a, b) {
    return a.x === b.x && a.y === b.y && a.z === b.z;
}
function inBounds(p) {
    return p.x >= 0 && p.y >= 0 && p.z >= 0 && p.x < N && p.y < N && p.z < N;
}
function isOccupied(g, p) {
    return g.snake.some((s) => same(s, p)) || g.candies.some((c) => same(c, p));
}

function refillCandies(g) {
    let attempts = 0;
    while (g.candies.length < CANDY_COUNT && attempts < 2000) {
        attempts++;
        const p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N), z: Math.floor(Math.random() * N) };
        if (isOccupied(g, p)) continue;
        // Half the candies match the color that is needed next, so the goal stays reachable.
        const color = Math.random() < 0.5 ? g.queue[0] : randomColor();
        g.candies.push({ ...p, color });
    }
}

function newGame(best = 0) {
    const c = Math.floor(N / 2);
    const g = {
        status: 'ready', // ready | playing | paused | over
        snake: Array.from({ length: START_LENGTH }, (_, i) => ({ x: c - i, y: c, z: c })),
        dir: DIRS.right,
        nextDir: DIRS.right,
        queue: [randomColor(), randomColor(), randomColor()],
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
    return Math.max(90, 170 - g.score * 3);
}

function step(g) {
    g.dir = g.nextDir;
    const h = g.snake[0];
    const n = { x: h.x + g.dir.x, y: h.y + g.dir.y, z: h.z + g.dir.z };

    if (!inBounds(n) || g.snake.some((s) => same(s, n))) {
        endGame(g);
        return;
    }

    const snake = [n, ...g.snake];
    const ci = g.candies.findIndex((c) => same(c, n));

    if (ci === -1) {
        snake.pop();
    } else {
        const candy = g.candies[ci];
        g.candies.splice(ci, 1);
        if (candy.color === g.queue[0]) {
            g.score += 1;
            g.queue.shift();
            g.queue.push(randomColor());
        } else {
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

// Three.js scene: board wireframe, snake segments and candies, drawn from the game state.
function createScene(mount) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(14, 11, 14);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = 40;
    controls.target.set(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(8, 15, 10);
    scene.add(sun);

    const board = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(N, N, N)),
        new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    scene.add(board);

    const segmentGeo = new THREE.BoxGeometry(0.82, 0.82, 0.82);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0e7490 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0891b2 });
    const candyGeo = new THREE.SphereGeometry(0.36, 24, 16);
    const candyMats = COLORS.map(
        (c) => new THREE.MeshStandardMaterial({ color: c.hex, emissive: c.hex, emissiveIntensity: 0.35 })
    );

    const snakeMeshes = [];
    const candyMeshes = [];
    const snakeGroup = new THREE.Group();
    const candyGroup = new THREE.Group();
    scene.add(snakeGroup, candyGroup);

    const toWorld = (p) => new THREE.Vector3(p.x - CENTER, p.y - CENTER, p.z - CENTER);

    const sync = (g) => {
        g.snake.forEach((s, i) => {
            if (!snakeMeshes[i]) {
                const m = new THREE.Mesh(segmentGeo, bodyMat);
                snakeGroup.add(m);
                snakeMeshes.push(m);
            }
            const m = snakeMeshes[i];
            m.material = i === 0 ? headMat : bodyMat;
            m.position.copy(toWorld(s));
            m.visible = true;
        });
        for (let i = g.snake.length; i < snakeMeshes.length; i++) snakeMeshes[i].visible = false;

        g.candies.forEach((c, i) => {
            if (!candyMeshes[i]) {
                const m = new THREE.Mesh(candyGeo, candyMats[0]);
                candyGroup.add(m);
                candyMeshes.push(m);
            }
            const m = candyMeshes[i];
            m.material = candyMats[c.color];
            m.position.copy(toWorld(c));
            m.visible = true;
        });
        for (let i = g.candies.length; i < candyMeshes.length; i++) candyMeshes[i].visible = false;
    };

    const resize = () => {
        const w = Math.max(200, mount.clientWidth);
        renderer.setSize(w, w);
        camera.aspect = 1;
        camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    const dispose = () => {
        observer.disconnect();
        controls.dispose();
        segmentGeo.dispose();
        candyGeo.dispose();
        headMat.dispose();
        bodyMat.dispose();
        candyMats.forEach((m) => m.dispose());
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };

    return { renderer, scene, camera, controls, sync, dispose };
}

export function Snake3D() {
    const mountRef = useRef(null);
    const gRef = useRef(newGame());
    const sceneRef = useRef(null);
    const [ui, setUi] = useState({ status: 'ready', score: 0, best: 0, queue: [] });

    const setDirection = useCallback((name) => {
        const g = gRef.current;
        const d = DIRS[name];
        if (!d || g.status !== 'playing') return;
        // Ignore a turn straight back into the body, compared with the direction the snake is moving now.
        if (d.x === -g.dir.x && d.y === -g.dir.y && d.z === -g.dir.z) return;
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

    // Keyboard: arrows move on X and Z, Q/E move on Y. Space or Enter starts, P or Escape pauses.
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

    // Scene setup and the game loop. The effect is cleaned up on unmount, so the WebGL context is released.
    useEffect(() => {
        const three = createScene(mountRef.current);
        sceneRef.current = three;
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
            three.sync(g);
            three.controls.update();
            three.renderer.render(three.scene, three.camera);

            const key = [g.status, g.score, g.best, g.queue.join(',')].join('|');
            if (key !== shownKey) {
                shownKey = key;
                setUi({ status: g.status, score: g.score, best: g.best, queue: [...g.queue] });
            }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => {
            cancelAnimationFrame(raf);
            three.dispose();
            sceneRef.current = null;
        };
    }, []);

    const { status, score, best, queue } = ui;
    const nextColor = queue.length ? COLORS[queue[0]] : null;
    const padBtn =
        'flex h-12 items-center justify-center rounded-xl bg-slate-800 text-base font-semibold hover:bg-slate-700 active:bg-slate-600 select-none touch-none';
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');

    return (
        <div className="flex w-full flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between rounded-xl bg-slate-900/70 px-4 py-2 text-base font-semibold">
                <span>ניקוד: {score}</span>
                <span className="flex items-center gap-2">
                    הבא:
                    {nextColor && (
                        <span
                            className="inline-block h-4 w-4 rounded-full"
                            style={{ background: hex(nextColor.hex) }}
                            aria-label={nextColor.name}
                        />
                    )}
                    {nextColor && <span>{nextColor.name}</span>}
                </span>
                <span className="text-amber-300">שיא: {best}</span>
            </div>

            <div className="relative w-full max-w-[480px]">
                <div
                    ref={mountRef}
                    className="w-full overflow-hidden rounded-2xl border border-slate-800"
                    role="img"
                    aria-label="קובייה תלת-ממדית: הזיזו את הנחש בכפתורים או במקלדת, וגררו כדי לסובב את המצלמה"
                />

                {status !== 'playing' && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/70 p-6 text-center">
                        <div className="flex flex-col items-center gap-3">
                            {status === 'ready' && (
                                <>
                                    <h2 className="text-2xl font-bold">מוכנים?</h2>
                                    <p className="text-slate-300">אספו ממתקים לפי הסדר שמופיע למעלה.</p>
                                    <p className="text-sm text-slate-400">
                                        ימין/שמאל: ציר X. קדימה/אחורה: ציר Z. Q/E: למעלה/למטה. גררו כדי לסובב את הקובייה.
                                    </p>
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

            {/* On-screen controls for phones and mouse. Fixed axes, not relative to the camera. */}
            <div dir="ltr" className="grid w-full max-w-[480px] grid-cols-3 gap-2" aria-label="כפתורי כיוון">
                <button type="button" className={padBtn} onPointerDown={() => setDirection('up')}>למעלה (Q)</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('forward')}>▲ קדימה</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('down')}>למטה (E)</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('left')}>◀ שמאלה</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('back')}>▼ אחורה</button>
                <button type="button" className={padBtn} onPointerDown={() => setDirection('right')}>ימינה ▶</button>
            </div>
        </div>
    );
}
