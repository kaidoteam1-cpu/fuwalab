/* ═══════════════════════════════════════════════════════
   sw.js — Service Worker YGO Deck Manager
   Stratégie : Cache-first pour les images ygoprodeck
               Network-first pour l'API JSON
   ═══════════════════════════════════════════════════════ */

const SW_VERSION    = 'ygo-v1';
const CACHE_IMAGES  = 'ygo-images-v1';
const CACHE_API     = 'ygo-api-v1';

const IMAGE_HOST    = 'images.ygoprodeck.com';
const API_HOST      = 'db.ygoprodeck.com';

// Durée de vie du cache API JSON (24h)
const API_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Durée de vie du cache images (30 jours)
const IMG_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/* ─── INSTALL ─── */
self.addEventListener('install', () => {
  self.skipWaiting(); // Activer immédiatement sans attendre
});

/* ─── ACTIVATE : nettoyage des anciens caches ─── */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_IMAGES && k !== CACHE_API)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* ─── FETCH ─── */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Images ygoprodeck → Cache-first (30 jours)
  if (url.hostname === IMAGE_HOST) {
    e.respondWith(cacheFirst(e.request, CACHE_IMAGES, IMG_MAX_AGE_MS));
    return;
  }

  // API JSON ygoprodeck → Network-first avec fallback cache (24h)
  if (url.hostname === API_HOST) {
    e.respondWith(networkFirst(e.request, CACHE_API, API_MAX_AGE_MS));
    return;
  }

  // Tout le reste → comportement navigateur normal
});

/* ─── STRATÉGIE CACHE-FIRST ─── */
async function cacheFirst(request, cacheName, maxAgeMs) {
  const cache    = await caches.open(cacheName);
  const cached   = await cache.match(request);

  if (cached) {
    // Vérifier l'âge via le header Date
    const dateHeader = cached.headers.get('sw-cached-at');
    if (dateHeader) {
      const age = Date.now() - parseInt(dateHeader, 10);
      if (age < maxAgeMs) return cached; // Cache valide → répondre immédiatement
    } else {
      return cached; // Pas de header → on fait confiance au cache
    }
  }

  // Pas en cache ou expiré → fetch réseau
  try {
    const response = await fetch(request);
    if (response.ok) {
      // Stocker avec timestamp
      const headers  = new Headers(response.headers);
      headers.set('sw-cached-at', String(Date.now()));
      const toCache  = new Response(await response.clone().arrayBuffer(), {
        status:  response.status,
        headers: headers,
      });
      cache.put(request, toCache);
    }
    return response;
  } catch {
    // Réseau indispo et rien en cache → réponse vide
    return new Response('', { status: 503 });
  }
}

/* ─── STRATÉGIE NETWORK-FIRST ─── */
async function networkFirst(request, cacheName, maxAgeMs) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request);
    if (response.ok) {
      const headers = new Headers(response.headers);
      headers.set('sw-cached-at', String(Date.now()));
      const toCache = new Response(await response.clone().arrayBuffer(), {
        status:  response.status,
        headers: headers,
      });
      cache.put(request, toCache);
    }
    return response;
  } catch {
    // Réseau indispo → fallback sur le cache
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'offline' }), {
      status:  503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/* ─── MESSAGE : forcer la mise à jour du cache ─── */
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'CLEAR_IMAGE_CACHE') {
    caches.delete(CACHE_IMAGES).then(() =>
      e.source?.postMessage({ type: 'CACHE_CLEARED', cache: CACHE_IMAGES })
    );
  }
});
