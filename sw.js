/* Service worker SIABSEN: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu dengan cadangan.
 * Permintaan ke Google Apps Script & Google TIDAK PERNAH di-cache. Naikkan VERSI setiap rilis. */
const VERSI = 'siabsen-v1.1.0';
const ASET = ['./', './index.html', './manifest.json', './css/style.css?v=1.1.0', './js/config.js?v=1.1.0', './js/ikon.js?v=1.1.0', './js/inti.js?v=1.1.0', './js/shell.js?v=1.1.0',
  './js/hal-dashboard.js?v=1.1.0', './js/hal-siswa.js?v=1.1.0', './js/hal-scan.js?v=1.1.0', './js/hal-kartu.js?v=1.1.0', './js/hal-rekap.js?v=1.1.0', './js/hal-admin.js?v=1.1.0',
  './js/vendor/jsQR.min.js', './js/vendor/qrcode.min.js', './fonts/pjs-400.woff2', './fonts/pjs-600.woff2', './fonts/pjs-700.woff2', './fonts/pjs-800.woff2', './img/ikon-192.png', './img/ikon-512.png', './img/wallpaper-login.svg?v=1.1.0'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then((c) => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;          // GAS, Google, Drive: langsung ke jaringan
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const k = r.clone(); caches.open(VERSI).then((c) => c.put('./index.html', k)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const jaringan = fetch(req).then((r) => { if (r.ok) { const k = r.clone(); caches.open(VERSI).then((c) => c.put(req, k)); } return r; }).catch(() => hit);
    return hit || jaringan;
  }));
});
