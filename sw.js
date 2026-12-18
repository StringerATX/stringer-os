// Stringer OS service worker. Here only so Chrome will install the app on the phone.
// It caches nothing: every request goes to the network, so the app is always current.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () {});
