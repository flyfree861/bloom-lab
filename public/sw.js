// Service worker: salva l'app sul dispositivo così si apre anche senza internet.
// I dati invece sono gestiti dalla cache offline di Firestore.
const VERSION = 'bloomlab-v3';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/state.js', './js/store.js', './js/config.js', './js/defaults.js',
  './js/calc.js', './js/units.js', './js/ui.js',
  './js/v-orders.js', './js/v-products.js', './js/v-materials.js', './js/v-mixes.js', './js/v-settings.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-64.png', './icons/logo-mark.webp', './icons/logo.webp',
];
const FB_SDK = /^https:\/\/www\.gstatic\.com\/firebasejs\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // SDK Firebase: prima la cache (le versioni non cambiano mai)
  if (FB_SDK.test(req.url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copy));
      return res;
    })));
    return;
  }

  // file dell'app: prima la rete (per avere gli aggiornamenti), poi la cache se offline
  if (url.origin === self.location.origin && !url.pathname.startsWith('/__/')) {
    // cache: 'no-cache' = chiede sempre al server se il file è cambiato (GitHub Pages altrimenti lo tiene 10 minuti)
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))));
  }
});
