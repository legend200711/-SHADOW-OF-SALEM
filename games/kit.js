/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — games/kit.js
   What every game shares: screen, sprites, title, pause, game
   over, score bar and input. A game only supplies its rules.

   A game definition:
     { id, title, era: a console id from index.js, blurb, help,
       modes?: ['1 PLAYER', …], art(ctx, t), create(api, mode) }
   create() returns:
     { score, lives?, hud?, update(dt), draw(ctx), press?(btn, at) }
   at is where the screen was tapped, if it was.
═══════════════════════════════════════════════════════════ */

import { Input, sfx, note } from '../console.js';

export const W = 256, H = 192, TOP = 16;   // logical pixels; TOP is the score bar
const FONT = '"Press Start 2P", monospace';

export const C = {
  bg: '#04040f', white: '#f0f0ff', grey: '#6a6f9c', dark: '#1a1d3a',
  blue: '#00c8ff', purple: '#a855f7', green: '#39ff14', gold: '#f0b429',
  red: '#ff4444', pink: '#f0249a', brown: '#8a4b2a', skin: '#e8d8c8',
};

// Sprite letters → colours. '.' is see-through.
export const PALETTE = {
  w: C.white, g: C.grey, k: '#000000', d: C.dark, b: C.blue, p: C.purple, n: C.green, y: C.gold,
  r: C.red, m: C.pink, o: C.brown, s: C.skin, t: '#1f7a5a', u: '#2744c8', f: '#ff8c32',
};

export const hits  = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const rnd   = (a, b) => a + Math.random() * (b - a);
export const pick  = list => list[Math.floor(Math.random() * list.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Repeatable random numbers, so generated levels are the same for everyone. */
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Drawing ──────────────────────────────────────────────────

const spriteCache = new Map();

/** Draw rows of palette letters. '.' is transparent. */
export function sprite(ctx, rows, x, y, { scale = 1, flip = false, tint = '' } = {}) {
  const key = rows.join('/') + scale + flip + tint;
  let img = spriteCache.get(key);
  if (!img) {
    if (spriteCache.size > 600) spriteCache.clear();
    const w = rows[0].length;
    img = document.createElement('canvas');
    img.width = w * scale; img.height = rows.length * scale;
    const c = img.getContext('2d');
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (!PALETTE[ch]) return;
      c.fillStyle = tint || PALETTE[ch];
      c.fillRect((flip ? w - 1 - i : i) * scale, j * scale, scale, scale);
    }));
    spriteCache.set(key, img);
  }
  ctx.drawImage(img, Math.round(x), Math.round(y));
}

export function text(ctx, str, x, y, color = C.white, align = 'left', size = 8) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function glow(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** 16-bit sky: bands of colour from one to the other. */
export function sky(ctx, top, bottom, y0 = 0, y1 = H, bands = 14) {
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), a = rgb(top), b = rgb(bottom), h = (y1 - y0) / bands;
  for (let i = 0; i < bands; i++) box(ctx, 0, y0 + i * h, W, Math.ceil(h) + 1, `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * i / (bands - 1)))})`);
}

/** A sprite with a thin outline, so it stands out from a busy background. */
export function edged(ctx, rows, x, y, { scale = 2, flip = false, tint = '', edge = '#0a0614' } = {}) {
  for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) sprite(ctx, rows, x + a, y + b, { scale, flip, tint: edge });
  sprite(ctx, rows, x, y, { scale, flip, tint });
}

export function stars(ctx, t = 0) {
  box(ctx, 0, 0, W, H, C.bg);
  for (let i = 0; i < 50; i++) {
    box(ctx, (i * 83) % W, (i * 47 + t * (6 + (i % 3) * 6)) % H, 1, 1, i % 5 ? '#3a3f66' : '#8a90c8');
  }
}

// The handheld's screen shows four shades of green, whatever a game draws.
const SHADES = [[20, 38, 22], [62, 98, 50], [128, 156, 58], [186, 204, 112]];

export function pocketScreen(ctx) {
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const s = SHADES[l < 50 ? 0 : l < 115 ? 1 : l < 185 ? 2 : 3];
    d[i] = s[0]; d[i + 1] = s[1]; d[i + 2] = s[2];
  }
  ctx.putImageData(img, 0, 0);
}

/** Cover art: the game's picture with its title. Also used as the title screen. */
export function drawCover(ctx, def, t = 0) {
  box(ctx, 0, 0, W, H, C.bg);
  def.art(ctx, t);
  const lines = [''];
  for (const word of def.title.toUpperCase().split(/\s+/)) {
    const i = lines.length - 1;
    if ((lines[i] + ' ' + word).trim().length <= 14) lines[i] = (lines[i] + ' ' + word).trim();
    else lines.push(word);
  }
  const shown = lines.filter(Boolean).slice(0, 3);
  shown.forEach((l, i) => {
    if (def.era !== 'nintendo' && def.era !== 'atari') for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2], [-2, 2], [2, -2], [-2, -2]]) text(ctx, l, W / 2 + a, 20 + i * 20 + b, '#000', 'center', 16);
    else text(ctx, l, W / 2 + 2, 22 + i * 20, C.purple, 'center', 16);
    text(ctx, l, W / 2, 20 + i * 20, C.white, 'center', 16);
  });
  if (def.era === 'gameboy') pocketScreen(ctx);
}

// ─── Grid walking (maze games) ────────────────────────────────
// Things move from cell to cell, so they always line up with corridors.

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class Walker {
  constructor(cx, cy, speed) { Object.assign(this, { cx, cy, hx: cx, hy: cy, speed, dx: 0, dy: 0, k: 0 }); }
  get x() { return this.cx + this.dx * this.k; }
  get y() { return this.cy + this.dy * this.k; }
  home()  { this.cx = this.hx; this.cy = this.hy; this.dx = this.dy = this.k = 0; }
  /** choose(walker) returns [dx, dy] or null each time a cell is reached. */
  move(dt, open, choose) {
    let left = this.speed * dt;
    while (left > 0) {
      if (this.k === 0) {
        const d = choose(this);
        if (!d || !open(this.cx + d[0], this.cy + d[1])) { this.dx = this.dy = 0; return; }
        [this.dx, this.dy] = d;
      }
      const go = Math.min(left, 1 - this.k);
      this.k += go; left -= go;
      if (this.k >= 0.9999) { this.cx += this.dx; this.cy += this.dy; this.k = 0; }
    }
  }
  /** Turning straight back is allowed at any moment. */
  reverse() {
    if (!this.k) return;
    this.cx += this.dx; this.cy += this.dy;
    this.dx *= -1; this.dy *= -1; this.k = 1 - this.k;
  }
}

/** Player steering: keep going, turn when the new way is open. */
export function steer(walker, want, open) {
  if (want && walker.k && want[0] === -walker.dx && want[1] === -walker.dy) walker.reverse();
  return w => {
    if (want && open(w.cx + want[0], w.cy + want[1])) return want;
    return (w.dx || w.dy) ? [w.dx, w.dy] : null;
  };
}

/** Hunters: head for a target, or away from it, with a little randomness. */
export function hunt(target, open, { flee = false, wander = 0.2 } = {}) {
  return w => {
    let ways = Object.values(DIRS).filter(([x, y]) => open(w.cx + x, w.cy + y));
    if (ways.length > 1) ways = ways.filter(([x, y]) => !(x === -w.dx && y === -w.dy) || (!w.dx && !w.dy));
    if (!ways.length) return null;
    if (Math.random() < wander) return pick(ways);
    const far = ([x, y]) => Math.abs(w.cx + x - target.x) + Math.abs(w.cy + y - target.y);
    return ways.sort((a, b) => (far(a) - far(b)) * (flee ? -1 : 1))[0];
  };
}

export function wantedDir(held) {
  for (const d in DIRS) if (held[d]) return DIRS[d];
  return null;
}

// ─── Running a game ───────────────────────────────────────────

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * opts: best, name (last initials used), getsOnBoard(score), onScore(initials, score),
 *       onStart(), onQuit()
 */
export function mountGame(canvas, def, { best = 0, name = 'AAA', getsOnBoard, onScore, onStart, onQuit } = {}) {
  const pocket = def.era === 'gameboy';
  const ctx = canvas.getContext('2d', { willReadFrequently: pocket });
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  let screen = 'title', raf = 0, last = 0, t = 0;
  let game = null, mode = 0, hi = best, won = false, message = '';
  let banner = '', bannerFor = 0;
  let initials = [...name.padEnd(3, 'A')], spot = 0, repeat = 0; // entering a high score
  const pointers = new Map(); // finger or mouse positions, in game pixels

  const api = {
    held: Input.held, p1: Input.p1, p2: Input.p2, pointers, sfx, note,
    banner(msg, secs = 1.3) { banner = msg; bannerFor = secs; },
    over(win = false, msg = '') {
      if (screen !== 'play') return;
      screen = 'over'; t = 0; won = win; message = msg;
      sfx(win ? 'wave' : 'over');
      if (game.score === undefined) return; // two-player games have no score
      hi = Math.max(hi, game.score);
      if (getsOnBoard?.(game.score)) { screen = 'name'; spot = 0; }
    },
  };

  function turnLetter(by) {
    const i = Math.max(0, LETTERS.indexOf(initials[spot]));
    initials[spot] = LETTERS[(i + by + LETTERS.length) % LETTERS.length];
    sfx('brick');
  }

  function saveName() {
    screen = 'over'; t = 0;
    sfx('wave');
    onScore?.(initials.join(''), game.score);
  }

  function nameButton(btn) {
    if (btn === 'up' || btn === 'down') { turnLetter(btn === 'up' ? 1 : -1); repeat = 0.4; }
    if (btn === 'left' || btn === 'b')  spot = Math.max(0, spot - 1);
    if (btn === 'right') spot = Math.min(2, spot + 1);
    if (btn === 'a') { if (spot < 2) { spot++; sfx('move'); } else saveName(); }
  }

  function begin() {
    bannerFor = 0;
    game = def.create(api, mode);
    screen = 'play';
    t = 0;
    sfx('select');
  }

  function onButton(btn) {
    // START pauses and carries on; SELECT moves through a list. Games never see them.
    if (btn === 'start') btn = screen === 'play' ? 'b' : 'a';
    if (btn === 'select') { if (screen !== 'modes') return; btn = 'down'; }
    if (screen === 'play') {
      if (btn === 'b') screen = 'pause';
      else if (bannerFor <= 0) game.press?.(btn);
    } else if (screen === 'pause') {
      if (btn === 'a') screen = 'play';
      if (btn === 'b') quit();
    } else if (screen === 'modes') {
      if (btn === 'up' || btn === 'down') { mode = (mode + (btn === 'up' ? def.modes.length - 1 : 1)) % def.modes.length; sfx('move'); }
      if (btn === 'a') begin();
      if (btn === 'b') quit();
    } else if (screen === 'name') {
      if (t > 0.8) nameButton(btn); // not the last jump of the game
    } else if (screen === 'over') {
      if (btn === 'a' && t > 0.8) begin();
      if (btn === 'b') quit();
    }
  }

  function quit() { screen = 'title'; Input.release(); onQuit?.(); }

  function start() {
    onStart?.();
    if (screen === 'title') {
      Input.capture(onButton);
      if (def.modes) { mode = Math.min(mode, def.modes.length - 1); screen = 'modes'; sfx('select'); } else begin();
    } else if (screen === 'pause') screen = 'play';
    else if (screen === 'over' && t > 0.8) begin();
  }

  // How to play, shown while paused
  const helpLines = [''];
  for (const word of def.help.toUpperCase().split(' ')) {
    if ((helpLines.at(-1) + ' ' + word).length > 29) helpLines.push(word);
    else helpLines[helpLines.length - 1] = (helpLines.at(-1) + ' ' + word).trim();
  }

  const pad = n => String(Math.max(0, Math.floor(n))).padStart(6, '0');

  function draw() {
    if (screen === 'title') {
      drawCover(ctx, def, t);
      if (pocket || def.era === 'gbcolor' || def.era === 'n64' || def.era === 'saturn') box(ctx, 64, 154, 128, 34, '#000'); // bright pictures
      if (Math.floor(t * 1.6) % 2 === 0) text(ctx, 'PRESS START', W / 2, 160, C.green, 'center');
      text(ctx, 'HI ' + pad(hi), W / 2, 176, pocket ? C.white : C.blue, 'center');
      return;
    }
    if (screen === 'modes') {
      drawCover(ctx, def, t);
      box(ctx, 48, 96, 160, 24 + def.modes.length * 16, '#000');
      def.modes.forEach((m, i) => text(ctx, (i === mode ? '> ' : '  ') + m, 64, 110 + i * 16, i === mode ? C.green : C.white));
      return;
    }
    ctx.save();
    game.draw(ctx);
    ctx.restore();
    box(ctx, 0, 0, W, TOP, '#000');
    if (game.score !== undefined) text(ctx, pad(game.score), 4, 4);
    if (game.lives !== undefined) text(ctx, '♥'.repeat(Math.max(0, game.lives)), W - 4, 4, pocket ? C.white : C.red, 'right');
    if (game.hud) text(ctx, game.hud, W / 2, 4, pocket ? C.white : C.blue, 'center');
    if (screen === 'play' && bannerFor > 0) {
      box(ctx, 0, 84, W, 24, 'rgba(0,0,0,.75)');
      text(ctx, banner, W / 2, 92, C.white, 'center');
    }
    if (screen === 'name') {
      box(ctx, 0, TOP, W, H - TOP, 'rgba(0,0,8,.86)');
      text(ctx, 'NEW HIGH SCORE!', W / 2, 34, C.gold, 'center');
      text(ctx, pad(game.score), W / 2, 52, C.white, 'center');
      initials.forEach((l, i) => {
        const x = 80 + i * 48, on = i === spot;
        text(ctx, l, x, 88, on ? C.green : C.white, 'center', 24);
        if (on) { text(ctx, '▲', x, 74, C.green, 'center'); text(ctx, '▼', x, 118, C.green, 'center'); }
      });
      text(ctx, 'PUT IN YOUR INITIALS', W / 2, 142, C.blue, 'center');
      text(ctx, 'A: OK   B: BACK', W / 2, 160, C.blue, 'center');
    }
    if (screen === 'pause' || screen === 'over') {
      box(ctx, 0, TOP, W, H - TOP, 'rgba(0,0,8,.78)');
      if (screen === 'pause') {
        text(ctx, 'PAUSED', W / 2, 32, C.white, 'center');
        helpLines.forEach((l, i) => text(ctx, l, W / 2, 54 + i * 12, C.gold, 'center'));
        text(ctx, 'A: PLAY  B: MENU', W / 2, 168, C.blue, 'center');
      } else {
        text(ctx, message || (won ? 'YOU WIN!' : 'GAME OVER'), W / 2, 62, won ? C.green : C.red, 'center');
        if (game.score !== undefined) {
          text(ctx, 'SCORE ' + pad(game.score), W / 2, 86, C.white, 'center');
          text(ctx, 'HI    ' + pad(hi), W / 2, 100, C.blue, 'center');
        }
        if (t > 0.8) {
          text(ctx, 'A: PLAY AGAIN', W / 2, 130, C.green, 'center');
          text(ctx, 'B: MENU', W / 2, 146, C.blue, 'center');
        }
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0);
    last = now;
    t += dt;
    if (screen === 'play') {
      if (bannerFor > 0) bannerFor -= dt;
      else game.update(dt);
    }
    if (screen === 'name' && t > 0.8 && (Input.held.up || Input.held.down) && (repeat -= dt) <= 0) { turnLetter(Input.held.up ? 1 : -1); repeat = 0.11; }
    draw();
    if (pocket) pocketScreen(ctx);
    raf = requestAnimationFrame(frame);
  }

  // Fingers and mouse
  const toGame = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  };
  const down = e => { if (screen === 'play') { pointers.set(e.pointerId, toGame(e)); canvas.setPointerCapture?.(e.pointerId); } };
  const move = e => { if (screen === 'play' && (e.pointerType === 'mouse' || pointers.has(e.pointerId))) pointers.set(e.pointerId, toGame(e)); };
  const up   = e => pointers.delete(e.pointerId);
  const click = e => {
    if (screen === 'play') game.press?.('a', toGame(e)); // where the finger was
    else if (screen === 'name') { // tap a letter to change it
      if (t < 0.8) return;
      const { x, y } = toGame(e), i = Math.round((x - 80) / 48);
      if (y > 66 && y < 134 && i >= 0 && i < 3) { spot = i; turnLetter(y > 100 ? -1 : 1); }
    }
    else if (screen === 'modes') begin();
    else start();
  };
  const hide = () => { if (screen === 'play') screen = 'pause'; };

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', up);
  canvas.addEventListener('click', click);
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('blur', hide);
  raf = requestAnimationFrame(frame);

  return {
    start,
    get screen() { return screen; },
    get game() { return game; },
    stop() {
      if (screen === 'name') saveName();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', hide);
      for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', up], ['click', click]])
        canvas.removeEventListener(n, f);
      Input.release();
    },
  };
}
