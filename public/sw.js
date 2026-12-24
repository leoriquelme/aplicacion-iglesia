// Service worker del Cancionero: guarda la app en el equipo para que abra sin internet.
// Las canciones las guarda Firebase en el equipo (caché sin conexión).
const CACHE = 'cancionero-v26';
// Con poca señal no esperar para siempre: si internet no responde en este tiempo, se abre la copia guardada.
const ESPERA_MAX = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icono-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !FONTS.test(req.url)) return; // Firebase y otros: directo a internet.

  // Páginas: primero internet (para ver siempre lo último), si no hay, la copia guardada.
  if (req.mode === 'navigate') {
    const red = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
      return res;
    });
    const guardada = () => caches.match('./index.html').then((r) => r || caches.match('./'));
    const lenta = new Promise((ok) => setTimeout(ok, ESPERA_MAX)).then(guardada);
    e.waitUntil(red.catch(() => {})); // aunque se abra la copia, la nueva se sigue bajando para la próxima vez
    e.respondWith(
      Promise.race([red.catch(() => guardada()), lenta.then((r) => r || red)])
        .then((r) => r || red),
    );
    return;
  }

  // Archivos (código, estilos, íconos, letras): la copia guardada al instante y se actualiza por detrás.
  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    }),
  );
});
