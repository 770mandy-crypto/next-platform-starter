'use client';

// The shopping list and school bag pages.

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
                    {canRemove && (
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
    const admin = me.role === 'admin';
    const people = members.filter((member) => member.role !== 'pending');
    const [title, setTitle] = useState('');
    const [chosen, setChosen] = useState('');
    const memberId = chosen || (people.find((p) => p.role === 'child') ?? people[0]).id;
    const nameOf = (item) => (admin ? members.find((member) => member.id === item.memberId)?.name : '');

    const submit = async (event) => {
        event.preventDefault();
        if (await send({ action: 'addShopping', title, memberId })) setTitle('');
    };

    return (
        <section className="hb-page">
            <h2>{admin ? 'קניות' : 'מה לקנות'}</h2>
            {admin && (
                <form className="hb-card" onSubmit={submit}>
                    <input required maxLength={40} placeholder="שם המוצר" aria-label="שם המוצר" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <select aria-label="למי לשלוח" value={memberId} onChange={(e) => setChosen(e.target.value)}>
                        {people.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
                    <button className="hb-primary" disabled={busy}>
                        שליחה
                    </button>
                </form>
            )}
            {shopping.length === 0 && <p className="hb-note">הרשימה ריקה</p>}
            <Items items={shopping} label={nameOf} kind="Shopping" send={send} busy={busy} canRemove={admin} />
        </section>
    );
}

export function Gear({ view, send, busy }) {
    const { me, members, gear } = view;
    const admin = me.role === 'admin';
    const children = members.filter((member) => member.role === 'child');
    const [chosen, setChosen] = useState('');
    const [title, setTitle] = useState('');
    const memberId = admin ? chosen || children[0]?.id : me.id;
    if (!memberId) return <p className="hb-note">אחרי שתאשרו ילד, התיק שלו יופיע כאן.</p>;

    const items = gear.filter((item) => item.memberId === memberId);
    const packed = items.filter((item) => item.done).length;
    const submit = async (event) => {
        event.preventDefault();
        if (await send({ action: 'addGear', title, memberId })) setTitle('');
    };

    return (
        <section className="hb-page">
            <h2>תיק בית ספר</h2>
            {admin && (
                <div className="hb-card">
                    <select aria-label="התיק של" value={memberId} onChange={(e) => setChosen(e.target.value)}>
                        {children.map((child) => (
                            <option key={child.id} value={child.id}>
                                התיק של {child.name}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            {items.length > 0 && (
                <>
                    <div className="hb-bar" role="progressbar" aria-label="ציוד ארוז" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={packed}>
                        <div style={{ width: `${(packed / items.length) * 100}%` }} />
                    </div>
                    <p className="hb-note" style={{ margin: 0 }}>
                        {packed === items.length ? 'התיק מוכן! כל הכבוד 🎉' : `ארוזים ${packed} מתוך ${items.length}`}
                    </p>
                </>
            )}
            <Items items={items} label={() => ''} kind="Gear" send={send} busy={busy} canRemove />
            <form className="hb-card" onSubmit={submit}>
                <input required maxLength={40} placeholder="ציוד להוספה" aria-label="ציוד להוספה" value={title} onChange={(e) => setTitle(e.target.value)} />
                <button className="hb-primary" disabled={busy}>
                    הוספה
                </button>
            </form>
            {packed > 0 && (
                <button className="hb-link" disabled={busy} onClick={() => send({ action: 'resetGear', memberId })}>
                    יום חדש: לרוקן את הסימונים
                </button>
            )}
        </section>
    );
}
