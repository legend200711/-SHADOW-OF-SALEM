/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — app.js
   Pages, routing and high scores. No accounts and no server:
   scores stay on the player's own device. Games live in games/,
   controls and sound in console.js.
═══════════════════════════════════════════════════════════ */

import { sfx, pressStart, Input } from './console.js';
import { mountGame, drawCover } from './games/kit.js';
import { GAMES, CONSOLES } from './games/index.js';

const State = { page: 'home', params: {} };

const getDef = id => GAMES.find(g => g.id === id);

window.shareGame = function(id) {
  const { title } = getDef(id);
  const url = location.origin + location.pathname + pageToHash('play', { id });
  if (navigator.share) navigator.share({ title, text: `Play ${title} on Shadow of Salem`, url }).catch(() => {});
  else navigator.clipboard?.writeText(url).then(() => Toast.success('Link copied!')).catch(() => Toast.info(url));
};

// ─── Scores ───────────────────────────────────────────────────
// A top ten per game, kept on this device: { gameId: [[initials, score], …] }

const SCORES = 'sos-scores', NAME = 'sos-name', TOP = 10;

const pad6 = n => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(6, '0');

let table = {};
try {
  const saved = JSON.parse(localStorage.getItem(SCORES));
  if (saved) {
    for (const g of GAMES) {
      const rows = (Array.isArray(saved[g.id]) ? saved[g.id] : []).filter(r => Array.isArray(r) && Number(r[1]) > 0);
      table[g.id] = rows.map(([n, v]) => [String(n).slice(0, 3), Number(v)]).sort((a, b) => b[1] - a[1]).slice(0, TOP);
    }
  } else { // best scores saved before there were initials
    const old = JSON.parse(localStorage.getItem('sos-best')) || {};
    for (const g of GAMES) if (Number(old[g.id]) > 0) table[g.id] = [['YOU', Number(old[g.id])]];
  }
} catch (_) {}

const board  = id => table[id] || [];
const bestOf = id => board(id)[0]?.[1] || 0;
const getsOnBoard = (id, score) => score > 0 && (board(id).length < TOP || score > board(id).at(-1)[1]);

function playerName() {
  try { return localStorage.getItem(NAME) || 'AAA'; } catch (_) { return 'AAA'; }
}

let newest = null; // the row just added, to light it up
function addScore(id, name, score) {
  newest = [name, score];
  table[id] = [...board(id), newest].sort((a, b) => b[1] - a[1]).slice(0, TOP);
  try {
    localStorage.setItem(SCORES, JSON.stringify(table));
    localStorage.setItem(NAME, name);
  } catch (_) { /* private browsing: the score lasts until the page closes */ }
  updateHud();
  showBoard(id);
}

/** Fill #score-board with a game's top ten. */
function showBoard(id) {
  const el = document.getElementById('score-board');
  if (!el) return;
  el.innerHTML = board(id).length
    ? `<ol class="score-list">${board(id).map((r, i) => `<li class="${r === newest ? 'me' : ''}"><span>${i + 1}</span><span>${esc(r[0])}</span><span>${pad6(r[1])}</span></li>`).join('')}</ol>`
    : '<p class="text-muted">No scores yet. Be the first!</p>';
}

// ─── Player level, XP and badges ──────────────────────────────

/** Everything is worked out from the player's best scores. */
function playerStats() {
  const scores = Object.fromEntries(GAMES.map(g => [g.id, bestOf(g.id)]));
  const played = GAMES.filter(g => Number(scores[g.id]) > 0);
  const total  = played.reduce((a, g) => a + Number(scores[g.id]), 0);
  const xp     = played.reduce((a, g) => a + 100 + Math.min(1000, Math.floor(scores[g.id] / 10)), 0);
  const level  = Math.floor(Math.sqrt(xp / 100)) + 1;
  const from   = (level - 1) ** 2 * 100, nextAt = level ** 2 * 100;
  const allOf  = era => GAMES.filter(g => g.era === era).every(g => played.includes(g));
  return {
    xp, level, nextAt, played, total,
    percent: Math.round((xp - from) / (nextAt - from) * 100),
    badges: [
      { name: 'Player One',   how: 'Score in any game',             won: played.length >= 1 },
      { name: 'Joystick',     how: 'Score in every Atari style game',    won: allOf('atari') },
      { name: 'Control Pad',  how: 'Score in every Nintendo style game', won: allOf('nintendo') },
      { name: 'Pocket Pro',   how: 'Score in every Game Boy style game', won: allOf('gameboy') },
      { name: 'Full Color',   how: 'Score in every Game Boy Color style game', won: allOf('gbcolor') },
      { name: 'Super Star',   how: 'Score in every Super Nintendo style game', won: allOf('snes') },
      { name: 'Third Dimension', how: 'Score in every Nintendo 64 style game', won: allOf('n64') },
      { name: 'Total Eclipse', how: 'Score in every Sega Saturn style game', won: allOf('saturn') },
      { name: 'Blazing Fast', how: 'Score in every Sega style game', won: allOf('sega') },
      { name: 'Rune Keeper',  how: 'Score 5000 in Witch Hunt 1692', won: Number(scores.witchHunt) >= 5000 },
      { name: 'High Roller',  how: '50,000 points in total',        won: total >= 50000 },
    ],
  };
}

function updateHud() {
  const hi = State.page === 'play' ? bestOf(State.params.id) : Math.max(0, ...GAMES.map(g => bestOf(g.id)));
  document.getElementById('hud-score').textContent = pad6(playerStats().xp);
  document.getElementById('hud-hi').textContent    = pad6(hi);
}

// ─── Router ───────────────────────────────────────────────────
// #/home  #/play/{id}  #/scores[/{id}]  #/profile

const PAGES = ['home', 'play', 'scores', 'profile'];

function pageToHash(page, { id } = {}) {
  return `#/${page}${id ? '/' + encodeURIComponent(id) : ''}`;
}

function hashToRoute(hash) {
  const [page, seg] = hash.replace(/^#\//, '').split('/');
  let id;
  try { id = seg ? decodeURIComponent(seg) : undefined; } catch (_) {}
  // Links from the old site, and unknown games, land on the home page
  if (!PAGES.includes(page) || (page === 'play' && !getDef(id))) return { page: 'home', params: {} };
  return { page, params: id ? { id } : {} };
}

// The hash already on screen, so navigate() and hashchange never both render it.
let _renderedHash = null;
let _leavePage = null; // stops the running game

function navigate(page, params = {}) {
  location.hash = pageToHash(page, params);
  _renderedHash = location.hash;
  showPage(page, params);
}

function showPage(page, params) {
  State.page = page;
  State.params = params;
  document.querySelectorAll('.nav-link').forEach(el => {
    const on = el.dataset.page === page || (page === 'play' && el.dataset.page === 'home');
    el.classList.toggle('active', on);
  });
  refreshPage();
  updateHud();
  window.scrollTo(0, 0);
}

function refreshPage() {
  const leave = _leavePage;
  _leavePage = null;
  leave?.();
  const el = document.getElementById('page-container');
  el.innerHTML = '';
  Pages[State.page](el, State.params);
}

window.addEventListener('hashchange', () => {
  if (location.hash === _renderedHash) return;
  _renderedHash = location.hash;
  const { page, params } = hashToRoute(location.hash);
  showPage(page, params);
});

// ─── Toast ────────────────────────────────────────────────────

const Toast = {
  show(msg, type = '') {
    const el = document.createElement('div');
    el.className   = `toast ${type ? 'toast-' + type : ''}`;
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => {
      el.style.opacity    = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(() => el.remove(), 300);
    }, 2800);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg)   { this.show(msg, 'error'); },
  info(msg)    { this.show(msg); },
};

// ─── Modal ────────────────────────────────────────────────────

const Modal = {
  _open: false,

  open(html) {
    const overlay   = document.getElementById('modal-overlay');
    const container = document.getElementById('modal-container');
    container.innerHTML = html;
    overlay.classList.remove('hidden');
    container.classList.remove('hidden');

    // Push a history entry so Android/browser Back closes the modal
    // instead of navigating away from the page.
    if (!this._open) {
      history.pushState({ modal: true }, '');
      this._open = true;
    }
  },

  close() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-container').classList.add('hidden');
    document.getElementById('modal-container').innerHTML = '';

    // If we pushed a history entry for this modal, remove it.
    if (this._open) {
      this._open = false;
      // Only go back if the current state is our modal sentinel —
      // this avoids double-popping when the browser already fired popstate.
      if (history.state && history.state.modal) {
        history.back();
      }
    }
  },
};

// Close modal on browser/Android Back
window.addEventListener('popstate', (e) => {
  if (Modal._open) {
    // The browser already popped the modal history entry.
    // Just close the UI without calling history.back() again.
    Modal._open = false;
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-container').classList.add('hidden');
    document.getElementById('modal-container').innerHTML = '';
  }
});

// ─── Mobile nav ───────────────────────────────────────────────

window.toggleMobileNav = function() {
  const drawer  = document.getElementById('mobile-nav-drawer');
  const overlay = document.getElementById('mobile-nav-overlay');
  drawer.classList.toggle('open');
  overlay.classList.toggle('hidden');
};

window.closeMobileNav = function() {
  document.getElementById('mobile-nav-drawer').classList.remove('open');
  document.getElementById('mobile-nav-overlay').classList.add('hidden');
};

// ─── Helpers ──────────────────────────────────────────────────

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ─── The gaming setup ─────────────────────────────────────────
// A TV stand with consoles of our own design. The stand shows the one
// the chosen game belongs to, with its cartridge in.

const ribs = (x, y, n, step, h, color) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * step}" y="${y}" width="2" height="${h}" fill="${color}"/>`).join('');

const cartSvg = (x, shell) => `<g class="sc-cart"><path d="M${x} 34V6q0-3 3-3h44q3 0 3 3v28z" fill="${shell}"/>${ribs(x + 15, 5, 5, 4, 4, '#0006')}<image x="${x + 5}" y="11" width="40" height="23" preserveAspectRatio="xMidYMid slice"/></g>`;

const SETUP = `
  <div class="stand" aria-hidden="true">
    <span class="stand-carts"></span>
    <svg class="consoles" viewBox="0 0 172 70">
      <g class="sc sc--atari">
        ${cartSvg(60, '#2b2b30')}
        <path d="M10 40L22 25H148L160 40z" fill="#26262b"/>${ribs(24, 27, 8, 4, 12, '#0e0e11')}${ribs(116, 27, 8, 4, 12, '#0e0e11')}
        <rect x="56" y="30" width="58" height="5" rx="1" fill="#050506"/>
        <rect x="8" y="40" width="154" height="22" rx="2" fill="#7a4322"/>
        <path d="M8 45q40-4 77 0t77-1M8 51q50 4 90-1t64 2M8 57q30-3 80 0t74-1" stroke="#55290f" fill="none"/>
        <rect x="8" y="40" width="154" height="3" fill="#0e0e11"/>
        ${[26, 40, 122, 136].map(x => `<rect x="${x}" y="46" width="6" height="11" rx="1" fill="#1a1a1e"/><rect x="${x + 1}" y="47" width="4" height="5" fill="#c9c9d2"/>`).join('')}
        <text x="85" y="55" text-anchor="middle" fill="#f0c98a">Ω OMEGA</text>
        <circle class="sc-led" cx="152" cy="51" r="2.5"/>
        <path d="M14 62h142v4H14z" fill="#0e0e11"/>
        <path class="sc-wire" d="M100 64c0 20-15 18-15 44V400"/>
      </g>
      <g class="sc sc--nintendo"><g transform="translate(-198)">
        ${cartSvg(262, '#77777f')}
        <path d="M206 26h156v18H206z" fill="#dedbd4"/><path d="M206 26h156v3H206z" fill="#f4f2ec"/>
        <rect x="256" y="27" width="62" height="5" rx="1" fill="#3a3a40"/>
        ${ribs(212, 32, 9, 4, 9, '#b5b2ab')}${ribs(326, 32, 8, 4, 9, '#b5b2ab')}
        <path d="M206 44h156l-4 18H210z" fill="#aaa7a0"/><path d="M206 44h156v4H206z" fill="#1c1c20"/>
        <rect x="222" y="51" width="16" height="7" rx="1" fill="#d8d5ce"/><rect x="242" y="51" width="16" height="7" rx="1" fill="#d8d5ce"/>
        <circle class="sc-led" cx="216" cy="54.5" r="2.5"/>
        <text x="284" y="58" text-anchor="middle" fill="#c81e1e">SALEM</text>
        <rect x="314" y="50" width="12" height="9" rx="1" fill="#1c1c20"/><rect x="332" y="50" width="12" height="9" rx="1" fill="#1c1c20"/>
        <path d="M212 62h144v4H212z" fill="#6d6a64"/>
        <path class="sc-wire" d="M320 58c0 28-36 20-36 50V400"/>
      </g></g>
      <g class="sc sc--snes">
        ${cartSvg(60, '#9a98a8')}
        <path d="M14 34q0-8 8-8h126q8 0 8 8v10H14z" fill="#d6d4de"/><path d="M22 26h126" stroke="#f4f3f8" stroke-width="2"/>
        <rect x="52" y="28" width="66" height="6" rx="2" fill="#55526a"/><rect x="26" y="33" width="18" height="7" rx="2" fill="#7a5ac0"/><rect x="126" y="33" width="18" height="7" rx="2" fill="#7a5ac0"/>
        <path d="M14 44h142l-4 18H18z" fill="#b4b1c0"/><path d="M14 44h142v3H14z" fill="#8a87a0"/>
        <text x="85" y="58" text-anchor="middle" fill="#5a3aa0">SUPER</text><circle class="sc-led" cx="28" cy="54" r="2.5"/>
        <rect x="116" y="51" width="13" height="8" rx="2" fill="#3a3848"/><rect x="133" y="51" width="13" height="8" rx="2" fill="#3a3848"/><path d="M22 62h126v4H22z" fill="#6d6a7c"/>
        <path class="sc-wire" d="M122 58c0 28-37 20-37 50V400"/>
      </g>
      <g class="sc sc--n64">
        ${cartSvg(60, '#6a6a78')}
        <path d="M8 48q0-18 22-20h112q22 2 22 20l-4 14H12z" fill="#34343e"/><path d="M30 28h112q8 1 14 5H16q6-4 14-5z" fill="#4c4c5a"/>
        <rect x="56" y="29" width="60" height="6" rx="2" fill="#101016"/><path d="M8 48h156l-1 4H9z" fill="#22222a"/>
        <rect x="24" y="37" width="14" height="6" rx="3" fill="#e03a3a"/><rect x="134" y="37" width="14" height="6" rx="3" fill="#2fa84a"/>
        <text x="85" y="46" text-anchor="middle" fill="#f0b429">SALEM 3D</text><circle class="sc-led" cx="46" cy="40" r="2.5"/>
        <g fill="#101016" stroke="#5a5a6a"><circle cx="34" cy="57" r="4"/><circle cx="68" cy="57" r="4"/><circle cx="102" cy="57" r="4"/><circle cx="136" cy="57" r="4"/></g>
        <path d="M20 62h130v4H20z" fill="#1a1a22"/><path class="sc-wire" d="M102 58c0 28-17 20-17 50V400"/>
      </g>
      <g class="sc sc--sega">
        ${cartSvg(60, '#1c1c22')}
        <path d="M10 42q2-14 16-14h118q14 0 16 14l2 20H8z" fill="#1a1a1f"/><path d="M26 28h118" stroke="#44444e" stroke-width="2"/>
        <ellipse cx="85" cy="40" rx="42" ry="10" fill="#0c0c10" stroke="#55555f"/><rect x="56" y="31" width="58" height="5" rx="1" fill="#000"/>
        <path d="M8 50h154v3H8z" fill="#c81e1e"/><text x="85" y="60" text-anchor="middle" fill="#e8e8f0" style="font-size:6px">BLAZE 16</text>
        <circle class="sc-led" cx="24" cy="41" r="2.5"/><rect x="30" y="38" width="10" height="6" rx="1" fill="#3a78d0"/>${ribs(130, 36, 6, 4, 9, '#44444e')}
        <path d="M14 62h142v4H14z" fill="#0c0c10"/><path class="sc-wire" d="M100 62c0 22-15 20-15 46V400"/>
      </g>
      <g class="sc sc--saturn">
        <clipPath id="disc"><circle cx="85" cy="23" r="16"/></clipPath>
        <path d="M58 32L64 1h42l6 31z" fill="#2a2a34"/>
        <g class="sc-cart"><circle cx="85" cy="23" r="21" fill="#d8dcea"/><circle cx="85" cy="23" r="21" fill="none" stroke="#9aa0c8"/><image x="60" y="7" width="50" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#disc)"/><circle cx="85" cy="23" r="3.5" fill="#101018" stroke="#d8dcea"/></g>
        <path d="M6 42q0-10 10-10h140q10 0 10 10v6H6z" fill="#3a3a46"/><path d="M16 33h140" stroke="#5c5c6c" stroke-width="2"/><path d="M46 32q39 9 78 0v3q-39 9-78 0z" fill="#14141a"/>
        <path d="M6 47h160v14q0 3-4 3H10q-4 0-4-3z" fill="#24242c"/><path d="M6 47h160v2H6z" fill="#4a7ae0"/>
        <text x="85" y="60" text-anchor="middle" fill="#e8e8f8" style="font-size:6px">ECLIPSE 32</text><circle class="sc-led" cx="20" cy="41" r="2.5"/>
        <rect x="28" y="38" width="16" height="6" rx="3" fill="#6a6a7c"/><rect x="128" y="38" width="16" height="6" rx="3" fill="#4a7ae0"/><rect x="16" y="53" width="20" height="7" rx="1" fill="#0c0c12"/><rect x="134" y="53" width="20" height="7" rx="1" fill="#0c0c12"/>
        <path d="M18 64h136v3H18z" fill="#101016"/><path class="sc-wire" d="M144 57c0 28-59 20-59 50V400"/>
      </g>
      <g class="sc sc--gameboy">
        <path d="M44 62h84l6 6H38z" fill="#3a3a42"/>
        <g class="sc-cart">
          <path d="M60 4q0-4 4-4h44q4 0 4 4v52q0 10-10 10H64q-4 0-4-4z" fill="#c9c7c0"/><path d="M60 5h52" stroke="#a19e96"/>
          <path d="M64 8h44v26q0 4-4 4H64z" fill="#55556a"/><image x="70" y="10" width="33" height="25"/>
          <path d="M70 43h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#1c1c20"/><circle cx="104" cy="45" r="4" fill="#a3215c"/><circle cx="94" cy="49" r="4" fill="#a3215c"/>
          <path d="M78 60l5-2M86 60l5-2" stroke="#77757a" stroke-width="2"/><circle class="sc-led" cx="67" cy="21" r="1.5"/>
        </g>
      </g>
      <g class="sc sc--gbcolor">
        <path d="M44 62h84l6 6H38z" fill="#3a3a42"/>
        <g class="sc-cart">
          <path d="M60 4q0-4 4-4h44q4 0 4 4v52q0 10-10 10H64q-4 0-4-4z" fill="#1fa8a0"/><path d="M60 5h52" stroke="#15807a"/>
          <path d="M64 8h44v26q0 4-4 4H64z" fill="#55556a"/><image x="70" y="10" width="33" height="25"/>
          <path d="M70 43h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#1c1c20"/><circle cx="104" cy="45" r="4" fill="#ffd23f"/><circle cx="94" cy="49" r="4" fill="#ffd23f"/>
          <path d="M78 60l5-2M86 60l5-2" stroke="#0f5f5a" stroke-width="2"/><circle class="sc-led" cx="67" cy="21" r="1.5"/>
        </g>
      </g>
    </svg>
    <span class="stand-carts"></span>
  </div>`;

/** Put a game's cartridge into its console and switch that console on. */
function insertCart(def) {
  document.body.dataset.era = def.era; // the controller takes the console's colours
  const stand = document.querySelector('.stand');
  const art = document.createElement('canvas');
  art.width = 256; art.height = 192;
  drawCover(art.getContext('2d'), def);
  stand.querySelector(`.sc--${def.era} image`).setAttribute('href', art.toDataURL());
  stand.dataset.on = '';
  void stand.offsetWidth; // so the cartridge drops in again for each game
  stand.dataset.on = def.era;
}

/** The game list, sorted by console. */
const gameRows = () => CONSOLES.map(c => `<h2 class="select-console">${c.name} <small>${c.style}</small></h2>`
  + GAMES.filter(g => g.era === c.id).map(({ id, title }) => `<button class="select-row" data-id="${id}"><span>${esc(title)}</span><b>${bestOf(id) ? pad6(bestOf(id)) : ''}</b></button>`).join('')).join('');

// ─── Pages ────────────────────────────────────────────────────

const Pages = {

  // The only place to choose a game: the TV, its arrows and the list.
  home(el) {
    el.innerHTML = `
      <section class="tv-deck" aria-label="Choose a game">
        <div class="setup"><div class="crt">
          <button class="crt-screen" id="tv-screen" aria-label="Start this game"><canvas id="tv-canvas" width="256" height="192"></canvas></button>
          <div class="crt-panel">
            <span class="crt-brand">Ω OMEGA CONSOLE</span>
            <span class="crt-speaker" aria-hidden="true"></span>
            <button class="crt-knob" id="tv-prev" aria-label="Previous game">◀</button>
            <button class="btn btn-create btn-sm" id="tv-start">START</button>
            <button class="crt-knob" id="tv-next" aria-label="Next game">▶</button>
          </div>
        </div>${SETUP}</div>
        <div class="game-select">
          <h1 class="pixel-title">SELECT GAME</h1>
          <div id="tv-list" class="select-list">
            ${gameRows()}
          </div>
        </div>
      </section>`;
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    const play = () => { sfx('select'); navigate('play', { id: tvGame, go: true }); };
    on('tv-screen', play);
    on('tv-start', play);
    on('tv-prev', () => stepTv(-1));
    on('tv-next', () => stepTv(1));
    on('tv-list', e => { const b = e.target.closest('[data-id]'); if (b) setTv(b.dataset.id); });
    setTv(tvGame, true);
    document.activeElement?.blur?.();
    Input.menu = btn => {
      if (btn === 'a' || btn === 'start') play();
      else if (btn === 'b') return false;
      else if (btn === 'left' || btn === 'right') stepConsole(btn === 'left' ? -1 : 1);
      else stepTv(btn === 'up' ? -1 : 1);
      return true;
    };

    // The TV shows the chosen game's moving title picture
    const canvas = document.getElementById('tv-canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const loop = now => {
      const def = getDef(tvGame);
      drawCover(ctx, def, still ? 0 : now / 1000);
      ctx.textAlign = 'center'; ctx.font = '8px "Press Start 2P", monospace';
      if (still || !document.body.classList.contains('fx-flicker') || Math.floor(now / 600) % 2) {
        const pocket = def.era === 'gameboy';
        if (pocket || def.era === 'gbcolor' || def.era === 'n64' || def.era === 'saturn') { ctx.fillStyle = pocket ? '#142616' : '#000'; ctx.fillRect(76, 172, 104, 16); }
        ctx.fillStyle = pocket ? '#bacc70' : '#39ff14';
        ctx.fillText('PRESS START', 128, 176);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    _leavePage = () => { cancelAnimationFrame(raf); Input.menu = null; };
  },

  play(el, { id, go }) {
    const def = getDef(id), shell = CONSOLES.find(c => c.id === def.era);
    el.innerHTML = `
      <div class="arcade-layout">
        <div>
          <h1 class="play-title">${esc(def.title.toUpperCase())}</h1>
          <div class="play-tv" id="play-tv">
            <div class="setup"><div class="crt">
              <div class="crt-screen"><canvas id="game-canvas" aria-label="${esc(def.title)} game screen"></canvas></div>
              <div class="crt-panel">
                <span class="crt-brand">Ω ${shell.handheld ? shell.name : 'OMEGA CONSOLE'}</span>
                <span class="crt-speaker" aria-hidden="true"></span>
                <button class="crt-knob tv-exit" id="tv-exit">EXIT</button>
                <span class="crt-dials" aria-hidden="true"><i></i><i></i></span>
              </div>
            </div>${SETUP}</div>
          </div>
          <div class="play-deck">
            <button class="btn btn-create" id="game-start">START</button>
            <p>${esc(def.help)} B or Esc pauses.</p>
          </div>
        </div>
        <aside>
          <div class="scoreboard">
            <h2 class="pixel-title">HIGH SCORES</h2>
            <div id="score-board"></div>
          </div>
          <div class="game-info">
            <p>${esc(def.blurb)}</p>
            <div class="game-actions">
              <button class="btn btn-ghost btn-sm" onclick="shareGame('${esc(id)}')">SHARE</button>
            </div>
          </div>
        </aside>
      </div>`;
    // Playing fills the screen with the TV and the controller (body.tv-on).
    // Real full screen is added where the browser has it; iPhones do not.
    const start = document.getElementById('game-start');
    const isOn = () => document.body.classList.contains('tv-on');
    const openTv = () => {
      if (isOn()) return;
      document.body.classList.add('tv-on');
      document.body.classList.toggle('handheld', !!shell.handheld); // the TV becomes the handheld
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
        .then(() => { if (!isOn()) document.exitFullscreen(); }).catch(() => {});
    };
    // Leaving a game always goes back to the TV where games are chosen
    let left = false;
    const exit = () => {
      if (left) return;
      left = true;
      if (go) history.back(); else navigate('home');
    };
    const game = mountGame(document.getElementById('game-canvas'), def, {
      best: bestOf(id), name: playerName(), onStart: openTv, onQuit: exit,
      getsOnBoard: score => getsOnBoard(id, score), onScore: (name, score) => addScore(id, name, score),
    });
    // Esc or the phone's back button ends full screen without telling the game.
    // Wait a moment: the same press may already be changing the page.
    const onFull = () => { if (!document.fullscreenElement && isOn()) setTimeout(exit, 100); };
    document.addEventListener('fullscreenchange', onFull);
    document.getElementById('tv-exit').addEventListener('click', exit);
    start.addEventListener('click', () => game.start());
    start.focus({ preventScroll: true }); // Enter starts straight away
    _leavePage = () => {
      left = true;
      document.removeEventListener('fullscreenchange', onFull);
      game.stop();
      document.body.classList.remove('tv-on', 'handheld');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    insertCart(def);
    showBoard(id);
    if (go) game.start(); // chosen on the TV: straight into the game
    tvGame = id; // the menu opens on this game afterwards
    try { localStorage.setItem('sos-last', id); } catch (_) {}
  },

  scores(el, { id }) {
    const def = getDef(id) || GAMES[0];
    el.innerHTML = `
      <div class="hero-banner">
        <h1 class="page-title glow-purple">HIGH SCORES</h1>
        <p class="page-subtitle">Top ten for every game on this device</p>
      </div>
      <div class="scores-layout">
        <div class="select-list" id="score-games">
          ${gameRows()}
        </div>
        <div class="scoreboard">
          <h2 class="pixel-title" id="score-title"></h2>
          <div id="score-board"></div>
        </div>
      </div>`;
    const choose = d => {
      document.getElementById('score-title').textContent = d.title.toUpperCase();
      el.querySelectorAll('.select-row').forEach(b => b.classList.toggle('active', b.dataset.id === d.id));
      showBoard(d.id);
    };
    document.getElementById('score-games').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) choose(getDef(b.dataset.id)); });
    choose(def);
  },

  profile(el) {
    const s = playerStats();
    el.innerHTML = `
    <div class="hero-banner">
      <h1 class="page-title glow-blue">PLAYER CARD</h1>
      <p class="page-subtitle">Player ${esc(playerName())}</p>
    </div>
    <div class="player-card">
      <div class="player-card-level"><small>LEVEL</small>${s.level}</div>
      <div class="player-card-xp">
        <div class="xp-bar" role="img" aria-label="${s.xp} XP, next level at ${s.nextAt} XP"><span style="width:${s.percent}%"></span></div>
        <small>${s.xp} / ${s.nextAt} XP</small>
      </div>
      <div class="badge-row">
        ${s.badges.map(b => `<span class="trophy ${b.won ? 'won' : ''}">${b.won ? '★' : '☆'} ${esc(b.name)}<small>${esc(b.how)}</small></span>`).join('')}
      </div>
    </div>
    <h2 class="pixel-title shelf-title">BEST SCORES</h2>
    ${s.played.length ? `<div class="best-grid">${s.played.map(g => `<button class="select-row" onclick="navigate('scores',{id:'${g.id}'})"><span>${esc(g.title)}</span><b>${pad6(bestOf(g.id))}</b></button>`).join('')}</div>`
      : '<p class="text-muted">No scores yet.</p>'}`;
  },
};

// ─── The TV on the home page ──────────────────────────────────

let tvGame = GAMES[0].id;
try { tvGame = getDef(localStorage.getItem('sos-last'))?.id || tvGame; } catch (_) {}

/** Put a game on the TV and mark it in the list. */
function setTv(id, quiet) {
  tvGame = id;
  if (!quiet) sfx('brick');
  insertCart(getDef(id));
  const list = document.getElementById('tv-list');
  for (const row of list.children) {
    const on = row.dataset.id === id;
    row.classList.toggle('active', on);
    row.setAttribute('aria-current', on);
    if (on) list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.clientHeight / 2;
  }
}
const stepTv = d => setTv(GAMES[(GAMES.findIndex(g => g.id === tvGame) + d + GAMES.length) % GAMES.length].id);

/** Left and right on the controller jump to the next console's games. */
function stepConsole(d) {
  const i = CONSOLES.findIndex(c => c.id === getDef(tvGame).era);
  const era = CONSOLES[(i + d + CONSOLES.length) % CONSOLES.length].id;
  setTv(GAMES.find(g => g.era === era).id);
}

// ─── Keyboard ─────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  if (e.code === 'Escape' && Modal._open) { e.preventDefault(); Modal.close(); }
});

// ─── Start ────────────────────────────────────────────────────

const boot = document.getElementById('startup-screen');
const { page, params } = hashToRoute(location.hash);
navigate(page, params);
pressStart(() => {
  boot.classList.add('startup-hiding');
  setTimeout(() => boot.classList.add('startup-gone'), 600);
});

// Used by onclick handlers
window.navigate = navigate;
window.Modal    = Modal;
