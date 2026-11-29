// node shoot.mjs practice: screenshots of the practice fight at 1512x800 and 390x844 into shots/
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
if (process.argv[2] === 'practice') {
  const b = await launch(); const errors = [];
  for (const vp of VPS) {
    const page = await b.newPage(); await page.setViewport(vp);
    page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('file://' + new URL('./index.html', import.meta.url).pathname);
    await sleep(500);
    await shot(page, `practice-${vp.width}`);
    await page.click('#pfight');
    await sleep(+process.argv[3] || 6000);
    await shot(page, `practice-fight-${vp.width}`);
    await page.click('[data-skip]');
    await sleep(800);
    await shot(page, `practice-end-${vp.width}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1);
    if (over) errors.push('overflow at ' + vp.width);
  }
  await b.close();
  console.log(errors.length ? errors.join('\n') : 'no errors');
}
