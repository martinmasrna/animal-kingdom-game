// Arena as a game screen. Screens: shop and deck, fight, results, end. The fight is computed in
// full by the engine, then replayed from its event log on one clock.
import { CARDS, TPS, fight, params, cardText, SPEED_STEP, STATS, statPrice, DECK_MIN, DECK_MAX, BENCH, REROLL, LOBBY_LIFE, HEALTH,
  newLobby, startRound, resolveRound, alive, opponentOf, cardOf, deckCards, benchCards, canBuy, buy, sell, canSell, reroll, canReroll,
  buyStat, canBuyStat, setDeck, deckOk, priceOf, sellValue, goldFor, lifeLoss, COPIES } from './engine.js';
import { fighterOf, botTurn } from './bot.js';

const $ = (id) => document.getElementById(id);
const FAST = /fast/.test(location.hash);
const wait = (ms) => new Promise(r => setTimeout(r, FAST ? 0 : ms));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ------------------------------------------------------------------ icons and colours
const I = {
  clock: (f) => { const a = Math.min(0.999, f) * 2 * Math.PI, x = 12 + 8 * Math.sin(a), y = 12 - 8 * Math.cos(a);
    return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 12 L12 4 A8 8 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z" fill="currentColor"/></svg>`; },
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2 L20.5 5.5 V11.5 C20.5 16.6 16.9 20.4 12 22 C7.1 20.4 3.5 16.6 3.5 11.5 V5.5 Z"/></svg>',
  plate: '<svg viewBox="0 0 24 24"><path d="M4 5h16v5c0 6-4 9-8 11-4-2-8-5-8-11z M7 8v2c0 4 2.4 6.3 5 7.7 2.6-1.4 5-3.7 5-7.7V8z" fill-rule="evenodd"/></svg>',
  brace: '<svg viewBox="0 0 24 24"><path d="M3 9h18v6H3z M6 4h12v3H6z M6 17h12v3H6z"/></svg>',
  str: '<svg viewBox="0 0 24 24"><path d="M12 1 L14.6 8.2 L22 8.6 L16.2 13.3 L18.2 20.6 L12 16.5 L5.8 20.6 L7.8 13.3 L2 8.6 L9.4 8.2 Z"/></svg>',
  spd: '<svg viewBox="0 0 24 24"><path d="M3 4 L11 12 L3 20 L3 15 L6 12 L3 9 Z M12 4 L20 12 L12 20 L12 15 L15 12 L12 9 Z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21 C5 16 2 12.5 2 8.5 C2 5.4 4.4 3 7.3 3 C9.3 3 11 4.1 12 5.8 C13 4.1 14.7 3 16.7 3 C19.6 3 22 5.4 22 8.5 C22 12.5 19 16 12 21 Z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4 L20 12 L7 20 Z" fill="currentColor"/></svg>',
  fast: '<svg viewBox="0 0 24 24"><path d="M2 5 L11 12 L2 19 Z M12 5 L21 12 L12 19 Z" fill="currentColor"/></svg>',
  skip: '<svg viewBox="0 0 24 24"><path d="M3 5 L12 12 L3 19 Z M12 5 L19 10.5 V5 H22 V19 H19 V13.5 L12 19 Z" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 2h10l4 4v16H5z M8 9h8v1.8H8z M8 12.6h8v1.8H8z M8 16.2h5v1.8H8z" fill="currentColor" fill-rule="evenodd"/></svg>',
  swords: '<svg viewBox="0 0 24 24"><path d="M3 3 L9 3 L19 13 L21 11 L22 12 L19.5 14.5 L22 17 L20 19 L17.5 16.5 L15 19 L14 18 L16 16 L6 6 Z M21 3 L15 3 L11.5 6.5 L14.5 9.5 Z M3 21 L5 19 L2.5 16.5 L3.5 15.5 L6 18 L8.5 15.5 L9.5 16.5 L7 19 L9 21 L7.5 22.5 Z" fill="currentColor"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.7 10h2.6A5.5 5.5 0 1 0 12 6.5V10L6.5 5.25 12 0.5z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 7 L7 5 L12 10 L17 5 L19 7 L14 12 L19 17 L17 19 L12 14 L7 19 L5 17 L10 12 Z" fill="currentColor"/></svg>',
};
// eight fighters: a colour pair and a sigil each; 0 is always the player
export const LOOK = [
  { c1: '#3fd0cf', c2: '#1b7f86', sig: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>' },
  { c1: '#b383f2', c2: '#5f3c99', sig: '<svg viewBox="0 0 24 24"><path d="M12 2 L22 20 H2 Z"/></svg>' },
  { c1: '#ef7aa6', c2: '#93345d', sig: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>' },
  { c1: '#7fb2ff', c2: '#2d5aa8', sig: '<svg viewBox="0 0 24 24"><path d="M12 1 L23 12 L12 23 L1 12 Z"/></svg>' },
  { c1: '#9be36a', c2: '#3f7f22', sig: '<svg viewBox="0 0 24 24"><path d="M12 1.5 L21.5 7 V17 L12 22.5 L2.5 17 V7 Z"/></svg>' },
  { c1: '#f2a65a', c2: '#9a5a1c', sig: '<svg viewBox="0 0 24 24"><path d="M12 1 L14.9 8.6 L23 9 L16.7 14 L18.8 22 L12 17.5 L5.2 22 L7.3 14 L1 9 L9.1 8.6 Z"/></svg>' },
  { c1: '#c9ced6', c2: '#5b6370', sig: '<svg viewBox="0 0 24 24"><path d="M9 2 H15 V9 H22 V15 H15 V22 H9 V15 H2 V9 H9 Z"/></svg>' },
  { c1: '#ff6b6b', c2: '#9b2a2a', sig: '<svg viewBox="0 0 24 24"><path d="M2 4 L12 12 L22 4 V11 L12 20 L2 11 Z"/></svg>' },
];
const tokHTML = (look, cls = '', attrs = '') => `<div class="tok ${cls}" style="--c1:${look.c1};--c2:${look.c2}" ${attrs}>${look.sig}</div>`;

// ------------------------------------------------------------------ cards
const MAXT = 3.2;
const fmtT = (sec) => (Math.round(sec * 10) / 10).toFixed(1);
const boldNums = (t) => esc(t).replace(/(\d+(?:\.\d+)?%?s?)/g, '<b>$1</b>');
export function cardHTML(inst, { size = '', cls = '', attrs = '', price = null, back = false, tag = 'div', pool = null } = {}) {
  if (back) return `<${tag} class="card back ${size} ${cls}" ${attrs}></${tag}>`;
  const c = CARDS[inst.id], sec = inst.id === 'STUMBLE' ? inst.s || 1.2 : c.time;
  const tx = size === 's' ? '' : `<div class="tx">${boldNums(inst.id === 'STUMBLE' ? 'Does nothing.' : cardText(inst))}</div>`;
  const pr = (price != null ? `<span class="pr"><i class="coin s"></i>${price}</span>` : '')
    + (pool ? `<span class="pool">${Array.from({ length: pool[1] }, (_, k) => `<i${k < pool[0] ? ' class="on"' : ''}></i>`).join('')}</span>` : '');
  const st = inst.star && price == null ? '<span class="st">&#9733;</span>' : '';
  return `<${tag} class="card ${c.kind} ${size}${inst.star ? ' star' : ''} ${cls}" ${attrs}><div class="nm">${esc(c.name)}</div><span class="tm">${I.clock(sec / MAXT)}${fmtT(sec)}</span>${tx}${st}${pr}</${tag}>`;
}

// ------------------------------------------------------------------ the fight view
// Plays a fight between fighter a (left, side 0) and fighter b (right, side 1). look: [a, b].
// Resolves with the engine's result when the fight is over and the player has seen the end.
const REAL = 1.4;                   // real seconds per fight second at normal speed
const SPEEDS = [1, 3.2];
const PPS = () => (window.innerWidth < 700 ? 70 : 118);    // track pixels per fight second
const NOWX = () => (window.innerWidth < 700 ? 40 : 90);
let speedIx = 0;

function sideView(f) {
  return { hp: f.hp, max: f.hp, spdMul: Math.pow(1 - SPEED_STEP, f.spd || 0), haste: 1, nextFast: 1, str: f.str || 0, arm: f.arm || 0,
    deck: f.deck.map(c => ({ id: c.id, star: !!c.star, known: false })), idx: 0, start: 0, end: 0, mul: 1,
    guard: null, braces: [], skin: 0, hist: [] };
}
function estTicks(V, inst, fast = 1) {
  const sec = inst.id === 'STUMBLE' ? inst.s : CARDS[inst.id].time;
  return Math.max(2, Math.round(sec * TPS * V.spdMul * V.haste * fast));
}

export function playFight(fa, fb, look, { hideB = true, onEnd } = {}) {
  const r = fight(fa, fb, true);
  const V = [sideView(fa), sideView(fb)];
  if (!hideB) V[1].deck.forEach(c => (c.known = true));
  V[0].deck.forEach(c => (c.known = true));
  const scr = $('screen');
  scr.innerHTML = `<div class="fv" id="fv">
    ${[0, 1].map(s => `<div class="ftr s${s}" style="--c1:${look[s].c1};--c2:${look[s].c2}">${tokHTML(look[s], 'mini', `id="tokb${s}"`)}
      <div class="hpw"><div class="hpbar"><i class="ghost" id="hpg${s}"></i><i class="fill" id="hpf${s}"></i><b id="hpn${s}"></b></div><div class="chips" id="chips${s}"></div></div></div>`).join('')}
    <div class="mid">${tokHTML(look[0], 'big s0', 'id="tok0"')}<div class="slot s0" id="slot0"></div><div class="clash" id="clash"></div><div class="slot s1" id="slot1"></div>${tokHTML(look[1], 'big s1', 'id="tok1"')}</div>
    <div class="track" id="track"><div class="lane s0"><div class="in" id="lane0"></div></div><div class="lane s1"><div class="in" id="lane1"></div></div><div class="nowline" id="nowline"></div></div>
    <div class="row s0" id="row0"></div><div class="row s1" id="row1"></div>
    <div class="bleedv" id="bleedv"></div>
  </div>`;
  $('nowline').style.left = NOWX() + 'px';
  for (const s of [0, 1]) $('lane' + s).parentNode.style.setProperty('--c1', look[s].c1);
  setTop('fight');
  const ev = r.log;
  let k = 0, now = 0, last = null, done = false, raf = 0, skipping = false;

  const hpDraw = (s) => {
    const v = V[s], f = Math.max(0, v.hp) / v.max * 100;
    $('hpf' + s).style.width = f + '%'; $('hpg' + s).style.width = f + '%'; $('hpn' + s).textContent = Math.max(0, v.hp);
  };
  const chips = (s) => {
    const v = V[s], out = [];
    if (v.guard) out.push(`<span class="chip guard" id="gchip${s}">${I.shield}${v.guard.all ? '' : v.guard.g}${v.guard.back ? `<small>&nbsp;+${v.guard.back}</small>` : ''}</span>`);
    const br = v.braces.reduce((a, b) => a + b.r, 0);
    if (br) out.push(`<span class="chip brace">${I.brace}${br}<i id="brt${s}"></i></span>`);
    if (v.arm + v.skin) out.push(`<span class="chip">${I.plate}${v.arm + v.skin}</span>`);
    if (v.str) out.push(`<span class="chip">${I.str}${v.str}</span>`);
    const sp = Math.round((1 - v.spdMul * v.haste) * 100);
    if (sp) out.push(`<span class="chip">${I.spd}${sp}%</span>`);
    $('chips' + s).innerHTML = out.join('');
    for (const id of ['tok', 'tokb']) { const tk = $(id + s); if (tk) tk.classList.toggle('guarded', !!v.guard); }
  };
  const rowDraw = (s, ins = -1) => {
    const v = V[s];
    if (s === 1) { const fv = $('fv'); fv.dataset.hidden = hideB ? '1' : ''; fv.dataset.known = v.deck.filter(c => c.known).length; }
    $('row' + s).classList.toggle('tight', v.deck.length > 10);
    $('row' + s).innerHTML = v.deck.map((c, i) => cardHTML(c, { size: 's', back: !c.known, cls: (i === v.idx ? 'now' : '') + (i === ins ? ' ins' : '') })).join('')
      + `<div class="pips">${v.deck.map((c, i) => `<i class="${c.known ? CARDS[c.id].kind : 'unk'}${i === v.idx ? ' now' : ''}"></i>`).join('')}</div>`;
  };
  const curDraw = (s, enter = true) => {
    const v = V[s], c = v.deck[v.idx];
    const mul = v.mul > 1 ? `<span class="mulb">&times;${v.mul}</span>` : '';
    $('slot' + s).innerHTML = cardHTML(c, { size: 'l', cls: enter ? 'enter' : '', attrs: `id="cur${s}"` })+ mul;
    const el = $('cur' + s); el.insertAdjacentHTML('beforeend', `<div class="charge" id="chg${s}"></div><svg class="pie" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="40"/><circle class="fg" id="pie${s}" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="251.3"/></svg>`);
  };
  const laneDraw = (s) => {
    const v = V[s], pps = PPS() / TPS, out = [];
    const blk = (c, a, b, cls) => `<div class="blk ${c.known ? CARDS[c.id].kind : 'unk'}${c.star ? ' star' : ''} ${cls}" style="left:${a * pps}px;width:${Math.max(4, (b - a) * pps - 3)}px">${c.known ? esc(CARDS[c.id].name) : '?'}</div>`;
    for (const h of v.hist.slice(-3)) out.push(blk(h.c, h.a, h.b, 'past'));
    out.push(blk(v.deck[v.idx], v.start, v.end, 'cur'));
    let t = v.end, i = v.idx, fast = v.nextFast;
    for (let n = 0; n < 24 && t < now + 16 * TPS; n++) {
      i = (i + 1) % v.deck.length; const c = v.deck[i];
      if (!c.known) { out.push(blk(c, t, t + TPS, 'unk')); break; }
      const d = estTicks(v, c, fast); fast = 1;
      out.push(blk(c, t, t + d, '')); t += d;
    }
    $('lane' + s).innerHTML = out.join('');
  };
  const tokOf = (s) => { const a = $('tok' + s); return a && a.offsetParent ? a : $('tokb' + s); };
  const float = (s, text, cls = '') => {
    const box = tokOf(s).getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text;
    el.style.left = (box.left + box.width / 2 + (Math.random() * 30 - 15)) + 'px'; el.style.top = (box.top - 18) + 'px';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
  };
  const flash = (cls) => { const c = $('clash'); if (!c || skipping) return; const b = document.createElement('div'); b.className = 'burst ' + cls; c.appendChild(b); setTimeout(() => b.remove(), 380); };
  const retrig = (el, cls) => { if (!el || skipping) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  for (const s of [0, 1]) { hpDraw(s); chips(s); }
  let tickDmg = [null, null];
  const flushDmg = () => {
    for (const s of [0, 1]) {
      const a = tickDmg[s]; if (!a) continue;
      if (a.n > 0) { float(s, String(a.n), a.n < 5 ? 'small' : a.n >= 20 ? 'huge' : ''); retrig(tokOf(s), 'hurt'); flash(''); }
      else if (a.zero) float(s, '0', 'shd');
    }
    tickDmg = [null, null];
  };
  function apply(e) {
    const s = e.side, v = V[s];
    switch (e.e) {
      case 'start':
        v.idx = e.i; v.start = e.t; v.end = e.end; v.mul = e.mul; v.nextFast = 1; v.deck[e.i].known = true;
        if (!skipping) { curDraw(s); rowDraw(s); laneDraw(s); }
        break;
      case 'land': {
        v.hist.push({ c: v.deck[e.i], a: v.start, b: e.t });
        retrig($('cur' + s), 'land');
        break;
      }
      case 'cancel': {
        v.hist.push({ c: v.deck[e.i], a: v.start, b: e.t });
        const el = $('cur' + s); if (el && !skipping) { const cl = el.cloneNode(true); cl.removeAttribute('id'); cl.classList.remove('enter', 'land'); cl.classList.add('cancel'); $('slot' + s).appendChild(cl); setTimeout(() => cl.remove(), 420); }
        if (!skipping) float(s, '✕', 'shd');
        break;
      }
      case 'guard': v.guard = { g: e.g, all: e.g === 'all', back: e.back || 0 }; if (!skipping) { chips(s); retrig($('gchip' + s), 'pop'); } break;
      case 'guardoff': v.guard = null; if (!skipping) chips(s); break;
      case 'block': v.guard = null; if (!skipping) { chips(s); flash('shd'); float(s, e.all ? '0' : '−' + e.n, 'shd'); } break;
      case 'guardbreak': v.guard = null; if (!skipping) { chips(s); flash(''); } break;
      case 'brace': v.braces.push({ r: e.r, until: e.until, from: e.t }); if (!skipping) chips(s); break;
      case 'skin': v.skin = e.r; if (!skipping) chips(s); break;
      case 'haste': v.haste = e.haste; if (!skipping) { chips(s); } break;
      case 'quick': v.nextFast = e.f; break;
      case 'windup': case 'stumble': break;
      case 'heal': v.hp = e.hp; if (!skipping) { hpDraw(s); float(s, '+' + e.n, 'heal'); } break;
      case 'dmg':
        v.hp = e.hp;
        if (!skipping) { hpDraw(s); const a = (tickDmg[s] ||= { n: 0, k: 0, zero: 0 }); if (e.n > 0) { a.n += e.n; a.k++; } else if (!e.stopped) a.zero++; }
        break;
      case 'trip': v.deck.splice(e.at, 0, { id: 'STUMBLE', star: false, s: e.s, known: true }); if (!skipping) { rowDraw(s, e.at); laneDraw(s); } break;
      case 'bleed': V[0].hp = e.hp[0]; V[1].hp = e.hp[1]; if (!skipping) { for (const q of [0, 1]) { hpDraw(q); float(q, String(e.n), 'bleed'); } retrig($('bleedv'), 'on'); } break;
      case 'end': break;
    }
  }
  function frameDraw() {
    for (const s of [0, 1]) {
      const v = V[s], f = Math.min(1, Math.max(0, (now - v.start) / Math.max(1, v.end - v.start)));
      const chg = $('chg' + s), pie = $('pie' + s);
      if (chg) chg.style.height = (f * 100) + '%';
      if (pie) pie.setAttribute('stroke-dashoffset', (251.3 * (1 - f)).toFixed(1));
      // a hit about to land: its card brightens and the fighter it lands on is marked
      const c = v.deck[v.idx], soon = !!c && v.end - now < 0.35 * TPS && v.end > now && (CARDS[c.id].kind === 'hit' || c.id === 'TRIP');
      const cur = $('cur' + s); if (cur) cur.classList.toggle('soon', soon);
      for (const id of ['tok', 'tokb']) { const tk = $(id + (1 - s)); if (tk) tk.classList.toggle('threat', soon); }
      $('lane' + s).style.transform = `translateX(${NOWX() - now * PPS() / TPS}px)`;
      if (v.braces.length) {
        v.braces = v.braces.filter(b => b.until > now);
        const el = $('brt' + s);
        if (!v.braces.length) chips(s);
        else if (el) { const b = v.braces[v.braces.length - 1]; el.style.width = ((b.until - now) / (b.until - b.from) * 100) + '%'; }
      }
    }
  }
  return new Promise((resolve) => {
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf);
      skipping = true; while (k < ev.length) apply(ev[k++]); skipping = false;
      for (const s of [0, 1]) { hpDraw(s); chips(s); rowDraw(s); laneDraw(s); curDraw(s, false); }
      now = r.t; frameDraw();
      const w = r.winner;
      for (const s of [0, 1]) for (const id of ['tok', 'tokb']) $(id + s).classList.add(w === s ? 'won' : w === -1 ? 'draw' : 'lost');
      setTop('fightover');
      if (onEnd) onEnd(r);
      resolve(r);
    };
    ui.skip = finish;
    const step = (ts) => {
      if (done) return;
      if (last === null) last = ts;
      const dt = Math.min(100, ts - last); last = ts;
      now += dt / 1000 * TPS * SPEEDS[speedIx] / REAL;
      while (k < ev.length && ev[k].t <= now) { const t = ev[k].t; while (k < ev.length && ev[k].t === t) apply(ev[k++]); flushDmg(); }
      if (k >= ev.length) { now = r.t; frameDraw(); setTimeout(finish, FAST ? 0 : 600); return; }
      frameDraw();
      raf = requestAnimationFrame(step);
    };
    for (const s of [0, 1]) { curDraw(s); rowDraw(s); laneDraw(s); }
    // the first two start events are at t = 0
    while (k < ev.length && ev[k].t === 0 && ev[k].e === 'start') apply(ev[k++]);
    if (FAST) { finish(); return; }
    raf = requestAnimationFrame(step);
  });
}

// ------------------------------------------------------------------ top bar
const ui = { skip: null, topLeft: null, topRight: null };
function setTop(state) {
  const top = $('top');
  if (state !== 'fight') for (const f of document.querySelectorAll('body > .float')) f.remove();
  const speedBtns = state === 'fight'
    ? `<div class="speed"><button class="ibtn${speedIx === 0 ? ' on' : ''}" data-speed="0">${I.play}</button><button class="ibtn${speedIx === 1 ? ' on' : ''}" data-speed="1">${I.fast}</button><button class="ibtn" data-skip="1">${I.skip}</button></div>` : '';
  top.innerHTML = `${ui.topLeft ? ui.topLeft() : ''}<span class="spacer"></span>${speedBtns}${ui.topRight ? ui.topRight(state) : ''}<button class="ibtn" id="rulesbtn">${I.book}</button>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.speed != null) { speedIx = +b.dataset.speed; for (const x of document.querySelectorAll('[data-speed]')) x.classList.toggle('on', +x.dataset.speed === speedIx); }
  if (b.dataset.skip && ui.skip) ui.skip();
  if (b.id === 'rulesbtn') $('rules').classList.add('show');
});
$('rules').addEventListener('click', () => $('rules').classList.remove('show'));
$('peek').addEventListener('click', (e) => { if (!e.target.closest('.sheet') || e.target.closest('[data-close]')) $('peek').classList.remove('show'); });

// ------------------------------------------------------------------ reordering by drag or by tap
// Rows are elements with data-zone; their children carry data-i. onMove(fromZone, fromI, toZone, toI).
export function sortable(root, onMove, onTap) {
  let drag = null, sel = null;
  const live = () => { if (sel && !document.body.contains(sel)) sel = null; return sel; };
  const zoneOf = (el) => el.closest('[data-zone]');
  const targetAt = (x, y) => {
    let best = null;
    for (const z of root.querySelectorAll('[data-zone]')) {
      const zr = z.getBoundingClientRect();
      if (y < zr.top - 30 || y > zr.bottom + 30 || x < zr.left - 30 || x > zr.right + 30) continue;
      const kids = [...z.querySelectorAll(':scope > [data-i]')].filter(k => k !== drag.el);
      let at = kids.length;
      for (let j = 0; j < kids.length; j++) { const r = kids[j].getBoundingClientRect(); if (y < r.bottom && x < r.left + r.width / 2) { at = j; break; } if (y < r.top) { at = j; break; } }
      best = { zone: z.dataset.zone, at, z };
    }
    return best;
  };
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-i]'); if (!el || !zoneOf(el) || e.button > 0 || el.disabled) return;
    drag = { el, x0: e.clientX, y0: e.clientY, on: false, zone: zoneOf(el).dataset.zone, i: +el.dataset.i };
  });
  const cancel = () => { if (drag && drag.ghost) drag.ghost.remove(); if (drag) drag.el.classList.remove('lifted'); drag = null; document.body.classList.remove('dragging'); for (const g of document.querySelectorAll('body > .dragghost')) g.remove(); };
  sortable.reset = () => { cancel(); sel = null; document.body.classList.remove('selecting'); };
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { cancel(); return; }
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.on && Math.hypot(dx, dy) > 8) {
      drag.on = true; const r = drag.el.getBoundingClientRect();
      drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('dragghost'); drag.ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:60;pointer-events:none`;
      document.body.appendChild(drag.ghost); drag.el.classList.add('lifted'); drag.r = r; document.body.classList.add('dragging');
      if (sel) { sel.classList.remove('sel'); sel = null; }
    }
    if (drag.on) {
      drag.ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(2deg) scale(1.04)`;
      for (const m of root.querySelectorAll('.dropmark')) m.remove();
      const t = targetAt(e.clientX, e.clientY);
      drag.t = t;
      if (t) {
        const kids = [...t.z.querySelectorAll(':scope > [data-i]')].filter(k => k !== drag.el);
        const mk = document.createElement('i'); mk.className = 'dropmark';
        if (t.at < kids.length) t.z.insertBefore(mk, kids[t.at]); else t.z.appendChild(mk);
      }
    }
  });
  const up = () => {
    if (!drag) return;
    const d = drag; drag = null;
    for (const m of root.querySelectorAll('.dropmark')) m.remove();
    if (d.on) {
      d.ghost.remove(); d.el.classList.remove('lifted'); document.body.classList.remove('dragging');
      if (d.t) onMove(d.zone, d.i, d.t.zone, d.t.at);
      return;
    }
    // a tap: select, then tap another card or a row to move it there
    live();
    if (onTap && onTap(d.zone, d.i, sel ? { zone: zoneOf(sel).dataset.zone, i: +sel.dataset.i } : null)) { if (sel) sel.classList.remove('sel'); sel = null; document.body.classList.remove('selecting'); return; }
    if (sel && sel !== d.el) {
      const sz = zoneOf(sel).dataset.zone, si = +sel.dataset.i; sel.classList.remove('sel'); sel = null;
      onMove(sz, si, d.zone, d.i, true);
    } else if (sel === d.el) { sel.classList.remove('sel'); sel = null; }
    else { sel = d.el; sel.classList.add('sel'); }
    document.body.classList.toggle('selecting', !!sel);
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  root.addEventListener('click', (e) => {
    // tapping the empty part of a row moves the selected card to its end
    const z = e.target.closest('[data-zone]');
    live();
    if (sel && z && !e.target.closest('[data-i]')) { document.body.classList.remove('selecting'); const sz = zoneOf(sel).dataset.zone, si = +sel.dataset.i; sel.classList.remove('sel'); sel = null; onMove(sz, si, z.dataset.zone, 1e9); }
  });
}

// ------------------------------------------------------------------ the lobby game
const SAVE = 'arena-lobby-1';
const BOT_STYLES = ['heavy', 'flurry', 'guard', 'trick', 'tempo', 'big', 'open'];
const G = { L: null, view: 'shop', look: null, botsRound: 0, working: false, watching: null };
const me = () => G.L.players[0];

function save() { try { localStorage.setItem(SAVE, JSON.stringify({ L: G.L, view: G.view, botsRound: G.botsRound, speedIx })); } catch (e) {} }
function load() {
  try { const o = JSON.parse(localStorage.getItem(SAVE)); if (o && o.L && o.L.v === 1) { G.L = o.L; G.view = o.view; G.botsRound = o.botsRound; speedIx = o.speedIx || 0; return true; } } catch (e) {}
  return false;
}
function newGame() {
  const seed = ((Date.now() ^ (Math.random() * 1e9)) >>> 0) % 1e9 || 1;
  const styles = BOT_STYLES.slice().sort(() => Math.random() - 0.5);
  G.L = newLobby(seed, ['human', ...styles], 0);
  G.view = 'shop'; G.botsRound = 0; G.look = null;
  save(); enterShop();
}

// The bots shop while the player does, in a Web Worker so the page never hitches. The worker
// works on a copy of the lobby; its bots, and what they took from or gave back to the pool, are
// merged in when it is done (its new cards get ids from a separate range).
let worker;
function getWorker() {
  if (worker !== undefined) return worker;
  try { worker = typeof WORKER_SRC === 'string' ? new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }))) : null; } catch (e) { worker = null; }
  return worker;
}
function botsOffThread(L, seats) {
  const W = getWorker();
  const t0 = performance.now();
  if (!W) {
    // no worker: one bot at a time on this thread
    return (async () => { for (const s of seats) { await new Promise(r => setTimeout(r, 0)); const P = L.players[s]; botTurn(L, s, { style: P.style, scout: 'opp', effort: P.style === 'open' ? 2 : 1 }, L.seed + s); } })();
  }
  const copy = JSON.parse(JSON.stringify(L)); copy.uid = L.uid + 1e6;
  const poolBefore = { ...L.pool };
  return new Promise((res) => {
    W.onmessage = (e) => {
      const R = e.data.L;
      for (const id of Object.keys(L.pool)) L.pool[id] = Math.max(0, L.pool[id] + R.pool[id] - poolBefore[id]);
      for (const s of seats) L.players[s] = R.players[s];
      L.uid = Math.max(L.uid, R.uid); L.rs = (L.rs ^ R.rs) | 0 || 1;
      window.__botMs = Math.max(window.__botMs || 0, performance.now() - t0);
      res();
    };
    W.postMessage({ L: copy, seats });
  });
}
async function runBots() {
  const L = G.L, round = L.round;
  if (G.botsRound === round || G.working) return;
  G.working = true;
  await botsOffThread(L, alive(L).filter(P => !P.human).map(P => P.seat));
  G.working = false;
  if (G.L !== L || L.round !== round) return;
  G.botsRound = round; save();
  const f = $('fight'); if (f) f.classList.remove('wait');
}

// ------------------------------------------------------------------ top bar: the lobby
function lifeBar(P) {
  const f = Math.max(0, P.life) / LOBBY_LIFE * 100;
  return `<span class="lb"><i style="width:${f}%"></i></span><b class="ln">${Math.max(0, P.life)}</b>`;
}
function portraitsHTML(clickable = true) {
  const L = G.L, opp = L.phase === 'shop' ? opponentOf(L, 0) : null;
  return `<div class="lobby">${L.players.map(P => {
    const cls = [P.human ? 'me' : '', P.out ? 'out' : '', opp === P.seat || (opp === -1 && L.ghostOf === P.seat) ? 'opp' : '', G.look === P.seat ? 'look' : ''].join(' ');
    return `<button class="pt ${cls}" data-pt="${P.seat}"${clickable ? '' : ' disabled'}>${tokHTML(LOOK[P.seat])}${opp === P.seat || (opp === -1 && L.ghostOf === P.seat) ? `<span class="vs">${I.swords}</span>` : ''}${lifeBar(P)}</button>`;
  }).join('')}</div>`;
}
ui.topLeft = () => (G.L ? portraitsHTML(G.view === 'shop') : '');
const shopTop = (state) => (G.L && G.view === 'shop' && state === 'shop' ? `<span class="coins big"><i class="coin"></i><span id="gold">${me().gold}</span></span>` : '');
ui.topRight = shopTop;

// ------------------------------------------------------------------ the shop and deck screen
function statChip(k, v, buyable) {
  const icon = { hp: I.heart, spd: I.spd, str: I.str, arm: I.plate }[k];
  const shown = k === 'hp' ? HEALTH + v : v;
  if (!buyable) return `<span class="stat s-${k}">${icon}<b>${shown}</b></span>`;
  const P = me(), price = statPrice(k, P.bought[k]);
  return `<button class="stat buy s-${k}" data-stat="${k}"${canBuyStat(G.L, P, k) ? '' : ' disabled'}>${icon}<b>${shown}</b><span class="up">+${STATS[k].add}</span><span class="pr"><i class="coin s"></i>${price}</span></button>`;
}
const sortForShow = (deck) => deck.slice().sort((a, b) => CARDS[a.id].tier - CARDS[b.id].tier || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || (b.star - a.star));
function resultsPips(P) {
  return `<div class="pips5">${P.results.slice(-6).map(r => `<span class="rp ${r.won === 1 ? 'w' : r.won === 0 ? 'l' : 'd'}">${r.ghost ? '' : tokHTML(LOOK[r.opp], 'tiny')}</span>`).join('')}</div>`;
}
function scoutHTML(seat) {
  const L = G.L, P = L.players[seat < 0 ? L.ghostOf : seat];
  if (!P) return '';
  const last = P.last;
  const st = last ? last.stats : P.stats;
  const cards = last ? sortForShow(last.deck).map(c => cardHTML(c, { size: 'c' })).join('') : '';
  return `<div class="scout${P.out ? ' out' : ''}">
    <div class="sh"><span class="stok">${tokHTML(LOOK[P.seat], 'mid')}${seat === opponentOf(L, 0) ? `<span class="vs">${I.swords}</span>` : ''}</span><div class="sw"><div class="life">${lifeBar(P)}</div><div class="sline">${resultsPips(P)}<div class="stats">${['hp', 'spd', 'str', 'arm'].map(k => statChip(k, st[k], false)).join('')}</div></div></div></div>
    <div class="lastdeck">${cards}</div>
  </div>`;
}
function shopHTML() {
  const L = G.L, P = me();
  const deck = deckCards(P), bench = benchCards(P);
  const offers = P.shop.map((id, i) => id
    ? cardHTML({ id, star: false }, { tag: 'button', price: priceOf(id), pool: [L.pool[id], COPIES[CARDS[id].tier]], cls: 'offer' + (canBuy(L, P, i) ? '' : ' cant') + (P.owned.filter(c => c.id === id && !c.star).length >= 2 ? ' own2' : P.owned.some(c => c.id === id && !c.star) ? ' own1' : ''), attrs: `data-i="${i}"` })
    : `<div class="card empty"></div>`).join('');
  const slots = (n, have) => Array.from({ length: Math.max(0, n - have) }, () => '<div class="slotc"></div>').join('');
  const look = G.look == null ? opponentOf(L, 0) : G.look;
  return `<div class="shop">
    <section class="offers"><div class="row" data-zone="shop">${offers}</div>
      <button class="reroll" id="reroll"${canReroll(L, P) ? '' : ' disabled'}>${I.again}<span class="pr"><i class="coin s"></i>${REROLL}</span></button></section>
    <section class="deck"><div class="row" data-zone="deck">${deck.map((c, i) => cardHTML(c, { attrs: `data-i="${i}"`, cls: c.uid === G.fresh ? 'fresh' : '' })).join('')}${slots(DECK_MAX, deck.length)}</div></section>
    <section class="bench"><div class="row" data-zone="bench">${bench.map((c, i) => cardHTML(c, { attrs: `data-i="${i}"`, cls: c.uid === G.fresh ? 'fresh' : '' })).join('')}${slots(BENCH, bench.length)}</div>
      <div class="sell" data-zone="sell"><i class="coin"></i><span id="sellv"></span></div></section>
    <aside class="side">
      ${scoutHTML(look)}
      <div class="mine">${tokHTML(LOOK[0], 'mid')}<div class="stats">${['hp', 'spd', 'str', 'arm'].map(k => statChip(k, P.stats[k], true)).join('')}</div></div>
      <button class="go${G.botsRound === L.round ? '' : ' wait'}" id="fight"${deckOk(P, P.deck) ? '' : ' disabled'}>${I.swords}</button>
    </aside>
  </div>`;
}
function enterShop() {
  G.view = 'shop'; ui.topRight = shopTop;
  if (G.look == null || (G.L.players[G.look] && G.L.players[G.look].out && G.look !== opponentOf(G.L, 0))) G.look = null;
  renderShop();
  runBots();
}
function renderShop() {
  if (sortable.reset) sortable.reset();
  setTop('shop');
  $('screen').innerHTML = shopHTML();
  G.fresh = null;
}
function act(f) { if (f() !== false) { save(); renderShop(); } }

// moves between the shop, the deck, the bench and the sell slot
function onMove(fz, fi, tz, ti, tap) {
  const L = G.L, P = me();
  if (G.view !== 'shop') return;
  const deck = P.deck.slice(), bench = benchCards(P).map(c => c.uid);
  if (fz === 'shop') {
    if (tz !== 'deck' && tz !== 'bench') return;
    const id = P.shop[fi]; if (!id || !canBuy(L, P, fi)) return;
    return act(() => {
      const c = buy(L, P, fi); if (!c) return false;
      const got = P.owned.find(x => x.uid === c.uid) ? c : P.owned.find(x => x.id === id && x.star);
      G.fresh = got.uid;
      if (P.owned.includes(c)) {
        // place it where it was dropped
        const d = P.deck.filter(u => u !== c.uid);
        if (tz === 'deck' && d.length < DECK_MAX) { d.splice(Math.min(ti, d.length), 0, c.uid); P.deck = d; }
        else if (tz === 'bench' && P.owned.length - d.length <= BENCH && d.length >= DECK_MIN) P.deck = d;
      }
    });
  }
  if (tz === 'sell') {
    const uid = fz === 'deck' ? deck[fi] : bench[fi];
    if (uid == null || !canSell(L, P, uid)) return;
    return act(() => sell(L, P, uid));
  }
  if (tz === 'shop') return;
  if (fz === 'deck' && tz === 'deck') {
    if (tap) { const x = deck[fi]; deck[fi] = deck[ti]; deck[ti] = x; }
    else { const [u] = deck.splice(fi, 1); deck.splice(Math.min(ti, deck.length), 0, u); }
    return act(() => setDeck(L, P, deck));
  }
  if (fz === 'deck' && tz === 'bench') {
    const u = deck[fi];
    if (tap && ti < bench.length) { deck[fi] = bench[ti]; return act(() => setDeck(L, P, deck)); }
    deck.splice(fi, 1);
    if (!deckOk(P, deck)) return;
    // the bench order follows the owned list: put it at the drop place
    return act(() => { setDeck(L, P, deck); const c = cardOf(P, u); P.owned = P.owned.filter(x => x !== c); const b = benchCards(P); const at = b[ti] ? P.owned.indexOf(b[ti]) : P.owned.length; P.owned.splice(at, 0, c); });
  }
  if (fz === 'bench' && tz === 'deck') {
    const u = bench[fi];
    if (deck.length >= DECK_MAX || (tap && ti < deck.length)) { if (ti >= deck.length) return; deck[ti] = u; return act(() => setDeck(L, P, deck)); }
    deck.splice(Math.min(ti, deck.length), 0, u);
    return act(() => setDeck(L, P, deck));
  }
  if (fz === 'bench' && tz === 'bench') {
    const c = cardOf(P, bench[fi]); P.owned = P.owned.filter(x => x !== c);
    const b = benchCards(P); const at = b[Math.min(ti, b.length)] ? P.owned.indexOf(b[Math.min(ti, b.length)]) : P.owned.length; P.owned.splice(at, 0, c);
    return act(() => true);
  }
}
function onTap(zone, i, sel) {
  if (G.view !== 'shop') return false;
  if (zone === 'shop') {
    const P = me(); if (!canBuy(G.L, P, i)) return true;
    act(() => { const c = buy(G.L, P, i); if (!c) return false; G.fresh = P.owned.includes(c) ? c.uid : (P.owned.find(x => x.id === c.id && x.star) || {}).uid; });
    return true;
  }
  return false;
}
sortable($('screen'), onMove, onTap);

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !G.L) return;
  const L = G.L, P = me();
  if (b.dataset.pt != null && G.view === 'shop') { const s = +b.dataset.pt; G.look = s === 0 ? null : (G.look === s ? null : s); renderShop(); return; }
  if (b.dataset.stat && G.view === 'shop') return act(() => buyStat(L, P, b.dataset.stat));
  if (b.id === 'reroll' && G.view === 'shop') return act(() => reroll(L, P));
  if (b.id === 'fight' && G.view === 'shop') return goFight();
  if (b.id === 'next') return nextRound();
  if (b.id === 'newlobby') return newGame();
  if (b.dataset.watch != null) return watch(+b.dataset.watch);
  if (b.id === 'back') return showResults();
});
// the sell slot shows what the selected or dragged card would fetch
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest && e.target.closest('.deck [data-i], .bench [data-i]'); const v = $('sellv'); if (!v) return;
  if (!el) return;
  const P = me(), z = el.closest('[data-zone]').dataset.zone, list = z === 'deck' ? deckCards(P) : benchCards(P), c = list[+el.dataset.i];
  if (c) v.textContent = sellValue(c);
});

// ------------------------------------------------------------------ the fight and the results
async function goFight() {
  const L = G.L;
  if (!deckOk(me(), me().deck)) return;
  if (G.botsRound !== L.round) { $('fight').classList.add('wait'); await runBots(); while (G.working) await new Promise(r => setTimeout(r, 50)); }
  const res = resolveRound(L);
  G.view = 'fight'; G.look = null; save();
  const row = res.find(r => r.a === 0 || r.b === 0);
  await showFight(row, true);
}
async function showFight(row, mine) {
  const L = G.L;
  const flip = row.b === 0;                  // the player is always on the left
  const fa = flip ? row.fb : row.fa, fb = flip ? row.fa : row.fb;
  const sa = flip ? row.b : row.a, sb = flip ? row.a : (row.b < 0 ? row.ghost : row.b);
  ui.topRight = (state) => state === 'fightover' ? `<button class="go small" id="${mine ? 'tores' : 'back'}">${I.play}</button>` : '';
  await playFight(fa, fb, [LOOK[sa], LOOK[sb]], { hideB: true });
  const t = $('tores'); if (t) t.onclick = () => showResults();
}
function showResults() {
  const L = G.L; G.view = 'results'; save();
  ui.topRight = null;
  setTop('results');
  const pair = (r, k) => {
    const side = (s) => {
      const seat = s === 0 ? r.a : r.b < 0 ? r.ghost : r.b, P = L.players[seat], ghost = s === 1 && r.b < 0;
      const won = r.winner === s, lost = r.winner === 1 - s, loss = ghost ? 0 : r.loss[s];
      const now = Math.max(0, P.life), was = Math.max(0, P.life + loss);
      return `<div class="rs ${won ? 'won' : lost ? 'lost' : 'draw'}${ghost ? ' phantom' : ''}">${tokHTML(LOOK[seat], 'mid' + (P.out && !ghost ? ' dead' : ''))}
        ${ghost ? '<div class="rl"></div>' : `<div class="rl"><span class="lb"><i style="width:${now / LOBBY_LIFE * 100}%"></i><i class="lost" style="width:${(was - now) / LOBBY_LIFE * 100}%"></i></span><b class="ln">${now}</b></div>`}${loss ? `<span class="loss">−${loss}</span>` : ''}</div>`;
    };
    const mine = r.a === 0 || r.b === 0, sw = r.b === 0;
    return `<button class="pair${mine ? ' you' : ''}" data-watch="${k}">${side(sw ? 1 : 0)}<span class="pv">${I.swords}</span>${side(sw ? 0 : 1)}</button>`;
  };
  const over = me().out || L.over;
  $('screen').innerHTML = `<div class="results"><div class="pairs">${L.last.map(pair).join('')}</div>
    <div class="rgo"><button class="go" id="${over ? 'toend' : 'next'}">${I.play}</button></div></div>`;
  if (over) $('toend').onclick = showEnd;
}
function watch(k) { const row = G.L.last[k]; G.view = 'watch'; showFight(row, false); }
function nextRound() { const L = G.L; if (L.over || me().out) return showEnd(); startRound(L); G.botsRound = 0; G.look = null; save(); enterShop(); }
async function finishLobby() {
  const L = G.L;
  if (G.finishing === L) return;
  G.finishing = L;
  while (!L.over && G.L === L && G.view === 'end') {
    await botsOffThread(L, alive(L).map(P => P.seat));
    if (G.L !== L) return;
    resolveRound(L); if (!L.over) startRound(L);
  }
  if (G.L === L && G.view === 'end') { save(); showEnd(); }
}
function showEnd() {
  const L = G.L; G.view = 'end'; save();
  if (!L.over) setTimeout(finishLobby, 600);
  ui.topRight = null; setTop('end');
  const P = me(), place = P.place || 1;
  const order = L.players.slice().sort((a, b) => (a.place || 0) - (b.place || 0) || b.life - a.life);
  const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  $('screen').innerHTML = `<div class="end"><div class="place p${place}">${tokHTML(LOOK[0], 'big')}<span class="pn">${ord(place)}</span></div>
    <div class="final">${order.map(Q => `<div class="fp${Q.human ? ' me' : ''}"><span class="fpn">${Q.place || ''}</span>${tokHTML(LOOK[Q.seat], 'mid')}<div class="fdeck">${Q.last ? sortForShow(Q.last.deck).map(c => `<i class="${CARDS[c.id].kind}${c.star ? ' star' : ''}"></i>`).join('') : ''}</div></div>`).join('')}</div>
    <button class="go" id="newlobby">${I.again}</button></div>`;
}

// for the page check: let a bot shop for the player, to reach late rounds
window.__arena = {
  autoShop: () => { if (G.view !== 'shop') return; botTurn(G.L, 0, { style: 'open', scout: 'opp', effort: 1 }, G.L.seed); save(); renderShop(); },
  // layout tests only: keep the player alive, fill his deck and bench with merged cards, thin the lobby
  test: ({ life, fill, cull } = {}) => {
    const L = G.L, P = me(); if (G.view !== 'shop') return;
    if (life) P.life = Math.max(P.life, life);
    if (fill) {
      const ids = ['HAYMAKER', 'WHIRL', 'COUNTER', 'RISING', 'SPIKED', 'FINISHER', 'QUICK', 'WINDUP', 'BREAK', 'STOPHIT', 'TRIP', 'MOMENTUM', 'BARRAGE', 'SKIN', 'WIND2'];
      while (P.owned.length < DECK_MAX + BENCH) { const id = ids[P.owned.length % ids.length]; const c = { uid: L.uid++, id, star: P.owned.length % 3 === 0, pc: 0 }; P.owned.push(c); if (P.deck.length < DECK_MAX) P.deck.push(c.uid); }
    }
    if (cull) { const others = alive(L).filter(Q => !Q.human); for (const Q of others.slice(0, Math.max(0, others.length - cull))) Q.life = 1; }
    save(); renderShop();
  },
};

// ------------------------------------------------------------------ start
if (load()) {
  if (G.view === 'shop') enterShop();
  else if (G.view === 'end') showEnd();
  else showResults();
} else newGame();
