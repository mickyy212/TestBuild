// ChrisChat: the phone app's service worker (lets phones install the chat as an app from the browser).
// It keeps nothing offline: the chat always comes live from the server. When the server can't be reached,
// opening the app shows a short "can't reach the server" page with a Try again button instead of the browser's error.
const OFFLINE = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Can't connect</title><style>
body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; font: 16px "Segoe UI", system-ui, sans-serif;
  background: linear-gradient(#e8f7ff, #8cd4fa); color: #0b3354; text-align: center; padding: 24px; box-sizing: border-box; }
.box { background: rgba(255,255,255,.85); border: 1px solid #fff; border-radius: 14px; padding: 24px 20px; max-width: 340px; box-shadow: 0 6px 24px rgba(0,60,110,.2); }
img { width: 72px; height: 72px; } h1 { font-size: 20px; margin: 10px 0 6px; } p { margin: 0 0 16px; line-height: 1.4; }
button { font: inherit; font-weight: 600; color: #fff; border: 1px solid #2d8a1e; border-radius: 8px; padding: 10px 22px;
  background: linear-gradient(#8fe07a, #3fae2a); }
</style></head><body><div class="box"><img src="/art/app-192.png" alt="">
<h1>Can't reach the chat</h1><p>The chat server may be off for a moment, or this phone is offline.</p>
<button onclick="location.reload()">Try again</button></div></body></html>`;
const CACHE = 'app-shell-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.add('/art/app-192.png')).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Stage 38: push. Every push must show a notification (iPhone cancels the permission otherwise); the server only sends when you are away.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* plain text or empty */ }
  e.waitUntil(self.registration.showNotification(d.title || 'AeroChat', { body: d.body || 'Something new is waiting.', icon: '/art/app-192.png', tag: d.tag, renotify: !!d.tag, data: { dm: d.dm, raid: d.raid, room: d.room },
    ...(d.call ? { requireInteraction: true, vibrate: [600, 250, 600, 250, 600], actions: [{ action: 'open', title: 'Answer' }] } : {}) })); // a call stays on the screen; the server sends it again while it rings
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { dm, raid, room } = e.notification.data || {};
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => 'focus' in x);
    if (c) { if (dm || raid || room) c.postMessage({ dm, raid, room }); return c.focus(); }
    return self.clients.openWindow(raid ? '/?raid=' + encodeURIComponent(raid) : dm ? '/?dm=' + encodeURIComponent(dm) : room ? '/?room=' + encodeURIComponent(room) : '/');
  }));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
  } else if (r.method === 'GET' && new URL(r.url).pathname === '/art/app-192.png') {
    e.respondWith(fetch(r).catch(() => caches.match(r)));
  }
  // everything else (the chat, /events, /api, pictures) goes straight to the network as usual
});
