// shared by check.mjs: Chrome for Testing through puppeteer-core, the two sizes, screenshots into shots/
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
const PUP = '/Users/martin/Work/fun/animal-kingdom/game/animal_kingdom/web/test/node_modules/puppeteer-core';
const CH = process.env.HOME + '/.cache/puppeteer/chrome';
const puppeteer = createRequire(import.meta.url)(PUP);
const ver = readdirSync(CH).sort().pop();
export const exe = `${CH}/${ver}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
export const launch = () => puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] });
export const VPS = [{ width: 1512, height: 800 }, { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }];
const shot = (page, name) => page.screenshot({ path: new URL(`./shots/${name}.png`, import.meta.url).pathname });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// node shoot.mjs look: a quick look at the shop, the armoury and a fight at both sizes
if (process.argv[2] === 'look') {
  const b = await launch(); const errors = [];
  for (const vp of VPS) {
    const page = await b.newPage(); await page.setViewport(vp);
    page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('file://' + new URL('./index.html', import.meta.url).pathname);
    await page.evaluate(() => localStorage.clear()); await page.reload();
    await sleep(600);
    for (let r = 0; r < (+process.argv[3] || 0); r++) {
      await page.evaluate(() => window.__glad.autoShop()); await sleep(200);
      await page.click('#fight'); await sleep(1500);
      await page.evaluate(() => document.querySelector('[data-skip]').click()); await sleep(300);
      await page.evaluate(() => document.getElementById('tores').click()); await sleep(200);
      await page.evaluate(() => document.getElementById('next').click()); await sleep(1200);
    }
    await page.evaluate(() => window.__glad.autoShop()); await sleep(1500);
    await shot(page, `look-shop-${vp.width}`);
    await page.evaluate(() => document.querySelector('[data-slot]').click()); await sleep(300);
    await shot(page, `look-armoury-${vp.width}`);
    await page.evaluate(() => document.querySelector('#armoury [data-close]').click()); await sleep(200);
    await page.evaluate(() => document.getElementById('fight').click());
    await sleep(+process.argv[4] || 7000);
    await shot(page, `look-fight-${vp.width}`);
    await page.evaluate(() => document.querySelector('[data-skip]').click()); await sleep(600);
    await shot(page, `look-account-${vp.width}`);
  }
  await b.close();
  console.log(errors.length ? errors.join('\n') : 'no errors');
}
