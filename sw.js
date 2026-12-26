/* Service Worker de Control Operativo Venemergencia
 * Estrategia: Network-First para la app (siempre busca la última versión con internet)
 * y Network-Only para Google Apps Script (nunca cachea datos de asistencia). */
const APP_VERSION = '2.0.8';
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

  // Network-First: siempre intenta traer la versión más reciente desde Netlify
  event.respondWith(
    fetch(req, { cache: req.mode === 'navigate' ? 'no-cache' : 'default' })
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
