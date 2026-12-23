const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, paused, SITES } = require('./helpers');
let app;
before(async () => { app = await launch(); });
after(() => app.close());
const closeAll = (pages) => Promise.all(pages.map((p) => p.close()));

test('pauses every site and stays on the page', async () => {
  const pages = await Promise.all(SITES.map(app.open));
  await app.endIn(1500);
  await pages[0].waitForTimeout(5000);
  for (const page of pages) { assert.equal(await paused(page), true); assert.doesNotMatch(page.url(), /ecosia/); }
  assert.equal(await app.get('endsAt'), null);
  await pages[0].evaluate(() => { v.currentTime = 100; v.play(); });
  await pages[0].waitForTimeout(1000);
  assert.equal(await paused(pages[0]), true, 'autoplay after stopping is blocked');
  await pages[0].getByRole('button', { name: 'Keep watching' }).click();
  await pages[0].waitForTimeout(1000);
  assert.equal(await paused(pages[0]), false, 'the viewer can resume');
  await closeAll(pages);
});

test('warning shows in fullscreen, extends and cancels', async () => {
  const page = await app.open('disney');
  await page.locator('#dv-web-player').evaluate((el) => { el.onclick = () => el.requestFullscreen(); });
  await page.locator('video').click();
  await page.waitForFunction(() => document.fullscreenElement);
  await app.endIn(50_000);
  const more = page.getByRole('button', { name: '15 more minutes' });
  await page.waitForTimeout(700);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/fullscreen.png` });
  await more.click({ timeout: 4000 });
  await page.waitForTimeout(900);
  assert.equal(await more.isVisible(), false);
  const left = (await app.get('endsAt')) - Date.now();
  assert.ok(left > 15 * 60_000 && left < 16 * 60_000, String(left));
  await app.endIn(50_000);
  await more.waitFor();
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole('button', { name: 'Turn off timer' }).click();
  await page.waitForTimeout(500);
  assert.equal(await app.get('endsAt'), null);
  assert.equal(await paused(page), false);
  await page.close();
});

test('the warning can be closed, stays closed, and the timer still stops the video', async () => {
  const page = await app.open('disney');
  await app.endIn(4500);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(1200);
  assert.equal(await page.getByRole('button', { name: '15 more minutes' }).isVisible(), false);
  assert.equal(await paused(page), false);
  await page.getByRole('button', { name: 'Keep watching' }).waitFor({ timeout: 8000 });
  assert.equal(await paused(page), true);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/stopped.png` });
  await page.close();
});
