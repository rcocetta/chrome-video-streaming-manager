const $ = (id) => document.getElementById(id);
const chips = [...document.querySelectorAll('.chips button')];
let endsAt = null;

function render() {
  const left = endsAt - Date.now();
  const running = left > 0;
  $('setup').hidden = running;
  $('running').hidden = !running;
  for (const chip of chips) chip.setAttribute('aria-pressed', chip.value === $('minutes').value);
  if (!running) return;
  const seconds = Math.ceil(left / 1000);
  $('count').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('until').textContent = `Stops at ${new Date(endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

async function send(message) {
  const result = await chrome.runtime.sendMessage(message);
  $('error').hidden = result.ok;
  $('error').textContent = result.ok ? '' : result.error;
}

for (const chip of chips) chip.addEventListener('click', () => { $('minutes').value = chip.value; render(); });
$('minutes').addEventListener('input', render);
$('setup').addEventListener('submit', (event) => {
  event.preventDefault();
  const minutes = Number($('minutes').value);
  chrome.storage.local.set({ lastMinutes: minutes });
  send({ type: 'start', minutes });
});
$('more').addEventListener('click', () => send({ type: 'extend', minutes: 15 }));
$('cancel').addEventListener('click', () => send({ type: 'cancel' }));
for (const id of ['skipIntro', 'skipRecap']) {
  $(id).addEventListener('change', () => chrome.storage.local.set({ [id]: $(id).checked }));
}

chrome.storage.onChanged.addListener((changes) => {
  if ('endsAt' in changes) { endsAt = changes.endsAt.newValue; render(); }
});
chrome.storage.local.get({ endsAt: null, lastMinutes: 45, skipIntro: false, skipRecap: false, lastLeave: null }).then((stored) => {
  endsAt = stored.endsAt;
  $('minutes').value = stored.lastMinutes;
  $('skipIntro').checked = stored.skipIntro;
  $('skipRecap').checked = stored.skipRecap;
  const reasons = {
    keptRestarting: 'the site kept restarting the video',
    noVideo: 'the video could not be found',
    noAccess: 'the page could not be controlled',
  };
  const { reason, at } = stored.lastLeave ?? {};
  $('last').hidden = !reason || Date.now() - at > 24 * 3600_000;
  $('last').textContent = `Last time, Ecosia opened because ${reasons[reason]}.`;
  render();
  setInterval(render, 1000);
});
