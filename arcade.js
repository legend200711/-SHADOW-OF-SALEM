/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — arcade.js
   WITCH HUNT 1692: collect every rune, stay out of the torchlight.
   Move with arrows / WASD / D-pad. A slips into the shadows.
═══════════════════════════════════════════════════════════ */

import { Input, sfx } from './console.js';

const W = 256, H = 192, TOP = 16;       // logical pixels; TOP is the score bar
const FONT = '8px "Press Start 2P", monospace';
const C = {
  bg: '#04040f', grass: '#0a1024', stone: '#3a3f66', stoneHi: '#5a62a0',
  blue: '#00c8ff', purple: '#a855f7', green: '#39ff14', gold: '#f0b429', red: '#ff4444', white: '#f0f0ff',
};

// Sprites: one character per pixel
const WITCH = [
  '....pp....', '...ppp....', '...pppp...', '..bbbbbb..', '...wwww...',
  '...wkwk...', '..pppppp..', '.pppppppp.', '.pppppppp.', '..pp..pp..',
];
const HUNTER = [
  '...ss.....', '..ssss..y.', '..wwww.yry', '..wkwk.yry', '.ssssss.o.',
  '.ssssssso.', '.ssssss.o.', '..ssss..o.', '..s..s....', '..s..s....',
];
const RUNE = ['.gggg.', 'gg..gg', 'g....g', 'gg..gg', '.g..g.', 'gg..gg'];
const PAL = { p: C.purple, b: C.blue, w: '#e8d8c8', k: '#000', s: '#8a4b2a', y: C.gold, r: C.red, o: '#6b4a2a', g: C.green };

function sprite(ctx, rows, x, y, tint) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    ctx.fillStyle = tint || PAL[ch];
    ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }));
}

const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const rnd  = (a, b) => a + Math.random() * (b - a);

export function mountWitchHunt(canvas, { best = 0, onGameOver }) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;

  let mode = 'title', raf = 0, last = 0, t = 0;
  let score = 0, lives = 3, wave = 1, hi = best;
  let player, stones, hunters, runes, banner = 0, shadow = 0, cooldown = 0, safe = 0;

  function place(w, h, farFrom, minDist) {
    for (let i = 0; i < 300; i++) {
      const r = { x: rnd(4, W - w - 4), y: rnd(TOP + 4, H - h - 4), w, h };
      const pad = { x: r.x - 3, y: r.y - 3, w: w + 6, h: h + 6 };
      if (stones.some(s => hits(pad, s))) continue;
      if (farFrom && Math.hypot(r.x - farFrom.x, r.y - farFrom.y) < minDist) continue;
      return r;
    }
    return { x: 6, y: TOP + 6, w, h };
  }

  function startWave() {
    player = { x: W / 2 - 4, y: H / 2, w: 8, h: 9 };
    stones = [];
    for (let i = 0; i < 9; i++) stones.push(place(10, 12, player, 26));
    runes = Array.from({ length: Math.min(12, 4 + wave) }, () => place(6, 6, player, 20));
    hunters = Array.from({ length: Math.min(9, 2 + wave) }, (_, i) => {
      const h = place(10, 10, player, 80), a = rnd(0, Math.PI * 2);
      // Every other hunter tracks the player; the rest patrol in lines.
      return { ...h, chase: i % 2 === 0, speed: Math.min(48, 20 + wave * 3 + (i % 3) * 3), dx: Math.cos(a), dy: Math.sin(a) };
    });
    banner = 1.4; shadow = 0; cooldown = 0; safe = 0;
  }

  function begin() {
    score = 0; lives = 3; wave = 1;
    startWave();
    mode = 'play';
    sfx('wave');
  }

  /** Move with wall sliding. Returns which axes were blocked. */
  function step(o, dx, dy) {
    const blocked = { x: false, y: false };
    const ox = o.x, oy = o.y;
    o.x += dx;
    if (o.x < 0 || o.x + o.w > W || stones.some(s => hits(o, s))) { o.x = ox; blocked.x = true; }
    o.y += dy;
    if (o.y < TOP || o.y + o.h > H || stones.some(s => hits(o, s))) { o.y = oy; blocked.y = true; }
    return blocked;
  }

  function update(dt) {
    if (banner > 0) { banner -= dt; return; }
    shadow = Math.max(0, shadow - dt);
    cooldown = Math.max(0, cooldown - dt);
    safe = Math.max(0, safe - dt);

    const k = Input.held;
    let dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    const sp = shadow > 0 ? 105 : 72;
    step(player, dx * sp * dt, dy * sp * dt);

    for (const h of hunters) {
      if (h.chase && shadow <= 0) {
        const d = Math.hypot(player.x - h.x, player.y - h.y) || 1;
        h.dx = (player.x - h.x) / d; h.dy = (player.y - h.y) / d;
      }
      const b = step(h, h.dx * h.speed * dt, h.dy * h.speed * dt);
      if (!h.chase || shadow > 0) {
        if (b.x) h.dx *= -1;
        if (b.y) h.dy *= -1;
      } else if (b.x || b.y) {
        // Slide around a gravestone instead of pushing into it.
        step(h, b.x ? 0 : Math.sign(h.dx || 1) * h.speed * dt * 0.6, b.y ? 0 : Math.sign(h.dy || 1) * h.speed * dt * 0.6);
      }
      const body = { x: h.x + 1, y: h.y + 1, w: h.w - 2, h: h.h - 2 };
      if (shadow <= 0 && safe <= 0 && hits(player, body)) {
        lives--;
        if (lives <= 0) { end(); return; }
        sfx('hit');
        safe = 2;
        // Push the hunters back so a hit is never followed by another at once.
        for (const o of hunters) Object.assign(o, place(10, 10, player, 70));
        return;
      }
    }

    runes = runes.filter(r => {
      if (!hits(player, r)) return true;
      score += 100 + (wave - 1) * 10;
      sfx('rune');
      return false;
    });
    if (!runes.length) {
      score += 500;
      wave++;
      sfx('wave');
      startWave();
    }
  }

  function end() {
    mode = 'over';
    t = 0;
    const record = score > hi;
    hi = Math.max(hi, score);
    sfx('over');
    onGameOver?.(score, record);
  }

  // ── Drawing ─────────────────────────────────────────────────
  function text(s, x, y, color, align = 'left') {
    ctx.font = FONT; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function drawField() {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.grass;
    for (let i = 0; i < 90; i++) ctx.fillRect((i * 83) % W, TOP + (i * 47) % (H - TOP), 2, 1);
    for (const s of stones) {
      const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillStyle = C.stone;   ctx.fillRect(x, y + 2, s.w, s.h - 2); ctx.fillRect(x + 2, y, s.w - 4, 2);
      ctx.fillStyle = C.stoneHi; ctx.fillRect(x + 4, y + 3, 2, 6);     ctx.fillRect(x + 2, y + 5, 6, 2);
    }
    for (const r of runes) {
      glow(r.x + 3, r.y + 3, 10, '57,255,20', 0.2 + Math.sin(t * 5 + r.x) * 0.08);
      sprite(ctx, RUNE, r.x, r.y);
    }
    for (const h of hunters) {
      glow(h.x + 8, h.y + 2, 24, h.chase ? '255,110,40' : '240,180,41', 0.34);
      sprite(ctx, HUNTER, h.x, h.y);
    }
    if (shadow > 0) ctx.globalAlpha = 0.4;
    if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, WITCH, player.x - 1, player.y - 1, shadow > 0 ? C.blue : null);
    ctx.globalAlpha = 1;
  }

  function drawBar() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, TOP);
    text(String(score).padStart(6, '0'), 4, 4, C.white);
    text('W' + wave, 72, 4, C.blue);
    text('♥'.repeat(lives), 104, 4, C.red);
    text('SHADOW', W - 4, 4, cooldown > 0 ? C.stone : C.purple, 'right');
  }

  function draw() {
    if (mode === 'title') {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      glow(W / 2, 70, 90, '168,85,247', 0.22);
      text('WITCH HUNT', W / 2, 34, C.purple, 'center');
      text('1692', W / 2, 48, C.gold, 'center');
      sprite(ctx, WITCH, W / 2 - 5, 76);
      sprite(ctx, HUNTER, 60 + Math.sin(t) * 6, 76);
      sprite(ctx, RUNE, 180, 78);
      text('GRAB THE RUNES', W / 2, 104, C.green, 'center');
      text('DODGE THE TORCHES', W / 2, 118, C.gold, 'center');
      if (Math.floor(t * 1.6) % 2 === 0) text('PRESS A OR ENTER', W / 2, 146, C.white, 'center');
      text('HI ' + String(hi).padStart(6, '0'), W / 2, 170, C.blue, 'center');
      return;
    }
    drawField();
    drawBar();
    if (mode === 'play' && banner > 0) text('WAVE ' + wave, W / 2, 60, C.white, 'center');
    if (mode === 'pause' || mode === 'over') {
      ctx.fillStyle = 'rgba(0,0,8,.75)'; ctx.fillRect(0, TOP, W, H - TOP);
      if (mode === 'pause') {
        text('PAUSED', W / 2, 74, C.white, 'center');
        text('A: PLAY  B: QUIT', W / 2, 98, C.blue, 'center');
      } else {
        text('CAUGHT!', W / 2, 60, C.red, 'center');
        text('SCORE ' + String(score).padStart(6, '0'), W / 2, 84, C.white, 'center');
        text('HI    ' + String(hi).padStart(6, '0'), W / 2, 98, C.blue, 'center');
        if (t > 0.8) text('PRESS A TO RETRY', W / 2, 126, C.green, 'center');
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    t += dt;
    if (mode === 'play') update(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  // ── Controls ────────────────────────────────────────────────
  function onButton(btn) {
    if (mode === 'play') {
      if (btn === 'b') mode = 'pause';
      else if (btn === 'a' && cooldown <= 0 && banner <= 0) { shadow = 0.9; cooldown = 4; sfx('shadow'); }
    } else if (mode === 'pause') {
      if (btn === 'a') mode = 'play';
      if (btn === 'b') { mode = 'title'; Input.release(); }
    } else if (mode === 'over') {
      if (btn === 'a' && t > 0.8) begin();
      if (btn === 'b') { mode = 'title'; Input.release(); }
    }
  }

  function start() {
    if (mode === 'title') { Input.capture(onButton); begin(); }
    else if (mode === 'pause') { mode = 'play'; }
    else if (mode === 'over' && t > 0.8) begin();
  }

  const onHide = () => { if (mode === 'play') mode = 'pause'; };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('blur', onHide);
  canvas.addEventListener('click', start);
  raf = requestAnimationFrame(frame);

  return {
    start,
    pause: onHide,
    stop() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onHide);
      Input.release();
    },
  };
}
