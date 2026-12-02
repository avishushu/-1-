// Kill switch: מחליף את ה-SW הישן של ה-root (im-here-v1.1.0), מנקה אותו ומבטל את עצמו.
const OLD_CACHE_PREFIX = 'im-here-v1'; // רק המטמון הישן של ה-root

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(
            keys.filter((k) => k.startsWith(OLD_CACHE_PREFIX)).map((k) => caches.delete(k))
        );
        await self.registration.unregister();
        const cs = await self.clients.matchAll({ type: 'window' });
        cs.forEach((c) => {
            const p = new URL(c.url).pathname;
            if (p.startsWith('/app/') || p.startsWith('/szmc/')) {
                c.navigate(c.url); // רענון חד-פעמי כדי לשחרר את השליטה של ה-SW הישן
            } else {
                c.navigate('/app/');
            }
        });
    })());
});

// בלי fetch handler: כל הבקשות הולכות ישר לרשת.
