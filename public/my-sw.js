// Shows the push notification for a due reminder, and opens the list on tap.
self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch {
        data = { body: event.data ? event.data.text() : '' };
    }
    event.waitUntil(
        self.registration.showNotification(data.title || 'תזכורת', { body: data.body || '', tag: data.tag, icon: '/favicon.svg', dir: 'rtl', lang: 'he' })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow('/my'));
});
