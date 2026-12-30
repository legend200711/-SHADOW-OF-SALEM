/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — app.js
   Pages, routing and high scores. No accounts and no server:
   scores stay on the player's own device. Games live in games/,
   controls and sound in console.js.
═══════════════════════════════════════════════════════════ */

import { sfx, pressStart } from './console.js';
import { mountGame, drawCover } from './games/kit.js';
import { GAMES, ERAS } from './games/index.js';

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
// #/home  #/games  #/play/{id}  #/scores[/{id}]  #/profile

const PAGES = ['home', 'games', 'play', 'scores', 'profile'];

function pageToHash(page, { id } = {}) {
  if (page === 'play' && !id) page = 'games';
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
    const on = el.dataset.page === page || (page === 'play' && el.dataset.page === 'games');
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

// ─── Cartridges ───────────────────────────────────────────────

function cartridge(id) {
  const def = getDef(id), best = bestOf(id);
  return `
    <div class="cartridge cartridge--${def.era}" data-cid="${esc(id)}" role="link" tabindex="0"
         aria-label="Play ${esc(def.title)}" onclick="insertCartridge('${esc(id)}',this)">
      <canvas class="cover" data-cover="${esc(id)}" width="256" height="192"></canvas>
      <div class="cart-body">
        <div class="cart-title">${esc(def.title)}</div>
        <div class="cart-desc">${esc(def.blurb)}</div>
        <div class="cart-foot">
          <span>${ERAS[def.era]}</span>
          <span>${best ? 'HI ' + pad6(best) : ''}</span>
        </div>
      </div>
    </div>`;
}

function paintCovers(root = document) {
  root.querySelectorAll('canvas[data-cover]').forEach(c => {
    const def = getDef(c.dataset.cover);
    if (!def) return;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    drawCover(x, def);
  });
}
// Covers use the pixel font, so repaint once it has arrived.
document.fonts?.load('8px "Press Start 2P"').then(() => paintCovers()).catch(() => {});

const shelf = ids => ids.map(cartridge).join('');

/** Slide the cartridge into the slot, then open the game. */
window.insertCartridge = function(id, el) {
  if (el.classList.contains('inserting')) return;
  sfx('select');
  el.classList.add('inserting');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => navigate('play', { id }), still ? 0 : 260);
};

// ─── Pages ────────────────────────────────────────────────────

const Pages = {

  home(el) {
    el.innerHTML = `
      <section class="tv-deck" aria-label="Game console">
        <div class="crt">
          <button class="crt-screen" id="tv-screen" aria-label="Start this game"><canvas id="tv-canvas" width="256" height="192"></canvas></button>
          <div class="crt-panel">
            <span class="crt-brand">Ω OMEGA CONSOLE</span>
            <span class="crt-now" id="tv-now"></span>
            <button class="crt-knob" onclick="stepTv(-1)" aria-label="Previous game">◀</button>
            <button class="crt-knob" onclick="stepTv(1)" aria-label="Next game">▶</button>
          </div>
        </div>
        <div class="game-select">
          <h2 class="pixel-title">SELECT GAME</h2>
          <div id="tv-list" class="select-list"></div>
          <button class="btn btn-create" id="tv-start">START</button>
        </div>
      </section>
      <div id="shelves"></div>`;
    for (const id of ['tv-screen', 'tv-start'])
      document.getElementById(id).addEventListener('click', () => { sfx('select'); navigate('play', { id: tvGame }); });
    fillHome();

    // The TV shows the chosen game's moving title picture
    const canvas = document.getElementById('tv-canvas'), ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const loop = now => {
      const def = getDef(tvGame);
      drawCover(ctx, def, still ? 0 : now / 1000);
      ctx.fillStyle = '#39ff14'; ctx.textAlign = 'center'; ctx.font = '8px "Press Start 2P", monospace';
      if (still || !document.body.classList.contains('fx-flicker') || Math.floor(now / 600) % 2) ctx.fillText('PRESS START', 128, 176);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    _leavePage = () => cancelAnimationFrame(raf);
  },

  games(el) {
    el.innerHTML = `
      <div class="hero-banner">
        <h1 class="page-title glow-blue">GAMES</h1>
        <p class="page-subtitle">Pick a cartridge and play</p>
      </div>
      <input class="form-input game-search" id="game-search" type="search" placeholder="Search games" aria-label="Search games">
      <div class="filter-tabs" id="game-filters">
        ${[['all', 'ALL'], ...Object.entries(ERAS)].map(([k, l]) => `<button class="filter-tab ${k === gameFilter ? 'active' : ''}" data-filter="${k}">${l}</button>`).join('')}
      </div>
      <div class="cart-grid" id="game-grid"></div>`;
    document.getElementById('game-search').addEventListener('input', fillGames);
    document.getElementById('game-filters').addEventListener('click', e => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      gameFilter = b.dataset.filter;
      document.querySelectorAll('#game-filters .filter-tab').forEach(x => x.classList.toggle('active', x === b));
      fillGames();
    });
    fillGames();
  },

  play(el, { id }) {
    const def = getDef(id);
    el.innerHTML = `
      <div class="arcade-layout">
        <div>
          <h1 class="play-title">${esc(def.title.toUpperCase())}</h1>
          <div class="play-tv" id="play-tv">
            <div class="crt">
              <div class="crt-screen"><canvas id="game-canvas" aria-label="${esc(def.title)} game screen"></canvas></div>
              <div class="crt-panel">
                <span class="crt-brand">Ω OMEGA CONSOLE</span>
                <span class="crt-speaker" aria-hidden="true"></span>
                <button class="crt-knob tv-exit" id="tv-exit">EXIT</button>
                <span class="crt-dials" aria-hidden="true"><i></i><i></i></span>
              </div>
            </div>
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
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
        .then(() => { if (!isOn()) document.exitFullscreen(); }).catch(() => {});
    };
    const closeTv = () => {
      if (!isOn()) return;
      document.body.classList.remove('tv-on');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      start.textContent = game.screen === 'pause' ? 'CONTINUE' : 'START';
      start.focus({ preventScroll: true });
    };
    const game = mountGame(document.getElementById('game-canvas'), def, {
      best: bestOf(id), name: playerName(), onStart: openTv, onQuit: closeTv,
      getsOnBoard: score => getsOnBoard(id, score), onScore: (name, score) => addScore(id, name, score),
    });
    const exit = () => { game.leave(); closeTv(); };
    // Esc or the phone's back button ends full screen without telling the game
    const onFull = () => { if (!document.fullscreenElement && isOn()) exit(); };
    document.addEventListener('fullscreenchange', onFull);
    document.getElementById('tv-exit').addEventListener('click', exit);
    start.addEventListener('click', () => game.start());
    start.focus({ preventScroll: true }); // Enter starts straight away
    _leavePage = () => {
      document.removeEventListener('fullscreenchange', onFull);
      game.stop();
      closeTv();
    };
    showBoard(id);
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
          ${GAMES.map(d => `<button class="select-row ${d.id === def.id ? 'active' : ''}" data-id="${esc(d.id)}"><span>${esc(d.title)}</span><b>${bestOf(d.id) ? pad6(bestOf(d.id)) : ''}</b></button>`).join('')}
        </div>
        <div class="scoreboard">
          <h2 class="pixel-title" id="score-title"></h2>
          <div id="score-board"></div>
          <button class="btn btn-create" id="score-play">PLAY</button>
        </div>
      </div>`;
    let current;
    const choose = d => {
      current = d.id;
      document.getElementById('score-title').textContent = d.title.toUpperCase();
      el.querySelectorAll('.select-row').forEach(b => b.classList.toggle('active', b.dataset.id === d.id));
      showBoard(d.id);
    };
    document.getElementById('score-games').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) choose(getDef(b.dataset.id)); });
    document.getElementById('score-play').addEventListener('click', () => navigate('play', { id: current }));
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

// ─── Home and Games contents ──────────────────────────────────

let tvGame = GAMES[0].id;
try { tvGame = getDef(localStorage.getItem('sos-last'))?.id || tvGame; } catch (_) {}

function fillHome() {
  const list = document.getElementById('tv-list');
  if (!list) return;
  list.innerHTML = GAMES.map(({ id, title }) => `<button class="select-row ${id === tvGame ? 'active' : ''}" data-cid="tv-${esc(id)}" onclick="setTv('${esc(id)}')"><span>${esc(title)}</span><b>${bestOf(id) ? pad6(bestOf(id)) : ''}</b></button>`).join('');
  document.getElementById('tv-now').textContent = getDef(tvGame)?.title || '';
  const row = (title, html) => `<h2 class="pixel-title shelf-title">${title}</h2><div class="cart-grid">${html}</div>`;
  const shelves = document.getElementById('shelves');
  shelves.innerHTML =
    row('NINTENDO STYLE', shelf(GAMES.filter(g => g.era === 'nintendo').map(g => g.id))) +
    row('ATARI STYLE', shelf(GAMES.filter(g => g.era === 'atari').map(g => g.id)));
  paintCovers(shelves);
}

window.setTv = function(id) {
  tvGame = id;
  sfx('brick');
  document.querySelectorAll('#tv-list .select-row').forEach(b => b.classList.toggle('active', b.dataset.cid === 'tv-' + id));
  document.getElementById('tv-now').textContent = getDef(id)?.title || '';
};
window.stepTv = function(d) {
  setTv(GAMES[(GAMES.findIndex(g => g.id === tvGame) + d + GAMES.length) % GAMES.length].id);
};

let gameFilter = 'all';

function fillGames() {
  const grid = document.getElementById('game-grid');
  if (!grid) return;
  const q = document.getElementById('game-search').value.trim().toLowerCase();
  const found = GAMES.filter(d => (gameFilter === 'all' || d.era === gameFilter)
    && (!q || `${d.title} ${d.blurb}`.toLowerCase().includes(q)));
  grid.innerHTML = found.length ? shelf(found.map(d => d.id))
    : '<div class="empty-state"><h3>No games found</h3></div>';
  paintCovers(grid);
}

// ─── Keyboard ─────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  if (e.code === 'Escape' && Modal._open) { e.preventDefault(); Modal.close(); return; }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); navigate('games'); document.getElementById('game-search').focus(); }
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
