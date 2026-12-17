'use strict';
/* Mise anywhere: keeps the app itself on the phone so it opens offline. Data is cached by cloud.js.
   Only used on https (nikhilkunnath.online/mise/); the Mac-served app never registers it. */
const CACHE = 'mise-shell-v4';
const SHELL = ['./', 'index.html', 'app.js', 'cloud.js', 'style.css', 'manifest.webmanifest', 'nosleep.mp4',
  'icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mise-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  // network first (so updates arrive at once), the cached copy when offline
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => {   // always ask GitHub if it changed
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  });
  // network first (updates arrive at once); after 3 s on a bad connection, or offline, the copy on the phone
  e.respondWith(Promise.race([net, new Promise(res => setTimeout(res, 3000))]).then(r => r || cached().then(c => c || net)).catch(cached));
});
