'use client';

// Turns on notifications for this device.

import { useEffect, useState } from 'react';

const bytes = (base64) => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export default function Notifications({ session, send }) {
    // 'checking' | 'unsupported' | 'off' | 'on' | 'blocked'
    const [state, setState] = useState('checking');

    useEffect(() => {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setState('unsupported');
        if (Notification.permission === 'denied') return setState('blocked');
        navigator.serviceWorker
            .getRegistration('/homebrain')
            .then((registration) => registration?.pushManager.getSubscription())
            .then(async (subscription) => {
                // Re-sent on load, in case this device now belongs to another member.
                if (subscription) await send({ action: 'subscribe', subscription: subscription.toJSON() });
                setState(subscription ? 'on' : 'off');
            })
            .catch(() => setState('off'));
    }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

    const enable = async () => {
        try {
            if ((await Notification.requestPermission()) !== 'granted') return setState('blocked');
            await navigator.serviceWorker.register('/homebrain-sw.js', { scope: '/homebrain' });
            const registration = await navigator.serviceWorker.ready;
            const { key } = await (await fetch('/api/homebrain?pushKey')).json();
            const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
            if (await send({ action: 'subscribe', subscription: subscription.toJSON() })) setState('on');
        } catch {
            setState('off');
        }
    };

    if (state === 'off') {
        return (
            <button className="hb-secondary" onClick={enable}>
                🔔 הפעלת התראות
            </button>
        );
    }
    const note = {
        on: '🔔 ההתראות פועלות במכשיר הזה',
        blocked: 'ההתראות חסומות. אפשר לאשר אותן בהגדרות הדפדפן.',
        unsupported: 'להתראות באייפון: שיתוף ← "הוספה למסך הבית", ואז לפתוח משם.'
    }[state];
    return note ? <p className="hb-note">{note}</p> : null;
}
