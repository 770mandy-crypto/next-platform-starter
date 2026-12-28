'use client';

// Voice messages from a parent.

import { useState } from 'react';

export function VoiceMessages({ view, session }) {
    const { me, members, voices = [] } = view;
    const admin = me.role === 'admin';
    const [loaded, setLoaded] = useState({});
    const [failed, setFailed] = useState(false);
    if (!voices.length) return null;

    const load = async (id) => {
        setFailed(false);
        const response = await fetch(`/api/homebrain?voice=${id}`, { headers: { 'x-homebrain-session': session } });
        if (!response.ok) return setFailed(true);
        const { audio } = await response.json();
        setLoaded((now) => ({ ...now, [id]: audio }));
    };

    return (
        <div className="hb-card">
            <h3>{admin ? 'הודעות ששלחתם' : 'הודעות קוליות'}</h3>
            {voices
                .slice(-3)
                .reverse()
                .map((voice) => (
                    <div key={voice.id}>
                        <small>
                            {admin ? `אל ${members.find((m) => m.id === voice.memberId)?.name}` : `מאת ${voice.from}`}
                            {' · '}
                            {new Date(voice.at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}
                        </small>
                        {loaded[voice.id] ? (
                            <audio controls autoPlay src={loaded[voice.id]} />
                        ) : (
                            <button className="hb-secondary" onClick={() => load(voice.id)}>
                                ▶ השמעה
                            </button>
                        )}
                    </div>
                ))}
            {failed && <p className="hb-error">לא הצלחנו לטעון את ההודעה</p>}
        </div>
    );
}
