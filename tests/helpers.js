// Runs the real extension in Chromium against imitation players. No request reaches the real sites.
const { chromium } = require('playwright');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const source = path.resolve(__dirname, '../extension');

const URLS = {
  netflix: 'https://www.netflix.com/watch/1',
  disney: 'https://www.disneyplus.com/play/1',
  prime: 'https://www.primevideo.com/detail/1',
};

// A real, seekable 200-second silent recording. show() puts up a skip button that jumps ahead by 60 seconds.
const PLAYER = `<!doctype html><body style="margin:0"><div id="dv-web-player"><video muted style="width:100%;height:300px"></video><div id="slot"></div></div><script>
const v=document.querySelector('video'),rate=3000,size=rate*200,wav=new Uint8Array(44+size).fill(128),d=new DataView(wav.buffer);
const str=(at,t)=>[...t].forEach((ch,i)=>wav[at+i]=ch.charCodeAt());
str(0,'RIFF');d.setUint32(4,36+size,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,rate,true);d.setUint32(28,rate,true);d.setUint16(32,1,true);d.setUint16(34,8,true);str(36,'data');d.setUint32(40,size,true);
v.src=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));v.play();window.clicks=0;window.works=true;
const hit=()=>{clicks++;if(works){v.currentTime+=60;slot.replaceChildren()}};
window.show=(site,label,name)=>{slot.replaceChildren();
 if(site==='disney'){const o=document.createElement('skip-overlay'),s=document.createElement('skip-button'),b=document.createElement('button');b.textContent=label;b.onclick=hit;s.attachShadow({mode:'open'}).append(b);o.attachShadow({mode:'open'}).append(s);slot.append(o);return}
 const b=document.createElement('button');b.textContent=label;b.onclick=hit;if(site==='netflix')b.dataset.uia=name;else b.className=name||'';slot.append(b)};
</script>`;

// connected: false imitates tabs that were open before the extension was installed or updated.
async function launch({ connected = true } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bedtime-'));
  let extension = source;
  if (!connected) {
    extension = path.join(profile, 'extension');
    fs.cpSync(source, extension, { recursive: true });
    const file = path.join(extension, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(file));
    manifest.content_scripts[0].matches = ['https://www.netflix.com/never/*'];
    fs.writeFileSync(file, JSON.stringify(manifest));
  }
  const context = await chromium.launchPersistentContext(profile, {
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chromium' }),
    headless: true,
    args: ['--headless=new', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const origins = new Set();
  context.on('request', (r) => { if (r.url().startsWith('http')) origins.add(new URL(r.url()).origin); });
  await context.route('http*://**/*', (route) => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: 'text/html', body: route.request().url().includes('ecosia') ? 'ecosia' : PLAYER })
    : route.abort());
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  return {
    context, worker, origins,
    set: (values) => worker.evaluate((v) => chrome.storage.local.set(v), values),
    get: (key) => worker.evaluate((k) => chrome.storage.local.get(k).then((r) => r[k]), key),
    // Ends the timer in `ms`, with the warning due immediately.
    endIn: (ms) => worker.evaluate((ms) => setTimer(Date.now() + ms, Date.now()), ms),
    async open(site) { const page = await context.newPage(); await page.goto(URLS[site]); await page.waitForTimeout(300); return page; },
    popup: async () => { const page = await context.newPage(); await page.goto(new URL('popup.html', worker.url()).href); return page; },
    async close() { await context.close(); fs.rmSync(profile, { recursive: true, force: true }); },
  };
}
const clicks = (page) => page.evaluate(() => window.clicks);
const paused = (page) => page.evaluate(() => v.paused);
module.exports = { launch, clicks, paused, SITES: Object.keys(URLS) };
