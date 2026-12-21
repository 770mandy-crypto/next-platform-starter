'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameMap } from './game-map.jsx';

// One room of ציד, from the join screen to the final whistle.
//
// The phone holds nothing but its player id and secret (in local storage, so a
// refresh or a locked screen does not throw you out of the game). Everything
// else — roles, the scan clock, who may see whom — comes from the server on
// every tick, which is also how the player's own position goes up: one POST
// carries the fix and brings back the fresh view.

const TICK_SCAN = 2000;
const TICK_PLAY = 4000;
const TICK_LOBBY = 3000;

const storageKey = (code) => `hunt:${code}`;

function loadCreds(code) {
    try {
        const raw = window.localStorage.getItem(storageKey(code));
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed?.playerId && parsed?.token ? parsed : null;
    } catch {
        return null;
    }
}

function saveCreds(code, creds) {
    try {
        window.localStorage.setItem(storageKey(code), JSON.stringify(creds));
    } catch {
        /* a private window without storage still plays, it just forgets on refresh */
    }
}

const clock = (seconds) => {
    if (seconds === null || seconds === undefined) return '—';
    const whole = Math.max(0, Math.round(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const metres = (value) => (value === null || value === undefined ? '—' : value >= 1000 ? `${(value / 1000).toFixed(1)} ק״מ` : `${value} מ׳`);

// A short, bright beep for the start of a scan — a phone in a pocket should
// be felt and heard.
function alarm(pattern = [160, 80, 160]) {
    try {
        navigator.vibrate?.(pattern);
    } catch {
        /* vibration is a nicety */
    }
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
        setTimeout(() => ctx.close().catch(() => {}), 900);
    } catch {
        /* sound is a nicety too */
    }
}

export function HuntRoom({ code }) {
    const [creds, setCreds] = useState(null);
    const [view, setView] = useState(null);
    const [lobbyInfo, setLobbyInfo] = useState(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [geoError, setGeoError] = useState('');
    const [reveal, setReveal] = useState(null);
    const [loaded, setLoaded] = useState(false);

    const position = useRef(null);
    const credsRef = useRef(null);
    const lastPhase = useRef(null);
    const lastCaught = useRef(false);
    credsRef.current = creds;

    useEffect(() => {
        const saved = loadCreds(code);
        if (saved) setCreds(saved);
        setLoaded(true);
    }, [code]);

    // Before joining, show what the room is: who opened it and how many are in.
    useEffect(() => {
        if (creds || !loaded) return;
        let alive = true;
        fetch(`/api/hunt/${code}`)
            .then((response) => response.json())
            .then((data) => {
                if (!alive) return;
                if (data.error) setError(data.error);
                else setLobbyInfo(data.room);
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [code, creds, loaded]);

    // The phone's own position. `watchPosition` keeps a fix coming while the
    // page is open; it is stored in a ref and sent up on the next tick.
    useEffect(() => {
        if (!creds) return;
        if (!navigator.geolocation) {
            setGeoError('הדפדפן הזה לא יודע לאתר מיקום.');
            return;
        }
        const id = navigator.geolocation.watchPosition(
            (fix) => {
                position.current = { lat: fix.coords.latitude, lng: fix.coords.longitude, accuracy: fix.coords.accuracy };
                setGeoError('');
            },
            (failure) => {
                setGeoError(
                    failure.code === failure.PERMISSION_DENIED
                        ? 'אין הרשאת מיקום. בלי מיקום אי אפשר לשחק — אשרו אותה בהגדרות האתר בדפדפן.'
                        : 'לא מצליחים לקבל מיקום. צאו לשמיים פתוחים ונסו שוב.'
                );
            },
            { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 }
        );
        return () => navigator.geolocation.clearWatch(id);
    }, [creds]);

    const send = useCallback(
        async (body) => {
            const response = await fetch(`/api/hunt/${code}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ ...credsRef.current, ...body })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw Object.assign(new Error(data.error ?? 'משהו השתבש.'), { status: response.status });
            return data;
        },
        [code]
    );

    // One tick: report the position if there is one, otherwise just read.
    const tick = useCallback(async () => {
        const current = credsRef.current;
        if (!current) return;
        try {
            if (position.current) {
                const data = await send({ action: 'position', ...position.current });
                if (data.view) setView(data.view);
            } else {
                const response = await fetch(`/api/hunt/${code}?playerId=${current.playerId}&token=${current.token}`);
                const data = await response.json().catch(() => ({}));
                if (response.status === 401 || response.status === 404) {
                    window.localStorage.removeItem(storageKey(code));
                    setCreds(null);
                    setError(data.error ?? 'החדר נסגר.');
                    return;
                }
                if (data.view) setView(data.view);
            }
            setError('');
        } catch (failure) {
            if (failure.status === 401) {
                window.localStorage.removeItem(storageKey(code));
                setCreds(null);
            }
            setError(failure.message);
        }
    }, [code, send]);

    useEffect(() => {
        if (!creds) return undefined;
        tick();
        const scanning = view?.phase?.scanActive;
        const every = view?.status === 'running' ? (scanning ? TICK_SCAN : TICK_PLAY) : TICK_LOBBY;
        const timer = setInterval(tick, every);
        return () => clearInterval(timer);
    }, [creds, tick, view?.status, view?.phase?.scanActive]);

    // The phone should not fall asleep in the middle of a chase.
    useEffect(() => {
        if (view?.status !== 'running' || !('wakeLock' in navigator)) return undefined;
        let lock = null;
        const take = () => navigator.wakeLock.request('screen').then((granted) => (lock = granted)).catch(() => {});
        take();
        const again = () => document.visibilityState === 'visible' && take();
        document.addEventListener('visibilitychange', again);
        return () => {
            document.removeEventListener('visibilitychange', again);
            lock?.release?.().catch(() => {});
        };
    }, [view?.status]);

    // Announcements: the draw, the start and end of every scan, being caught.
    useEffect(() => {
        if (!view) return;
        const phase = view.phase?.phase ?? view.status;
        if (lastPhase.current && lastPhase.current !== phase) {
            if (phase === 'scan') alarm([200, 100, 200, 100, 400]);
            if (lastPhase.current === 'scan' && phase === 'hidden') alarm([80]);
        }
        if (lastPhase.current !== 'headstart' && lastPhase.current !== 'scan' && lastPhase.current !== 'hidden' && (phase === 'headstart' || phase === 'hidden')) {
            setReveal(view.me.role);
            alarm([300]);
            setTimeout(() => setReveal(null), 4500);
        }
        lastPhase.current = phase;

        if (view.me.caught && !lastCaught.current) {
            alarm([400, 120, 400]);
            setNotice('נתפסת! עכשיו את/ה צייד/ת.');
            setTimeout(() => setNotice(''), 6000);
        }
        lastCaught.current = view.me.caught;
    }, [view]);

    const join = async (name) => {
        const response = await fetch(`/api/hunt/${code}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'join', name })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? 'ההצטרפות נכשלה.');
        const next = { playerId: data.playerId, token: data.token, name };
        saveCreds(code, next);
        setCreds(next);
        setView(data.view);
        setError('');
    };

    const act = async (body) => {
        try {
            const data = await send(body);
            if (data.view) setView(data.view);
            if (data.caught) {
                setNotice(`תפסת את ${data.caught}!`);
                alarm([200, 80, 200]);
                setTimeout(() => setNotice(''), 5000);
            }
            setError('');
        } catch (failure) {
            setError(failure.message);
            setTimeout(() => setError(''), 5000);
        }
    };

    if (!loaded) return <div className="hunt-loading">רגע…</div>;
    if (!creds) return <JoinScreen code={code} info={lobbyInfo} error={error} onJoin={join} />;
    if (!view) return <div className="hunt-loading">מתחברים לחדר {code}…</div>;

    return (
        <div className={`hunt-room ${view.phase?.scanActive ? 'scanning' : ''}`}>
            {reveal && <RoleReveal role={reveal} />}
            {view.status === 'lobby' && <Lobby view={view} code={code} onStart={() => act({ action: 'start', ...(position.current ?? {}) })} geoError={geoError} error={error} />}
            {view.status === 'running' && <Playing view={view} onAct={act} geoError={geoError} error={error} notice={notice} />}
            {view.status === 'ended' && <Ended view={view} onAgain={() => act({ action: 'again' })} />}
        </div>
    );
}

function JoinScreen({ code, info, error, onJoin }) {
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');

    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setFailure('');
        try {
            await onJoin(name);
        } catch (problem) {
            setFailure(problem.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="hunt-sheet">
            <p className="hunt-kicker">חדר {code}</p>
            <h1>מצטרפים למשחק</h1>
            {info && (
                <p className="hunt-muted">
                    {info.host ? `${info.host} פתח/ה את החדר · ` : ''}
                    {info.players} שחקנים בפנים
                    {info.status !== 'lobby' ? ' · המשחק כבר רץ' : ''}
                </p>
            )}
            {error && <p className="hunt-error">{error}</p>}
            <form onSubmit={submit} className="hunt-form">
                <label htmlFor="hunt-name">איך קוראים לך?</label>
                <input id="hunt-name" value={name} maxLength={20} onChange={(event) => setName(event.target.value)} placeholder="השם שיופיע על המפה" autoComplete="nickname" required />
                <button type="submit" className="hunt-primary" disabled={busy || !name.trim()}>
                    {busy ? 'מצטרפים…' : 'אני בפנים'}
                </button>
            </form>
            {failure && <p className="hunt-error">{failure}</p>}
            <p className="hunt-fineprint">
                המשחק צריך את המיקום שלך בזמן המשחק בלבד, והוא נמחק כשהחדר נגמר. בין סריקה לסריקה אף אחד לא רואה איפה את/ה — רק עיגול משוער.
            </p>
        </div>
    );
}

function Lobby({ view, code, onStart, geoError, error }) {
    const [copied, setCopied] = useState(false);
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/hunt/${code}`;

    const share = async () => {
        const text = `בוא/י לשחק ציד! חדר ${code}: ${link}`;
        try {
            if (navigator.share) await navigator.share({ title: 'ציד', text, url: link });
            else {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
            }
        } catch {
            /* the player closed the share sheet */
        }
    };

    return (
        <div className="hunt-sheet">
            <p className="hunt-kicker">חדר המתנה</p>
            <div className="hunt-code" aria-label={`קוד החדר ${code}`}>
                {code.split('').map((digit, index) => (
                    <span key={index}>{digit}</span>
                ))}
            </div>
            <button type="button" className="hunt-secondary" onClick={share}>
                {copied ? 'הקישור הועתק ✓' : 'שלחו קישור לחברים'}
            </button>

            <ul className="hunt-players">
                {view.players.map((player) => (
                    <li key={player.id} className={player.isMe ? 'me' : ''}>
                        <span className="dot" data-online={player.online ? 'yes' : 'no'} />
                        {player.name}
                        {player.isHost && <em>מארח</em>}
                        {player.isMe && <em>את/ה</em>}
                    </li>
                ))}
            </ul>

            {geoError && <p className="hunt-error">{geoError}</p>}
            {error && <p className="hunt-error">{error}</p>}

            <div className="hunt-rules">
                <h2>החוקים</h2>
                <ol>
                    <li>
                        הטלפון מגריל: {view.settings.hunters === 1 ? 'אחד/ת' : view.settings.hunters} צייד/ים, כל השאר נמלטים.
                    </li>
                    <li>לנמלטים יש {view.settings.headStartSec} שניות להתפזר לפני שהציד נפתח.</li>
                    <li>
                        כל {Math.round(view.settings.scanIntervalSec / 60)} דקות נפתחת סריקה של {view.settings.scanDurationSec} שניות: כולם רואים את כולם על המפה בנקודות אדומות, בזמן אמת.
                    </li>
                    <li>בין סריקה לסריקה רואים רק אזור משוער ברדיוס {view.settings.approxRadiusM} מ׳.</li>
                    <li>צייד שמגיע עד {view.settings.catchRadiusM} מ׳ ולוחץ ״תפסתי״ — הנמלט נתפס והופך לצייד.</li>
                    <li>אזור המשחק: {metres(view.settings.areaRadiusM)} מסביב לנקודה שבה המארח התחיל. המשחק נגמר אחרי {view.settings.gameMinutes} דקות.</li>
                </ol>
            </div>

            {view.me.isHost ? (
                <button type="button" className="hunt-primary" onClick={onStart} disabled={view.players.length < 2}>
                    {view.players.length < 2 ? 'מחכים לעוד שחקן…' : 'הגרילו תפקידים והתחילו'}
                </button>
            ) : (
                <p className="hunt-waiting">מחכים שהמארח יתחיל… אל תסגרו את הדף.</p>
            )}
        </div>
    );
}

function RoleReveal({ role }) {
    return (
        <div className={`hunt-reveal ${role}`} role="status">
            <p>הטלפון הגריל…</p>
            <strong>{role === 'hunter' ? 'את/ה: צייד/ת' : 'את/ה: נמלט/ת'}</strong>
            <span>{role === 'hunter' ? 'חכו לסוף ההמתנה — ואז לצוד.' : 'רוצו. עוד רגע מחפשים אתכם.'}</span>
        </div>
    );
}

function Playing({ view, onAct, geoError, error, notice }) {
    const { phase, me, settings } = view;
    const hunting = me.role === 'hunter';
    const hiders = view.players.filter((player) => !player.caught && player.role === 'hider');
    const markById = useMemo(() => Object.fromEntries(view.marks.map((mark) => [mark.id, mark])), [view.marks]);

    const danger = !hunting && view.nearestHunterM !== null && view.nearestHunterM <= Math.max(60, settings.catchRadiusM * 2);

    return (
        <div className="hunt-play">
            <header className={`hunt-hud ${phase.scanActive ? 'scan' : ''} ${danger ? 'danger' : ''}`}>
                <div className="hunt-hud-main">
                    {phase.phase === 'headstart' && (
                        <>
                            <strong>{hunting ? 'ממתינים' : 'רוצו להתחבא'}</strong>
                            <span>הציד נפתח בעוד {clock(phase.huntStartsInSec)}</span>
                        </>
                    )}
                    {phase.phase === 'hidden' && (
                        <>
                            <strong>סריקה בעוד {clock(phase.nextScanInSec)}</strong>
                            <span>{hunting ? 'כרגע רואים רק אזור משוער' : 'כרגע לא רואים אותך — רק עיגול'}</span>
                        </>
                    )}
                    {phase.phase === 'scan' && (
                        <>
                            <strong className="blink">סריקה! {clock(phase.scanSecondsLeft)}</strong>
                            <span>{hunting ? 'כל הנמלטים על המפה, בזמן אמת' : 'אתם חשופים — זוזו!'}</span>
                        </>
                    )}
                </div>
                <div className="hunt-hud-side">
                    <span className={`hunt-chip ${hunting ? 'hunter' : 'hider'}`}>{hunting ? 'צייד/ת' : 'נמלט/ת'}</span>
                    <span className="hunt-chip">נותרו {view.remaining.hiders}/{view.remaining.total}</span>
                    <span className="hunt-chip">⏱ {clock(phase.gameSecondsLeft)}</span>
                </div>
            </header>

            <GameMap marks={view.marks} area={view.area} scanning={phase.scanActive} />

            {notice && <p className="hunt-toast">{notice}</p>}
            {error && <p className="hunt-toast bad">{error}</p>}
            {geoError && <p className="hunt-toast bad">{geoError}</p>}
            {!me.hasPosition && !geoError && <p className="hunt-toast">מחפשים אותך… אשרו מיקום והישארו בדף.</p>}
            {view.outsideAreaM > 0 && <p className="hunt-toast bad">יצאתם {metres(view.outsideAreaM)} מחוץ לאזור המשחק — חזרו פנימה.</p>}

            <section className="hunt-panel">
                {!hunting && (
                    <div className={`hunt-radar ${danger ? 'danger' : ''}`}>
                        <span>הצייד הקרוב</span>
                        <strong>{view.nearestHunterM === null ? 'לא ידוע' : metres(view.nearestHunterM)}</strong>
                        {danger && <em>קרוב מדי. זוזו עכשיו.</em>}
                    </div>
                )}

                <ul className="hunt-targets">
                    {hiders.map((player) => {
                        const mark = markById[player.id];
                        const seen = mark?.exact && !mark.isMe;
                        const label = player.isMe ? 'את/ה כאן' : seen ? metres(mark.distanceM) : player.online ? 'אזור משוער' : 'לא מחובר';
                        return (
                            <li key={player.id} className={player.isMe ? 'me' : ''}>
                                <span className="dot" data-online={player.online ? 'yes' : 'no'} />
                                <span className="name">{player.name}{player.isMe ? ' (את/ה)' : ''}</span>
                                <span className="far">{label}</span>
                                {hunting && !player.isMe && (
                                    <button type="button" className="hunt-catch" onClick={() => onAct({ action: 'catch', targetId: player.id })}>
                                        תפסתי
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>

                {view.events.length > 0 && (
                    <ul className="hunt-events">
                        {[...view.events].reverse().slice(0, 3).map((event) => (
                            <li key={event.t}>{event.text}</li>
                        ))}
                    </ul>
                )}

                {me.isHost && (
                    <button type="button" className="hunt-ghost" onClick={() => onAct({ action: 'end' })}>
                        עצרו את המשחק
                    </button>
                )}
            </section>
        </div>
    );
}

function Ended({ view, onAgain }) {
    const title = view.winner === 'hunters' ? 'כולם נתפסו' : view.winner === 'hiders' ? 'הנמלטים שרדו' : 'המשחק נעצר';
    const survivors = view.players.filter((player) => !player.caught && player.role === 'hider');
    return (
        <div className="hunt-sheet">
            <p className="hunt-kicker">סוף הסיבוב</p>
            <h1>{title}</h1>
            <ul className="hunt-players">
                {view.players.map((player) => (
                    <li key={player.id} className={player.isMe ? 'me' : ''}>
                        <span className="dot" data-online={player.caught ? 'no' : 'yes'} />
                        {player.name}
                        <em>{player.caught ? 'נתפס/ה' : player.role === 'hunter' ? 'צייד/ת' : 'שרד/ה'}</em>
                    </li>
                ))}
            </ul>
            {survivors.length > 0 && <p className="hunt-muted">שרדו: {survivors.map((player) => player.name).join(', ')}</p>}
            <ul className="hunt-events">
                {view.events.map((event) => (
                    <li key={event.t}>{event.text}</li>
                ))}
            </ul>
            {view.me.isHost ? (
                <button type="button" className="hunt-primary" onClick={onAgain}>
                    סיבוב נוסף עם אותה חבורה
                </button>
            ) : (
                <p className="hunt-waiting">המארח יכול לפתוח סיבוב נוסף.</p>
            )}
        </div>
    );
}
