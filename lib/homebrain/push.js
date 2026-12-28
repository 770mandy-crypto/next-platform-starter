// Web push. The server's key pair is made once and kept in the store, so there
// is nothing to configure.
import webpush from 'web-push';
import { audience } from './home';

const KEY = 'homebrain/vapid';

export async function vapidKeys(db) {
    const saved = await db.get(KEY);
    if (saved) return saved;
    await db.create(KEY, webpush.generateVAPIDKeys());
    return db.get(KEY);
}

// Best effort: a failed notification never fails the action that caused it.
export async function notifyFamily(db, session, message, to) {
    try {
        const { from, devices } = await audience(db, session, to);
        if (!devices.length) return;
        const { publicKey, privateKey } = await vapidKeys(db);
        const vapidDetails = { subject: 'https://stirring-griffin-95903e.netlify.app', publicKey, privateKey };
        const payload = JSON.stringify({ title: 'צוות בית', body: `${from}: ${message.slice(0, 80)}` });
        await Promise.allSettled(devices.map((device) => webpush.sendNotification(device, payload, { vapidDetails, timeout: 3000 })));
    } catch (error) {
        console.error('homebrain push', error);
    }
}
