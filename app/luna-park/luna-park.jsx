'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    BOOTHS, breakdownAt, changeSpeed, constrain, DEFAULT_RIDE, heightAt, LOOKS, MENU, nearest, phaseAt, RIDES, ROLES,
    SPAWN, SPEEDS, STALLS, TICKET_COINS, TRASH_SPOTS, trashVisible
} from 'lib/park/world';
import { buildPark, makePerson } from './scene';

const lookOf = (player) => (player.role === 'visitor' ? player.look : 'worker');
const colorOf = (player) => LOOKS.find((l) => l.id === player.look)?.color ?? '#fff';
const code = (n, chars) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => chars[b % chars.length]).join('');
const rideById = (id) => RIDES.find((r) => r.id === id);
const randomOrder = () => MENU[Math.floor(Math.random() * MENU.length)].id;

function newWorld(name, look, room) {
    return {
        me: { id: code(12, 'abcdefghijklmnopqrstuvwxyz0123456789'), name, look, role: 'visitor', x: SPAWN.x, z: SPAWN.z, ry: Math.PI, ride: null, seat: 0, holding: null },
        room,
        ticket: false,
        coins: 0,
        yaw: 0,
        pitch: 0.18,
        firstPerson: true,
        keys: new Set(),
        stick: { x: 0, y: 0 },
        rides: {},
        cleaned: {},
        fixed: null,
        ops: [],
        friends: new Map(),
        clock: 0, // server time minus local time
        startedAt: Date.now(),
        order: randomOrder(),
        action: null
    };
}

export function LunaPark() {
    const canvasRef = useRef(null);
    const mapRef = useRef(null);
    const world = useRef(null);
    const [name, setName] = useState('');
    const [avatarLook, setAvatarLook] = useState(LOOKS[0].id);
    const [joinCode, setJoinCode] = useState('');
    const [session, setSession] = useState(null); // { room } once playing
    const [hud, setHud] = useState(null);
    const [panel, setPanel] = useState(null); // 'map' | 'jobs'
    const [toast, setToast] = useState('');
    const [netError, setNetError] = useState('');

    useEffect(() => {
        const room = new URLSearchParams(window.location.search).get('room');
        if (room) setJoinCode(room.toUpperCase().slice(0, 5));
    }, []);

    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(''), 2500);
        return () => clearTimeout(timer);
    }, [toast]);

    const start = (room) => {
        world.current = newWorld(name.trim() || 'אורח', avatarLook, room);
        if (room) window.history.replaceState(null, '', `?room=${room}`);
        setSession({ room });
    };

    const now = () => Date.now() + world.current.clock;

    // What the main button does depends on where you stand and what you do.
    function findAction() {
        const w = world.current;
        const { me } = w;
        if (me.ride) return { type: 'leave', label: '⬇️ לרדת מהמתקן' };
        if (!w.ticket) {
            return nearest(BOOTHS, me.x, me.z, 7)
                ? { type: 'ticket', label: '🎟️ לקנות כרטיס (חינם!)' }
                : null;
        }
        const broken = breakdownAt(w.room || 'SOLOX', now(), w.startedAt);
        const brokenId = broken && broken.window !== w.fixed ? broken.ride : null;
        if (me.role === 'cleaner') {
            const spot = TRASH_SPOTS.findIndex((s, i) => trashVisible(w.cleaned[i], now()) && Math.hypot(s.x - me.x, s.z - me.z) < 2.5);
            if (spot >= 0) return { type: 'clean', spot, label: '🧹 לנקות (+5)' };
        }
        const stall = nearest(STALLS, me.x, me.z, 6);
        if (stall && (me.role === 'vendor' || me.role === 'visitor')) {
            return { type: me.role === 'vendor' ? 'vend' : 'shop', stall, label: null };
        }
        const ride = nearest(RIDES, me.x, me.z, 6, (r) => r.entry) ?? nearest(RIDES, me.x, me.z, 9);
        if (!ride) return null;
        if (ride.id === brokenId) {
            return me.role === 'mechanic'
                ? { type: 'fix', ride, window: broken.window, label: `🔧 לתקן את ${ride.name} (+25)` }
                : { type: 'none', ride, label: `🔧 ${ride.name} מקולקל, צריך טכנאי` };
        }
        return { type: 'board', ride, label: `${ride.icon} לעלות על ${ride.name}` };
    }

    function act() {
        const w = world.current;
        const action = findAction();
        if (!action) return;
        const { me } = w;
        if (action.type === 'ticket') {
            w.ticket = true;
            w.coins += TICKET_COINS;
            setToast('קיבלת כרטיס כניסה חינם! השער פתוח 🎉');
        } else if (action.type === 'board') {
            const taken = new Set([...w.friends.values()].filter((f) => f.data.ride === action.ride.id).map((f) => f.data.seat));
            let seat = 0;
            while (taken.has(seat)) seat++;
            if (seat >= action.ride.seats) return setToast('המתקן מלא, חכו לסיבוב הבא');
            me.ride = action.ride.id;
            me.seat = seat;
            w.yaw = 0;
            w.pitch = 0.1;
        } else if (action.type === 'leave') {
            const { entry } = rideById(me.ride);
            me.ride = null;
            me.x = entry.x;
            me.z = entry.z;
            w.pitch = 0.35;
        } else if (action.type === 'clean') {
            w.cleaned[action.spot] = now();
            w.ops.push({ type: 'clean', spot: action.spot });
            w.coins += 5;
        } else if (action.type === 'fix') {
            w.fixed = action.window;
            w.ops.push({ type: 'fix', window: action.window });
            w.coins += 25;
            setToast('תיקנת את המתקן! 👏');
        }
    }

    function setSpeed(rideId, speed) {
        const w = world.current;
        w.rides[rideId] = changeSpeed(w.rides[rideId] ?? DEFAULT_RIDE, speed, now());
        w.ops.push({ type: 'speed', ride: rideId, speed });
    }

    function serve(item) {
        const w = world.current;
        if (item === w.order) {
            w.coins += 10;
            setToast('הלקוח מרוצה! +10 🪙');
            w.order = randomOrder();
        } else setToast('זה לא מה שהזמינו 🙃');
    }

    function buy(item) {
        const w = world.current;
        if (w.coins < item.price) return setToast('אין מספיק מטבעות. אפשר לעבוד בפארק ולהרוויח 🪙');
        w.coins -= item.price;
        w.me.holding = item.id;
        w.holdingUntil = Date.now() + 30_000;
        setToast(`בתיאבון! ${item.icon}`);
    }

    function teleport(point) {
        const w = world.current;
        if (!w.ticket) return setToast('קודם קונים כרטיס בקופה');
        w.me.ride = null;
        w.me.x = point.x;
        w.me.z = point.z;
        w.pitch = 0.35;
        setPanel(null);
    }

    // --- The 3D world and the game loop
    useEffect(() => {
        if (!session) return undefined;
        const canvas = canvasRef.current;
        const park = buildPark(canvas);
        const { renderer, scene, camera } = park;
        const w = world.current;
        // Development only: lets automated checks reach the game state.
        if (process.env.NODE_ENV === 'development') window.__lunaPark = w;
        const avatar = makePerson(w.me.look);
        scene.add(avatar);
        w.scene = scene;
        w.renderer = renderer;

        const resize = () => {
            renderer.setSize(window.innerWidth, window.innerHeight);
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
        };
        resize();
        window.addEventListener('resize', resize);

        const seatPos = new THREE.Vector3();
        const seatQuat = new THREE.Quaternion();
        const eye = new THREE.Vector3();
        const target = new THREE.Vector3();
        const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
        let frame;
        let last = performance.now();
        let hudAt = 0;

        const seatPose = (rideId, seat) => {
            const anchor = park.rides[rideId].seats[seat % park.rides[rideId].seats.length];
            anchor.updateWorldMatrix(true, false);
            anchor.getWorldPosition(seatPos);
            anchor.getWorldQuaternion(seatQuat);
        };

        const loop = (time) => {
            const dt = Math.min(0.05, (time - last) / 1000);
            last = time;
            const serverNow = Date.now() + w.clock;
            const { me, keys } = w;
            for (const ride of RIDES) park.rides[ride.id].update(phaseAt(w.rides[ride.id], serverNow) % 100000, time / 1000);

            const broken = breakdownAt(w.room || 'SOLOX', serverNow, w.startedAt);
            for (const ride of RIDES) {
                const isBroken = broken?.ride === ride.id && broken.window !== w.fixed;
                park.rides[ride.id].broken.visible = isBroken;
                if (isBroken && me.ride === ride.id) {
                    me.ride = null;
                    me.x = ride.entry.x;
                    me.z = ride.entry.z;
                    setToast('המתקן התקלקל! 🔧');
                }
            }
            park.trash.forEach((t, i) => (t.visible = trashVisible(w.cleaned[i], serverNow)));
            // Walking, relative to where the camera looks.
            let moving = false;
            if (!me.ride) {
                if (keys.has('q')) w.yaw += dt * 2;
                if (keys.has('r')) w.yaw -= dt * 2;
                if (keys.has('ArrowLeft')) w.yaw += dt * 2.2;
                if (keys.has('ArrowRight')) w.yaw -= dt * 2.2;
                const forward = (keys.has('w') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('s') || keys.has('ArrowDown') ? 1 : 0) - w.stick.y;
                const side = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + w.stick.x;
                const length = Math.hypot(forward, side);
                if (length > 0.1) {
                    moving = true;
                    const speed = (keys.has('Shift') ? 18 : 11) * Math.min(1, length) * dt;
                    const fx = -Math.sin(w.yaw);
                    const fz = -Math.cos(w.yaw);
                    const dx = (fx * forward - fz * side) / length;
                    const dz = (fz * forward + fx * side) / length;
                    Object.assign(me, constrain(me.x + dx * speed, me.z + dz * speed, w.ticket));
                    me.ry = Math.atan2(dx, dz);
                }
            }

            const clock = time / 1000;
            if (me.holding && Date.now() > w.holdingUntil) me.holding = null;
            avatar.userData.hold(me.holding);
            avatar.userData.setLook(lookOf(me));
            avatar.userData.sit(Boolean(me.ride));
            if (me.ride) {
                seatPose(me.ride, me.seat);
                avatar.position.copy(seatPos);
                avatar.quaternion.copy(seatQuat);
            } else {
                avatar.position.set(me.x, heightAt(me.x, me.z), me.z);
                avatar.rotation.set(0, me.ry, 0);
            }
            avatar.userData.animate(clock, { moving, excited: Boolean(me.ride) && keys.has('f') });
            avatar.visible = !(me.ride && w.firstPerson);

            if (me.ride && w.firstPerson) {
                // Eyes of the rider; the camera looks down -z, seats face +z.
                camera.position.copy(eye.set(0, 2.05, 0.75).applyQuaternion(seatQuat).add(seatPos));
                camera.quaternion.copy(seatQuat).multiply(flip);
                camera.rotateY(w.yaw);
                camera.rotateX(-w.pitch);
            } else {
                // Under a roof the camera stays close, so the roof is not in the way.
                const covered = ['bumper', 'carousel', 'teacups'].includes(me.ride);
                const distance = me.ride ? (covered ? 7 : 17) : 13;
                const pitch = covered ? Math.max(-0.1, Math.min(0.18, w.pitch)) : w.pitch;
                target.copy(avatar.position).y += ['bumper', 'carousel', 'teacups'].includes(me.ride) ? 1.6 : 3;
                camera.position.set(
                    target.x + Math.sin(w.yaw) * Math.cos(pitch) * distance,
                    Math.max(1, target.y + Math.sin(pitch) * distance),
                    target.z + Math.cos(w.yaw) * Math.cos(pitch) * distance
                );
                camera.lookAt(target);
            }

            const taken = new Set(me.ride ? [`${me.ride}:${me.seat}`] : []);
            for (const friend of w.friends.values()) {
                const { data, model } = friend;
                let walking = false;
                model.userData.setLook(lookOf(data));
                model.userData.sit(Boolean(data.ride));
                model.userData.hold(data.holding);
                if (data.ride) {
                    taken.add(`${data.ride}:${data.seat}`);
                    seatPose(data.ride, data.seat);
                    model.position.copy(seatPos);
                    model.quaternion.copy(seatQuat);
                } else {
                    const gap = Math.hypot(data.x - model.position.x, data.z - model.position.z);
                    if (gap > 15) model.position.set(data.x, 0, data.z);
                    else model.position.lerp(target.set(data.x, 0, data.z), Math.min(1, dt * 5));
                    model.position.y = heightAt(model.position.x, model.position.z);
                    model.rotation.set(0, data.ry, 0);
                    walking = gap > 0.3;
                }
                model.userData.animate(clock, { moving: walking });
            }
            park.update(dt, clock, taken, (id) => (w.rides[id] ?? DEFAULT_RIDE).speed);
            renderer.render(scene, camera);

            if (time - hudAt > 150) {
                hudAt = time;
                const action = findAction();
                const near = nearest(RIDES, me.x, me.z, 9, (r) => r.entry);
                const controlId = me.role === 'operator' && w.ticket ? (me.ride ?? near?.id) : null;
                setHud({
                    action,
                    role: me.role,
                    ticket: w.ticket,
                    coins: w.coins,
                    riding: me.ride,
                    order: w.order,
                    speeds: Object.fromEntries(RIDES.map((r) => [r.id, (w.rides[r.id] ?? DEFAULT_RIDE).speed])),
                    control: controlId ? { id: controlId, speed: (w.rides[controlId] ?? DEFAULT_RIDE).speed } : null,
                    broken: broken && broken.window !== w.fixed ? broken.ride : null,
                    friends: [...w.friends.values()].map((f) => f.data.name)
                });
                drawMap(mapRef.current, w, serverNow);
            }
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);

        // Keys, matched by physical key so a Hebrew layout works too.
        const keyName = (e) => (e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key);
        const down = (e) => {
            if (e.target.tagName === 'INPUT') return;
            const key = keyName(e);
            if (key.startsWith('Arrow') || key === ' ') e.preventDefault();
            if (e.repeat) return;
            if (key === 'e' || key === ' ') act();
            else if (key === 'v') w.firstPerson = !w.firstPerson;
            else if (key === 'm') setPanel((p) => (p === 'map' ? null : 'map'));
            else w.keys.add(key);
        };
        const up = (e) => w.keys.delete(keyName(e));
        const blur = () => w.keys.clear();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', resize);
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', blur);
            renderer.dispose();
        };
        // The loop reads everything from refs, so it is set up once per session.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session]);

    // --- Friends: send my position, receive theirs
    useEffect(() => {
        if (!session?.room) return undefined;
        const w = world.current;
        let stopped = false;
        let timer;
        const sync = async () => {
            const ops = w.ops.splice(0, 10);
            const sent = Date.now();
            try {
                const { id, ...player } = w.me;
                const res = await fetch('/api/park', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ room: session.room, id, player, ops })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error);
                if (stopped) return;
                w.clock = data.now - (sent + Date.now()) / 2;
                // Changes made while this request was in flight stay as they are.
                const pending = new Set(w.ops.map((op) => op.ride));
                for (const [ride, state] of Object.entries(data.rides)) if (!pending.has(ride)) w.rides[ride] = state;
                Object.assign(w.cleaned, data.cleaned);
                if (data.fixed !== null) w.fixed = data.fixed;
                const alive = new Set(data.players.map((p) => p.id));
                for (const [friendId, friend] of w.friends) {
                    if (alive.has(friendId)) continue;
                    friend.model.removeFromParent();
                    w.friends.delete(friendId);
                }
                for (const p of data.players) {
                    let friend = w.friends.get(p.id);
                    if (!friend) {
                        const model = makePerson(lookOf(p), p.name);
                        model.position.set(p.x, 0, p.z);
                        w.scene?.add(model);
                        friend = { model };
                        w.friends.set(p.id, friend);
                        setToast(`${p.name} בפארק! 👋`);
                    }
                    if (!friend.model.parent) w.scene?.add(friend.model);
                    friend.data = p;
                }
                setNetError('');
            } catch (err) {
                w.ops.unshift(...ops);
                if (!stopped) setNetError(err.message || 'אין חיבור לחדר');
            }
            if (!stopped) timer = setTimeout(sync, 800);
        };
        sync();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [session]);

    if (!session) {
        return (
            <main className="flex min-h-[100dvh] items-center justify-center bg-[url(/luna-park/entrance.webp)] bg-cover bg-center p-4">
                <div className="w-full max-w-md space-y-4 rounded-3xl bg-slate-900/85 p-6 text-center shadow-2xl">
                    <h1 className="text-4xl font-black text-yellow-300">🎡 לונה פארק 🎢</h1>
                    <p className="text-sm text-slate-300">10 מתקנים, חנויות, 5 תפקידים, ועד 8 שחקנים בפארק אחד.</p>
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="איך קוראים לך?" className="w-full rounded-xl bg-white px-4 py-3 text-center text-slate-900" />
                    <div className="grid grid-cols-4 gap-2">
                        {LOOKS.map((l) => (
                            <button key={l.id} type="button" aria-label={l.name} aria-pressed={l.id === avatarLook} onClick={() => setAvatarLook(l.id)} className={`rounded-xl bg-sky-200 p-1 ${l.id === avatarLook ? 'ring-4 ring-yellow-300' : 'opacity-70'}`}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={`/luna-park/${l.id}.webp`} alt="" className="mx-auto h-24 object-contain" />
                            </button>
                        ))}
                    </div>
                    <button type="button" onClick={() => start(null)} className="w-full rounded-xl bg-yellow-400 py-3 text-lg font-bold text-slate-900">▶ לשחק לבד</button>
                    <button type="button" onClick={() => start(code(5, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'))} className="w-full rounded-xl bg-pink-500 py-3 text-lg font-bold">👨‍👩‍👧 לפתוח חדר לחברים</button>
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (joinCode.length === 5) start(joinCode); }}>
                        <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))} placeholder="קוד חדר" dir="ltr" className="min-w-0 flex-1 rounded-xl bg-white px-4 py-3 text-center tracking-widest text-slate-900" />
                        <button type="submit" disabled={joinCode.length !== 5} className="rounded-xl bg-sky-500 px-5 font-bold disabled:opacity-40">להצטרף</button>
                    </form>
                </div>
            </main>
        );
    }

    // --- Touch and mouse: drag the view; the circle at the bottom walks.
    const look = (e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const w = world.current;
        w.yaw -= e.movementX * 0.005;
        w.pitch = Math.max(-0.5, Math.min(1.2, w.pitch + e.movementY * 0.004));
    };
    const walk = (e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const clamp = (v) => Math.max(-1, Math.min(1, v));
        world.current.stick = {
            x: clamp((e.clientX - rect.left - rect.width / 2) / (rect.width / 2)),
            y: clamp((e.clientY - rect.top - rect.height / 2) / (rect.height / 2))
        };
    };
    const stopWalking = () => (world.current.stick = { x: 0, y: 0 });
    const share = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/luna-park?room=${session.room}`);
            setToast('הקישור הועתק, שלחו לחברים!');
        } catch {
            setToast(`קוד החדר: ${session.room}`);
        }
    };
    const role = ROLES.find((r) => r.id === hud?.role);
    const chip = 'rounded-full bg-slate-900/80 px-4 py-2 text-sm font-bold';

    return (
        <main className="fixed inset-0 touch-none select-none overflow-hidden">
            <canvas
                ref={(node) => { canvasRef.current = node; }}
                className="absolute inset-0"
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={look}
            />

            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
                <div className="pointer-events-auto flex flex-wrap gap-2">
                    <span className={chip}>🪙 {hud?.coins ?? 0}</span>
                    <button type="button" className={chip} onClick={() => setPanel(panel === 'jobs' ? null : 'jobs')}>{role?.icon} {role?.name} ▾</button>
                    <button type="button" className={chip} onClick={() => setPanel(panel === 'map' ? null : 'map')}>🗺️ מפה</button>
                    {hud?.role === 'operator' && hud.ticket && <button type="button" className={`${chip} !bg-yellow-400 text-slate-900`} onClick={() => setPanel(panel === 'control' ? null : 'control')}>🎛️ חדר בקרה</button>}
                    {session.room && <button type="button" className={chip} onClick={share}>👥 {(hud?.friends.length ?? 0) + 1} · חדר {session.room} 🔗</button>}
                    {hud?.riding && <button type="button" className={chip} onClick={() => (world.current.firstPerson = !world.current.firstPerson)}>🎥 מצלמה</button>}
                </div>
                <canvas ref={mapRef} width={160} height={180} className="h-28 w-25 rounded-xl border-2 border-white/70 sm:h-45 sm:w-40" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-56 flex flex-col items-center gap-2 px-3 text-center sm:top-20">
                {toast && <div className={chip}>{toast}</div>}
                {netError && <div className="rounded-full bg-red-600 px-4 py-2 text-sm">{netError}</div>}
                {hud && !hud.ticket && <div className={chip}>התקרבו לקופה וקנו כרטיס 🎟️</div>}
                {hud?.broken && hud.role === 'mechanic' && <div className={chip}>🔧 תקלה ב{rideById(hud.broken).name}</div>}
                {hud?.role === 'cleaner' && hud.ticket && <div className={chip}>🧹 חפשו את הנקודות הצהובות בשבילים</div>}
                {hud?.role === 'vendor' && hud.action?.type !== 'vend' && hud.ticket && <div className={chip}>🍔 לכו לחנות ההמבורגרים או לבית הקפה</div>}
                {hud?.role === 'operator' && !hud.control && hud.ticket && <div className={chip}>🎛️ גשו למתקן כדי לשלוט בו</div>}
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4">
                {hud?.control && (
                    <div className="pointer-events-auto rounded-2xl bg-slate-900/90 p-3 text-center">
                        <div className="mb-2 text-sm font-bold">🎛️ {rideById(hud.control.id).name}</div>
                        <div className="flex flex-wrap justify-center gap-2">
                            {SPEEDS.map((s) => (
                                <button key={s.value} type="button" aria-pressed={hud.control.speed === s.value} onClick={() => setSpeed(hud.control.id, s.value)} className={`rounded-lg px-3 py-2 text-sm font-bold ${hud.control.speed === s.value ? 'bg-yellow-400 text-slate-900' : 'bg-slate-700'}`}>{s.label}</button>
                            ))}
                        </div>
                    </div>
                )}
                {hud?.action?.type === 'shop' && (
                    <div className="pointer-events-auto rounded-2xl bg-slate-900/90 p-3 text-center">
                        <div className="mb-2 font-bold">{hud.action.stall.icon} {hud.action.stall.name}</div>
                        <div className="flex justify-center gap-2">
                            {hud.action.stall.items.map((id) => MENU.find((m) => m.id === id)).map((m) => (
                                <button key={m.id} type="button" onClick={() => buy(m)} className="rounded-xl bg-slate-700 px-4 py-2">
                                    <span className="block text-3xl">{m.icon}</span>
                                    <span className="block text-xs">{m.name} · {m.price}🪙</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {hud?.action?.type === 'vend' && (
                    <div className="pointer-events-auto rounded-2xl bg-slate-900/90 p-3 text-center">
                        <div className="mb-2 font-bold">לקוח מבקש: {MENU.find((m) => m.id === hud.order).name}</div>
                        <div className="flex flex-wrap justify-center gap-2">
                            {MENU.map((m) => (
                                <button key={m.id} type="button" aria-label={m.name} onClick={() => serve(m.id)} className="rounded-xl bg-slate-700 px-4 py-2 text-3xl">{m.icon}</button>
                            ))}
                        </div>
                    </div>
                )}
                {hud?.action?.label && (
                    <button type="button" onClick={act} className="pointer-events-auto rounded-2xl bg-yellow-400 px-6 py-3 text-lg font-bold text-slate-900 shadow-xl">{hud.action.label}</button>
                )}
                <div className="flex w-full items-end justify-between">
                    <div
                        className="pointer-events-auto flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/60 bg-slate-900/40 text-2xl"
                        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); walk(e); }}
                        onPointerMove={walk}
                        onPointerUp={stopWalking}
                        onPointerCancel={stopWalking}
                    >
                        ✥
                    </div>
                    <div className="hidden rounded-xl bg-slate-900/70 px-3 py-2 text-xs md:block">WASD / חצים: הליכה · Shift: ריצה · E: פעולה · V: מצלמה · M: מפה · גרירה: להסתכל</div>
                </div>
            </div>

            {panel && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4" onClick={() => setPanel(null)}>
                    <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-slate-900 p-4" onClick={(e) => e.stopPropagation()}>
                        <h2 className="mb-3 text-xl font-bold">{panel === 'map' ? '🗺️ מפת הפארק: לאן קופצים?' : panel === 'control' ? '🎛️ חדר בקרה: כל המתקנים' : '💼 במה תרצו לעבוד?'}</h2>
                        <div className="grid gap-2">
                            {panel === 'control'
                                ? RIDES.map((r) => (
                                      <div key={r.id} className="rounded-xl bg-slate-800 p-2">
                                          <div className="mb-1 font-bold">{r.icon} {r.name}</div>
                                          <div className="flex gap-1">
                                              {SPEEDS.map((s) => (
                                                  <button key={s.value} type="button" aria-label={`${r.name} ${s.label}`} aria-pressed={hud?.speeds?.[r.id] === s.value} onClick={() => setSpeed(r.id, s.value)} className={`flex-1 rounded-lg py-2 text-xs font-bold ${hud?.speeds?.[r.id] === s.value ? 'bg-yellow-400 text-slate-900' : 'bg-slate-700'}`}>{s.label}</button>
                                              ))}
                                          </div>
                                      </div>
                                  ))
                                : panel === 'map'
                                ? RIDES.map((r) => (
                                      <button key={r.id} type="button" onClick={() => teleport(r.entry)} className="rounded-xl bg-slate-700 p-3 text-right font-bold">{r.icon} {r.name}{hud?.broken === r.id ? ' 🔧' : ''}</button>
                                  ))
                                : ROLES.map((r) => (
                                      <button key={r.id} type="button" onClick={() => { world.current.me.role = r.id; setPanel(null); }} className={`rounded-xl p-3 text-right ${hud?.role === r.id ? 'bg-yellow-400 text-slate-900' : 'bg-slate-700'}`}>
                                          <span className="font-bold">{r.icon} {r.name}</span>
                                          <span className="block text-sm opacity-80">{r.hint}</span>
                                      </button>
                                  ))}
                        </div>
                        <button type="button" onClick={() => setPanel(null)} className="mt-3 w-full rounded-xl bg-slate-600 py-2">סגירה</button>
                    </div>
                </div>
            )}
        </main>
    );
}

// The small map: north up, the gate at the bottom.
function drawMap(canvas, w, now) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const at = (x, z) => [(x + 82) * (160 / 164), (z + 82) * (180 / 198)];
    ctx.fillStyle = '#4d8a3f';
    ctx.fillRect(0, 0, 160, 180);
    ctx.fillStyle = '#e5bfa8';
    ctx.fillRect(74, 60, 12, 120);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ride of RIDES) ctx.fillText(ride.icon, ...at(ride.x, ride.z));
    const dot = (x, z, color, r) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(...at(x, z), r, 0, Math.PI * 2);
        ctx.fill();
    };
    if (w.me.role === 'cleaner') TRASH_SPOTS.forEach((s, i) => trashVisible(w.cleaned[i], now) && dot(s.x, s.z, '#fde047', 1.8));
    for (const friend of w.friends.values()) dot(friend.data.x, friend.data.z, colorOf(friend.data), 3.5);
    const me = w.me.ride ? RIDES.find((r) => r.id === w.me.ride).entry : w.me;
    dot(me.x, me.z, '#ffffff', 4.5);
    dot(me.x, me.z, colorOf(w.me), 3);
}
