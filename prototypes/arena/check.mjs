// node check.mjs [desktop lobbies=3] [phone lobbies=1]: plays whole lobbies through the built index.html
// in headless Chrome for Testing, clicking, tapping and dragging like a player. The first desktop
// lobby is played like a beginner (random buys, rerolls, drags, swaps, a reload, watching other
// fights). The others are played by the strongest bot through window.__arena.autoShop, and from
// round 6 the test hook keeps the player alive, fills his deck and bench with merged cards and thins
// the lobby to an odd number, so the late screens get seen. Every screen is checked for script
// errors, horizontal overflow, desktop vertical overflow, clipped panels, overlapping or stray cards;
// screenshots go to shots/ (early and late).
import { launch, VPS } from './shoot.mjs';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const want = [+process.argv[2] || 3, +process.argv[3] || 1];
const errors = [], results = [];
const b = await launch();
for (const [vi, vp] of VPS.entries()) {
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
      if (desk) {
        if (s.scrollHeight > s.clientHeight + 1) out.push('screen scrolls');
        for (const el of s.querySelectorAll('section, aside, .scout, .results, .pairs, .mine')) if (el.scrollHeight > el.clientHeight + 2) out.push('clipped ' + el.className);
        const top = document.getElementById('top'); if (top.scrollWidth > top.clientWidth + 1) out.push('top bar overflows');
      }
      if (document.querySelector('body > .dragghost, .lifted')) out.push('stray drag ghost');
      for (const c of s.querySelectorAll('.card')) { const r = c.getBoundingClientRect(); if (r.width > 300) { out.push('oversized card ' + c.className); break; } }
      for (const row of document.querySelectorAll('.row, .lastdeck')) {
        const cs = [...row.querySelectorAll(':scope > .card')].filter(c => !c.classList.contains('now') && !c.classList.contains('ins')).map(c => c.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        for (let i = 0; i + 1 < cs.length; i++) if (Math.abs(cs[i].top - cs[i + 1].top) < 2 && cs[i].right > cs[i + 1].left + 1) { out.push('overlap in ' + row.className); break; }
        for (const c of cs) if (c.right > innerWidth + 1 || c.left < -1) { out.push('card off screen in ' + row.className); break; }
      }
      // text that does not fit inside its card
      for (const c of s.querySelectorAll('.card:not(.back)')) { if (c.scrollHeight > c.clientHeight + 2) { out.push('card text overflows: ' + (c.querySelector('.nm') || {}).textContent); break; } }
      // his unplayed cards must not show in his deck row or on the track
      const fv = document.getElementById('fv');
      if (fv && fv.dataset.hidden) {
        const shown = [...document.querySelectorAll('#row1 .card:not(.back)')].length, known = +fv.dataset.known;
        if (shown > known) out.push(`his row shows ${shown} cards, ${known} played`);
      }
      return out;
    }, desk);
    for (const e of r) errors.push(`${vp.width} ${where}: ${e}`);
  };
  const view = () => page.evaluate(() => document.querySelector('.shop') ? 'shop' : document.querySelector('.fv') ? 'fight' : document.querySelector('.results') ? 'results' : document.querySelector('.end') ? 'end' : 'none');
  const round = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('arena-lobby-1')).L.round; } catch (e) { return 0; } });
  const alive = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('arena-lobby-1')).L.players.filter(p => !p.out).length; } catch (e) { return 0; } });
  const tap = async (x, y) => { if (vp.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  let lobbies = 0, drags = 0, reloaded = false, rounds = 0;
  const shots = new Set();
  const once = async (name, cond = true) => { if (cond && !shots.has(name)) { shots.add(name); await shot(name); } };
  const t0 = Date.now();
  while (lobbies < want[vi] && Date.now() - t0 < 1800000) {
    const v = await view(), auto = lobbies >= 1 || !desk, r = await round();
    if (v === 'shop') {
      if (auto) {
        await page.evaluate((r) => { window.__arena.autoShop(); if (r >= 6) window.__arena.test({ life: r < 14 ? 25 : 0, fill: true, cull: r >= 8 ? 2 : 0 }); }, r);
        await sleep(150);
      } else {
        await page.evaluate(() => { const p = [...document.querySelectorAll('.pt:not(.me)')]; p[Math.floor(Math.random() * p.length)].click(); });
        for (let k = 0; k < 12; k++) {
          const did = await page.evaluate(() => {
            const gold = +document.getElementById('gold').textContent;
            const offers = [...document.querySelectorAll('.offer:not(.cant)')], stats = [...document.querySelectorAll('.stat.buy:not(:disabled)')], rr = document.getElementById('reroll');
            const x = Math.random();
            if (offers.length && x < 0.7) return 'offer';
            if (stats.length && x < 0.85) { stats[Math.floor(Math.random() * stats.length)].click(); return 'stat'; }
            if (rr && !rr.disabled && gold >= 2) { rr.click(); return 'reroll'; }
            if (offers.length) return 'offer';
            if (stats.length) { stats[0].click(); return 'stat'; }
            return null;
          });
          if (!did) break;
          if (did === 'offer') {
            const box = await page.evaluate(() => { const o = [...document.querySelectorAll('.offer:not(.cant)')]; const e = o[Math.floor(Math.random() * o.length)]; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            if (desk && Math.random() < 0.3) {
              const to = await page.evaluate(() => { const r = document.querySelector('.deck .row').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; });
              await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 20, box.y + 20, { steps: 3 }); await page.mouse.move(to.x, to.y, { steps: 6 }); await page.mouse.up(); drags++;
            } else await tap(box.x, box.y);
          }
          await sleep(40);
        }
        const pos = await page.evaluate(() => { const d = [...document.querySelectorAll('.deck [data-i]')]; if (d.length < 2) return null; const a = d[0].getBoundingClientRect(), z = d[d.length - 1].getBoundingClientRect(); return { a: { x: a.left + a.width / 2, y: a.top + a.height / 2 }, z: { x: z.right - 4, y: z.top + z.height / 2 } }; });
        if (pos && desk) { await page.mouse.move(pos.a.x, pos.a.y); await page.mouse.down(); await page.mouse.move(pos.a.x + 30, pos.a.y, { steps: 3 }); await page.mouse.move(pos.z.x, pos.z.y, { steps: 8 }); await page.mouse.up(); drags++; }
        const sw = await page.evaluate(() => { const d = document.querySelector('.deck [data-i]'), bb = document.querySelector('.bench [data-i]'); if (!d || !bb) return null; const a = d.getBoundingClientRect(), z = bb.getBoundingClientRect(); return { a: { x: a.left + 10, y: a.top + 10 }, z: { x: z.left + 10, y: z.top + 10 } }; });
        if (sw) { await tap(sw.a.x, sw.a.y); await sleep(50); await tap(sw.z.x, sw.z.y); }
        await sleep(80);
        if (!reloaded && rounds === 4) { reloaded = true; await page.reload(); await sleep(500); continue; }
      }
      await layout('shop r' + r);
      await once('shop', r >= 4);
      await once('shop-late', auto && r >= 9);
      // the fight button is pressed like a player: scrolled into view and tapped
      const fb = await page.evaluate(() => { const f = document.getElementById('fight'); if (!f) return null; f.scrollIntoView({ block: 'center' }); const r = f.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      if (!fb) { errors.push(vp.width + ' no fight button in the shop'); await shot('nofight'); break; }
      await sleep(100); await tap(fb.x, fb.y);
      // the bots may still be thinking: wait for the fight to start
      for (let k = 0; k < 100 && (await view()) === 'shop'; k++) await sleep(100);
      continue;
    }
    if (v === 'fight') {
      const watchLong = (!shots.has('fight') && r >= 3) || (auto && !shots.has('fight-late') && r >= 9);
      if (watchLong) {
        await sleep(2500); await layout('fight r' + r);
        await sleep(4500); await layout('fight r' + r);
        await once(shots.has('fight') ? 'fight-late' : 'fight');
      } else { await sleep(600); await layout('fight r' + r); }
      await page.evaluate(() => { const s = document.querySelector('[data-skip]'); if (s) s.click(); });
      await sleep(300);
      await layout('fight end r' + r);
      await page.evaluate(() => { const t = document.getElementById('tores') || document.getElementById('back'); if (t) t.click(); });
      await sleep(200);
      continue;
    }
    if (v === 'results') {
      await layout('results r' + r);
      await once('results', r >= 3);
      const n = await alive();
      await once('results-late', auto && n <= 4 && n % 2 === 1);
      await once('results-ghost', await page.evaluate(() => !!document.querySelector('.rs.phantom')));
      if (!auto && Math.random() < 0.2) { await page.evaluate(() => { const p = [...document.querySelectorAll('.pair:not(.you)')]; if (p.length) p[0].click(); }); await sleep(800); continue; }
      rounds++;
      await page.evaluate(() => { const n = document.getElementById('next') || document.getElementById('toend'); if (n) n.click(); });
      await sleep(200);
      continue;
    }
    if (v === 'end') {
      // wait for the bots to finish the lobby, then judge the final screen
      for (let k = 0; k < 300; k++) { if (await page.evaluate(() => [...document.querySelectorAll('.fpn')].every(e => e.textContent))) break; await sleep(200); }
      lobbies++;
      const place = await page.evaluate(() => document.querySelector('.pn').textContent);
      results.push(`${vp.width}: lobby ${lobbies} (${auto ? 'bot-played, test hook from round 6' : 'beginner clicks'}) ended ${place} after ${r} rounds`);
      await layout('end'); await once('end'); if (auto) await once('end-late');
      rounds = 0;
      await page.evaluate(() => document.getElementById('newlobby').click());
      await sleep(400);
      continue;
    }
    await sleep(200);
  }
  results.push(`${vp.width}: slowest bot batch ${Math.round(await page.evaluate(() => window.__botMs || 0))} ms (off the page thread), ${drags} drags, screens: ${[...shots].join(' ')}`);
  await page.close();
}
await b.close();
console.log(results.join('\n'));
console.log(errors.length ? [...new Set(errors)].join('\n') : 'no errors');
process.exitCode = errors.length ? 1 : 0;
