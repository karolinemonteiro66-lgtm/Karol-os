// Altere a revisão em toda publicação que modificar arquivos do aplicativo.
const prefix = `karol-os:${self.registration.scope}:`;
const cacheName = prefix + '4.1.6';
const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope).href;
const assets = [
  'index.html', 'sync-model.js', 'workspace-model.js', 'finance-view.js', 'workspace-ui.js', 'agenda-view.js', 'wishlist.js', 'google-calendar.js', 'app.js', 'cloud.js', 'pwa.js', 'pwa.css', 'manifest.json',
  'vendor/supabase.js', 'icons/karol-180.png', 'icons/karol-192.png', 'icons/karol-512.png'
].map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))
  ).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const navigation = request.mode === 'navigate' &&
    (url.href === scope.href || url.href === shell);
  if (!navigation && !assets.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(navigation ? shell : request)) || fetch(request);
  })());
});
