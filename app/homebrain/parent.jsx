'use client';

// The parent's side: weekly summary, birthdays and recording a voice message.

import { useEffect, useRef, useState } from 'react';

export function WeeklySummary({ view }) {
    const nameOf = (id) => view.members.find((m) => m.id === id)?.name ?? '';
    const rows = view.week ?? [];
    if (!rows.length) return null;
    const most = Math.max(...rows.map((row) => row.tasks));
    const helpers = rows.filter((row) => most > 0 && row.tasks === most).map((row) => nameOf(row.memberId));

    return (
        <div className="hb-card">
            <h3>סיכום 7 הימים האחרונים</h3>
            <p>{helpers.length ? `🏆 הכי עזרו בבית: ${helpers.join(' ו')}` : 'עוד לא סומנו משימות השבוע'}</p>
            {/* One measure, one color; every bar carries its own numbers. */}
            <ul className="hb-chart">
                {rows.map((row) => (
                    <li key={row.memberId}>
                        <span>{nameOf(row.memberId)}</span>
                        <div>
                            <i style={{ width: `${most ? (row.tasks / most) * 100 : 0}%` }} />
                        </div>
                        <small>
                            {row.tasks} משימות · {row.points} נק׳
                        </small>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function BirthdayField({ member, send }) {
    // Only month and day are kept, so the year shown is this one.
    const value = member.birthday ? `${new Date().getFullYear()}-${member.birthday}` : '';
    return (
        <label className="hb-birthday-field">
            <small>יום הולדת</small>
            <input type="date" defaultValue={value} onBlur={(e) => e.target.value && e.target.value !== value && send({ action: 'setBirthday', memberId: member.id, date: e.target.value })} />
        </label>
    );
}

const MAX_SECONDS = 20;

export function VoiceRecorder({ view, send, busy }) {
    const children = view.members.filter((m) => m.role === 'child');
    const [chosen, setChosen] = useState('');
    const [recording, setRecording] = useState(false);
    const [audio, setAudio] = useState('');
    const [problem, setProblem] = useState('');
    const recorder = useRef(null);
    const memberId = chosen || children[0]?.id;

    // Leaving the page must release the microphone.
    useEffect(() => () => recorder.current?.state === 'recording' && recorder.current.stop(), []);
    if (!memberId) return null;

    const start = async () => {
        setProblem('');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            // mp4 plays on both iPhone and Android, so it goes first.
            const mimeType = ['audio/mp4', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type));
            const next = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
            const parts = [];
            const timer = setTimeout(() => next.state === 'recording' && next.stop(), MAX_SECONDS * 1000);
            next.ondataavailable = (e) => parts.push(e.data);
            next.onstop = () => {
                clearTimeout(timer);
                stream.getTracks().forEach((track) => track.stop());
                const reader = new FileReader();
                reader.onload = () => setAudio(reader.result);
                reader.readAsDataURL(new Blob(parts, { type: next.mimeType }));
                setRecording(false);
            };
            recorder.current = next;
            next.start();
            setAudio('');
            setRecording(true);
        } catch {
            setProblem('אין גישה למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן.');
        }
    };

    const submit = async () => {
        if (await send({ action: 'addVoice', memberId, audio })) setAudio('');
    };

    return (
        <div className="hb-card">
            <h3>הודעה קולית לילד</h3>
            <select aria-label="למי ההודעה" value={memberId} onChange={(e) => setChosen(e.target.value)}>
                {children.map((child) => (
                    <option key={child.id} value={child.id}>
                        {child.name}
                    </option>
                ))}
            </select>
            <button type="button" className="hb-secondary" onClick={recording ? () => recorder.current.stop() : start}>
                {recording ? '⏹ סיום ההקלטה' : '🎤 הקלטה (עד 20 שניות)'}
            </button>
            {problem && <p className="hb-error">{problem}</p>}
            {audio && (
                <>
                    <audio controls src={audio} />
                    <button className="hb-primary" disabled={busy} onClick={submit}>
                        שליחה
                    </button>
                </>
            )}
        </div>
    );
}
