// node check.mjs [desktop lobbies=2] [phone lobbies=1]: plays whole lobbies through the built index.html
// in headless Chrome for Testing, clicking, tapping and dragging like a player. The first desktop
// lobby and the phone lobby are played like a beginner (random buys, drags, swaps, stat steps, gear,
// rerolls, the lock, selling, a reload, watching other fights). The others are shopped by the Reader
// bot through window.__glad.autoShop, and from round 4 a test hook keeps the player's life at 20 or
// more until round 12, so late fights are seen. Every screen is checked for script errors, horizontal
// overflow, desktop vertical overflow, clipped panels, overlapping moves, and card parts that touch.
// Screenshots go to shots/.
import { launch, VPS } from './shoot.mjs';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const want = [+process.argv[2] || 2, +process.argv[3] || 1];
const errors = [], results = [];
const b = await launch();
for (const [vi, vp] of VPS.entries()) {
  if (!want[vi]) continue;
  const page = await b.newPage(); await page.setViewport(vp);
  page.on('pageerror', e => errors.push(vp.width + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(vp.width + ': ' + m.text()); });
  await page.goto('file://' + new URL('./index.html', import.meta.url).pathname);
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await sleep(400);
  const shot = (name) => page.screenshot({ path: new URL(`./shots/${name}-${vp.width}.png`, import.meta.url).pathname });
  const desk = vp.width > 700;
  const layout = async (where) => {
    const r = await page.evaluate((desk) => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('horizontal overflow');
      if (desk && document.documentElement.scrollHeight > innerHeight + 1) out.push('vertical overflow');
      const s = document.getElementById('screen');
      if (s.scrollWidth > s.clientWidth + 1) out.push('screen scrolls sideways');
      if (desk) {
        if (s.scrollHeight > s.clientHeight + 1) out.push('screen scrolls');
        for (const el of s.querySelectorAll('section, aside, .scout, .results, .pairs')) if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) out.push('clipped ' + el.className);
        const top = document.getElementById('top'); if (top.scrollWidth > top.clientWidth + 1) out.push('top bar overflows');
      }
      if (document.querySelector('body > .dragghost, .lifted')) out.push('stray drag ghost');
      for (const row of document.querySelectorAll('.row, .lastdeck')) {
        const cs = [...row.querySelectorAll(':scope > .card, :scope > .slotc')].filter(c => !c.classList.contains('now')).map(c => c.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        for (let i = 0; i + 1 < cs.length; i++) if (Math.abs(cs[i].top - cs[i + 1].top) < 2 && cs[i].right > cs[i + 1].left + 1) { out.push('overlap in ' + row.className); break; }
        for (const c of cs) if (c.right > innerWidth + 1 || c.left < -1) { out.push('move off screen in ' + row.className); break; }
      }
      // every part of a card stays clear of every other part
      const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return e.matches('.nm, .tx, .tm, .num') ? a : b; };
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      cards: for (const c of document.querySelectorAll('.card:not(.back):not(.s):not(.empty)')) {
        if (c.closest('.dragghost') || c.classList.contains('flyin') || c.classList.contains('merged') || c.classList.contains('fresh')) continue;
        const parts = [...c.querySelectorAll(':scope > .nm, :scope > .tm, :scope > .num, :scope > .tx, :scope > .trip, :scope > .pr, :scope > .rk')];
        const cr = c.getBoundingClientRect();
        for (const p of parts) { const a = box(p); if (a.width && (a.right > cr.right + 1 || a.bottom > cr.bottom + 1 || a.left < cr.left - 1)) { out.push('card part outside its card: ' + p.className + ' on ' + (c.querySelector('.nm') || {}).textContent); break cards; } }
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
          const a = box(parts[i]), b = box(parts[j]);
          if (a.width && b.width && hit(a, b)) { out.push(`card parts touch: ${parts[i].className} / ${parts[j].className} on ${(c.querySelector('.nm') || {}).textContent}`); break cards; }
        }
      }
      for (const el of document.querySelectorAll('.gp, .srow, .ar, .step')) if (el.scrollWidth > el.clientWidth + 2) { out.push('text overflows ' + el.className); break; }
      const fv = document.getElementById('fv');
      if (fv && fv.dataset.hidden && !document.getElementById('account')) {
        const shown = [...document.querySelectorAll('#row1 .card:not(.back)')].length, known = +fv.dataset.known;
        if (shown > known) out.push(`his row shows ${shown} moves, ${known} played`);
      }
      return out;
    }, desk);
    for (const e of r) errors.push(`${vp.width} ${where}: ${e}`);
  };
  const view = () => page.evaluate(() => document.querySelector('.shop') ? 'shop' : document.querySelector('.fv') ? 'fight' : document.querySelector('.results') ? 'results' : document.querySelector('.end') ? 'end' : 'none');
  const st = () => page.evaluate(() => window.__glad.state());
  const tap = async (x, y) => { if (vp.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  const center = (sel) => page.evaluate((sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  let lobbies = 0, drags = 0, reloaded = false, rounds = 0, extras = { step: 0, gear: 0, lock: 0, sell: 0, merge: 0 }, watched = 0;
  const shots = new Set();
  const once = async (name, cond = true) => { if (cond && !shots.has(name)) { shots.add(name); await shot(name); } };
  const t0 = Date.now();
  while (lobbies < want[vi] && Date.now() - t0 < 1500000) {
    const v = await view(), auto = lobbies >= 1, s = await st();
    if (v === 'shop') {
      if (auto) {
        await page.evaluate((r) => { window.__glad.autoShop(); if (r >= 4 && r < 12) window.__glad.test({ life: 20 }); }, s.round);
        await sleep(150);
      } else {
        // scout someone
        await page.evaluate(() => { const p = [...document.querySelectorAll('.pt:not(.me)')]; p[Math.floor(Math.random() * p.length)].click(); });
        for (let k = 0; k < 10; k++) {
          const did = await page.evaluate(() => {
            const offers = [...document.querySelectorAll('.offer:not(.cant)')], rr = document.getElementById('reroll'), gold = +document.getElementById('gold').textContent;
            const x = Math.random();
            if (gold >= 4 && x < 0.15) { const b = [...document.querySelectorAll('.step:not(:disabled)')]; if (b.length) { b[Math.floor(Math.random() * b.length)].click(); return 'step'; } }
            if (gold >= 10 && x < 0.22) { const b = [...document.querySelectorAll('.gp:not(:disabled):not(.worn)')]; if (b.length) { b[Math.floor(Math.random() * b.length)].click(); return 'gear'; } }
            if (x < 0.27) { document.getElementById('lock').click(); return 'lock'; }
            if (x < 0.34 && document.querySelector('.bench [data-uid]')) return 'sell';
            if (offers.length && x < 0.85) return 'offer';
            if (rr && !rr.disabled && gold >= 2 && x < 0.95) { rr.click(); return 'reroll'; }
            return offers.length ? 'offer' : null;
          });
          if (!did) break;
          if (did in extras) extras[did]++;
          if (did === 'sell') {
            const a = await center('.bench [data-uid]'), z = await center('.sell');
            if (desk) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x + 20, a.y, { steps: 3 }); await page.mouse.move(z.x, z.y, { steps: 6 }); await page.mouse.up(); drags++; }
            else { await tap(a.x, a.y); await sleep(60); await tap(z.x, z.y); }
            await sleep(60);
          }
          if (did === 'offer') {
            const box = await page.evaluate(() => { const o = [...document.querySelectorAll('.offer:not(.cant)')]; const e = o[Math.floor(Math.random() * o.length)]; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            if (desk && Math.random() < 0.4) {
              const to = await page.evaluate(() => { const d = [...document.querySelectorAll('.deck [data-i]')]; const e = d[Math.floor(Math.random() * d.length)]; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
              await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 20, box.y + 20, { steps: 3 }); await page.mouse.move(to.x, to.y, { steps: 6 }); await page.mouse.up(); drags++;
            } else await tap(box.x, box.y);
          }
          await sleep(40);
          if (await page.evaluate(() => !!document.querySelector('.card.merged'))) { extras.merge++; await once('merge', true); }
        }
        // reorder: drag on desktop, tap-tap on the phone
        const pos = await page.evaluate(() => { const d = [...document.querySelectorAll('.deck [data-i]')]; const a = d[0].getBoundingClientRect(), z = d[d.length - 1].getBoundingClientRect(); return { a: { x: a.left + a.width / 2, y: a.top + a.height / 2 }, z: { x: z.left + z.width / 2, y: z.top + z.height / 2 } }; });
        if (desk) { await page.mouse.move(pos.a.x, pos.a.y); await page.mouse.down(); await page.mouse.move(pos.a.x + 30, pos.a.y, { steps: 3 }); await page.mouse.move(pos.z.x, pos.z.y, { steps: 8 }); await page.mouse.up(); drags++; }
        else { const a = await center('.deck [data-i="0"]'); await tap(a.x, a.y); await sleep(60); const z = await center('.deck [data-i="3"]'); await tap(z.x, z.y); }
        const sw = await page.evaluate(() => !!document.querySelector('.bench [data-i]'));
        if (sw) { const a = await center('.deck [data-i="5"]'); await tap(a.x, a.y); await sleep(60); const z = await center('.bench [data-i]'); await tap(z.x, z.y); }
        await sleep(80);
        if (!reloaded && rounds === 3) { reloaded = true; await page.reload(); await sleep(600); continue; }
      }
      await layout('shop r' + s.round);
      await once('shop', s.round >= 4);
      await once('shop-late', s.round >= 9);
      const fb = await center('#fight');
      if (!fb) { errors.push(vp.width + ' no fight button'); break; }
      await sleep(100); await tap(fb.x, fb.y);
      for (let k = 0; k < 100 && (await view()) === 'shop'; k++) await sleep(100);
      continue;
    }
    if (v === 'fight') {
      const watchLong = (!shots.has('fight') && s.round >= 4) || (!shots.has('fight-late') && s.round >= 9);
      if (watchLong) {
        await sleep(3000); await layout('fight r' + s.round);
        await sleep(4000); await layout('fight r' + s.round);
        await once(shots.has('fight') ? 'fight-late' : 'fight');
      } else { await sleep(500); await layout('fight r' + s.round); }
      await page.evaluate(() => { const x = document.querySelector('[data-skip]'); if (x) x.click(); });
      await sleep(300);
      await layout('after fight r' + s.round);
      await once('after-fight', s.round >= 4); await once('after-fight-late', s.round >= 9);
      await page.evaluate(() => { const t = document.getElementById('tores') || document.getElementById('back'); if (t) t.click(); });
      await sleep(200);
      continue;
    }
    if (v === 'results') {
      await layout('results r' + s.round);
      await once('results', s.round >= 3);
      if (!auto && Math.random() < 0.15) { watched++; await page.evaluate(() => { const p = [...document.querySelectorAll('.pair:not(.you)')]; if (p.length) p[0].click(); }); await sleep(800); continue; }
      rounds++;
      const n = await center('#next') || await center('#toend');
      await tap(n.x, n.y);
      await sleep(250);
      continue;
    }
    if (v === 'end') {
      for (let k = 0; k < 400; k++) { if (await page.evaluate(() => [...document.querySelectorAll('.fpn')].every(e => e.textContent))) break; await sleep(200); }
      lobbies++;
      const place = await page.evaluate(() => document.querySelector('.pn').textContent);
      const s2 = await st();
      results.push(`${vp.width}: lobby ${lobbies} (${auto ? 'Reader bot shopping, life held to 20 from round 4 to 11' : 'beginner taps and drags'}) the player placed ${place}, out after round ${rounds}, lobby ended round ${s2.round}`);
      await layout('end'); await once('end');
      rounds = 0;
      const n = await center('#newlobby'); await tap(n.x, n.y);
      await sleep(400);
      continue;
    }
    await sleep(200);
  }
  results.push(`${vp.width}: slowest bot batch ${Math.round(await page.evaluate(() => window.__botMs || 0))} ms (off the page thread), ${drags} drags, ${JSON.stringify(extras)}, ${watched} other fights watched, screens: ${[...shots].join(' ')}`);
  await page.close();
}
await b.close();
console.log(results.join('\n'));
console.log(errors.length ? [...new Set(errors)].join('\n') : 'no errors');
process.exitCode = errors.length ? 1 : 0;
