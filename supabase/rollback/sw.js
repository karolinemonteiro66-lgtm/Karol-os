// Publique este arquivo na raiz junto da versão 3.6 somente em um rollback aprovado.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const prefix = `karol-os:${self.registration.scope}:`;
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix)).map(name => caches.delete(name)));
    await self.registration.unregister();
  })());
});
