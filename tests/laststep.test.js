// Ecosia is the last resort: these check that everything else is tried first.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { launch, paused } = require('./helpers');

const cases = {
  'a tab that was not refreshed after an update is paused, not redirected': async (app, page) => {
    await app.endIn(700);
    await page.waitForTimeout(5000);
    assert.doesNotMatch(page.url(), /ecosia/);
    assert.equal(await paused(page), true);
  },
  'connecting twice to the same tab leaves one working copy': async (app, page) => {
    await app.worker.evaluate(async () => {
      const [tab] = await siteTabs();
      const { js } = chrome.runtime.getManifest().content_scripts[0];
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: js });
    });
    await app.endIn(700);
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: 'Keep watching' }).click();
    await page.waitForTimeout(1200);
    assert.equal(await paused(page), false);
    assert.equal(await page.locator('[data-streaming-bedtime]').count(), 1);
  },
  'a site that restarts the video for five seconds is outlasted': async (app, page) => {
    await page.evaluate(() => {
      const until = Date.now() + 6000;
      v.addEventListener('pause', () => { if (Date.now() < until) setTimeout(() => v.play(), 20); });
    });
    await app.endIn(700);
    await page.waitForTimeout(10000);
    assert.doesNotMatch(page.url(), /ecosia/);
    assert.equal(await paused(page), true);
  },
  "the site's own pause button is used when pausing the video directly fails": async (app, page) => {
    await page.evaluate(() => {
      let wanted = true;
      v.addEventListener('pause', () => { if (wanted) setTimeout(() => v.play(), 20); });
      const host = document.createElement('toggle-play-pause'), b = document.createElement('button');
      b.setAttribute('aria-label', 'Pausa'); b.textContent = 'II'; b.onclick = () => { wanted = !wanted; if (!wanted) v.pause(); };
      host.attachShadow({ mode: 'open' }).append(b); document.body.append(host);
    });
    await app.endIn(700);
    await page.waitForTimeout(9000);
    assert.doesNotMatch(page.url(), /ecosia/);
    assert.equal(await paused(page), true);
  },
  'Ecosia opens only after 15 seconds of trying, and the popup says why': async (app, page) => {
    await page.evaluate(() => v.addEventListener('pause', () => setTimeout(() => v.play(), 20)));
    await app.endIn(700);
    await page.waitForTimeout(12000);
    assert.doesNotMatch(page.url(), /ecosia/, 'gave up too early');
    await page.waitForURL(/ecosia/, { timeout: 9000 });
    const popup = await app.popup();
    assert.match(await popup.textContent('#last'), /kept restarting/);
  },
};

test('last resort', { concurrency: 4 }, async (t) => {
  await Promise.all(Object.entries(cases).map(([name, run]) => t.test(name, async () => {
    const app = await launch({ connected: !name.includes('not refreshed') });
    try { await run(app, await app.open('disney')); } finally { await app.close(); }
  })));
});
