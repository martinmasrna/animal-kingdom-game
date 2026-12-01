// Gladiator as a game screen. Screens: the fighter and the shop, the fight, the fight's account, the
// round's results, the end. The fight is computed in full by the engine, then replayed from its event
// log on one clock; every event carries both fighters' state.
import { MOVES, GEAR, DECK_SIZE, BENCH, REROLL, LOBBY_LIFE, MERGE, STEP, STEP_PRICE, STAT_KEYS, GEAR_PRICE, BLEED_START, POISON_SECS, BRACE_HITS } from './data.js';
import { fight, moveTime, hitBase, num, statsOf, newLobby, startRound, resolveRound, alive, opponentOf, cardOf, deckCards, benchCards,
  canBuy, buy, sellMove, sellValue, moveTo, canReroll, reroll, toggleLock, canStep, buyStep, stepPrice, setRound, canBuyGear, buyGear, gearCost, priceOf, heldOf, completesMerge } from './engine.js';
import { botTurn, BOT_STYLES } from './bot.js';

const $ = (id) => document.getElementById(id);
const FAST = /fast/.test(location.hash);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const R = (x) => Math.round(x);

// ------------------------------------------------------------------ icons
const I = {
  clock: (f) => { const a = Math.min(0.999, f) * 2 * Math.PI, x = 12 + 8 * Math.sin(a), y = 12 - 8 * Math.cos(a);
    return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 12 L12 4 A8 8 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z" fill="currentColor"/></svg>`; },
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2 L20.5 5.5 V11.5 C20.5 16.6 16.9 20.4 12 22 C7.1 20.4 3.5 16.6 3.5 11.5 V5.5 Z" fill="currentColor"/></svg>',
  arm: '<svg viewBox="0 0 24 24"><path d="M4 4h16v6c0 6-4 9.5-8 11.5C8 19.5 4 16 4 10z M7.5 7.5v2.5c0 4 2 6.3 4.5 7.7 2.5-1.4 4.5-3.7 4.5-7.7V7.5z" fill="currentColor" fill-rule="evenodd"/></svg>',
  brace: '<svg viewBox="0 0 24 24"><path d="M3 4h18v4H3z M5 10h14v4H5z M7 16h10v4H7z" fill="currentColor"/></svg>',
  roll: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-8.5 12h3.2A6 6 0 1 0 12 6v3.5L6.5 4.75 12 0z" fill="currentColor"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>',
  str: '<svg viewBox="0 0 24 24"><path d="M12 1 L14.6 8.2 L22 8.6 L16.2 13.3 L18.2 20.6 L12 16.5 L5.8 20.6 L7.8 13.3 L2 8.6 L9.4 8.2 Z" fill="currentColor"/></svg>',
  spd: '<svg viewBox="0 0 24 24"><path d="M3 4 L11 12 L3 20 L3 15 L6 12 L3 9 Z M12 4 L20 12 L12 20 L12 15 L15 12 L12 9 Z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21 C5 16 2 12.5 2 8.5 C2 5.4 4.4 3 7.3 3 C9.3 3 11 4.1 12 5.8 C13 4.1 14.7 3 16.7 3 C19.6 3 22 5.4 22 8.5 C22 12.5 19 16 12 21 Z" fill="currentColor"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M19.5 2 L22 2 L22 4.5 L10.5 16 L8 13.5 Z M6.2 12.6 L11.4 17.8 L9.9 19.3 L8.3 17.7 L4.6 21.4 L2.6 19.4 L6.3 15.7 L4.7 14.1 Z" fill="currentColor"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2 C12 2 5 10 5 14.5 A7 7 0 0 0 19 14.5 C19 10 12 2 12 2 Z" fill="currentColor"/></svg>',
  half: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20z" fill="currentColor"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  x2: '<svg viewBox="0 0 24 24"><path d="M3 20 L10 4 L13 4 L6 20 Z M11 20 L18 4 L21 4 L14 20 Z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4 L20 12 L7 20 Z" fill="currentColor"/></svg>',
  fast: '<svg viewBox="0 0 24 24"><path d="M2 5 L11 12 L2 19 Z M12 5 L21 12 L12 19 Z" fill="currentColor"/></svg>',
  skip: '<svg viewBox="0 0 24 24"><path d="M3 5 L12 12 L3 19 Z M12 5 L19 10.5 V5 H22 V19 H19 V13.5 L12 19 Z" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 2h10l4 4v16H5z M8 9h8v1.8H8z M8 12.6h8v1.8H8z M8 16.2h5v1.8H8z" fill="currentColor" fill-rule="evenodd"/></svg>',
  swords: '<svg viewBox="0 0 24 24"><path d="M3 3 L9 3 L19 13 L21 11 L22 12 L19.5 14.5 L22 17 L20 19 L17.5 16.5 L15 19 L14 18 L16 16 L6 6 Z M21 3 L15 3 L11.5 6.5 L14.5 9.5 Z M3 21 L5 19 L2.5 16.5 L3.5 15.5 L6 18 L8.5 15.5 L9.5 16.5 L7 19 L9 21 L7.5 22.5 Z" fill="currentColor"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.7 10h2.6A5.5 5.5 0 1 0 12 6.5V10L6.5 5.25 12 0.5z" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10z M9.5 10h5V7a2.5 2.5 0 0 0-5 0z" fill="currentColor" fill-rule="evenodd"/></svg>',
  unlock: '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 9.6-2l-2.3 1A2.5 2.5 0 0 0 9.5 7v3H19v12H5V10z" fill="currentColor"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M12 2l2.2 4.6 5-.8-1.8 4.7L21.5 14l-4.9 1.2.4 5-4.5-2.4-4.6 2.4.5-5L2.5 14l4.1-3.5L4.8 5.8l5 .8z" fill="currentColor"/></svg>',
};
const STAT_IC = { hp: I.heart, str: I.str, spd: I.spd, arm: I.arm };
const GEAR_IC = {
  OPENER: '<svg viewBox="0 0 24 24"><path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" fill="currentColor"/></svg>',
  LASTSTAND: '<svg viewBox="0 0 24 24"><path d="M12 2 L20.5 5.5 V11.5 C20.5 16.6 16.9 20.4 12 22 C7.1 20.4 3.5 16.6 3.5 11.5 V5.5 Z M12 6 V18" fill="currentColor" stroke="#0e1117" stroke-width="2"/></svg>',
  ENDURANCE: '<svg viewBox="0 0 24 24"><path d="M6 2h12v3l-4.5 7 4.5 7v3H6v-3l4.5-7L6 5z M9 19h6l-3-4.5z" fill="currentColor" fill-rule="evenodd"/></svg>',
};
const GEAR_TX = { OPENER: '+30% damage for the first 10 s', LASTSTAND: 'Below half Health: −30% from hits', ENDURANCE: '+30% damage after 15 s' };
// eight fighters: a colour pair and a sigil each; 0 is always the player
const LOOK = [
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
const ROMAN = ['', 'I', 'II', 'III'];

// ------------------------------------------------------------------ the fighter, drawn: a body in his colours, his gear as an emblem
export function figureSVG(look, gear, cls = '', attrs = '') {
  const emb = gear && GEAR_IC[gear] ? `<g transform="translate(49 72) scale(.92)" fill="${look.c1}" color="${look.c1}">${GEAR_IC[gear].replace(/<\/?svg[^>]*>/g, '')}</g>` : '';
  return `<svg class="fig ${cls}" ${attrs} viewBox="0 0 120 170" style="--c1:${look.c1};--c2:${look.c2}">
    <rect x="44" y="108" width="13" height="52" rx="5" fill="${look.c2}"/><rect x="63" y="108" width="13" height="52" rx="5" fill="${look.c2}"/>
    <path d="M42 60 H78 L82 74 V104 C82 110 72 114 60 114 C48 114 38 110 38 104 V74 Z" fill="${look.c2}"/>
    <path d="M40 64 L26 92" stroke="${look.c1}" stroke-width="11" stroke-linecap="round"/><path d="M80 64 L94 98" stroke="${look.c1}" stroke-width="11" stroke-linecap="round"/>
    <circle cx="60" cy="38" r="17" fill="${look.c1}"/>${emb}
  </svg>`;
}

// ------------------------------------------------------------------ a move
const fmtT = (sec) => (Math.round(sec * 10) / 10).toFixed(1);
const ic = (svg) => `<span class="ic">${svg}</span>`;
// the number of a move and the short line under it
function face(id, rank, str) {
  const m = MOVES[id], n = (k) => num(id, k, rank);
  if (m.hit) return [`${ic(I.sword)}${m.hits > 1 ? `${m.hits}<small>×</small>` : ''}${R(hitBase(id, rank, str))}`, m.grow ? `+${n('grow')} each hit` : ''];
  if (m.poison) return [`${ic(I.drop)}${n('poison')}<small>/s</small>`, `for ${POISON_SECS} s`];
  if (m.shield) return [`${ic(I.shield)}${n('shield')}`, ''];
  if (m.brace) return [`${ic(I.brace)}−${n('brace')}`, `next ${BRACE_HITS} hits`];
  if (m.roll) return [ic(I.roll), 'next hit ½'];
  if (m.heal) return [`${ic(I.heart)}+${n('heal')}`, 'clears poison'];
  if (m.armour) return [`${ic(I.arm)}+${n('armour')}`, 'rest of fight'];
  if (m.spd) return [`${ic(I.spd)}+${n('spd')}<small>%</small>`, 'rest of fight'];
  if (m.str) return [`${ic(I.str)}+${n('str')}`, 'rest of fight'];
  if (m.windup) return [ic(I.x2), 'next attack ×2'];
  if (m.quick) return [ic(I.half), 'next move ½ time'];
  return ['', ''];
}
const kindOf = (id) => (id === 'STING' ? 'poison' : MOVES[id].kind);
const rankBadge = (rank) => (rank > 1 ? `<span class="rk r${rank}">${ROMAN[rank]}</span>` : '');
// the triple: three marks, one per copy held at this rank; on an offer the one it adds blinks
function tripHTML(held, add = 0) {
  let s = '';
  for (let k = 1; k <= MERGE; k++) s += `<i class="${k <= held ? 'on' : k <= held + add ? 'add' : ''}"></i>`;
  return `<span class="trip${held + add >= MERGE ? ' full' : ''}">${s}</span>`;
}
export function moveHTML(id, { rank = 1, str = 0, spd = 0, size = '', cls = '', attrs = '', price = null, held = 0, add = 0, tag = 'div', back = false } = {}) {
  if (back) return `<${tag} class="card back ${size} ${cls}" ${attrs}></${tag}>`;
  const m = MOVES[id], sec = moveTime(id, rank, spd);
  const [nm, tx] = face(id, rank, str);
  const body = size === 's' ? '' : `<div class="num">${nm}</div>${tx && size !== 'c' ? `<div class="tx">${tx}</div>` : ''}`;
  const pr = price != null ? `<span class="pr"><i class="coin s"></i>${price}</span>` : '';
  const trip = size === 's' || size === 'c' || size === 'l' || !m.price || held + add < 2 ? '' : tripHTML(held, add);
  return `<${tag} class="card ${kindOf(id)} ${size}${rank > 1 ? ' ranked r' + rank : ''}${!m.price ? ' starter' : ''} ${cls}" ${attrs}><div class="nm">${esc(m.name)}</div><span class="tm">${I.clock(sec / 4)}${fmtT(sec)}</span>${body}${rankBadge(rank)}${trip}${pr}</${tag}>`;
}

// ------------------------------------------------------------------ the fight view
// Plays a fight between fighter a (left, side 0) and fighter b (right, side 1).
const REAL = 1.5;                   // real seconds per fight second at normal speed
const SPEEDS = [1, 3.2];
const PPS = () => (window.innerWidth < 700 ? 60 : 104);
const NOWX = () => (window.innerWidth < 700 ? 40 : 90);
let speedIx = 0;

function sideView(f) {
  return { f, st: null, t0: 0, max: f.hp, deck: f.deck.map(c => (c ? { id: c.id, rank: c.rank, known: false } : null)), idx: -1, start: 0, hist: [] };
}
export function playFight(fa, fb, look, gears, { hideB = true, onEnd } = {}) {
  const r = fight(fa, fb, true);
  const V = [sideView(fa), sideView(fb)];
  for (const c of V[0].deck) if (c) c.known = true;
  if (!hideB) for (const c of V[1].deck) if (c) c.known = true;
  const scr = $('screen');
  scr.innerHTML = `<div class="fv" id="fv">
    ${[0, 1].map(s => `<div class="ftr s${s}" style="--c1:${look[s].c1};--c2:${look[s].c2}">${tokHTML(look[s], 'mini', `id="tokb${s}"`)}
      <div class="hpw"><div class="hpbar" id="hpb${s}"><i class="ghost" id="hpg${s}"></i><i class="fill" id="hpf${s}"></i><b id="hpn${s}"></b><span class="psn" id="psn${s}"></span></div><div class="chips" id="chips${s}"></div></div></div>`).join('')}
    <div class="mid" id="mid"><div class="hero0 s0" id="tok0">${figureSVG(look[0], gears[0])}</div><div class="slot s0" id="slot0"></div><div class="clash" id="clash"></div><div class="slot s1" id="slot1"></div><div class="hero0 s1" id="tok1">${figureSVG(look[1], gears[1], 'flip')}</div></div>
    <div class="track" id="track"><div class="lane s0"><div class="in" id="lane0"></div></div><div class="lane s1"><div class="in" id="lane1"></div></div><div class="nowline" id="nowline"></div></div>
    <div class="row s0" id="row0"></div><div class="row s1" id="row1"></div>
    <div class="bleedv" id="bleedv"></div>
  </div>`;
  $('nowline').style.left = NOWX() + 'px';
  for (const s of [0, 1]) $('lane' + s).parentNode.style.setProperty('--c1', look[s].c1);
  setTop('fight');
  const ev = r.log;
  let k = 0, now = 0, last = null, done = false, raf = 0, skipping = false;
  const hpAt = (s) => { const v = V[s]; return v.st ? Math.max(0, v.st.hp - v.st.poison * Math.max(0, now - v.t0)) : v.max; };
  const hpDraw = (s) => {
    const v = V[s], h = hpAt(s), f = h / v.max * 100;
    $('hpf' + s).style.width = f + '%'; $('hpg' + s).style.width = f + '%'; $('hpn' + s).textContent = Math.ceil(h - 1e-6);
  };
  // what is on the fighter: shield, Brace hits left, Roll charges, Wind Up and Quick Feet waiting, what this fight added to his stats
  const chips = (s) => {
    const v = V[s], st = v.st; if (!st) return;
    const f = v.f, out = [];
    const chip = (cls, svg, n, id) => out.push(`<span class="chip ${cls}"${id ? ` id="${id}${s}"` : ''}>${svg}${n != null ? `<b>${n}</b>` : ''}</span>`);
    if (st.shield > 0.05) chip('guard', I.shield, R(st.shield), 'cs');
    if (st.brace) chip('guard brace', I.brace, st.brace, 'cb');
    if (st.roll) chip('guard', I.roll, st.roll, 'cr');
    if (st.dbl) chip('trick', I.x2);
    if (st.half) chip('trick', I.half);
    if (st.str > f.str) chip('buff', I.str, '+' + (st.str - f.str));
    if (st.spd > f.spd) chip('buff', I.spd, '+' + (st.spd - f.spd));
    if (st.arm > f.arm) chip('buff', I.arm, '+' + (st.arm - f.arm));
    $('chips' + s).innerHTML = out.join('');
    $('psn' + s).innerHTML = st.poison > 0 ? `${I.drop}${+st.poison.toFixed(1)}` : '';
    $('hpb' + s).classList.toggle('poisoned', st.poison > 0);
    const tk = $('tok' + s); if (tk) tk.classList.toggle('guarded', st.shield > 0.05 || st.roll > 0);
  };
  const rowDraw = (s) => {
    const v = V[s];
    if (s === 1) { const fv = $('fv'); fv.dataset.hidden = hideB ? '1' : ''; fv.dataset.known = v.deck.filter(c => c && c.known).length; }
    const st = v.st || {};
    $('row' + s).innerHTML = v.deck.map((c, i) => (c ? moveHTML(c.id, { rank: c.rank, str: st.str, spd: st.spd, size: 's', back: !c.known, cls: i === v.idx ? 'now' : '' }) : '')).join('')
      + `<div class="pips">${v.deck.map((c, i) => (c ? `<i class="${c.known ? kindOf(c.id) : 'unk'}${i === v.idx ? ' now' : ''}"></i>` : '')).join('')}</div>`;
  };
  const curDraw = (s, enter = true) => {
    const v = V[s], c = v.deck[v.idx]; if (!c) return;
    const st = v.st || {};
    $('slot' + s).innerHTML = moveHTML(c.id, { rank: c.rank, str: st.str, spd: st.spd, size: 'l', cls: (enter ? 'enter' : '') + (st.curHalf ? ' halved' : ''), attrs: `id="cur${s}"` });
    const el = $('cur' + s); el.insertAdjacentHTML('beforeend', `<div class="charge" id="chg${s}"></div><svg class="pie" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="40"/><circle class="fg" id="pie${s}" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="251.3"/></svg>`);
  };
  const laneDraw = (s) => {
    const v = V[s], st = v.st; if (!st) return;
    const pps = PPS(), out = [];
    const blk = (c, a, b, cls) => `<div class="blk ${c.known ? kindOf(c.id) : 'unk'} ${cls}" style="left:${a * pps}px;width:${Math.max(4, (b - a) * pps - 3)}px">${c.known ? esc(MOVES[c.id].name) : ''}</div>`;
    for (const h of v.hist.slice(-3)) out.push(blk(h.c, h.a, h.b, 'past'));
    const cur = v.deck[v.idx]; if (!cur) return;
    out.push(blk(cur, st.start, st.end, 'cur'));
    let t = st.end, i = v.idx, half = st.half;
    for (let n = 0; n < 24 && t < now + 16; n++) {
      do { i = (i + 1) % v.deck.length; } while (!v.deck[i]);
      const c = v.deck[i];
      if (!c.known) { out.push(blk(c, t, t + 1, 'unk')); break; }
      const d = moveTime(c.id, c.rank, st.spd) * (half ? 0.5 : 1); half = !!MOVES[c.id].quick;
      out.push(blk(c, t, t + d, '')); t += d;
    }
    $('lane' + s).innerHTML = out.join('');
  };
  const tokOf = (s) => { const a = $('tok' + s); return a && a.offsetParent ? a : $('tokb' + s); };
  const float = (s, html, cls = '') => {
    if (skipping) return;
    const box = tokOf(s).getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'float ' + cls; el.innerHTML = html;
    el.style.left = (box.left + box.width / 2 + (Math.random() * 40 - 20)) + 'px'; el.style.top = (box.top + box.height * 0.25) + 'px';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
  };
  const flash = (cls) => { const c = $('clash'); if (!c || skipping) return; const b = document.createElement('div'); b.className = 'burst ' + cls; c.appendChild(b); setTimeout(() => b.remove(), 380); };
  const retrig = (el, cls) => { if (!el || skipping) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  function apply(e) {
    for (const s of [0, 1]) {
      const v = V[s], st = e.st[s];
      const moved = !v.st || st.idx !== v.st.idx || Math.abs(st.start - v.st.start) > 1e-9;
      v.st = st; v.t0 = e.t;
      if (moved && st.idx >= 0) {
        if (v.idx >= 0 && v.deck[v.idx]) v.hist.push({ c: v.deck[v.idx], a: v.start, b: e.t });
        v.idx = st.idx; v.start = st.start; v.deck[st.idx].known = true;
        if (!skipping) { curDraw(s); rowDraw(s); laneDraw(s); }
      }
      if (!skipping) chips(s);
    }
    const s = e.side;
    switch (e.e) {
      case 'land': retrig($('cur' + s), 'land'); break;
      case 'shield': retrig($('cs' + s), 'pop'); break;
      case 'brace': retrig($('cb' + s), 'pop'); break;
      case 'roll': retrig($('cr' + s), 'pop'); break;
      case 'heal': if (e.n > 0.5) float(s, `${I.heart}+${R(e.n)}`, 'heal'); if (e.cured) float(s, `${I.drop}`, 'cured'); break;
      case 'hit': {
        if (skipping) break;
        if (e.rolled) { float(s, I.roll, 'stopped'); retrig(tokOf(s), 'block'); }
        if (e.soaked > 0.5 && e.n < 0.5) { flash('shd'); float(s, `${I.shield}${R(e.soaked)}`, 'shd'); retrig(tokOf(s), 'block'); }
        if (e.n >= 0.5) { float(s, (e.k > 1 ? `<small>${e.k}×</small>` : '') + R(e.n), e.n >= 0.25 * V[s].max ? 'huge' : e.n < 8 ? 'small' : ''); retrig(tokOf(s), 'hurt'); flash(''); }
        break;
      }
      case 'poison': float(s, `${I.drop}+${+e.n.toFixed(1)}`, 'psnf'); break;
      case 'bleed': if (!skipping) { for (const q of [0, 1]) float(q, String(R(e.share * V[q].max)), 'bleed'); retrig($('bleedv'), 'on'); } break;
    }
  }
  function frameDraw() {
    for (const s of [0, 1]) {
      const v = V[s], st = v.st; if (!st) continue;
      const f = Math.min(1, Math.max(0, (now - st.start) / Math.max(1e-6, st.end - st.start)));
      const chg = $('chg' + s), pie = $('pie' + s);
      if (chg) chg.style.height = (f * 100) + '%';
      if (pie) pie.setAttribute('stroke-dashoffset', (251.3 * (1 - f)).toFixed(1));
      const c = v.deck[v.idx], soon = !!c && st.end - now < 0.3 && st.end > now && !!MOVES[c.id].hit;
      const cur = $('cur' + s); if (cur) cur.classList.toggle('soon', soon);
      const tk = $('tok' + (1 - s)); if (tk) tk.classList.toggle('threat', soon);
      $('lane' + s).style.transform = `translateX(${NOWX() - now * PPS()}px)`;
      hpDraw(s);
    }
  }
  return new Promise((resolve) => {
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf);
      skipping = true; while (k < ev.length) apply(ev[k++]); skipping = false;
      now = r.t;
      for (const s of [0, 1]) { V[s].deck.forEach(c => c && (c.known = true)); chips(s); rowDraw(s); laneDraw(s); curDraw(s, false); }
      frameDraw();
      const w = r.winner;
      for (const s of [0, 1]) for (const id of ['tok', 'tokb']) { const el = $(id + s); if (el) el.classList.add(w === s ? 'won' : w === -1 ? 'draw' : 'lost'); }
      for (const f of document.querySelectorAll('body > .float')) f.remove();
      showAccount(r, V, look);
      setTop('fightover');
      if (onEnd) onEnd(r);
      resolve(r);
    };
    ui.skip = finish;
    const step = (ts) => {
      if (done) return;
      if (last === null) last = ts;
      const dt = Math.min(100, ts - last); last = ts;
      now += dt / 1000 * SPEEDS[speedIx] / REAL;
      while (k < ev.length && ev[k].t <= now) apply(ev[k++]);
      if (k >= ev.length) { now = r.t; frameDraw(); setTimeout(finish, FAST ? 0 : 700); return; }
      frameDraw();
      raf = requestAnimationFrame(step);
    };
    apply(ev[k++]);
    for (const s of [0, 1]) hpDraw(s);
    if (FAST) { finish(); return; }
    raf = requestAnimationFrame(step);
  });
}
// after the fight: what each build did. Damage by attack and poison; what shield, Brace, Roll and healing saved; the bleed.
function showAccount(r, V, look) {
  const cols = [0, 1].map(s => {
    const st = r.stats[s], v = V[s], rows = [];
    const by = new Map();
    v.deck.forEach((c, i) => { if (!c || !MOVES[c.id].hit) return; const key = c.id + c.rank; const o = by.get(key) || { c, n: 0 }; o.n += st.dmg[i]; by.set(key, o); });
    for (const { c, n } of by.values()) rows.push({ kind: 'hit', label: esc(MOVES[c.id].name) + rankBadge(c.rank), n });
    rows.sort((a, b) => b.n - a.n);
    const has = (k) => v.deck.some(c => c && MOVES[c.id][k]);
    if (st.poison > 0 || has('poison')) rows.push({ kind: 'poison', label: I.drop, n: st.poison });
    if (st.shield > 0 || has('shield')) rows.push({ kind: 'guard', label: I.shield, n: st.shield });
    if (st.brace > 0 || has('brace')) rows.push({ kind: 'guard', label: I.brace, n: st.brace });
    if (st.roll > 0 || has('roll')) rows.push({ kind: 'guard', label: I.roll, n: st.roll });
    if (st.heal > 0 || has('heal')) rows.push({ kind: 'heal', label: I.heart, n: st.heal });
    return rows;
  });
  const mx = Math.max(1, ...cols.flat().map(o => o.n));
  const col = (s) => {
    const st = r.stats[s];
    const bar = (o) => `<div class="ar"><span class="an ${o.kind}">${o.label}</span><span class="ab"><i class="${o.kind}" style="width:${Math.max(o.n > 0 ? 1.5 : 0, o.n / mx * 100)}%"></i></span><b>${R(o.n)}</b></div>`;
    const tail = `<div class="aend">${st.bleed > 0 ? `<span class="ableed"><i></i><b>${R(st.bleed)}</b></span>` : ''}</div>`;
    return `<div class="acol s${s}" style="--c1:${look[s].c1}">${cols[s].map(bar).join('')}${tail}</div>`;
  };
  const a = document.createElement('div'); a.className = 'account'; a.id = 'account';
  a.innerHTML = `${col(0)}<div class="atime">${I.clock(Math.min(1, r.t / BLEED_START))}${fmtT(r.t)}</div>${col(1)}`;
  $('fv').appendChild(a);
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
  if (b.dataset.speed != null) { speedIx = +b.dataset.speed; for (const x of document.querySelectorAll('[data-speed]')) x.classList.toggle('on', +x.dataset.speed === speedIx); save(); }
  if (b.dataset.skip && ui.skip) ui.skip();
  if (b.id === 'rulesbtn') $('rules').classList.add('show');
});
$('rules').addEventListener('click', () => $('rules').classList.remove('show'));

// ------------------------------------------------------------------ reordering by drag or by tap
// Rows are elements with data-zone; their children carry data-i. onMove(fromZone, fromI, toZone, toI, tap).
export function sortable(root, onMove, onTap) {
  let drag = null, sel = null;
  const live = () => { if (sel && !document.body.contains(sel)) sel = null; return sel; };
  const zoneOf = (el) => el.closest('[data-zone]');
  const targetAt = (x, y) => {
    let best = null, bestD = 1e9;
    for (const z of root.querySelectorAll('[data-zone]')) {
      const zr = z.getBoundingClientRect();
      if (y < zr.top - 24 || y > zr.bottom + 24 || x < zr.left - 24 || x > zr.right + 24) continue;
      const kids = [...z.querySelectorAll(':scope > [data-i]')];
      let at = kids.length ? +kids[kids.length - 1].dataset.i + 1 : 0, d0 = 1e9;
      for (const kd of kids) { const r = kd.getBoundingClientRect(); const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)); if (d < d0) { d0 = d; at = +kd.dataset.i; } }
      const dz = Math.max(0, zr.left - x, x - zr.right) + Math.max(0, zr.top - y, y - zr.bottom);
      if (dz < bestD) { bestD = dz; best = { zone: z.dataset.zone, at, z }; }
    }
    return best;
  };
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-i]'); if (!el || !zoneOf(el) || e.button > 0 || el.disabled || el.classList.contains('slotc')) return;
    drag = { el, x0: e.clientX, y0: e.clientY, on: false, zone: zoneOf(el).dataset.zone, i: +el.dataset.i };
  });
  const cancel = () => { if (drag && drag.ghost) drag.ghost.remove(); if (drag) drag.el.classList.remove('lifted'); drag = null; document.body.classList.remove('dragging'); for (const g of document.querySelectorAll('body > .dragghost')) g.remove(); for (const m of root.querySelectorAll('.droptgt')) m.classList.remove('droptgt'); };
  sortable.reset = () => { cancel(); sel = null; document.body.classList.remove('selecting'); };
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { cancel(); return; }
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.on && Math.hypot(dx, dy) > 8) {
      drag.on = true; const r = drag.el.getBoundingClientRect();
      drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('dragghost'); drag.ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:60;pointer-events:none;margin:0`;
      document.body.appendChild(drag.ghost); drag.el.classList.add('lifted'); document.body.classList.add('dragging');
      if (sel) { sel.classList.remove('sel'); sel = null; }
    }
    if (drag.on) {
      drag.ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(2deg) scale(1.04)`;
      for (const m of root.querySelectorAll('.droptgt')) m.classList.remove('droptgt');
      const t = targetAt(e.clientX, e.clientY); drag.t = t;
      if (t) { const kid = t.z.querySelector(`:scope > [data-i="${t.at}"]`); (kid || t.z).classList.add('droptgt'); }
    }
  });
  const up = () => {
    if (!drag) return;
    const d = drag; drag = null;
    for (const m of root.querySelectorAll('.droptgt')) m.classList.remove('droptgt');
    if (d.on) {
      d.ghost.remove(); d.el.classList.remove('lifted'); document.body.classList.remove('dragging');
      if (d.t) onMove(d.zone, d.i, d.t.zone, d.t.at, false);
      return;
    }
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
    const z = e.target.closest('[data-zone]');
    live();
    if (!sel || !z) return;
    const slot = e.target.closest('.slotc[data-i]');
    if (slot || !e.target.closest('[data-i]')) {
      document.body.classList.remove('selecting'); const sz = zoneOf(sel).dataset.zone, si = +sel.dataset.i; sel.classList.remove('sel'); sel = null;
      onMove(sz, si, z.dataset.zone, slot ? +slot.dataset.i : 1e9, true);
    }
  });
}

// ------------------------------------------------------------------ the lobby game
const SAVE = 'gladiator-lobby-3';
const G = { L: null, view: 'shop', look: null, botsRound: 0, working: false, seenRound: 0 };
const me = () => G.L.players[0];

function save() { try { localStorage.setItem(SAVE, JSON.stringify({ L: G.L, view: G.view, botsRound: G.botsRound, speedIx, seenRound: G.seenRound })); } catch (e) {} }
function load() {
  try { localStorage.removeItem('gladiator-lobby-1'); } catch (e) {}
  try { const o = JSON.parse(localStorage.getItem(SAVE)); if (o && o.L && o.L.v === 3) { G.L = o.L; G.view = o.view; G.botsRound = o.botsRound; speedIx = o.speedIx || 0; G.seenRound = o.seenRound || 0; return true; } } catch (e) {}
  return false;
}
function newGame() {
  const seed = ((Date.now() ^ (Math.random() * 1e9)) >>> 0) % 1e9 || 1;
  const styles = BOT_STYLES.slice().sort(() => Math.random() - 0.5);
  G.L = newLobby(seed, ['human', ...styles], 0);
  G.view = 'shop'; G.botsRound = 0; G.look = null; G.seenRound = 0;
  save(); enterShop();
}

// the bots shop while the player does, in a Web Worker
let worker;
function getWorker() {
  if (worker !== undefined) return worker;
  try { worker = typeof WORKER_SRC === 'string' ? new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }))) : null; } catch (e) { worker = null; }
  return worker;
}
function botsOffThread(L, seats) {
  const W = getWorker();
  const t0 = performance.now();
  if (!W) return (async () => { for (const s of seats) { await new Promise(r => setTimeout(r, 0)); const P = L.players[s]; botTurn(L, s, { effort: P.style === 'open' ? 2 : 1 }, L.seed + s * 31 + L.round); } })();
  const copy = JSON.parse(JSON.stringify(L)); copy.uid = L.uid + 1e6;
  return new Promise((res) => {
    W.onmessage = (e) => {
      const Rl = e.data.L;
      for (const s of seats) L.players[s] = Rl.players[s];
      L.uid = Math.max(L.uid, Rl.uid); L.rs = (L.rs ^ Rl.rs) | 0 || 1;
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

// ------------------------------------------------------------------ top bar: the lobby and the gold
function lifeBar(P) { const f = Math.max(0, P.life) / LOBBY_LIFE * 100; return `<span class="lb"><i style="width:${f}%"></i></span><b class="ln">${Math.max(0, P.life)}</b>`; }
function portraitsHTML(clickable = true) {
  const L = G.L, opp = L.phase === 'shop' ? opponentOf(L, 0) : null;
  return `<div class="lobby">${L.players.map(P => {
    const isOpp = opp === P.seat || (opp === -1 && L.ghostOf === P.seat);
    const cls = [P.human ? 'me' : '', P.out ? 'out' : '', isOpp ? 'opp' : '', G.look === P.seat ? 'look' : ''].join(' ');
    return `<button class="pt ${cls}" data-pt="${P.seat}"${clickable ? '' : ' disabled'}>${tokHTML(LOOK[P.seat])}${isOpp ? `<span class="vs">${I.swords}</span>` : ''}${lifeBar(P)}</button>`;
  }).join('')}</div>`;
}
ui.topLeft = () => (G.L ? portraitsHTML(G.view === 'shop') : '');
const shopTop = (state) => (G.L && G.view === 'shop' && state === 'shop' ? `<span class="coins big" id="coins"><i class="coin"></i><span id="gold">${me().gold}</span></span>` : '');
ui.topRight = shopTop;

// ------------------------------------------------------------------ the fighter panel: four stats with a step each, the gear slot with its three pieces
function heroHTML() {
  setRound(G.L.round); const P = me(), st = statsOf(P.steps);
  const stat = (k) => `<div class="srow s-${k}" id="st-${k}">${STAT_IC[k]}<b>${st[k]}</b><button class="step" data-step="${k}"${canStep(P, k) ? '' : ' disabled'}><span>+${STEP[k]}</span><span class="pr"><i class="coin s"></i>${stepPrice(P, k)}</span></button></div>`;
  const piece = (id) => {
    const worn = P.gear === id, cost = gearCost(P, id);
    return `<button class="gp${worn ? ' worn' : ''}" data-gear="${id}"${!worn && !canBuyGear(P, id) ? ' disabled' : ''}><span class="gi">${GEAR_IC[id]}</span><span class="gt"><b>${esc(GEAR[id].name)}</b><span>${GEAR_TX[id]}</span></span>${worn ? '' : `<span class="pr"><i class="coin s"></i>${cost}</span>`}</button>`;
  };
  return `<section class="hero">
    <div class="heroF">${figureSVG(LOOK[0], P.gear)}</div>
    <div class="stats">${STAT_KEYS.map(stat).join('')}</div>
    <div class="gear">${Object.keys(GEAR).map(piece).join('')}</div>
  </section>`;
}

// ------------------------------------------------------------------ the scout
function resultsPips(P) { return `<div class="pips5">${P.results.slice(-6).map(r => `<span class="rp ${r.won === 1 ? 'w' : r.won === 0 ? 'l' : 'd'}">${r.ghost ? '' : tokHTML(LOOK[r.opp], 'tiny')}</span>`).join('')}</div>`; }
const sortForShow = (deck) => deck.filter(Boolean).sort((a, b) => MOVES[b.id].price - MOVES[a.id].price || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || b.rank - a.rank);
function scoutHTML(seat) {
  const L = G.L, P = L.players[seat < 0 ? L.ghostOf : seat];
  if (!P) return '<div class="scout"></div>';
  setRound(G.L.round); const last = P.last, steps = last ? last.steps : P.steps, gear = last ? last.gear : P.gear, st = statsOf(steps);
  const moves = last ? sortForShow(last.deck).map(c => moveHTML(c.id, { rank: c.rank, str: st.str, spd: st.spd, size: 'c' })).join('') : '';
  return `<div class="scout${P.out ? ' out' : ''}">
    <div class="sh"><span class="stok">${figureSVG(LOOK[P.seat], gear, 'sfig')}${seat === opponentOf(L, 0) ? `<span class="vs">${I.swords}</span>` : ''}</span>
      <div class="sw"><div class="life">${lifeBar(P)}</div>${resultsPips(P)}${gear ? `<div class="sg">${GEAR_IC[gear]}${esc(GEAR[gear].name)}</div>` : ''}</div></div>
    <div class="sstats">${STAT_KEYS.map(k => `<span class="stat s-${k}">${STAT_IC[k]}<b>${st[k]}</b></span>`).join('')}</div>
    <div class="lastdeck">${moves}</div>
  </div>`;
}

// ------------------------------------------------------------------ the shop screen
function shopHTML() {
  const L = G.L; setRound(L.round); const P = me(), st = statsOf(P.steps);
  const deck = deckCards(P), bench = benchCards(P);
  const heldN = (c) => heldOf(P, c.id, c.rank).length;
  const own = (c, zone, i) => moveHTML(c.id, { rank: c.rank, str: st.str, spd: st.spd, held: MOVES[c.id].price && c.rank < 3 ? heldN(c) : 0, attrs: `data-i="${i}" data-uid="${c.uid}"`,
    cls: (c.uid === G.fresh ? 'fresh' : '') + (G.mergedNow && G.mergedNow.includes(c.uid) ? ' merged' : '') + (MOVES[c.id].price && c.rank < 3 && heldN(c) === MERGE - 1 ? ' twin' : '') });
  const offers = P.shop.map((id, i) => {
    if (!id) return `<div class="card empty"></div>`;
    const held = heldOf(P, id, 1).length, done = completesMerge(P, id);
    return moveHTML(id, { rank: 1, str: st.str, spd: st.spd, held, add: held ? 1 : 0, tag: 'button', price: priceOf(id),
      cls: 'offer' + (canBuy(L, P, i) ? '' : ' cant') + (done ? ' completes' : held ? ' own' : ''), attrs: `data-i="${i}"` });
  }).join('');
  const deckRow = deck.map((c, i) => (c ? own(c, 'deck', i) : `<div class="slotc idle" data-i="${i}"></div>`)).join('');
  const benchRow = Array.from({ length: BENCH }, (_, i) => (bench[i] ? own(bench[i], 'bench', i) : `<div class="slotc" data-i="${i}"></div>`)).join('');
  const look = G.look == null ? opponentOf(L, 0) : G.look;
  return `<div class="shop">
    ${heroHTML()}
    <section class="offers${P.locked ? ' locked' : ''}"><div class="row" data-zone="shop">${offers}</div>
      <div class="shopctl"><button class="reroll" id="reroll"${canReroll(L, P) ? '' : ' disabled'}>${I.again}<span class="pr"><i class="coin s"></i>${REROLL}</span></button>
      <button class="lockb${P.locked ? ' on' : ''}" id="lock">${P.locked ? I.lock : I.unlock}</button></div></section>
    <section class="deck"><div class="row" data-zone="deck">${deckRow}</div></section>
    <section class="bench"><div class="row" data-zone="bench">${benchRow}</div>
      <div class="sell" data-zone="sell"><i class="coin"></i><span id="sellv"></span></div></section>
    <aside class="side">
      ${scoutHTML(look)}
      <button class="go${G.botsRound === L.round ? '' : ' wait'}" id="fight">${I.swords}</button>
    </aside>
  </div>`;
}
function enterShop() {
  G.view = 'shop'; ui.topRight = shopTop;
  if (G.look != null && G.L.players[G.look] && G.L.players[G.look].out) G.look = null;
  renderShop();
  if (G.seenRound !== G.L.round) {
    const P = me(), was = G.seenRound;
    G.seenRound = G.L.round; save();
    if (was && !FAST) setTimeout(() => popAt($('coins'), `+${P.income}`, 'goldin'), 250);
  }
  runBots();
}
function popAt(el, text, cls) {
  if (!el) return; const b = el.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'float ' + cls; f.textContent = text;
  f.style.left = (b.left + b.width / 2) + 'px'; f.style.top = (b.top) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1600);
  el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow');
}
function renderShop() {
  if (sortable.reset) sortable.reset();
  setTop('shop');
  $('screen').innerHTML = shopHTML();
  G.fresh = null; G.mergedNow = null;
}
// every change to the shop goes through here; a merge is shown by the copies flying into the card they became
function act(f) {
  const P = me(), before = new Map(), mergedN = P.merged.length;
  for (const el of document.querySelectorAll('.shop [data-uid]')) before.set(+el.dataset.uid, { r: el.getBoundingClientRect(), html: el.outerHTML });
  if (f() === false) return;
  const fresh = P.merged.slice(mergedN);
  G.mergedNow = fresh.length ? fresh : null;
  save(); renderShop();
  if (!fresh.length || FAST) return;
  for (const uid of fresh) {
    const to = document.querySelector(`.shop [data-uid="${uid}"]`); if (!to) continue;
    const tr = to.getBoundingClientRect(), id = cardOf(P, uid).id;
    for (const [u, b] of before) {
      if (cardOf(P, u) || u === uid) continue;
      const tmp = document.createElement('div'); tmp.innerHTML = b.html; const g = tmp.firstElementChild;
      if (!g.querySelector('.nm') || g.querySelector('.nm').textContent !== MOVES[id].name) continue;
      g.removeAttribute('data-i'); g.classList.add('flyin');
      g.style.cssText = `position:fixed;left:${b.r.left}px;top:${b.r.top}px;width:${b.r.width}px;height:${b.r.height}px;z-index:40;margin:0;pointer-events:none`;
      document.body.appendChild(g);
      requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${tr.left - b.r.left}px, ${tr.top - b.r.top}px) scale(.9)`; g.style.opacity = '0'; }));
      setTimeout(() => g.remove(), 700);
    }
  }
}

// moves between the shop, the deck, the bench and the sell slot
function onMove(fz, fi, tz, ti, tap) {
  const L = G.L, P = me();
  if (G.view !== 'shop') return;
  if (fz === 'shop') {
    if (tz !== 'deck' && tz !== 'bench') return;
    const to = tz === 'deck' ? { zone: 'deck', at: Math.min(ti, DECK_SIZE - 1) } : { zone: 'bench' };
    if (!canBuy(L, P, fi, to)) { if (canBuy(L, P, fi)) return act(() => { const c = buy(L, P, fi); G.fresh = c && c.uid; }); return; }
    return act(() => { const c = buy(L, P, fi, to); if (!c) return false; G.fresh = c.uid; });
  }
  if (tz === 'sell') {
    if (fz !== 'bench') return;
    const uid = P.bench[fi]; if (!uid) return;
    return act(() => sellMove(L, P, uid));
  }
  if (tz === 'shop') return;
  if (fz === 'bench' && fi >= P.bench.length) return;
  if (tz === 'bench') ti = Math.min(ti, BENCH - 1);
  if (tz === 'deck') ti = Math.min(ti, DECK_SIZE - 1);
  return act(() => moveTo(P, { zone: fz, at: fi }, { zone: tz, at: ti, insert: fz === 'deck' && tz === 'deck' && !tap }));
}
function onTap(zone, i) {
  if (G.view !== 'shop') return false;
  if (zone === 'shop') {
    const P = me(); if (!canBuy(G.L, P, i)) return true;
    act(() => { const c = buy(G.L, P, i); if (!c) return false; G.fresh = c.uid; });
    return true;
  }
  return false;
}
sortable($('screen'), onMove, onTap);

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !G.L) return;
  const L = G.L, P = me();
  if (b.dataset.pt != null && G.view === 'shop') { const s = +b.dataset.pt; G.look = s === 0 ? null : (G.look === s ? null : s); renderShop(); return; }
  if (b.dataset.step && G.view === 'shop') { act(() => buyStep(P, b.dataset.step)); popAt($('st-' + b.dataset.step), `+${STEP[b.dataset.step]}`, 'goldin'); return; }
  if (b.dataset.gear && G.view === 'shop') return act(() => buyGear(P, b.dataset.gear));
  if (b.id === 'reroll' && G.view === 'shop') return act(() => reroll(L, P));
  if (b.id === 'lock' && G.view === 'shop') return act(() => toggleLock(P));
  if (b.id === 'fight' && G.view === 'shop') return goFight();
  if (b.id === 'next') return nextRound();
  if (b.id === 'newlobby') return newGame();
  if (b.dataset.watch != null) return watch(+b.dataset.watch);
  if (b.id === 'back') return showResults();
  if (b.id === 'tores') return showResults();
  if (b.id === 'toend') return showEnd();
});
// the sell slot shows what the selected or dragged bench move would fetch
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest && e.target.closest('.bench [data-uid]'); const v = $('sellv'); if (!v || !el) return;
  const c = cardOf(me(), +el.dataset.uid); v.textContent = c ? sellValue(c) : '';
});

// ------------------------------------------------------------------ the fight and the results
async function goFight() {
  const L = G.L;
  if (G.botsRound !== L.round) { $('fight').classList.add('wait'); await runBots(); while (G.working) await new Promise(r => setTimeout(r, 50)); }
  const gears = Object.fromEntries(alive(L).map(P => [P.seat, P.gear]));
  const ghostGear = L.ghostOf != null && L.players[L.ghostOf].last ? L.players[L.ghostOf].last.gear : null;
  const res = resolveRound(L);
  for (const row of res) row.gears = [gears[row.a], row.b >= 0 ? gears[row.b] : ghostGear];
  G.view = 'fight'; G.look = null; save();
  const row = res.find(r => r.a === 0 || r.b === 0);
  await showFight(row, true);
}
async function showFight(row, mine) {
  const flip = row.b === 0;
  const fa = flip ? row.fb : row.fa, fb = flip ? row.fa : row.fb;
  const sa = flip ? row.b : row.a, sb = flip ? row.a : (row.b < 0 ? row.ghost : row.b);
  const gs = row.gears || [null, null], ga = flip ? gs[1] : gs[0], gb = flip ? gs[0] : gs[1];
  ui.topRight = (state) => state === 'fightover' ? `<button class="go small" id="${mine ? 'tores' : 'back'}">${I.play}</button>` : '';
  await playFight(fa, fb, [LOOK[sa], LOOK[sb != null ? sb : 6]], [ga, gb], { hideB: true });
}
function showResults() {
  const L = G.L; G.view = 'results'; save();
  ui.topRight = null;
  setTop('results');
  const pair = (r, k) => {
    const side = (s) => {
      const seat = s === 0 ? r.a : r.b < 0 ? r.ghost : r.b, P = L.players[seat], ghost = s === 1 && r.b < 0;
      if (!P) return '<div class="rs"></div>';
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
  $('screen').innerHTML = `<div class="end"><div class="place p${place}">${figureSVG(LOOK[0], P.gear, 'endfig')}<span class="pn">${ord(place)}</span></div>
    <div class="final">${order.map(Q => `<div class="fp${Q.human ? ' me' : ''}"><span class="fpn">${Q.place || ''}</span>${figureSVG(LOOK[Q.seat], Q.last ? Q.last.gear : Q.gear, 'ffig')}<div class="fdeck">${Q.last ? sortForShow(Q.last.deck).map(c => `<i class="${kindOf(c.id)}${c.rank > 1 ? ' r' + c.rank : ''}"></i>`).join('') : ''}</div></div>`).join('')}</div>
    <button class="go" id="newlobby">${I.again}</button></div>`;
}

// for the page check: let a bot shop for the player, to reach late rounds
window.__glad = {
  autoShop: () => { if (G.view !== 'shop') return; botTurn(G.L, 0, { style: 'open' }, G.L.seed); save(); renderShop(); },
  test: ({ life, gold } = {}) => { const P = me(); if (G.view !== 'shop') return; if (life) P.life = Math.max(P.life, life); if (gold) P.gold += gold; save(); renderShop(); },
  state: () => ({ view: G.view, round: G.L.round, alive: alive(G.L).length, gold: me().gold }),
  act: (fn) => act(() => fn(G.L, me())),
};

// ------------------------------------------------------------------ start
if (load()) {
  if (G.view === 'shop') enterShop();
  else if (G.view === 'end') showEnd();
  else showResults();
} else newGame();
