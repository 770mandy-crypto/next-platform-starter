// Web Push for due reminders. A browser that subscribed gets a notification
// even when the page is closed. Sending is triggered by an external scheduler
// calling /api/my/push/send with the shared secret; see the README note.

import webpush from 'web-push';
import { getDb } from '../pilot/db.js';
import * as my from './store.js';

const MAX_SUBSCRIPTIONS = 5;
const subsKey = (userId) => `my-push/${userId}`;

export function pushConfig() {
    const publicKey = process.env.MY_VAPID_PUBLIC;
    const privateKey = process.env.MY_VAPID_PRIVATE;
    const subject = process.env.MY_VAPID_SUBJECT || 'mailto:admin@example.com';
    if (!publicKey || !privateKey) return null;
    return { publicKey, privateKey, subject };
}

export function isPushConfigured() {
    return Boolean(pushConfig());
}

export async function saveSubscription(userId, subscription) {
    const endpoint = String(subscription?.endpoint ?? '');
    if (!/^https:\/\//.test(endpoint) || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        throw new Error('ההרשמה להתראות אינה תקינה.');
    }
    const db = await getDb();
    const current = (await db.get(subsKey(userId))) ?? [];
    const next = [...current.filter((s) => s.endpoint !== endpoint), { endpoint, keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth } }].slice(-MAX_SUBSCRIPTIONS);
    await db.set(subsKey(userId), next);
}

// Sends each due reminder once to every subscribed device of its owner.
// Subscriptions the push service reports as gone are removed.
export async function sendDueReminders(now = Date.now()) {
    const config = pushConfig();
    if (!config) throw new Error('התראות אינן מוגדרות: חסרים MY_VAPID_PUBLIC ו-MY_VAPID_PRIVATE.');
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    const db = await getDb();
    let sent = 0;
    for (const key of await db.list('my-push/')) {
        const userId = key.slice('my-push/'.length);
        const subs = (await db.get(key)) ?? [];
        if (!subs.length) continue;
        for (const item of await my.dueUnnotified(userId, now)) {
            const payload = JSON.stringify({ title: 'תזכורת', body: item.text, tag: item.id });
            const alive = [];
            for (const sub of subs) {
                try {
                    await webpush.sendNotification(sub, payload, { TTL: 3600 });
                    alive.push(sub);
                    sent += 1;
                } catch (error) {
                    if (error.statusCode !== 404 && error.statusCode !== 410) alive.push(sub);
                }
            }
            await db.set(key, alive);
            await my.markNotified(userId, item.id, now);
        }
    }
    return { sent };
}
