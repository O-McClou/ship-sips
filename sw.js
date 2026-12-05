/* ═══════════════════════════════════════════════════════════════════
   sw.js – Service Worker für Ship-Sips (V50)
   Ziel: monatelang zuverlässig offline auf dem iPhone.
   - CACHE_NAME zusammen mit APP_VERSION in index.html hochzählen.
   - Navigationen (auch ?action=add / ?action=backup) liefern immer die
     gecachte index.html – ohne Netz gibt es keinen Fehlerbildschirm.
   - Cache-First mit Aktualisierung im Hintergrund.
   - Fehlt ein Kern-Asset beim Install, bleibt die alte Version aktiv
     (statt eines leeren Caches).
   - jspdf.umd.min.js ist optional: fehlt die Datei im Repository, bricht
     die Installation nicht ab.
   ═══════════════════════════════════════════════════════════════════ */

const CACHE_NAME = 'ship-sips-v50-2';

const CORE_ASSETS = [
  './index.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];
const OPTIONAL_ASSETS = ['./jspdf.umd.min.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_ASSETS);
      await Promise.all(OPTIONAL_ASSETS.map(u =>
        cache.add(u).catch(err => console.warn('[SW] Optional nicht gecacht:', u, err))
      ));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const OFFLINE_HTML = '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<title>Offline – Ship-Sips</title><style>' +
  'body{margin:0;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
  'padding:2rem 1.5rem;box-sizing:border-box;text-align:center;background:#06101E;color:#EDE4CC;' +
  'font-family:-apple-system,system-ui,sans-serif}' +
  'h1{font-size:1.3rem;margin:0 0 .75rem;color:#C9A84C}p{max-width:22rem;line-height:1.5;margin:0 0 .5rem}' +
  'button{margin-top:1.25rem;min-height:44px;padding:0 1.75rem;border:0;border-radius:12px;background:#C9A84C;' +
  'color:#06101E;font:600 1rem -apple-system,system-ui,sans-serif}</style></head><body>' +
  '<h1>Keine Verbindung</h1>' +
  '<p>Ship-Sips muss einmal mit Internet geöffnet werden, damit die App offline funktioniert.</p>' +
  '<p style="opacity:.7">Open the app once with internet to enable offline use.</p>' +
  '<button onclick="location.reload()">Neu laden</button></body></html>';

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* CDN o. Ä. dem Browser überlassen */

  const isNav = req.mode === 'navigate';
  const key = isNav ? new Request('./index.html') : req;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(key, { ignoreSearch: true });

    const refresh = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic') {
        cache.put(isNav ? new Request('./index.html') : new Request(url.origin + url.pathname), res.clone());
      }
      return res;
    }).catch(() => null);

    if (hit) { event.waitUntil(refresh); return hit; }
    const res = await refresh;
    return res || new Response(OFFLINE_HTML, {
      status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
