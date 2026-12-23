// Makes the store images from the real extension over a drawn scene: node store/make-images.js
const { launch } = require('../tests/helpers');
const fs = require('node:fs'), path = require('node:path');
const out = (name) => path.join(__dirname, name);
const icon = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, '../extension/icons/128.png'), 'base64')}`;

const SCENE = `position:fixed;inset:0;background:radial-gradient(circle at 74% 30%,#ffe9b8 0 60px,#ffe9b833 62px,transparent 190px),
  radial-gradient(ellipse 60% 42% at 20% 104%,#151d40 99%,transparent),radial-gradient(ellipse 75% 34% at 80% 106%,#1d2750 99%,transparent),
  linear-gradient(#1a2350,#5a5b92 62%,#d99477)`;
const FONT = 'font-family:system-ui,sans-serif;color:#fff';

(async () => {
  const app = await launch();
  try {
    const page = await app.open('netflix');
    await page.setViewportSize({ width: 1280, height: 800 });
    // Hide the test player behind the scene, but leave it playing.
    await page.evaluate((css) => {
      const scene = document.createElement('div');
      scene.style.cssText = css;
      document.body.append(scene);
    }, SCENE);

    // 1: the warning, exactly as the extension shows it.
    await app.endIn(5 * 60_000);
    await page.waitForSelector('text=Stopping in 5 minutes');
    await page.screenshot({ path: out('screenshot-1.png') });

    // 2: the real menu, enlarged, before and during a timer.
    await app.worker.evaluate(() => clearTimer());
    const popup = await app.popup();
    await popup.setViewportSize({ width: 292, height: 400 });
    await popup.check('#skipIntro');
    await popup.check('#skipRecap');
    const shot = async () => `data:image/png;base64,${(await popup.locator('body').screenshot()).toString('base64')}`;
    const cdp = await app.context.newCDPSession(popup);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 292, height: 400, deviceScaleFactor: 2, mobile: false });
    const setup = await shot();
    await popup.click('text=Start timer');
    await popup.waitForSelector('#running:not([hidden])');
    const running = await shot();

    const art = await app.context.newPage();
    const draw = async (name, width, height, body, scene = SCENE) => {
      await art.setViewportSize({ width, height });
      await art.setContent(`<body style="margin:0;${FONT}"><div style="${scene}"></div><div style="position:relative;width:${width}px;height:${height}px;display:flex;align-items:center;justify-content:center;gap:56px">${body}</div>`);
      await art.waitForTimeout(200);
      await art.screenshot({ path: out(name) });
    };
    const menu = (src) => `<img src="${src}" style="width:380px;border-radius:14px;box-shadow:0 16px 50px #0c1230aa">`;
    const words = (title, text) => `<div style="width:480px;text-shadow:0 2px 12px #0c1230"><h1 style="font-size:54px;line-height:1.1;margin:0 0 20px">${title}</h1><p style="font-size:25px;line-height:1.4;margin:0">${text}</p></div>`;
    await draw('screenshot-2.png', 1280, 800, words('Choose when it stops', 'Pick a time, and skip intros and recaps if you like.') + menu(setup));
    await draw('screenshot-3.png', 1280, 800, words('Still awake?', 'Add 15 minutes or turn the timer off.') + menu(running));
    await draw('promo-440x280.png', 440, 280, `<img src="${icon}" style="width:190px">`, SCENE.replace(/radial-gradient\(circle.*\),$/m, '')); // The icon is the moon here.
  } finally {
    await app.close();
  }
})();
