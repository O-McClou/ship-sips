/* ═══════════════════════════════════════════════════════════════════
   sw.js – Service Worker für Ship-Sips (Version 1.1)
   ─────────────────────────────────────────────────────────────────
   Offline-first: Die App startet immer sofort aus dem Cache.
   Updates (zwei unabhängige Wege, beide zeigen in der App ein Banner):
   ① sw.js hat sich geändert (VERSION erhöht) → neue Version wird komplett
     frisch geladen und wartet, bis der Nutzer „Jetzt“ tippt.
   ② Nur Dateien wie index.html haben sich geändert → die App fragt per
     Nachricht „CHECK_UPDATE“; der Worker lädt die Dateien frisch,
     tauscht sie im Cache aus und meldet „updated“.
   Alle Downloads umgehen den HTTP-Cache (GitHub Pages cached 10 Minuten).
   Bei jedem Release: VERSION hier UND APP_VERSION in index.html erhöhen.
   ═══════════════════════════════════════════════════════════════════ */

const VERSION = '1.1';
const CACHE_NAME = 'ship-sips-' + VERSION;

/* Pflicht-Dateien: fehlt eine, wird die Installation abgebrochen und die
   bisherige Version bleibt aktiv (statt eines leeren Caches). */
const CORE_ASSETS = [
  './index.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];
/* Optional: Fehler hier verhindern die Installation nicht */
const OPTIONAL_ASSETS = ['./jspdf.umd.min.js'];

/* ── Install: alles frisch laden (cache:'reload' umgeht den HTTP-Cache) ── */
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const url of CORE_ASSETS) {
      const res = await fetch(new Request(url, { cache: 'reload' }));
      if (!res.ok) throw new Error('Install: ' + url + ' → ' + res.status);
      await cache.put(url, res);
    }
    await Promise.all(OPTIONAL_ASSETS.map(async url => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) await cache.put(url, res);
      } catch (err) { console.warn('[SW] Optional nicht gecacht:', url, err); }
    }));
    /* Kein automatisches skipWaiting(): Die App aktualisiert erst, wenn der
       Nutzer das Banner bestätigt – so geht nie ein Eintrag verloren. */
  })());
});

/* ── Activate: alte Caches löschen, offene Fenster übernehmen ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* ── Update ②: index.html im Netz prüfen, bei Änderung alles austauschen ── */
async function sha1(res) {
  const buf = await res.clone().arrayBuffer();
  const h = await crypto.subtle.digest('SHA-1', buf);
  return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
}
/* Rückgabe: true = aktualisiert · false = unverändert · null = offline/Fehler */
async function refreshCore() {
  const cache = await caches.open(CACHE_NAME);
  let idx;
  try { idx = await fetch(new Request('./index.html', { cache: 'no-cache' })); }
  catch (_) { return null; }
  if (!idx || !idx.ok) return null;
  const old = await cache.match('./index.html');
  if (old && (await sha1(old)) === (await sha1(idx))) return false;
  const fresh = [['./index.html', idx.clone()]];
  for (const url of CORE_ASSETS.concat(OPTIONAL_ASSETS)) {
    if (url === './index.html') continue;
    try {
      const r = await fetch(new Request(url, { cache: 'reload' }));
      if (r.ok) fresh.push([url, r]);
      else if (CORE_ASSETS.includes(url)) return null;
    } catch (_) { if (CORE_ASSETS.includes(url)) return null; }
  }
  for (const [url, r] of fresh) await cache.put(url, r);   /* erst schreiben, wenn alles da ist */
  return true;
}

/* ── Fetch: Cache-First (offline sofort verfügbar) ── */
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
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(isNav ? './index.html' : req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        cache.put(isNav ? './index.html' : new Request(url.origin + url.pathname), res.clone());
      }
      return res;
    } catch (_) {
      return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});

/* ── Nachrichten der App ── */
self.addEventListener('message', event => {
  const d = event.data || {};
  const reply = m => { const p = event.ports && event.ports[0]; if (p) p.postMessage(m); else if (event.source) event.source.postMessage(m); };
  if (d.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (d.type === 'GET_VERSION') { reply({ type: 'VERSION', version: VERSION }); return; }
  if (d.type === 'CHECK_UPDATE') {
    event.waitUntil(refreshCore().then(ch =>
      reply({ type: 'UPDATE_STATUS', status: ch === null ? 'offline' : ch ? 'updated' : 'current', version: VERSION })
    ));
  }
});
