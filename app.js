/* Starmoot: the web app around the game. Offline play, installing, and saving files. */
(function (H) {
  // Inside Claude the host does all of this
  if (window.claude) return;
  const nav = navigator, ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
  let prompt = null;

  // ---------- Offline ----------
  if ('serviceWorker' in nav && window.isSecureContext) {
    nav.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      // A new version that finished downloading last time takes over now, before play starts
      if (!reg.waiting || !nav.serviceWorker.controller) return;
      nav.serviceWorker.addEventListener('controllerchange', () => { if (!H.ui || !H.ui.state()) location.reload(); }, { once: true });
      reg.waiting.postMessage('take over');
    }, () => { });
    // Ask the browser not to clear the saved game when space runs low
    if (nav.storage && nav.storage.persist) nav.storage.persist().catch(() => { });
  }

  // ---------- Installing ----------
  const changed = () => { if (H.app.onchange) H.app.onchange(); };
  addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); prompt = ev; changed(); });
  addEventListener('appinstalled', () => { prompt = null; changed(); });
  function install(dialog) {
    if (prompt) { const p = prompt; prompt = null; p.prompt(); p.userChoice.then(changed, changed); return; }
    dialog(`<h2>Add Starmoot to your Home Screen</h2><p>Open the browser's Share menu, then choose Add to Home Screen. The game then opens full screen and works offline.</p>
      <p>The Home Screen app keeps its own saved game. To bring this one along, save it to a file first, then use Load a save in the app.</p><div class="row"><button class="btn go" data-close>Close</button></div>`);
  }

  // ---------- Save files ----------
  // Resolves to 'saved', 'cancelled' or 'failed'
  async function saveFile(name, text) {
    try {
      // On an iPhone the share sheet has Save to Files; a plain download is unreliable from the Home Screen
      if (ios && nav.canShare) {
        const file = new File([text], name, { type: 'application/json' });
        if (nav.canShare({ files: [file] })) {
          try { await nav.share({ files: [file] }); return 'saved'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
        }
      }
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      return 'saved';
    } catch (e) { return 'failed'; }
  }

  H.app = { canInstall: () => !installed() && (!!prompt || ios), install, saveFile, onchange: null };
})(globalThis.H);
