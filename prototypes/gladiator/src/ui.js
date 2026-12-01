// Gladiator as a game screen. Screens: the fighter and the shop, the armoury, the fight, the fight's
// account, the round's results, the end. The fight is computed in full by the engine, then replayed
// from its event log on one clock.
import { MOVES, GEAR, SLOTS, GEAR_PRICE, DECK_SIZE, BENCH, REROLL, LOBBY_LIFE, STAGES, MAX_COPIES, RANK_COPIES, TIER_WEIGHTS, sellGearValue, BLEED_START } from './data.js';
import { fight, gearStats, fighterOf, moveTime, hitDamage, poisonOf, rankOf, stageOf, healthBase, incomeOf,
  newLobby, startRound, resolveRound, alive, opponentOf, moveOf, deckMoves, benchMoves, canBuy, buy, sellMove, moveSellValue, moveTo,
  canReroll, reroll, canBuyGear, buyGear, gearCost, sellGear, priceOf, fighterOfPlayer, statsOf } from './engine.js';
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
  str: '<svg viewBox="0 0 24 24"><path d="M12 1 L14.6 8.2 L22 8.6 L16.2 13.3 L18.2 20.6 L12 16.5 L5.8 20.6 L7.8 13.3 L2 8.6 L9.4 8.2 Z" fill="currentColor"/></svg>',
  spd: '<svg viewBox="0 0 24 24"><path d="M3 4 L11 12 L3 20 L3 15 L6 12 L3 9 Z M12 4 L20 12 L12 20 L12 15 L15 12 L12 9 Z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21 C5 16 2 12.5 2 8.5 C2 5.4 4.4 3 7.3 3 C9.3 3 11 4.1 12 5.8 C13 4.1 14.7 3 16.7 3 C19.6 3 22 5.4 22 8.5 C22 12.5 19 16 12 21 Z" fill="currentColor"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M19.5 2 L22 2 L22 4.5 L10.5 16 L8 13.5 Z M6.2 12.6 L11.4 17.8 L9.9 19.3 L8.3 17.7 L4.6 21.4 L2.6 19.4 L6.3 15.7 L4.7 14.1 Z" fill="currentColor"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2 C12 2 5 10 5 14.5 A7 7 0 0 0 19 14.5 C19 10 12 2 12 2 Z" fill="currentColor"/></svg>',
  ring: '<svg viewBox="0 0 24 24"><path d="M12 7a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15z M12 10a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9z M9 2h6l2 3.5-5 3-5-3z" fill="currentColor" fill-rule="evenodd"/></svg>',
  chest: '<svg viewBox="0 0 24 24"><path d="M7 2 L9.5 4.5 H14.5 L17 2 L22 5 L20 11 L18 10.5 V21 H6 V10.5 L4 11 L2 5 Z" fill="currentColor"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 3 L21 13 H15 V21 H9 V13 H3 Z" fill="currentColor"/></svg>',
  half: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20z" fill="currentColor"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  x2: '<svg viewBox="0 0 24 24"><path d="M3 20 L10 4 L13 4 L6 20 Z M11 20 L18 4 L21 4 L14 20 Z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4 L20 12 L7 20 Z" fill="currentColor"/></svg>',
  fast: '<svg viewBox="0 0 24 24"><path d="M2 5 L11 12 L2 19 Z M12 5 L21 12 L12 19 Z" fill="currentColor"/></svg>',
  skip: '<svg viewBox="0 0 24 24"><path d="M3 5 L12 12 L3 19 Z M12 5 L19 10.5 V5 H22 V19 H19 V13.5 L12 19 Z" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 2h10l4 4v16H5z M8 9h8v1.8H8z M8 12.6h8v1.8H8z M8 16.2h5v1.8H8z" fill="currentColor" fill-rule="evenodd"/></svg>',
  swords: '<svg viewBox="0 0 24 24"><path d="M3 3 L9 3 L19 13 L21 11 L22 12 L19.5 14.5 L22 17 L20 19 L17.5 16.5 L15 19 L14 18 L16 16 L6 6 Z M21 3 L15 3 L11.5 6.5 L14.5 9.5 Z M3 21 L5 19 L2.5 16.5 L3.5 15.5 L6 18 L8.5 15.5 L9.5 16.5 L7 19 L9 21 L7.5 22.5 Z" fill="currentColor"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.7 10h2.6A5.5 5.5 0 1 0 12 6.5V10L6.5 5.25 12 0.5z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 7 L7 5 L12 10 L17 5 L19 7 L14 12 L19 17 L17 19 L12 14 L7 19 L5 17 L10 12 Z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><path d="M12 2 L20.5 5.5 V11.5 C20.5 16.6 16.9 20.4 12 22 C7.1 20.4 3.5 16.6 3.5 11.5 V5.5 Z" fill="currentColor"/><path d="M7 7 L17 17 M17 7 L7 17" stroke="#0e1117" stroke-width="2.6"/></svg>',
};
const SLOT_ICON = { weapon: I.sword, chest: I.chest, ring: I.ring };
const STAT = { hp: ['heart', 'Health'], wn: ['sword', 'Weapon'], str: ['str', 'Strength'], spd: ['spd', 'Speed'], arm: ['arm', 'Armour'] };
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

// ------------------------------------------------------------------ the fighter, drawn
// plain shapes: a body in his colours, the breastplate, the weapon and the ring he wears
export function figureSVG(look, gear, cls = '', attrs = '') {
  const g = gear || {}, w = g.weapon && g.weapon.id, c = g.chest && g.chest.id, r = g.ring && g.ring.id;
  const wq = g.weapon ? g.weapon.q : 0, cq = g.chest ? g.chest.q : 0;
  const metal = ['#9aa3ad', '#b9c2cc', '#dfe5ec', '#ffe08a'];
  let chest = '';
  if (c === 'PLATE') chest = `<path d="M44 62 H76 L80 70 V96 C80 104 70 110 60 112 C50 110 40 104 40 96 V70 Z" fill="${metal[cq]}" stroke="#2a3038" stroke-width="2"/><path d="M60 64 V110 M44 80 H76 M46 94 H74" stroke="#5d6672" stroke-width="2" fill="none"/>`;
  if (c === 'PADDED') chest = `<path d="M43 62 H77 L80 72 V100 C80 106 70 110 60 111 C50 110 40 106 40 100 V72 Z" fill="${['', '#b08a5a', '#c79c62', '#e0b46c'][cq]}" stroke="#4a3520" stroke-width="2"/><path d="M44 72 L76 104 M44 88 L62 106 M52 64 L78 90 M76 72 L44 104 M76 88 L58 106 M68 64 L42 90" stroke="#6b4d2a" stroke-width="1.6" fill="none" opacity=".8"/>`;
  let weapon = '';
  const wm = metal[wq] || metal[0];
  if (w === 'HEAVYW') weapon = `<g transform="rotate(-24 24 92)"><rect x="21" y="40" width="6" height="64" rx="2" fill="#6b4d2a"/><path d="M10 30 H38 L40 50 H8 Z" fill="${wm}" stroke="#2a3038" stroke-width="2"/></g>`;
  if (w === 'BLADES') weapon = `<g transform="rotate(-20 24 92)"><path d="M21 44 L24 34 L27 44 V90 H21 Z" fill="${wm}" stroke="#2a3038" stroke-width="1.5"/><rect x="17" y="88" width="14" height="4" fill="#6b4d2a"/></g><g transform="rotate(20 96 92)"><path d="M93 44 L96 34 L99 44 V90 H93 Z" fill="${wm}" stroke="#2a3038" stroke-width="1.5"/><rect x="89" y="88" width="14" height="4" fill="#6b4d2a"/></g>`;
  if (w === 'DAGGER') weapon = `<g transform="rotate(-30 24 92)"><path d="M21 64 L24 54 L27 64 V88 H21 Z" fill="${wm}" stroke="#2a3038" stroke-width="1.5"/><rect x="17" y="87" width="14" height="4" fill="#6b4d2a"/></g>`;
  const ringC = { RSTR: '#ffd27a', RSPD: '#9fe8ff', RARM: '#c3ccd8', RHP: '#ff8f8f' }[r];
  const ring = r ? `<circle cx="96" cy="100" r="7" fill="none" stroke="${ringC}" stroke-width="3.5"/><circle cx="96" cy="100" r="12" fill="${ringC}" opacity=".22"/>` : '';
  return `<svg class="fig ${cls}" ${attrs} viewBox="0 0 120 170" style="--c1:${look.c1};--c2:${look.c2}">
    <rect x="44" y="108" width="13" height="52" rx="5" fill="${look.c2}"/><rect x="63" y="108" width="13" height="52" rx="5" fill="${look.c2}"/>
    <path d="M42 60 H78 L82 74 V104 C82 110 72 114 60 114 C48 114 38 110 38 104 V74 Z" fill="${look.c2}"/>
    <path d="M40 64 L26 92" stroke="${look.c1}" stroke-width="11" stroke-linecap="round"/><path d="M80 64 L94 98" stroke="${look.c1}" stroke-width="11" stroke-linecap="round"/>
    ${chest}
    <circle cx="60" cy="38" r="17" fill="${look.c1}"/>
    ${weapon}${ring}
  </svg>`;
}

// ------------------------------------------------------------------ a move
// st: the stats it is shown with (numbers follow the gear). n: copies held (rank and progress).
const fmtT = (sec) => (Math.round(sec * 10) / 10).toFixed(1);
function moveNum(id, rank, st) {
  const m = MOVES[id];
  if (m.kind === 'hit') { const d = R(hitDamage(id, rank, st)); return `<span class="ic">${I.sword}</span>${m.hits > 1 ? `${m.hits}<small>×</small>` : ''}${d}`; }
  if (m.kind === 'poison') return `<span class="ic">${I.drop}</span>${+poisonOf(id, rank).toFixed(1)}<small>/s</small>`;
  if (id === 'PARRY') return `<span class="ic">${I.shield}</span>`;
  if (id === 'WINDUP') return `<span class="ic">${I.x2}</span>`;
  if (id === 'QUICK') return `<span class="ic">${I.half}</span>`;
  return '';
}
const LINE = { PUNCH: '', HEAVY: '', JABS: '', STING: '', PARRY: 'Stops one hit', WINDUP: 'Next attack ×2', QUICK: 'Next move ½ time',
  HAYMAKER: '', FLURRY: '', VENOM: '', EXEC: '', WHIRL: '', BLIGHT: '' };
function tierPip(t) { return t ? `<span class="tier t${t}">${'<i></i>'.repeat(t)}</span>` : ''; }
// copies: four cells, a gap after the second (rank 2) and filled to rank 3
function copiesHTML(n, add = 0) {
  if (!n && !add) return '';
  let s = '';
  for (let k = 1; k <= MAX_COPIES; k++) s += `<i class="${k <= n ? 'on' : k <= n + add ? 'add' : ''}${k === 2 ? ' gap' : ''}"></i>`;
  return `<span class="cps">${s}</span>`;
}
const rankBadge = (rank) => (rank > 1 ? `<span class="rk r${rank}">${ROMAN[rank]}</span>` : '');
export function moveHTML(id, { rank = 1, n = 0, st = null, size = '', cls = '', attrs = '', price = null, add = 0, tag = 'div', back = false } = {}) {
  if (back) return `<${tag} class="card back ${size} ${cls}" ${attrs}></${tag}>`;
  const m = MOVES[id], s = st || gearStats({});
  const sec = moveTime(id, rank, s.spd);
  const body = size === 's' ? '' : `<div class="num">${moveNum(id, rank, s)}</div>${LINE[id] ? `<div class="tx">${LINE[id]}</div>` : ''}`;
  const pr = price != null ? `<span class="pr"><i class="coin s"></i>${price}</span>` : '';
  return `<${tag} class="card ${m.kind} ${size}${rank > 1 ? ' ranked r' + rank : ''} ${cls}" ${attrs}><div class="nm">${esc(m.name)}</div><span class="tm">${I.clock(sec / 4)}${fmtT(sec)}</span>${body}${rankBadge(rank)}${size === 's' ? '' : copiesHTML(n, add)}${size === 's' ? '' : tierPip(m.tier)}${pr}</${tag}>`;
}

// ------------------------------------------------------------------ the fight view
// Plays a fight between fighter a (left, side 0) and fighter b (right, side 1).
const REAL = 1.5;                   // real seconds per fight second at normal speed
const SPEEDS = [1, 3.2];
const PPS = () => (window.innerWidth < 700 ? 60 : 104);
const NOWX = () => (window.innerWidth < 700 ? 40 : 90);
let speedIx = 0;

function sideView(f, gear) {
  return { f, gear, hp: f.hp, max: f.hp, hpT: 0, rate: 0, deck: f.deck.map(c => ({ id: c.id, rank: c.rank, known: false })), idx: 0, start: 0, end: 0,
    parry: false, dbl: false, half: false, curHalf: false, hist: [] };
}
export function playFight(fa, fb, look, gears, { hideB = true, onEnd } = {}) {
  const r = fight(fa, fb, true);
  const V = [sideView(fa, gears[0]), sideView(fb, gears[1])];
  if (!hideB) V[1].deck.forEach(c => (c.known = true));
  V[0].deck.forEach(c => (c.known = true));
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
  const hpAt = (s) => { const v = V[s]; return Math.max(0, v.hp - v.rate * Math.max(0, now - v.hpT)); };
  const hpDraw = (s) => {
    const v = V[s], h = hpAt(s), f = h / v.max * 100;
    $('hpf' + s).style.width = f + '%'; $('hpg' + s).style.width = f + '%'; $('hpn' + s).textContent = Math.ceil(h - 1e-6);
  };
  const chips = (s) => {
    const v = V[s], out = [];
    if (v.parry) out.push(`<span class="chip guard" id="gchip${s}">${I.shield}</span>`);
    if (v.dbl) out.push(`<span class="chip trick">${I.x2}</span>`);
    if (v.half) out.push(`<span class="chip trick">${I.half}</span>`);
    $('chips' + s).innerHTML = out.join('');
    const pr = V[1 - s].rate;
    $('psn' + s).innerHTML = pr ? `${I.drop}${+pr.toFixed(1)}/s` : '';
    $('hpb' + s).classList.toggle('poisoned', !!pr);
    const tk = $('tok' + s); if (tk) tk.classList.toggle('guarded', v.parry);
  };
  const rowDraw = (s) => {
    const v = V[s];
    if (s === 1) { const fv = $('fv'); fv.dataset.hidden = hideB ? '1' : ''; fv.dataset.known = v.deck.filter(c => c.known).length; }
    $('row' + s).innerHTML = v.deck.map((c, i) => moveHTML(c.id, { rank: c.rank, st: V[s].f, size: 's', back: !c.known, cls: i === v.idx ? 'now' : '' })).join('')
      + `<div class="pips">${v.deck.map((c, i) => `<i class="${c.known ? MOVES[c.id].kind : 'unk'}${i === v.idx ? ' now' : ''}"></i>`).join('')}</div>`;
  };
  const curDraw = (s, enter = true) => {
    const v = V[s], c = v.deck[v.idx];
    $('slot' + s).innerHTML = moveHTML(c.id, { rank: c.rank, st: v.f, size: 'l', cls: (enter ? 'enter' : '') + (v.curHalf ? ' halved' : ''), attrs: `id="cur${s}"` });
    const el = $('cur' + s); el.insertAdjacentHTML('beforeend', `<div class="charge" id="chg${s}"></div><svg class="pie" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="40"/><circle class="fg" id="pie${s}" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="251.3"/></svg>`);
  };
  const laneDraw = (s) => {
    const v = V[s], pps = PPS(), out = [];
    const blk = (c, a, b, cls) => `<div class="blk ${c.known ? MOVES[c.id].kind : 'unk'} ${cls}" style="left:${a * pps}px;width:${Math.max(4, (b - a) * pps - 3)}px">${c.known ? esc(MOVES[c.id].name) : ''}</div>`;
    for (const h of v.hist.slice(-3)) out.push(blk(h.c, h.a, h.b, 'past'));
    out.push(blk(v.deck[v.idx], v.start, v.end, 'cur'));
    let t = v.end, i = v.idx, half = v.half;
    for (let n = 0; n < 24 && t < now + 16; n++) {
      i = (i + 1) % v.deck.length; const c = v.deck[i];
      if (!c.known) { out.push(blk(c, t, t + 1, 'unk')); break; }
      const d = moveTime(c.id, c.rank, v.f.spd) * (half ? 0.5 : 1); half = c.id === 'QUICK';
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
  const setHp = (e) => { if (e.hp) for (const s of [0, 1]) { V[s].hp = e.hp[s]; V[s].hpT = e.t; } };

  function apply(e) {
    const s = e.side, v = V[s];
    setHp(e);
    switch (e.e) {
      case 'start':
        v.idx = e.i; v.start = e.t; v.end = e.end; v.curHalf = e.half; if (e.half) v.half = false; v.deck[e.i].known = true;
        if (!skipping) { curDraw(s); rowDraw(s); laneDraw(s); chips(s); }
        break;
      case 'land': v.hist.push({ c: v.deck[e.i], a: v.start, b: e.t }); retrig($('cur' + s), 'land'); break;
      case 'parry': v.parry = true; if (!skipping) { chips(s); retrig($('gchip' + s), 'pop'); } break;
      case 'parryoff': v.parry = false; if (!skipping) { const g = $('gchip' + s); if (g) { g.classList.add('gone'); setTimeout(() => chips(s), 300); } else chips(s); } break;
      case 'windup': v.dbl = true; if (!skipping) chips(s); break;
      case 'quick': v.half = true; if (!skipping) chips(s); break;
      case 'hit': {
        const A = V[e.from]; if (e.dbl) A.dbl = false;
        if (e.stopped) { v.parry = false; if (!skipping) { chips(s); flash('shd'); float(s, I.stop, 'stopped'); retrig(tokOf(s), 'block'); } }
        if (e.k > 0 && !skipping) { float(s, (e.k > 1 ? `<small>${e.k}×</small>` : '') + R(e.each), e.n >= 0.12 * v.max ? 'huge' : e.each < 8 ? 'small' : ''); retrig(tokOf(s), 'hurt'); flash(''); }
        if (!skipping) chips(e.from);
        break;
      }
      case 'poison': {
        const A = V[e.from]; if (e.dbl) A.dbl = false;
        v.rate = e.rate;
        if (!skipping) { chips(s); chips(e.from); float(s, `${I.drop}+${+e.n.toFixed(1)}`, 'psnf'); }
        break;
      }
      case 'bleed': if (!skipping) { for (const q of [0, 1]) float(q, String(R(e.share * V[q].max)), 'bleed'); retrig($('bleedv'), 'on'); } break;
    }
  }
  function frameDraw() {
    for (const s of [0, 1]) {
      const v = V[s], f = Math.min(1, Math.max(0, (now - v.start) / Math.max(1e-6, v.end - v.start)));
      const chg = $('chg' + s), pie = $('pie' + s);
      if (chg) chg.style.height = (f * 100) + '%';
      if (pie) pie.setAttribute('stroke-dashoffset', (251.3 * (1 - f)).toFixed(1));
      const c = v.deck[v.idx], soon = !!c && v.end - now < 0.3 && v.end > now && MOVES[c.id].kind === 'hit';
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
      for (const s of [0, 1]) { V[s].deck.forEach(c => (c.known = true)); chips(s); rowDraw(s); laneDraw(s); curDraw(s, false); }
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
      while (k < ev.length && ev[k].t <= now) { const t = ev[k].t; while (k < ev.length && ev[k].t === t) apply(ev[k++]); }
      if (k >= ev.length) { now = r.t; frameDraw(); setTimeout(finish, FAST ? 0 : 700); done = false; ui.skip = finish; return; }
      frameDraw();
      raf = requestAnimationFrame(step);
    };
    for (const s of [0, 1]) { curDraw(s); rowDraw(s); laneDraw(s); chips(s); hpDraw(s); }
    while (k < ev.length && ev[k].t === 0 && ev[k].e === 'start') apply(ev[k++]);
    if (FAST) { finish(); return; }
    raf = requestAnimationFrame(step);
  });
}
// after the fight: what each build did. Bars by move and poison, hits stopped, the bleed.
function showAccount(r, V, look) {
  const mx = Math.max(1, ...[0, 1].flatMap(s => [...r.stats[s].dmg, r.stats[s].poison]));
  const col = (s) => {
    const st = r.stats[s], v = V[s], rows = [];
    const by = new Map();
    v.deck.forEach((c, i) => { const key = c.id + c.rank; const o = by.get(key) || { c, n: 0 }; o.n += st.dmg[i]; by.set(key, o); });
    for (const { c, n } of by.values()) if (MOVES[c.id].kind === 'hit') rows.push({ c, n });
    rows.sort((a, b) => b.n - a.n);
    const bar = (n, kind, label) => `<div class="ar"><span class="an ${kind}">${label}</span><span class="ab"><i class="${kind}" style="width:${Math.max(n > 0 ? 1.5 : 0, n / mx * 100)}%"></i></span><b>${R(n)}</b></div>`;
    const out = rows.map(o => bar(o.n, 'hit', esc(MOVES[o.c.id].name) + rankBadge(o.c.rank)));
    if (st.poison > 0 || v.deck.some(c => MOVES[c.id].kind === 'poison')) out.push(bar(st.poison, 'poison', `${I.drop}`));
    const opp = r.stats[1 - s];
    const tail = `<div class="aend">${st.stopped ? `<span class="astop">${I.stop}<b>${st.stopped}</b></span>` : ''}${opp.bleed > 0 ? `<span class="ableed"><i></i><b>${R(st.bleed)}</b></span>` : ''}</div>`;
    return `<div class="acol s${s}" style="--c1:${look[s].c1}">${out.join('')}${tail}</div>`;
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
$('peek').addEventListener('click', (e) => { if (!e.target.closest('.sheet') || e.target.closest('[data-close]')) $('peek').classList.remove('show'); });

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
      // the slot under the pointer (or the nearest one)
      let at = kids.length ? +kids[kids.length - 1].dataset.i + 1 : 0, d0 = 1e9;
      for (const kd of kids) { const r = kd.getBoundingClientRect(); const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)); if (d < d0) { d0 = d; at = +kd.dataset.i; } }
      const dz = Math.max(0, zr.left - x, x - zr.right) + Math.max(0, zr.top - y, y - zr.bottom);
      if (dz < bestD) { bestD = dz; best = { zone: z.dataset.zone, at, z }; }
    }
    return best;
  };
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-i]'); if (!el || !zoneOf(el) || e.button > 0 || el.disabled) return;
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
    if (sel && z && !e.target.closest('[data-i]')) { document.body.classList.remove('selecting'); const sz = zoneOf(sel).dataset.zone, si = +sel.dataset.i; sel.classList.remove('sel'); sel = null; onMove(sz, si, z.dataset.zone, 1e9, true); }
  });
}

// ------------------------------------------------------------------ the lobby game
const SAVE = 'gladiator-lobby-1';
const G = { L: null, view: 'shop', look: null, botsRound: 0, working: false, seenRound: 0, armoury: false };
const me = () => G.L.players[0];

function save() { try { localStorage.setItem(SAVE, JSON.stringify({ L: G.L, view: G.view, botsRound: G.botsRound, speedIx, seenRound: G.seenRound })); } catch (e) {} }
function load() {
  try { const o = JSON.parse(localStorage.getItem(SAVE)); if (o && o.L && o.L.v === 2) { G.L = o.L; G.view = o.view; G.botsRound = o.botsRound; speedIx = o.speedIx || 0; G.seenRound = o.seenRound || 0; return true; } } catch (e) {}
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

// ------------------------------------------------------------------ top bar: the lobby, the stages, the gold
function lifeBar(P) { const f = Math.max(0, P.life) / LOBBY_LIFE * 100; return `<span class="lb"><i style="width:${f}%"></i></span><b class="ln">${Math.max(0, P.life)}</b>`; }
function portraitsHTML(clickable = true) {
  const L = G.L, opp = L.phase === 'shop' ? opponentOf(L, 0) : null;
  return `<div class="lobby">${L.players.map(P => {
    const isOpp = opp === P.seat || (opp === -1 && L.ghostOf === P.seat);
    const cls = [P.human ? 'me' : '', P.out ? 'out' : '', isOpp ? 'opp' : '', G.look === P.seat ? 'look' : ''].join(' ');
    return `<button class="pt ${cls}" data-pt="${P.seat}"${clickable ? '' : ' disabled'}>${tokHTML(LOOK[P.seat])}${isOpp ? `<span class="vs">${I.swords}</span>` : ''}${lifeBar(P)}</button>`;
  }).join('')}</div>`;
}
// three stages: the tiers each offers, a tick per round, the current round lit
function stagesHTML() {
  const r = G.L.round, st = stageOf(r);
  const ends = [STAGES[1] - 1, STAGES[2] - 1, Math.max(STAGES[2] + 3, r)];
  const blocks = [1, 2, 3].map(s => {
    const from = STAGES[s - 1], to = ends[s - 1], w = TIER_WEIGHTS[s];
    const ticks = []; for (let x = from; x <= to; x++) ticks.push(`<i class="${x < r ? 'done' : x === r ? 'now' : ''}"></i>`);
    const tiers = [1, 2, 3].filter(t => w[t - 1] > 0).map(t => `<span class="tier t${t}">${'<i></i>'.repeat(t)}</span>`).join('');
    return `<div class="stg${s === st ? ' cur' : s < st ? ' past' : ''}"><div class="stt">${tiers}</div><div class="stk">${ticks.join('')}</div></div>`;
  });
  return `<div class="stages">${blocks.join('')}</div>`;
}
ui.topLeft = () => (G.L ? portraitsHTML(G.view === 'shop') + (G.view === 'shop' ? stagesHTML() : '') : '');
const shopTop = (state) => (G.L && G.view === 'shop' && state === 'shop' ? `<span class="coins big" id="coins"><i class="coin"></i><span id="gold">${me().gold}</span></span>` : '');
ui.topRight = shopTop;

// ------------------------------------------------------------------ the fighter panel
function statRows(st, hp, prev = null) {
  const rows = [['hp', R(hp)], ['wn', st.wn, st.ph ? `+${st.ph}` : ''], ['str', st.str], ['spd', st.spd], ['arm', st.arm]];
  return rows.map(([k, v, extra]) => `<div class="srow s-${k}${v ? '' : ' zero'}" id="st-${k}">${I[STAT[k][0]]}<span class="sl">${STAT[k][1]}</span><b>${v}${extra ? `<small>${extra}</small>` : ''}</b></div>`).join('');
}
function heroHTML() {
  const L = G.L, P = me(), st = statsOf(P), hp = healthBase(L.round) * (100 + st.hpb) / 100;
  const slot = (s) => {
    const g = P.gear[s];
    return `<button class="gslot g-${s}${g ? ' on' : ''}" data-slot="${s}">${SLOT_ICON[s]}${g ? `<span class="gn">${esc(GEAR[g.id].name)}</span><span class="gq q${g.q}">${ROMAN[g.q]}</span>` : ''}</button>`;
  };
  return `<section class="hero">
    <div class="heroL">${slot('weapon')}${slot('ring')}</div>
    <div class="heroF">${figureSVG(LOOK[0], P.gear)}</div>
    <div class="heroR">${slot('chest')}</div>
    <div class="stats">${statRows(st, hp)}</div>
  </section>`;
}

// ------------------------------------------------------------------ the armoury: all 27 pieces, what each changes
function armouryHTML() {
  const L = G.L, P = me(), st = statsOf(P), base = healthBase(L.round);
  const hpOf = (s) => R(base * (100 + s.hpb) / 100);
  const groups = SLOTS.map(slot => {
    const worn = P.gear[slot];
    const rows = Object.values(GEAR).filter(g => g.slot === slot).map(g => {
      const cells = [1, 2, 3].map(q => {
        const isWorn = worn && worn.id === g.id && worn.q === q;
        const ns = gearStats({ ...P.gear, [slot]: { id: g.id, q } });
        const diffs = [];
        const d = (k, a, b, extra = '') => { if (a !== b || extra) diffs.push(`<span class="df s-${k}">${I[STAT[k][0]]}<s>${a}</s><b>${b}${extra}</b></span>`); };
        d('wn', st.wn + (st.ph ? `+${st.ph}` : ''), ns.wn + (ns.ph ? `+${ns.ph}` : ''));
        if (st.wn === ns.wn && st.ph === ns.ph) diffs.pop();
        d('str', st.str, ns.str); d('spd', st.spd, ns.spd); d('arm', st.arm, ns.arm);
        if (hpOf(st) !== hpOf(ns)) d('hp', hpOf(st), hpOf(ns));
        if (isWorn) { const q0 = GEAR[g.id].q[q]; for (const k of Object.keys(q0)) { const kk = k === 'ph' ? null : k === 'hpb' ? 'hp' : k; if (kk) diffs.push(`<span class="df s-${kk}">${I[STAT[kk][0]]}<b>${kk === 'hp' ? hpOf(st) : kk === 'wn' ? st.wn + (st.ph ? '+' + st.ph : '') : st[kk]}</b></span>`); } }
        const cost = gearCost(P, g.id, q), can = canBuyGear(P, g.id, q);
        return `<button class="pc q${q}${isWorn ? ' worn' : ''}" data-buy="${g.id}" data-q="${q}"${can ? '' : ' disabled'}>
          <span class="pq">${ROMAN[q]}</span>${isWorn ? `<span class="pw">${I.up}</span>` : `<span class="pr"><i class="coin s"></i>${cost}</span>`}<span class="dfs">${diffs.join('')}</span></button>`;
      }).join('');
      return `<div class="prow"><div class="pname">${esc(g.name)}</div>${cells}</div>`;
    }).join('');
    return `<div class="grp g-${slot}"><div class="gh">${SLOT_ICON[slot]}${worn ? `<button class="sellg" data-sellg="${slot}"><i class="coin s"></i>+${sellGearValue(worn.q)}</button>` : ''}</div>${rows}</div>`;
  }).join('');
  return `<div class="sheet arm"><div class="armtop"><span class="coins big"><i class="coin"></i><span>${P.gold}</span></span><button class="ibtn" data-close="1">${I.x}</button></div><div class="grps">${groups}</div></div>`;
}
function openArmoury() { G.armoury = true; $('armoury').innerHTML = armouryHTML(); $('armoury').classList.add('show'); }
function closeArmoury() { G.armoury = false; $('armoury').classList.remove('show'); renderShop(); }
$('armoury').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) { if (!e.target.closest('.sheet')) closeArmoury(); return; }
  if (b.dataset.close) return closeArmoury();
  const P = me();
  if (b.dataset.buy) { if (buyGear(P, b.dataset.buy, +b.dataset.q)) { G.fresh = 'gear'; save(); $('armoury').innerHTML = armouryHTML(); } return; }
  if (b.dataset.sellg) { sellGear(P, b.dataset.sellg); save(); $('armoury').innerHTML = armouryHTML(); }
});

// ------------------------------------------------------------------ the scout
function resultsPips(P) { return `<div class="pips5">${P.results.slice(-6).map(r => `<span class="rp ${r.won === 1 ? 'w' : r.won === 0 ? 'l' : 'd'}">${r.ghost ? '' : tokHTML(LOOK[r.opp], 'tiny')}</span>`).join('')}</div>`; }
const sortForShow = (deck) => deck.slice().sort((a, b) => MOVES[b.id].tier - MOVES[a.id].tier || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || b.rank - a.rank);
function scoutHTML(seat) {
  const L = G.L, P = L.players[seat < 0 ? L.ghostOf : seat];
  if (!P) return '<div class="scout"></div>';
  const last = P.last, gear = last ? last.gear : P.gear, st = gearStats(gear);
  const hp = R(healthBase(L.round) * (100 + st.hpb) / 100);
  const moves = last ? sortForShow(last.deck).map(c => moveHTML(c.id, { rank: c.rank, st, size: 'c' })).join('') : '';
  const gearChips = SLOTS.map(s => { const g = gear[s]; return `<span class="sg${g ? '' : ' none'}">${SLOT_ICON[s]}${g ? `${esc(GEAR[g.id].name)}<b class="q${g.q}">${ROMAN[g.q]}</b>` : ''}</span>`; }).join('');
  return `<div class="scout${P.out ? ' out' : ''}">
    <div class="sh"><span class="stok">${figureSVG(LOOK[P.seat], gear, 'sfig')}${seat === opponentOf(L, 0) ? `<span class="vs">${I.swords}</span>` : ''}</span>
      <div class="sw"><div class="life">${lifeBar(P)}</div>${resultsPips(P)}<div class="sgear">${gearChips}</div></div></div>
    <div class="sstats">${[['hp', hp], ['wn', st.wn + (st.ph ? '+' + st.ph : '')], ['str', st.str], ['spd', st.spd], ['arm', st.arm]].map(([k, v]) => `<span class="stat s-${k}${v ? '' : ' zero'}">${I[STAT[k][0]]}<b>${v}</b></span>`).join('')}</div>
    <div class="lastdeck">${moves}</div>
  </div>`;
}

// ------------------------------------------------------------------ the shop screen
function shopHTML() {
  const L = G.L, P = me(), st = statsOf(P);
  const deck = deckMoves(P), bench = benchMoves(P);
  const offers = P.shop.map((id, i) => {
    if (!id) return `<div class="card empty" data-i="${i}"></div>`;
    const own = P.owned.find(c => c.id === id), n = own ? own.n : 0;
    const full = own && own.n >= MAX_COPIES;
    const rk = rankOf(n + 1);
    return moveHTML(id, { rank: own ? rk : 1, st, n, add: full ? 0 : 1, tag: 'button', price: priceOf(id), cls: 'offer' + (canBuy(L, P, i) ? '' : ' cant') + (own ? (rk > rankOf(n) ? ' own rankup' : ' own') : ''), attrs: `data-i="${i}"` });
  }).join('');
  const benchSlots = Array.from({ length: BENCH }, (_, i) => bench[i] ? moveHTML(bench[i].id, { rank: bench[i].rank, n: bench[i].n, st, attrs: `data-i="${i}"`, cls: bench[i].uid === G.fresh ? 'fresh' : '' }) : `<div class="slotc"></div>`).join('');
  const look = G.look == null ? opponentOf(L, 0) : G.look;
  const rose = G.seenRound !== L.round && L.round > 1;
  return `<div class="shop${rose ? ' rose' : ''}">
    ${heroHTML()}
    <section class="offers"><div class="row" data-zone="shop">${offers}</div>
      <button class="reroll" id="reroll"${canReroll(L, P) ? '' : ' disabled'}>${I.again}<span class="pr"><i class="coin s"></i>${REROLL}</span></button></section>
    <section class="deck"><div class="row" data-zone="deck">${deck.map((c, i) => moveHTML(c.id, { rank: c.rank, n: c.uid ? c.n : 0, st, attrs: `data-i="${i}"`, cls: (c.uid && c.uid === G.fresh ? 'fresh' : '') + (c.uid ? '' : ' punch') })).join('')}</div></section>
    <section class="bench"><div class="row" data-zone="bench">${benchSlots}</div>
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
  // the round's arrivals: Health rises, gold comes in
  if (G.seenRound !== G.L.round) {
    const L = G.L, P = me(), was = G.seenRound;
    G.seenRound = L.round; save();
    if (was && !FAST) {
      const st = statsOf(P), up = R(healthBase(L.round) * (100 + st.hpb) / 100) - R(healthBase(L.round - 1) * (100 + st.hpb) / 100);
      setTimeout(() => { popAt($('st-hp'), `+${up}`, 'hprise'); popAt($('coins'), `+${P.income}`, 'goldin'); }, 250);
    }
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
  G.fresh = null;
}
function act(f) { if (f() !== false) { save(); renderShop(); } }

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
    const uid = fz === 'deck' ? P.deck[fi] : P.bench[fi];
    if (!uid) return;
    return act(() => sellMove(L, P, uid));
  }
  if (tz === 'shop') return;
  if (fz === 'bench' && fi >= P.bench.length) return;
  if (tz === 'bench') ti = Math.min(ti, P.bench.length);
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
  if (b.dataset.slot && G.view === 'shop') return openArmoury();
  if (b.id === 'reroll' && G.view === 'shop') return act(() => reroll(L, P));
  if (b.id === 'fight' && G.view === 'shop') return goFight();
  if (b.id === 'next') return nextRound();
  if (b.id === 'newlobby') return newGame();
  if (b.dataset.watch != null) return watch(+b.dataset.watch);
  if (b.id === 'back') return showResults();
  if (b.id === 'tores') return showResults();
  if (b.id === 'toend') return showEnd();
});
// the sell slot shows what the selected or dragged move would fetch
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest && e.target.closest('.deck [data-i], .bench [data-i]'); const v = $('sellv'); if (!v || !el) return;
  const P = me(), z = el.closest('[data-zone]').dataset.zone, uid = z === 'deck' ? P.deck[+el.dataset.i] : P.bench[+el.dataset.i];
  const c = uid && moveOf(P, uid); v.textContent = c ? moveSellValue(c) : '';
});

// ------------------------------------------------------------------ the fight and the results
async function goFight() {
  const L = G.L;
  if (G.botsRound !== L.round) { $('fight').classList.add('wait'); await runBots(); while (G.working) await new Promise(r => setTimeout(r, 50)); }
  const gears = Object.fromEntries(alive(L).map(P => [P.seat, JSON.parse(JSON.stringify(P.gear))]));
  const ghostGear = L.ghostOf != null && L.players[L.ghostOf].last ? L.players[L.ghostOf].last.gear : {};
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
  const gs = row.gears || [{}, {}], ga = flip ? gs[1] : gs[0], gb = flip ? gs[0] : gs[1];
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
    <div class="final">${order.map(Q => `<div class="fp${Q.human ? ' me' : ''}"><span class="fpn">${Q.place || ''}</span>${figureSVG(LOOK[Q.seat], Q.last ? Q.last.gear : Q.gear, 'ffig')}<div class="fdeck">${Q.last ? sortForShow(Q.last.deck).map(c => `<i class="${MOVES[c.id].kind}${c.rank > 1 ? ' r' + c.rank : ''}"></i>`).join('') : ''}</div></div>`).join('')}</div>
    <button class="go" id="newlobby">${I.again}</button></div>`;
}

// for the page check: let a bot shop for the player, to reach late rounds
window.__glad = {
  autoShop: () => { if (G.view !== 'shop') return; botTurn(G.L, 0, { style: 'open' }, G.L.seed); save(); renderShop(); },
  test: ({ life } = {}) => { const P = me(); if (G.view !== 'shop') return; if (life) P.life = Math.max(P.life, life); save(); renderShop(); },
  state: () => ({ view: G.view, round: G.L.round, alive: alive(G.L).length, gold: me().gold }),
};

// ------------------------------------------------------------------ start
if (load()) {
  if (G.view === 'shop') enterShop();
  else if (G.view === 'end') showEnd();
  else showResults();
} else newGame();
