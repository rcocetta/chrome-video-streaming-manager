const { test } = require('node:test');
const assert = require('node:assert/strict');
const { launch, paused } = require('./helpers');

// Each case gets its own browser: they run side by side, and the timer is shared by all tabs.
const cases = {
  'a slow click on "Keep watching" still resumes': async (app, page) => {
    const box = await page.getByRole('button', { name: 'Keep watching' }).boundingBox();
    await page.mouse.move(box.x + 20, box.y + 10);
    await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
    await page.waitForTimeout(700);
    assert.equal(await paused(page), false);
  },
  '"Keep watching" resumes the visible video, not a hidden one': async (app, page) => {
    await page.getByRole('button', { name: 'Keep watching' }).click();
    await page.waitForTimeout(700);
    assert.equal(await paused(page), false);
  },
  'resuming the same spot with a media key is allowed': async (app, page) => {
    await page.evaluate(() => { v.play(); });
    await page.waitForTimeout(1500);
    assert.equal(await paused(page), false);
  },
  'reloading after resuming does not pause again': async (app, page) => {
    await page.mouse.click(300, 280);
    await page.waitForTimeout(300);
    await page.reload(); await page.waitForTimeout(1500);
    assert.equal(await paused(page), false);
  },
  'the stopped message can be closed and the video stays paused': async (app, page) => {
    await page.getByRole('button', { name: 'Close' }).click({ timeout: 3000 });
    await page.waitForTimeout(900);
    assert.equal(await page.getByRole('button', { name: 'Keep watching' }).isVisible(), false);
    assert.equal(await paused(page), true);
  },
  'offers a reload when the player will not resume': async (app, page) => {
    await page.evaluate(() => v.addEventListener('play', () => v.pause()));
    await page.getByRole('button', { name: 'Keep watching' }).click();
    await page.getByRole('button', { name: 'Reload page' }).click({ timeout: 4000 });
    await page.waitForTimeout(1500);
    assert.equal(await paused(page), false);
  },
};

test('after the timer stops', { concurrency: 3 }, async (t) => {
  await Promise.all(Object.keys(cases).map((name) => t.test(name, async () => {
    const app = await launch();
    try {
      const page = await app.open('disney');
      if (name.includes('hidden')) await page.evaluate(() => {
        const h = document.createElement('video'); h.muted = true; h.style.display = 'none'; h.src = v.src;
        document.body.prepend(h); return new Promise((r) => { h.onloadeddata = r; });
      });
      await app.endIn(700);
      await page.getByRole('button', { name: 'Keep watching' }).waitFor();
      await page.waitForTimeout(2300);
      await cases[name](app, page);
    } finally { await app.close(); }
  })));
});
