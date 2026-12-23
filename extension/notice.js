// The small message over the video. A popover sits in the browser's top layer, above the player.
var Notice = (() => { // var: the file can run again in the same tab after an extension update.
  let host, text, buttons, close;

  function build() {
    host = document.createElement('div');
    host.dataset.streamingBedtime = '';
    host.popover = 'manual';
    host.style.cssText = 'position:fixed;inset:24px auto auto 50%;transform:translateX(-50%);margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:auto';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      section{position:relative;width:min(430px,calc(100vw - 32px));box-sizing:border-box;padding:16px 18px;border-radius:8px;background:#f8f9fd;color:#1b2342;font:17px/1.4 "Segoe UI",system-ui,sans-serif;box-shadow:0 10px 30px #0c123080}
      p{margin:0;padding-right:34px;font-weight:600}div{display:flex;gap:8px;margin-top:12px}
      div button{flex:1;border:0;border-radius:6px;padding:10px;font:inherit;font-weight:600;cursor:pointer;background:#d3daeb;color:#1b2342}
      div button:first-child{background:#232c55;color:#fff}#close{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:6px;background:none;color:#1b2342;font:24px/1 system-ui;cursor:pointer}#close:hover{background:#d3daeb}
      button:focus-visible{outline:3px solid #3f66e0;outline-offset:2px}
    </style><section><p role="status"></p><button id="close" aria-label="Close">×</button><div></div></section>`;
    text = root.querySelector('p');
    buttons = root.querySelector('div');
    close = root.querySelector('#close');
    // Keep the player from treating our clicks as play/pause.
    for (const type of ['click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'keydown', 'keyup']) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }
    document.addEventListener('fullscreenchange', () => { if (shown) place(); });
  }

  let shown = null;

  // In fullscreen, Chrome ignores clicks on anything outside the fullscreen element, so live inside it.
  function place() {
    const full = document.fullscreenElement;
    const parent = full && full.localName !== 'video' ? full : document.documentElement;
    if (host.parentNode !== parent) parent.append(host); // Moving a popover closes it.
    if (!host.matches(':popover-open')) host.showPopover();
  }

  function show(id, message, actions, onClose) {
    if (!host) build();
    if (text.textContent !== message) text.textContent = message;
    if (shown !== id) {
      close.onclick = () => { onClose(); hide(); };
      buttons.replaceChildren(...Object.entries(actions).map(([label, run]) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.addEventListener('click', run);
        return button;
      }));
    }
    shown = id;
    place();
  }

  function hide() {
    shown = null;
    if (host?.matches(':popover-open')) host.hidePopover();
  }

  const contains = (event) => Boolean(host) && event.composedPath().includes(host);

  return { show, hide, contains };
})();
