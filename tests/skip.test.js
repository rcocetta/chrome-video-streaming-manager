const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, clicks } = require('./helpers');
let app;
before(async () => { app = await launch(); });
after(() => app.close());

const CASES = [
  ['netflix', 'intro', 'anything', 'player-skip-intro'], ['netflix', 'recap', 'anything', 'player-skip-recap'], ['netflix', 'recap', 'anything', 'player-skip-preplay'],
  ['disney', 'intro', 'Skip Intro'], ['disney', 'intro', "Passer l'intro"], ['disney', 'intro', 'Salta intro'],
  ['disney', 'recap', 'Skip Recap'], ['disney', 'recap', 'Passer le résumé'], ['disney', 'recap', 'Salta riepilogo'],
  ['prime', 'intro', 'Skip Intro', 'atvwebplayersdk-skipelement-button'], ['prime', 'recap', 'Skip Recap', 'atvwebplayersdk-skipelement-button'],
  ['prime', 'intro', "Passer l'intro", 'f13imzm1'], ['prime', 'recap', 'Passer le récapitulatif', 'f13imzm1'],
  ['prime', 'intro', 'Salta intro', 'f13imzm1'], ['prime', 'recap', 'Salta il riassunto', 'f13imzm1'],
  ['disney', null, 'Skip Credits'], ['prime', null, 'Passer le générique de fin', 'f13imzm1'], ['prime', null, 'Salta i titoli di coda', 'f13imzm1'], ['prime', null, 'Skip ad', 'f13imzm1'],
];

for (const setting of ['intro', 'recap', 'none']) {
  test(`only the ticked kind is skipped: ${setting}`, async () => {
    await app.set({ skipIntro: setting === 'intro', skipRecap: setting === 'recap' });
    await Promise.all(CASES.map(async ([site, kind, label, name]) => {
      const page = await app.open(site);
      await page.evaluate((a) => show(...a), [site, label, name]);
      await page.waitForTimeout(1500);
      assert.equal(await clicks(page), kind === setting ? 1 : 0, `${site} "${label}" ${name ?? ''}`);
      await page.close();
    }));
  });
}

test('rewinding into a skipped intro lets it play, and later segments still skip', async () => {
  await app.set({ skipIntro: true, skipRecap: true });
  const page = await app.open('prime');
  const show = (label) => page.evaluate((l) => window.show('prime', l, 'f1'), label);
  await show('Skip Recap'); await page.waitForTimeout(2600);
  assert.equal(await clicks(page), 1);
  await page.evaluate(() => { v.currentTime = 5; }); await show('Skip Recap'); await page.waitForTimeout(2600);
  assert.equal(await clicks(page), 1, 'rewound');
  await page.evaluate(() => { v.currentTime = 90; }); await show('Skip Intro'); await page.waitForTimeout(1000);
  assert.equal(await clicks(page), 2, 'later intro');
  await page.close();
});

test('a button that does nothing is tried three times at most', async () => {
  await app.set({ skipIntro: true });
  const page = await app.open('netflix');
  await page.evaluate(() => { works = false; show('netflix', 'x', 'player-skip-intro'); });
  await page.waitForTimeout(9500);
  assert.equal(await clicks(page), 3);
  await page.close();
});
