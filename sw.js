// Altere a revisão em toda publicação que modificar arquivos do aplicativo.
const prefix = `karol-os:${self.registration.scope}:`;
const revision = '4.1.67-default-transfer';
const cacheName = prefix + revision;
const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope).href;
const assets = [
  'index.html', 'sync-model.js', 'workspace-model.js', 'finance-view.js?v=4.1.67', 'finance-responsibility.js?v=4.1.67', 'workspace-ui.js?v=4.1.67', 'agenda-view.js?v=4.1.61', 'wishlist.js', 'planner-navigation.js', 'planner-hub.js', 'schedule-rules.js', 'planner-extensions.js', 'app.js', 'cloud.js', 'pwa.js', 'pwa.css', 'planner-polish.css?v=4.1.67', 'manifest.json',
  'vendor/supabase.js', 'icons/karol-180.png', 'icons/karol-192.png', 'icons/karol-512.png'
].map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const responses = await Promise.all(assets.map(async asset => {
      const url = new URL(asset);
      url.searchParams.set('lp-version', revision);
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error('Arquivo da atualização indisponível: ' + url.pathname);
      return response;
    }));
    const cache = await caches.open(cacheName);
    await Promise.all(assets.map((asset,index) => cache.put(asset,responses[index])));
    await self.skipWaiting();
  })());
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
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const navigation = request.mode === 'navigate';
  if (!navigation && !assets.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (navigation) {
      // HTML atualizado primeiro: evita que o usuário fique preso em versões antigas.
      try {
        const fresh = await fetch(request, {cache:'no-store'});
        if (fresh.ok) {
          await cache.put(shell, fresh.clone());
          return fresh;
        }
      } catch (_) { /* Modo offline */ }
      return (await cache.match(shell)) || Response.error();
    }
    return (await cache.match(request)) || fetch(request);
  })());
});


