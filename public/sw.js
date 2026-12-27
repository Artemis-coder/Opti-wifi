/* OptiSpace — service worker.
 * 1. Mode hors ligne : garde une copie des pages, des fichiers de l'application et des
 *    réponses /api (GET) ; le réseau est toujours prioritaire, la copie sert quand il manque.
 *    Les données lues via /api/db (POST) sont gardées par l'application (IndexedDB).
 * 2. Page de secours « Oups ! » quand une page ne peut pas s'ouvrir et n'a pas de copie
 *    (dossier hors-connexion/ : `npm run offline:page` refait la page et sa version ci-dessous).
 * 3. Notifications push : reçues même lorsque le site est fermé, ouvrent la page concernée. */

const VERSION = 'v1';
const PAGES = `optispace-pages-${VERSION}`;
const STATIC = `optispace-static-${VERSION}`;
const API = `optispace-api-${VERSION}`;
/* Page de secours : change avec son contenu. Hors du préfixe « optispace- », que la déconnexion efface : elle ne contient
 * aucune donnée et doit rester disponible à l'écran de connexion. */
const SECOURS = 'secours-optispace-f1f816343e1c';
const SECOURS_PAGE = '/hors-connexion.html';
// En développement, les fichiers changent sans changer de nom : jamais servis du cache en premier
const DEV = self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1';

async function keepRescue() {
  const cache = await caches.open(SECOURS);
  if (await cache.match(SECOURS_PAGE)) return;
  const response = await fetch(SECOURS_PAGE, { cache: 'reload' });
  if (cacheable(response)) await cache.put(SECOURS_PAGE, response);
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Sans la page de secours, le mode hors ligne et les notifications doivent marcher quand même
  event.waitUntil(keepRescue().catch(() => {}));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => (k.startsWith('optispace-') || k.startsWith('secours-optispace-')) && ![PAGES, STATIC, API, SECOURS].includes(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Déconnexion : l'application demande d'effacer toutes les copies
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'optispace:clear-cache') {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('optispace-')).map((k) => caches.delete(k)))));
  }
});

function cacheable(response) {
  return response && response.ok && response.type === 'basic' && !response.redirected;
}

// Panne de l'hébergement, et non une réponse d'OptiSpace (même règle que hors-connexion/diagnose.ts)
function hostDown(response) {
  return [502, 503, 504].includes(response.status) || (response.status >= 500 && response.headers.has('x-vercel-error'));
}

// Réseau d'abord, copie si le réseau manque
async function networkFirst(event, cacheName) {
  const { request } = event;
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (cacheable(response)) event.waitUntil(cache.put(request, response.clone()));
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw err;
  }
}

// Données : comme networkFirst, la copie sert aussi quand l'hébergement est en panne. Sans copie, l'onglet est prévenu :
// si la page n'a rien d'autre à montrer, elle affiche « Oups ! » (hors-connexion/components/data-guard.tsx)
async function data(event) {
  const cache = await caches.open(API);
  const missing = async () => {
    const client = event.clientId && (await self.clients.get(event.clientId));
    if (client) client.postMessage({ type: 'optispace:data-missing', path: new URL(event.request.url).pathname });
  };
  try {
    const response = await fetch(event.request);
    if (hostDown(response)) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      event.waitUntil(missing());
    } else if (response.status >= 500) {
      // OptiSpace répond mais n'a pas pu lire la donnée : jamais remplacée par une ancienne copie, l'onglet est prévenu
      event.waitUntil(missing());
    } else if (cacheable(response)) event.waitUntil(cache.put(event.request, response.clone()));
    return response;
  } catch (err) {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    // Demande abandonnée par la page elle-même (recherche retapée, écran quitté) : rien ne manque
    if (!event.request.signal.aborted) event.waitUntil(missing());
    throw err;
  }
}

/** La page de secours, réglée sur ce qui s'est passé. */
async function rescue(outage) {
  const kept = await (await caches.open(SECOURS)).match(SECOURS_PAGE);
  if (!kept) return null;
  const html = (await kept.text()).replace('data-outage="offline"', `data-outage="${outage}"`);
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Ouverture d'une page : le réseau, sinon sa copie, sinon la page de secours
async function openPage(event) {
  const { request } = event;
  const cache = await caches.open(PAGES);
  const url = new URL(request.url);
  try {
    const response = await fetch(request);
    if (hostDown(response)) return (await rescue('down')) || response;
    if (cacheable(response)) event.waitUntil(cache.put(request, response.clone()));
    return response;
  } catch (err) {
    const cached = (await cache.match(request)) || (await cache.match(url.origin + url.pathname, { ignoreSearch: true }));
    if (cached) return cached;
    const dashboard = () => cache.match(url.origin + '/dashboard');
    // Ouverture de l'application (icône de l'écran d'accueil) : le tableau de bord gardé, comme en ligne
    const page = ['/', '/login'].includes(url.pathname) ? (await dashboard()) || (await rescue('offline')) : (await rescue('offline')) || (await dashboard());
    if (page) return page;
    throw err;
  }
}

// Copie d'abord (fichiers dont le nom change à chaque version)
async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (cacheable(response)) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  // Jamais de copie : test de connexion, authentification, mesure d'audience, rechargement à chaud
  if (path === '/api/ping' || path.startsWith('/api/auth/') || path.startsWith('/ingest') || path.startsWith('/_next/webpack-hmr')) return;

  if (path.startsWith('/_next/static/') || path.startsWith('/assets/') || /\.(png|jpg|jpeg|svg|ico|webp|woff2?)$/.test(path)) {
    event.respondWith(DEV ? networkFirst(event, STATIC) : cacheFirst(request));
    return;
  }
  if (path.startsWith('/api/')) {
    event.respondWith(data(event));
    return;
  }
  // Pages et données de navigation Next.js (RSC)
  const isRsc = request.headers.get('RSC') === '1' || url.searchParams.has('_rsc');
  if (request.mode === 'navigate') {
    event.respondWith(openPage(event));
    event.waitUntil(keepRescue().catch(() => {}));
  } else if (isRsc) {
    event.respondWith(networkFirst(event, PAGES));
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'OptiSpace', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'OptiSpace';
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || '',
        // Grande image : logo OptiSpace en couleur. Petite icône : personnage détouré (Logo/Icon
        // notification.png) : Android n'en garde que la forme, sa silhouette dans la barre d'état.
        icon: '/icon.png',
        // ?v= : nouvelle adresse à chaque changement d'image, le téléphone ne garde pas l'ancienne
        badge: '/notification-badge.png?v=4',
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        // Jamais silencieuse : le téléphone sonne avec la sonnerie de notification du système
        silent: false,
        // Notification importante (ex. tickets reçus par le point de vente) : vibration
        // marquée, et elle reste affichée jusqu'à ce qu'on la touche
        vibrate: data.ring ? [400, 150, 400, 150, 400] : [200, 100, 200],
        requireInteraction: Boolean(data.ring),
        data: { url: data.url || '/', tag: data.tag || null },
      }),
      // Onglets ouverts : la cloche se met à jour immédiatement, sans attendre le rafraîchissement périodique
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
        windows.forEach((client) => client.postMessage({ type: 'optispace:notification' }));
      }),
    ])
  );
});

// Notification ouverte sur le téléphone : marquée lue sur le serveur, donc sur tous les appareils
function markNotificationRead(tag) {
  const id = typeof tag === 'string' && tag.startsWith('n:') ? tag.slice(2) : null;
  if (!id) return Promise.resolve();
  return fetch('/api/notifications', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: [id] }),
  }).catch(() => {});
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(markNotificationRead(event.notification.tag));
  const target = new URL(event.notification.data && event.notification.data.url ? event.notification.data.url : '/', self.location.origin);
  // Ne jamais ouvrir une adresse externe
  const url = target.origin === self.location.origin ? target.href : self.location.origin + '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
