// Guarda a "casca" do app pra abrir rápido; os dados sempre vêm do Supabase.
const CACHE = 'corner-v1'
self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // rede primeiro (sempre a versão nova); sem internet, usa a cópia guardada
  e.respondWith(
    fetch(e.request)
      .then((r) => { const c = r.clone(); caches.open(CACHE).then((cache) => cache.put(e.request, c)); return r })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./')))
  )
})
