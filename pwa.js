const installButton = document.getElementById('showInstall');
const installDialog = document.getElementById('installDialog');
const standalone = matchMedia('(display-mode: standalone)');
let installPrompt;

function updateInstallButton() {
  installButton.hidden = standalone.matches || navigator.standalone === true;
}

updateInstallButton();
standalone.addEventListener?.('change', updateInstallButton);
window.addEventListener('appinstalled', () => {
  installPrompt = undefined;
  installButton.hidden = true;
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
installButton.addEventListener('click', async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') return;
    } catch {
      // As instruções continuam disponíveis se o sistema recusar o prompt.
    }
  }
  installDialog.showModal();
});

if ('serviceWorker' in navigator) {
  const serviceWorker = navigator.serviceWorker;
  serviceWorker.addEventListener('controllerchange', () => {
    // Uma recarga por aba quando a nova versão assumir o controle.
    if (!sessionStorage.getItem('lp-sw-reloaded')) {
      sessionStorage.setItem('lp-sw-reloaded', '1');
      window.location.reload();
    }
  });
  serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    if (!registration) return;
    const checkForUpdate = () => {
      if (navigator.onLine && !document.hidden) registration.update().catch(() => {});
    };
    window.addEventListener('pageshow', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    document.addEventListener('visibilitychange', checkForUpdate);
    checkForUpdate();
  }).catch(error => console.warn('Não foi possível preparar o acesso offline.', error));
}
