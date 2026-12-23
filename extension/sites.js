// How to find each site's own skip button. After a site redesign, this is the file to fix.
// Selectors informed by BBQWarrior/streaming-autoskip (MIT) and other open-source extensions.
var Sites = (() => { // var: the file can run again in the same tab after an extension update.
  // Button wording in English, Italian and French.
  const SKIP = /\b(skip|salta|ignora|passer|ignorer|sauter)\b/i;
  const RECAP = /recap|récap|résumé|previously|riepilogo|riassunto|(episodi|puntate) precedenti|épisodes? précédents?|précédemment/i;
  const INTRO = /intro|opening|sigla|générique/i;
  const CREDITS = /credits|crédits|titoli di coda|sigla finale|générique de fin/i;

  function kindFromLabel(label) {
    if (CREDITS.test(label)) return null;
    if (RECAP.test(label)) return 'recap';
    return INTRO.test(label) ? 'intro' : null;
  }

  const shadowOf = (el) => el.shadowRoot ?? chrome.dom?.openOrClosedShadowRoot?.(el) ?? null;
  const labelOf = (el) =>
    `${el.getAttribute('aria-label') ?? ''} ${el.textContent} ${el.getRootNode().host?.textContent ?? ''}`
      .replace(/\s+/g, ' ').trim();
  const isShown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  function byLabel(el) {
    const kind = el && isShown(el) ? kindFromLabel(labelOf(el)) : null;
    return kind && { kind, button: el };
  }

  function netflix() {
    const names = { 'player-skip-intro': 'intro', 'player-skip-recap': 'recap', 'player-skip-preplay': 'recap' };
    for (const [name, kind] of Object.entries(names)) {
      const button = document.querySelector(`[data-uia="${name}"]`);
      if (button && isShown(button)) return { kind, button };
    }
    return null;
  }

  function disney() {
    let el = document;
    for (const selector of ['skip-overlay', 'skip-button', 'button']) {
      el = (el === document ? document : shadowOf(el) ?? el).querySelector(selector);
      if (!el) return byLabel(document.querySelector('button.skip__button')); // Older player.
    }
    return byLabel(el);
  }

  function prime() {
    for (const el of document.querySelectorAll('[class*="skipelement"]')) {
      const match = byLabel(el);
      if (match) return match;
    }
    // The 2026 player has random class names, so only the wording is left.
    const player = document.querySelector('#dv-web-player, .webPlayerSDKContainer') ?? document;
    for (const el of player.querySelectorAll('button, [role="button"]')) {
      const label = labelOf(el);
      if (label.length > 80 || !SKIP.test(label)) continue;
      const match = byLabel(el);
      if (match) return match;
    }
    return null;
  }

  const host = location.hostname;
  const findSkip = host.endsWith('netflix.com') ? netflix : host.endsWith('disneyplus.com') ? disney : prime;

  // Searches the page including shadow roots, where some players hide their parts.
  function deepQuery(selector) {
    const found = [];
    const roots = [document];
    for (const root of roots) {
      found.push(...root.querySelectorAll(selector));
      for (const el of root.querySelectorAll('*')) {
        const shadow = el.localName.includes('-') && shadowOf(el);
        if (shadow) roots.push(shadow);
      }
    }
    return found;
  }

  function findVideos() {
    const videos = [...document.querySelectorAll('video')];
    return videos.length ? videos : deepQuery('video');
  }

  // The player's own pause button. While a video plays it is labelled "Pause", never "Play".
  const PAUSE = /^(pause|pausa|mettre en pause|metti in pausa)\b/i;
  const findPauseButton = () =>
    deepQuery('button, [role="button"]').find((el) => isShown(el) && PAUSE.test(labelOf(el)));

  return { findPauseButton, findSkip, findVideos, kindFromLabel };
})();
