// node merge-shot.mjs: sets up a pair and the offer that completes it, buys it, and shoots the shop
// before, during and after the merge at both sizes (shots/merge-*.png)
import { launch, VPS } from './shoot.mjs';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await launch(); const errors = [];
for (const vp of VPS) {
  const page = await b.newPage(); await page.setViewport(vp);
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('file://' + new URL('./index.html', import.meta.url).pathname);
  await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(500);
  await page.evaluate(() => window.__glad.act((L, P) => {
    P.cards.push({ uid: 9001, id: 'JABS', rank: 1, paid: 2 }, { uid: 9002, id: 'JABS', rank: 1, paid: 2 });
    P.deck[3] = 9001; P.bench.push(9002); P.shop[0] = 'JABS'; P.shop[1] = 'BLOCK'; P.gold = 10;
  }));
  await sleep(300);
  const shot = (n) => page.screenshot({ path: new URL(`./shots/merge-${n}-${vp.width}.png`, import.meta.url).pathname });
  await page.evaluate(() => document.querySelector('.offers').scrollIntoView());
  await shot('before');
  const r = await page.evaluate(() => { const e = document.querySelector('.offer.completes'); const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  if (vp.hasTouch) await page.touchscreen.tap(r.x, r.y); else await page.mouse.click(r.x, r.y);
  await sleep(180); await shot('during');
  await sleep(1200); await shot('after');
  const st = await page.evaluate(() => [...document.querySelectorAll('.deck .card .nm, .bench .card .nm')].map(e => e.textContent + (e.parentNode.querySelector('.rk') ? e.parentNode.querySelector('.rk').textContent : '')).join(','));
  console.log(vp.width, st);
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'no errors');
