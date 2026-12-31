// Vorlage für sw.js. Der Build stellt die Listen APP_FILES und START_FILES voran, siehe plugin.ts.
const CACHE = 'kleiderschrank-app'
const INDEX = new URL('./', self.registration.scope).href
/** Danach startet die App mit der gespeicherten Fassung, auch wenn das Netz nur schleicht. */
const PATIENCE_MS = 3000

const urls = (files) => files.map((file) => new URL(file, self.registration.scope).href)

self.addEventListener('install', (event) => {
  // Die Startseite immer frisch: Eine ältere aus dem Browser-Speicher verweist auf Dateien, die es nicht mehr gibt
  const index = new Request(INDEX, { cache: 'reload' })
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([index, ...urls(START_FILES)])))
})

// Läuft erst, wenn kein Fenster mehr die vorige Fassung benutzt
self.addEventListener('activate', (event) => {
  const current = new Set([INDEX, ...urls(APP_FILES)])
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      const old = (await cache.keys()).filter((request) => !current.has(request.url))
      await Promise.all(old.map((request) => cache.delete(request)))
      await self.clients.claim()
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  // Eigene Daten und Bilder kommen von Supabase und bleiben hier außen vor
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') event.respondWith(openApp(event))
  else event.respondWith(serveFile(request))
})

/** Neueste Fassung aus dem Netz, sonst die gespeicherte. */
async function openApp(event) {
  const cache = await caches.open(CACHE)
  const network = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(INDEX, response.clone()))
    return response
  })
  event.waitUntil(network.catch(() => null))
  const patience = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))
  const first = await Promise.race([network.catch(() => null), patience])
  return first ?? (await cache.match(INDEX, { ignoreVary: true })) ?? network
}

/** Dateien tragen eine Prüfsumme im Namen, ändern sich also nie. */
async function serveFile(request) {
  const cache = await caches.open(CACHE)
  // Der Inhalt hängt nur am Namen, nicht an Kopfzeilen wie Origin
  const stored = await cache.match(request, { ignoreVary: true })
  if (stored) return stored
  const response = await fetch(request)
  if (response.ok && new URL(request.url).pathname.includes('/assets/')) await cache.put(request, response.clone())
  return response
}
