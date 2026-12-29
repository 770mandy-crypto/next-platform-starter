'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BUILDINGS, GROUNDS, HALF_X, HALF_Z, ROADS, SPAWN } from 'lib/ruppin/campus';
import { blocked, step } from 'lib/ruppin/walk';
import { buildCampus, buildCharacter } from './scene';

const STICK_RANGE = 50;

function drawMap(canvas, player) {
    const ctx = canvas.getContext('2d');
    const scale = canvas.width / (HALF_X * 2);
    const rect = (r, color) => {
        ctx.fillStyle = color;
        ctx.fillRect((r.x - r.w / 2 + HALF_X) * scale, (r.z - r.d / 2 + HALF_Z) * scale, r.w * scale, r.d * scale);
    };
    ctx.fillStyle = '#7caf5a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    GROUNDS.forEach((g) => rect(g, g.color));
    const at = ([x, z]) => [(x + HALF_X) * scale, (z + HALF_Z) * scale];
    const path = (points) => {
        ctx.beginPath();
        points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
    };
    ctx.strokeStyle = '#77736c';
    ROADS.forEach((r) => {
        ctx.lineWidth = Math.max(1, r.width * scale);
        path(r.points);
        ctx.stroke();
    });
    BUILDINGS.forEach((b) => {
        ctx.fillStyle = b.roof;
        path(b.points);
        ctx.fill();
    });
    ctx.save();
    ctx.translate(...at([player.x, player.z]));
    ctx.rotate(-player.heading);
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-7, -7);
    ctx.lineTo(7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

export function CampusWorld() {
    const hostRef = useRef(null);
    const mapRef = useRef(null);
    const controls = useRef({ keys: new Set(), stick: null, look: null, yaw: SPAWN.heading, pitch: 0.35 });
    const [stick, setStick] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const host = hostRef.current;
        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true });
        } catch {
            setFailed(true);
            return undefined;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        host.appendChild(renderer.domElement);
        const scene = buildCampus();
        const { group, limbs } = buildCharacter();
        scene.add(group);
        const camera = new THREE.PerspectiveCamera(65, 1, 0.3, 800);
        const resize = () => {
            renderer.setSize(window.innerWidth, window.innerHeight);
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
        };
        resize();

        const state = controls.current;
        const down = (e) => {
            if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
            state.keys.add(e.code);
        };
        const up = (e) => state.keys.delete(e.code);
        const blur = () => state.keys.clear();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        window.addEventListener('resize', resize);

        let player = { x: SPAWN.x, z: SPAWN.z, heading: SPAWN.heading, moving: false };
        let frame;
        let last = performance.now();
        let walked = 0;
        const loop = (now) => {
            const dt = (now - last) / 1000;
            last = now;
            // Key codes, so WASD also works with a Hebrew keyboard layout.
            const held = (...codes) => (codes.some((c) => state.keys.has(c)) ? 1 : 0);
            let forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
            let right = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
            let run = Boolean(held('ShiftLeft', 'ShiftRight'));
            if (state.stick) {
                forward = -state.stick.dy / STICK_RANGE;
                right = state.stick.dx / STICK_RANGE;
                run = Math.hypot(forward, right) > 0.95;
            }
            player = step(player, { forward, right, run }, state.yaw, dt);

            walked = player.moving ? walked + Math.min(dt, 0.05) * (run ? 14 : 9) : 0;
            const swing = Math.sin(walked) * 0.7;
            limbs.forEach((limb, i) => (limb.rotation.x = i === 0 || i === 3 ? swing : -swing));
            group.position.set(player.x, 0, player.z);
            group.rotation.y = player.heading;

            // Pull the camera in when a wall would come between it and the walker.
            let distance = 2;
            const reach = 11 * Math.cos(state.pitch);
            while (distance < reach && !blocked(player.x - Math.sin(state.yaw) * (distance + 0.5), player.z - Math.cos(state.yaw) * (distance + 0.5), 0.2)) distance += 0.5;
            camera.position.set(player.x - Math.sin(state.yaw) * distance, 2.6 + 11 * Math.sin(state.pitch), player.z - Math.cos(state.yaw) * distance);
            camera.lookAt(player.x, 2.2, player.z);

            renderer.render(scene, camera);
            if (mapRef.current) drawMap(mapRef.current, player);
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', blur);
            window.removeEventListener('resize', resize);
            scene.traverse((o) => {
                o.geometry?.dispose();
                o.material?.map?.dispose();
                o.material?.dispose();
            });
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);

    // Touch: left half walks, right half looks. A mouse drag anywhere looks.
    const onPointerDown = (e) => {
        const state = controls.current;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (e.pointerType === 'touch' && e.clientX < window.innerWidth / 2 && !state.stick) {
            state.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
            setStick({ ...state.stick });
        } else if (!state.look) {
            state.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }
    };
    const onPointerMove = (e) => {
        const state = controls.current;
        if (state.stick?.id === e.pointerId) {
            const dx = e.clientX - state.stick.x;
            const dy = e.clientY - state.stick.y;
            const scale = Math.min(1, STICK_RANGE / (Math.hypot(dx, dy) || 1));
            Object.assign(state.stick, { dx: dx * scale, dy: dy * scale });
            setStick({ ...state.stick });
        } else if (state.look?.id === e.pointerId) {
            state.yaw -= (e.clientX - state.look.x) * 0.006;
            state.pitch = Math.min(1.2, Math.max(0.05, state.pitch + (e.clientY - state.look.y) * 0.004));
            Object.assign(state.look, { x: e.clientX, y: e.clientY });
        }
    };
    const onPointerUp = (e) => {
        const state = controls.current;
        if (state.stick?.id === e.pointerId) {
            state.stick = null;
            setStick(null);
        }
        if (state.look?.id === e.pointerId) state.look = null;
    };

    return (
        <main className="fixed inset-0 touch-none overflow-hidden select-none">
            <div ref={hostRef} className="absolute inset-0" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
            {failed && <p className="absolute inset-x-4 top-1/2 text-center text-lg text-slate-900">הדפדפן לא מצליח להציג תלת־ממד. נסו דפדפן אחר.</p>}
            <div className="pointer-events-none absolute top-3 right-3 max-w-[52vw] rounded-xl bg-slate-900/75 p-2 text-xs sm:p-3 sm:text-sm">
                <h1 className="text-base font-bold">הקמפוס של רופין</h1>
                <p className="hidden sm:block">מחשב: WASD או חצים, Shift לריצה, גרירה להסתכל</p>
                <p>טלפון: צד שמאל הולך, צד ימין מסתכל</p>
                <p className="mt-1 hidden text-amber-300 sm:block">מבנה לפי המפה. צבעים, גבהים ועצים משוערים</p>
                <p className="text-[10px] text-slate-300 sm:text-xs">מפה: © OpenStreetMap · תצלום ייחוס: Esri</p>
            </div>
            <canvas ref={mapRef} width="256" height="216" dir="ltr" className="pointer-events-none absolute top-3 left-3 w-32 rounded-xl border-2 border-white/80 sm:w-64" />
            {stick && (
                <div className="pointer-events-none fixed h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" style={{ left: stick.x, top: stick.y }}>
                    <span className="absolute top-1/2 left-1/2 h-10 w-10 rounded-full bg-white/80" style={{ transform: `translate(calc(-50% + ${stick.dx}px), calc(-50% + ${stick.dy}px))` }} />
                </div>
            )}
        </main>
    );
}
