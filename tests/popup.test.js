const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('./helpers');
let app;
before(async () => { app = await launch(); });
after(() => app.close());

test('popup starts, extends and cancels a timer, and saves the checkboxes', async () => {
  const page = await app.popup();
  assert.equal(await page.isChecked('#skipIntro'), false);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/popup1.png` });
  await page.fill('#minutes', '37');
  await page.click('text=Start timer');
  await page.waitForSelector('#running:not([hidden])');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/popup2.png` });
  const minutesLeft = async () => ((await app.get('endsAt')) - Date.now()) / 60_000;
  assert.ok(Math.abs((await minutesLeft()) - 37) < 0.1);
  assert.equal(await app.worker.evaluate(() => chrome.action.getBadgeText({})), '37m');
  await page.click('#more'); await page.waitForTimeout(300);
  assert.ok(Math.abs((await minutesLeft()) - 52) < 0.1);
  await page.click('#cancel'); await page.waitForSelector('#setup:not([hidden])');
  assert.equal(await app.worker.evaluate(() => chrome.alarms.getAll().then((a) => a.length)), 0);
  await page.check('#skipRecap'); await page.reload(); await page.waitForTimeout(200);
  assert.equal(await page.isChecked('#skipRecap'), true);
  assert.equal(await page.inputValue('#minutes'), '37');
});

test('the extension contacts no server', () => {
  assert.deepEqual([...app.origins], []);
});
