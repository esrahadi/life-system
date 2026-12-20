// Routine Reminder service worker: keeps the app available offline and shows reminder pop-ups.
const V = '3.6.0';
const VERSION = 'ls-v' + V;
// files the page asks for with ?v=… are cached under the same address, so a new version never mixes with an old one
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest?v=' + V,
  'supabase.js?v=' + V, 'sched.js?v=' + V, 'app-core.js?v=' + V, 'app-medlib.js?v=' + V, 'app-meds.js?v=' + V, 'app-care.js?v=' + V, 'app-docs.js?v=' + V, 'app-fooddb.js?v=' + V, 'app-barcode.js?v=' + V, 'app-food.js?v=' + V, 'app-routine.js?v=' + V, 'app-body.js?v=' + V, 'app-import.js?v=' + V, 'app-keep.js?v=' + V, 'app-fit.js?v=' + V, 'app-stock.js?v=' + V, 'app-prep.js?v=' + V, 'app-cook.js?v=' + V, 'app-daymeal.js?v=' + V, 'app-main.js?v=' + V,
  'icon-192.png?v=' + V, 'icon-512.png?v=' + V, 'apple-touch-icon.png?v=' + V, 'badge-72.png',
  'inter-latin-400-normal.woff2', 'inter-latin-500-normal.woff2', 'inter-latin-600-normal.woff2', 'inter-latin-700-normal.woff2'];
// cache: 'reload' skips the browser's own short-term cache, so an update always stores the new files
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => {
  // only remove this app's old caches (Spend Control shares the same website address)
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ls-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const fresh = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/config.js');
  if (fresh) {
    e.respondWith(withTimeout(fetch(req), 4000).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});

// ---------- reminder pop-ups ----------
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Reminder', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Reminder', {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    requireInteraction: !!d.id,
    icon: 'icon-192.png',
    badge: 'badge-72.png',
    data: { id: d.id || null },
    actions: d.id ? [{ action: 'done', title: 'Done ✓' }, { action: 'snooze', title: 'Snooze 10 min' }] : []
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.id;
  const action = id && (e.action === 'done' || e.action === 'snooze') ? e.action : 'open';
  const scope = self.registration.scope;
  const target = action === 'open' ? scope : scope + '?' + action + '=' + encodeURIComponent(id);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(scope) && 'focus' in c) { c.postMessage({ type: 'notif', action, id }); return c.focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
