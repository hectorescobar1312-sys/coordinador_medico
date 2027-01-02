/* Service Worker de Control Operativo Venemergencia
 * Estrategia:
 *  - Cache-First para el shell de la app (arranque instantáneo < 100 ms en PC y tablet APK).
 *  - Network-Only para Google Apps Script y version.json (asistencia siempre en vivo y aviso de actualización inmediato).
 *  - Al publicar una nueva versión (APP_VERSION), el navegador instala el nuevo caché en segundo plano
 *    y la app muestra el aviso «Actualizar ahora». */
const APP_VERSION = '2.2.3';
const CACHE_NAME = 'venemergencia-pwa-v' + APP_VERSION;
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca cachear la API de Google Apps Script ni el verificador de versión
  if (
    url.hostname.endsWith('google.com') ||
    url.hostname.endsWith('googleusercontent.com') ||
    url.pathname.endsWith('/version.json')
  ) {
    return;
  }

  // Solo recursos del mismo origen (la propia app)
  if (url.origin !== self.location.origin) return;

  // Cache-First: arranca instantáneo desde el dispositivo; las versiones nuevas entran con CACHE_NAME nuevo.
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req, { ignoreSearch: url.pathname.endsWith('/index.html') || req.mode === 'navigate' }).then((hit) => {
        if (hit) return hit;
        if (req.mode === 'navigate') {
          return cache.match('./index.html').then((navHit) => {
            if (navHit) return navHit;
            return fetch(req).then((res) => {
              if (res && res.ok && res.type === 'basic') cache.put('./index.html', res.clone()).catch(() => {});
              return res;
            });
          });
        }
        return fetch(req).then((res) => {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
          return res;
        });
      })
    )
  );
});
