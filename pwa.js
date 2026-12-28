/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — pwa.js
   Service worker registration, install button, offline banner.
   Independent of Firebase so it works even if the SDK fails to load.
═══════════════════════════════════════════════════════════ */

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .catch(e => console.warn('[PWA] Service worker registration failed:', e.message));
}

// ─── Install button ───────────────────────────────────────────

const installButtons = document.querySelectorAll('[data-install-app]');
const showInstall    = show => installButtons.forEach(b => b.classList.toggle('hidden', !show));

const isInstalled = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// iPadOS reports itself as a Mac, so check for touch as well.
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let installPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); // we show our own button instead of the browser's banner
  installPrompt = e;
  showInstall(true);
});

window.addEventListener('appinstalled', () => {
  installPrompt = null;
  showInstall(false);
});

// iOS has no install prompt; the button explains the manual steps.
if (isIOS && !isInstalled) showInstall(true);

installButtons.forEach(btn => btn.addEventListener('click', async () => {
  window.closeMobileNav?.();
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null; // a prompt can only be used once
    showInstall(false);
    await prompt.prompt();
  } else {
    window.Modal?.open(`
      <div class="modal-header">
        <div class="modal-title">Install Shadow of Salem</div>
        <button type="button" class="modal-close" onclick="Modal.close()" aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <ol class="install-steps">
          <li>Tap the <strong>Share</strong> button in your browser.</li>
          <li>Choose <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong>.</li>
        </ol>
      </div>`);
  }
}));

// ─── Offline banner ───────────────────────────────────────────

const banner       = document.getElementById('offline-banner');
const updateBanner = () => banner.classList.toggle('hidden', navigator.onLine);
window.addEventListener('online',  updateBanner);
window.addEventListener('offline', updateBanner);
updateBanner();
