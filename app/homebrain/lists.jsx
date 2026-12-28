'use client';

// The shared shopping list.

import { useState } from 'react';

function Items({ items, label, kind, send, busy, canRemove }) {
    return (
        <ul className="hb-tasks">
            {items.map((item) => (
                <li key={item.id} className={item.done ? 'done' : ''}>
                    <button className="hb-task" aria-pressed={item.done} disabled={busy} onClick={() => send({ action: `toggle${kind}`, itemId: item.id })}>
                        <span>{item.done ? '✅' : '⬜'}</span>
                        <span>
                            <strong>{item.title}</strong>
                            <small>{label(item)}</small>
                        </span>
                    </button>
                    {canRemove(item) && (
                        <button className="hb-remove" aria-label={`מחיקת ${item.title}`} disabled={busy} onClick={() => send({ action: `remove${kind}`, itemId: item.id })}>
                            ✕
                        </button>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function Shopping({ view, send, busy }) {
    const { me, members, shopping } = view;
    const [title, setTitle] = useState('');
    const addedBy = (item) => members.find((member) => member.id === item.by)?.name ?? '';

    const submit = async (event) => {
        event.preventDefault();
        if (await send({ action: 'addShopping', title })) setTitle('');
    };

    return (
        <section className="hb-page">
            <h2>קניות</h2>
            <form className="hb-card" onSubmit={submit}>
                <input required maxLength={40} placeholder="שם המוצר" aria-label="שם המוצר" value={title} onChange={(e) => setTitle(e.target.value)} />
                <button className="hb-primary" disabled={busy}>
                    הוספה לרשימה
                </button>
            </form>
            {shopping.length === 0 && <p className="hb-note">הרשימה ריקה</p>}
            <Items items={shopping} label={addedBy} kind="Shopping" send={send} busy={busy} canRemove={(item) => me.role === 'admin' || item.by === me.id} />
        </section>
    );
}

