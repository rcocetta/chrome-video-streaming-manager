// Owns the timer. Storage holds { endsAt, warnAt, stoppedAt }; pages and the popup read it.
const FALLBACK_URL = 'https://www.ecosia.org/';
const MINUTE = 60_000;

async function setTimer(endsAt, warnAt) {
  await chrome.storage.local.set({ endsAt, warnAt, stoppedAt: null });
  await chrome.alarms.create('stop', { when: endsAt });
  await chrome.alarms.create('badge', { periodInMinutes: 1 });
  await updateBadge();
}

async function startTimer(minutes) {
  if (!(minutes > 0 && minutes <= 600)) throw new RangeError('Minutes must be between 1 and 600');
  const endsAt = Date.now() + minutes * MINUTE;
  // Warn five minutes before the end, or halfway through a short timer.
  await setTimer(endsAt, endsAt - Math.min(5, minutes / 2) * MINUTE);
}

async function extendTimer(minutes) {
  const { endsAt } = await chrome.storage.local.get('endsAt');
  const newEnd = Math.max(endsAt ?? 0, Date.now()) + minutes * MINUTE;
  await setTimer(newEnd, newEnd - 5 * MINUTE);
}

async function clearTimer(stoppedAt = null) {
  await chrome.storage.local.set({ endsAt: null, warnAt: null, stoppedAt });
  await chrome.alarms.clear('stop');
  await chrome.alarms.clear('badge');
  await updateBadge();
}

async function updateBadge() {
  const { endsAt } = await chrome.storage.local.get('endsAt');
  const left = endsAt ? Math.max(1, Math.ceil((endsAt - Date.now()) / MINUTE)) : 0;
  await chrome.action.setBadgeBackgroundColor({ color: '#f4b740' });
  await chrome.action.setBadgeText({ text: left ? `${left}m` : '' });
}

// Tabs that were open before the extension was installed or updated have no working page script yet.
async function ensureScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'ping' });
  } catch {
    const { js } = chrome.runtime.getManifest().content_scripts[0];
    await chrome.scripting.executeScript({ target: { tabId }, files: js });
  }
}

const siteTabs = () => chrome.tabs.query({ url: chrome.runtime.getManifest().host_permissions });

async function leaveTab(tab, reason) {
  // Without a video we can see, only leave if the tab is really making sound.
  if (reason === 'noVideo' && !tab.audible) return;
  await chrome.storage.local.set({ lastLeave: { reason, at: Date.now() } });
  await chrome.tabs.update(tab.id, { url: FALLBACK_URL });
}

// The page script does the pausing, and asks to leave only if everything else failed.
async function stopTab(tab, stoppedAt) {
  if (tab.discarded) return; // Unloaded by Chrome, so nothing is playing.
  try {
    await ensureScript(tab.id);
    await chrome.tabs.sendMessage(tab.id, { type: 'stop', stoppedAt });
  } catch {
    if (tab.audible) await leaveTab(tab, 'noAccess');
  }
}

async function stopPlayback() {
  const { endsAt } = await chrome.storage.local.get('endsAt');
  // The timer may have been extended or turned off just as the alarm fired.
  if (!endsAt || endsAt > Date.now() + 1000) return;
  const stoppedAt = Date.now();
  await clearTimer(stoppedAt);
  await Promise.allSettled((await siteTabs()).map((tab) => stopTab(tab, stoppedAt)));
}

chrome.alarms.onAlarm.addListener((alarm) => (alarm.name === 'stop' ? stopPlayback() : updateBadge()));

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const actions = {
    start: () => startTimer(message.minutes),
    extend: () => extendTimer(message.minutes),
    cancel: () => clearTimer(),
    leave: async () => leaveTab(await chrome.tabs.get(sender.tab.id), message.reason),
  };
  if (!actions[message.type]) return;
  actions[message.type]().then(() => reply({ ok: true }), (error) => reply({ ok: false, error: error.message }));
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  await Promise.allSettled((await siteTabs()).filter((tab) => !tab.discarded).map((tab) => ensureScript(tab.id)));
});

// After a browser restart, restore a running timer and drop one that ended while Chrome was closed.
chrome.runtime.onStartup.addListener(async () => {
  const { endsAt, warnAt } = await chrome.storage.local.get(['endsAt', 'warnAt']);
  if (endsAt > Date.now()) await setTimer(endsAt, warnAt);
  else await clearTimer();
});
