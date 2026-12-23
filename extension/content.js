(() => {
  // Run once per tab, unless the earlier copy lost its connection because the extension was updated.
  if (globalThis.bedtimeIsAlive?.()) return;
  globalThis.bedtimeIsAlive = () => Boolean(chrome.runtime?.id);

  const TICK_MS = 400;
  const SETTLE_MS = 2000; // Time a click gets to take effect.
  const MAX_TRIES = 3;
  const GUARD_MS = 60_000; // Block autoplay (e.g. next episode) this long after stopping.
  const PRESS_AFTER_MS = 3000; // Then also try the site's own pause button.
  const PATIENCE_MS = 15_000; // Only then leave the page.
  const CALM_MS = 10_000;

  let state = { skipIntro: false, skipRecap: false, endsAt: null, warnAt: null, stoppedAt: null };
  let stopped = false; // Paused by the timer, and the viewer has not resumed since.
  let held = new Map(); // Each video the timer paused, with its position and source.
  let fight = null; // Set while the site keeps restarting what the timer paused.
  let left = false;
  let closed = null; // The message the viewer closed with the x.
  let stuck = false; // The site did not react to "Keep watching".

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const send = (message) => chrome.runtime.sendMessage(message);

  // --- Skipping ---
  let skip = { key: null, landedAt: 0, clickedAt: 0, tries: 0 };

  function mainVideo() {
    // Prefer what is visible (Disney+ keeps hidden extras), then playing, then the longest: ads are short.
    return Sites.findVideos()
      .filter((v) => v.readyState > 0)
      .sort((a, b) => b.checkVisibility() - a.checkVisibility() || a.paused - b.paused || (b.duration || 0) - (a.duration || 0))[0];
  }

  function trySkip() {
    if (!state.skipIntro && !state.skipRecap) return;
    const found = Sites.findSkip();
    if (!found) { skip.tries = 0; return; }
    const video = mainVideo();
    if (!video || video.paused) return;

    const key = `${location.pathname}|${video.currentSrc}|${Math.round(video.duration)}`;
    if (key !== skip.key) skip = { key, landedAt: 0, clickedAt: 0, tries: 0 };
    if (Date.now() - skip.clickedAt < SETTLE_MS) {
      skip.landedAt = Math.max(skip.landedAt, video.currentTime);
      return;
    }
    // Earlier than where a skip already landed: the viewer rewound on purpose. This also prevents loops.
    if (video.currentTime < skip.landedAt - 1) return;
    if (!state[found.kind === 'intro' ? 'skipIntro' : 'skipRecap'] || skip.tries >= MAX_TRIES) return;

    skip.tries++;
    skip.clickedAt = Date.now();
    found.button.click();
    // The button may vanish at once, so record the landing point separately.
    setTimeout(() => { skip.landedAt = Math.max(skip.landedAt, video.currentTime); }, SETTLE_MS / 2);
  }

  // --- Stopping ---
  const playing = () => Sites.findVideos().filter((v) => !v.paused && !v.ended);

  function hold(video) {
    video.pause();
    held.set(video, { time: video.currentTime, src: video.currentSrc });
  }

  // The viewer is awake: let go, also for pages loaded later.
  function release() {
    if (!stopped) return;
    stopped = false;
    chrome.storage.local.set({ stoppedAt: null });
  }

  function stop() {
    stopped = true;
    stuck = false;
    held = new Map();
    fight = null;
    enforce();
  }

  // Continuing from the same spot is a person (media key, headphones). Anything else is autoplay.
  function isSameSpot(video) {
    const spot = held.get(video);
    return spot && spot.src === video.currentSrc && Math.abs(video.currentTime - spot.time) < 5;
  }

  // Runs on every tick after the timer ends. Leaving the page is the very last step.
  function enforce() {
    const now = Date.now();
    const since = now - state.stoppedAt;
    if (!stopped || !state.stoppedAt || since > GUARD_MS) return;
    const running = playing();
    if (!running.length) {
      if (fight && now - fight.last > CALM_MS) fight = null;
      if (since > PATIENCE_MS && !Sites.findVideos().length) leave('noVideo');
      return;
    }
    if (!fight && since > SETTLE_MS && running.some(isSameSpot)) return release();
    if (held.size) {
      fight ??= { start: now, last: now, pressed: 0 };
      fight.last = now;
    }
    running.forEach(hold);
    if (!fight) return;
    if (now - fight.start > PRESS_AFTER_MS && now - fight.pressed > SETTLE_MS) {
      fight.pressed = now;
      // The player ignores a direct pause, so use its own button while it is playing.
      const press = () => { if (stopped && playing().length) Sites.findPauseButton()?.click(); };
      setTimeout(press, 100);
    }
    if (now - fight.start > PATIENCE_MS) leave('keptRestarting');
  }

  function leave(reason) {
    if (left) return;
    left = true;
    send({ type: 'leave', reason });
  }

  async function keepWatching() {
    const paused = [...held.keys()].filter((v) => v.isConnected);
    const videos = paused.length ? paused : [mainVideo()].filter(Boolean);
    release();
    await Promise.allSettled(videos.map((v) => Promise.race([v.play(), wait(1500)])));
    await wait(500);
    stuck = !playing().length;
  }

  // A real click or key press on the page means someone is awake. Our own buttons decide for themselves.
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, (event) => { if (event.isTrusted && !Notice.contains(event)) release(); }, true);
  }

  // --- Message over the video ---
  function updateNotice() {
    const now = Date.now();
    if (stuck) {
      if (playing().length) { stuck = false; return Notice.hide(); }
      return Notice.show('stuck', 'The player did not restart', {
        'Reload page': () => location.reload(),
      }, () => { stuck = false; });
    }
    if (stopped) {
      const id = `stopped ${state.stoppedAt}`;
      if (closed === id || !mainVideo()) return Notice.hide();
      return Notice.show(id, 'Paused by your sleep timer', { 'Keep watching': keepWatching }, () => { closed = id; });
    }
    const left = state.endsAt - now;
    // Show for 20 seconds, then again for the last minute, rather than covering the video throughout.
    const due = state.endsAt && left > 0 && now >= state.warnAt && (now < state.warnAt + 20_000 || left <= 60_000);
    const id = `warning ${state.endsAt}`;
    if (!due || closed === id || !playing().length) return Notice.hide();
    const time = left > 60_000 ? `${Math.ceil(left / 60_000)} minutes` : `${Math.ceil(left / 1000)} seconds`;
    Notice.show(id, `Stopping in ${time}`, {
      '15 more minutes': () => send({ type: 'extend', minutes: 15 }),
      'Turn off timer': () => send({ type: 'cancel' }),
    }, () => { closed = id; });
  }

  // --- Wiring ---
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type === 'stop') {
      state.stoppedAt = message.stoppedAt;
      stop();
    }
    reply({ ok: true }); // Also answers 'ping'.
  });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [key, { newValue }] of Object.entries(changes)) state[key] = newValue;
    if (changes.endsAt?.newValue) stopped = stuck = false; // A new timer was set.
  });
  chrome.storage.local.get(state).then((stored) => {
    state = stored;
    // The site may load a whole new page for the next episode.
    stopped = Boolean(state.stoppedAt) && Date.now() - state.stoppedAt < GUARD_MS;
    const loop = setInterval(() => {
      if (!chrome.runtime?.id) { clearInterval(loop); Notice.hide(); return; } // Extension was updated or removed.
      trySkip();
      enforce();
      updateNotice();
    }, TICK_MS);
  });
})();
