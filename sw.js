// Fa funzionare il taccuino senza internet: salva la pagina sull'iPad
// e, quando c'è la rete, scarica la versione più recente.
const CACHE = 'taccuino-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Caratteri (Google Fonts): prima dalla memoria, poi dalla rete.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); c.put(req, r.clone()); return r; } catch { return Response.error(); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // File del taccuino: prima la rete (per gli aggiornamenti), se manca usa la copia salvata.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(req, { cache: 'no-cache' });
      if (r.ok) c.put(req.mode === 'navigate' ? './index.html' : req, r.clone());
      return r;
    } catch {
      return (await c.match(req, { ignoreSearch: true })) ||
             (req.mode === 'navigate' ? await c.match('./index.html') : undefined) ||
             Response.error();
    }
  })());
});
