'use client';

// A child's requests to the parents.

import { useState } from 'react';

const STATUS = { open: 'ממתין לתשובה', approved: 'אושר ✅', declined: 'לא הפעם' };

export default function Requests({ view, send, busy }) {
    const { me, members, requests } = view;
    const admin = me.role === 'admin';
    const [title, setTitle] = useState('');
    const shown = admin ? requests.filter((r) => r.status === 'open') : requests.slice(-3);
    if (admin && !shown.length) return null;

    const submit = async (event) => {
        event.preventDefault();
        if (await send({ action: 'addRequest', title })) setTitle('');
    };

    return (
        <div className="hb-card">
            <h3>{admin ? 'בקשות מהילדים' : 'בקשה מההורים'}</h3>
            {!admin && (
                <form onSubmit={submit} className="hb-row">
                    <input required maxLength={60} placeholder="מה לבקש?" aria-label="מה לבקש" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <button className="hb-primary" style={{ width: 'auto' }} disabled={busy}>
                        שליחה
                    </button>
                </form>
            )}
            {shown.map((request) => (
                <div key={request.id}>
                    <strong>{request.title}</strong>
                    <br />
                    <small>{admin ? members.find((m) => m.id === request.memberId)?.name : STATUS[request.status]}</small>
                    {admin && (
                        <div className="hb-row">
                            <button className="hb-primary" disabled={busy} onClick={() => send({ action: 'answerRequest', requestId: request.id, approved: true })}>
                                אישור
                            </button>
                            <button className="hb-secondary" disabled={busy} onClick={() => send({ action: 'answerRequest', requestId: request.id, approved: false })}>
                                לא הפעם
                            </button>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
