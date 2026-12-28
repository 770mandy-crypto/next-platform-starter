// Shows the family's notifications for /homebrain.
self.addEventListener('push', (event) => {
    const { title, body } = event.data.json();
    event.waitUntil(self.registration.showNotification(title, { body, dir: 'rtl', lang: 'he', icon: '/images/homebrain-icon.png' }));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow('/homebrain'));
});
