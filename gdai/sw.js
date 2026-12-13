const cacheName = 'gdai-shell-v2';
const publicShell = ['./studio.css', './gd-logo.webp', './icon-192-gd.png', './offline.html'];
const offlineUrl = new URL('./offline.html', self.location).href;
self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(publicShell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith('gdai-shell-') && key !== cacheName).map(key => caches.delete(key))))
        .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
    if (event.request.mode === 'navigate') {
        event.respondWith(fetch(event.request).catch(() => caches.match(offlineUrl)));
    } else if (publicShell.some(path => new URL(path, self.location).href === event.request.url)) {
        event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    }
});
