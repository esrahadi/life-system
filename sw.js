// Life System service worker: keeps the app available offline and shows reminder notifications.
// Your data is never cached here; it lives in the app's storage and your cloud database.
const VERSION = 'ls-v1.0.0';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'supabase.js', 'sched.js', 'content.js',
  'app-core.js', 'app-views.js', 'app-main.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'badge-72.png',
  'inter-latin-400-normal.woff2', 'inter-latin-500-normal.woff2', 'inter-latin-600-normal.woff2', 'inter-latin-700-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL))); });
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
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  const fresh = req.mode === 'navigate' || /\/(index\.html|config\.js)?$/.test(url.pathname) || url.pathname.endsWith('/config.js');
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

// ---------- reminders ----------
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Reminder', body: e.data ? e.data.text() : '' }; }
  const opts = {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: 'icon-192.png',
    badge: 'badge-72.png',
    data: { url: d.url || './#reminders', id: d.id || null },
    actions: d.id ? [{ action: 'snooze', title: 'Snooze 10 min' }] : []
  };
  e.waitUntil(self.registration.showNotification(d.title || 'Reminder', opts));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.id;
  const snooze = e.action === 'snooze' && id;
  const target = new URL(snooze ? './?snooze=' + encodeURIComponent(id) + '#reminders' : './#reminders', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const scope = self.registration.scope;
    for (const c of list) {
      if (c.url.startsWith(scope) && 'focus' in c) {
        c.postMessage({ type: 'notif', action: snooze ? 'snooze' : 'open', id });
        return c.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
