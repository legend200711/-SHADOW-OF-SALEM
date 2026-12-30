/* POTION SWAP: the shelf keeps rising. Swap bottles side by side and match three. */
import { W, H, TOP, C, box, sky, text } from './kit.js';

const COLS = 6, ROWS = 11, S = 16, OX = 80, COLORS = ['#ff5a5a', '#3fb8ff', '#4ae05a', '#ffd23f', '#c070ff', '#ff8ad0'];

function bottle(ctx, x, y, v, pale) {
  const c = pale ? C.white : COLORS[v];
  box(ctx, x + 1, y + 1, 14, 14, '#1a1230');
  // A different bottle for each colour, so colour is never the only clue
  if (v === 0) { box(ctx, x + 6, y + 2, 4, 3, C.white); box(ctx, x + 3, y + 5, 10, 9, c); }
  if (v === 1) { box(ctx, x + 6, y + 2, 4, 6, c); box(ctx, x + 4, y + 7, 8, 3, c); box(ctx, x + 2, y + 10, 12, 4, c); }
  if (v === 2) { box(ctx, x + 4, y + 3, 8, 10, c); box(ctx, x + 2, y + 5, 12, 6, c); }
  if (v === 3) { box(ctx, x + 7, y + 2, 2, 12, c); box(ctx, x + 2, y + 7, 12, 2, c); box(ctx, x + 5, y + 5, 6, 6, c); }
  if (v === 4) for (let i = 0; i < 5; i++) box(ctx, x + 7 - i, y + 2 + i * 2.4, 2 + i * 2, 3, c);
  if (v === 5) { box(ctx, x + 3, y + 3, 4, 5, c); box(ctx, x + 9, y + 3, 4, 5, c); box(ctx, x + 3, y + 6, 10, 4, c); box(ctx, x + 6, y + 10, 4, 3, c); }
  box(ctx, x + 5, y + 6, 2, 3, 'rgba(255,255,255,.55)');
}

export default {
  id: 'potionSwap', title: 'Potion Swap', era: 'snes',
  blurb: 'Swap the potions to line up three alike before the shelf reaches the top.',
  help: 'Arrows to move the frame. A swaps the two bottles inside. Three or more in a line vanish. Falling bottles can start a chain.',
  art(ctx, t) { sky(ctx, '#2a1450', '#0a4a5a'); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { ctx.save(); ctx.translate(58 + i * 29, 74 + j * 29); ctx.scale(1.75, 1.75); bottle(ctx, 0, 0, (i * 2 + j * 3) % 6, j === 1 && i === Math.floor(t * 2) % 5); ctx.restore(); } },
  create(api) {
    const roll = (x, y, up) => { for (;;) { const v = Math.floor(Math.random() * Math.min(6, 4 + Math.floor(level / 3))); if ((grid[y]?.[x - 1] === v && grid[y]?.[x - 2] === v) || (up?.[0]?.[x] === v && up?.[1]?.[x] === v)) continue; return v; } };
    let level = 1, grid = Array.from({ length: ROWS }, () => Array(COLS).fill(-1)), coming = [], cx = 2, cy = 7, rise = 0, wait = 0, flash = null, chain = 0, cleared = 0, t = 0, repeat = 0, full = 0, drop = 0;
    const g = { score: 0, hud: 'LEVEL 1' };
    for (let y = ROWS - 5; y < ROWS; y++) for (let x = 0; x < COLS; x++) grid[y][x] = roll(x, y, [grid[y - 1], grid[y - 2]]);
    const line = () => { coming = []; for (let x = 0; x < COLS; x++) { let v; do v = Math.floor(Math.random() * Math.min(6, 4 + Math.floor(level / 3))); while ((coming[x - 1] === v && coming[x - 2] === v) || grid[ROWS - 1][x] === v); coming.push(v); } };
    line();
    function matches() {
      const hit = new Set();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const v = grid[y][x]; if (v < 0) continue; for (const [a, b] of [[1, 0], [0, 1]]) { let k = 1; while (grid[y + b * k]?.[x + a * k] === v) k++; if (k > 2) for (let i = 0; i < k; i++) hit.add((y + b * i) * COLS + x + a * i); } }
      return hit;
    }
    /** Everything with nothing under it moves down one. */
    function settle() { let moved = false; for (let y = ROWS - 2; y >= 0; y--) for (let x = 0; x < COLS; x++) if (grid[y][x] >= 0 && grid[y + 1][x] < 0) { grid[y + 1][x] = grid[y][x]; grid[y][x] = -1; moved = true; } return moved; }
    function step(btn) { if (btn === 'left') cx = Math.max(0, cx - 1); if (btn === 'right') cx = Math.min(COLS - 2, cx + 1); if (btn === 'up') cy = Math.max(1, cy - 1); if (btn === 'down') cy = Math.min(ROWS - 1, cy + 1); }
    g.press = btn => {
      if (btn !== 'a') { step(btn); repeat = 0.24; return; }
      const r = grid[cy]; if (flash && [cx, cx + 1].some(x => flash.has(cy * COLS + x))) return;
      if (r[cx] < 0 && r[cx + 1] < 0) return;
      [r[cx], r[cx + 1]] = [r[cx + 1], r[cx]]; api.sfx('brick');
    };
    g.update = dt => {
      t += dt; repeat -= dt; drop -= dt;
      if (repeat <= 0) for (const b of ['left', 'right', 'up', 'down']) if (api.held[b]) { step(b); repeat = 0.09; }
      if (flash) {
        if ((wait -= dt) > 0) return;
        for (const i of flash) grid[Math.floor(i / COLS)][i % COLS] = -1;
        cleared += flash.size; flash = null; drop = 0;
        if (cleared >= level * 24) { level++; g.score += 200 * level; g.hud = 'LEVEL ' + level; api.sfx('wave'); }
      }
      if (drop <= 0) { drop = 0.045; if (settle()) return; } else return;
      const hit = matches();
      if (hit.size) { chain++; g.score += hit.size * 10 * chain * (hit.size > 3 ? 2 : 1); flash = hit; wait = 0.38; api.sfx(chain > 1 ? 'wave' : 'rune'); return; }
      chain = 0;
      if (grid[0].some(v => v >= 0)) { if ((full += 0.045) > 2.2) api.over(); return; } // a moment to save yourself
      full = 0;
      rise += 0.045 * (1.5 + level * 0.42);
      if (rise >= S) { rise = 0; grid.shift(); grid.push(coming); line(); cy = Math.max(1, cy - 1); }
    };
    g.draw = ctx => {
      sky(ctx, '#2a1450', '#0a4a5a'); for (let i = 0; i < 14; i++) box(ctx, (i * 61) % W, 190 - (i * 37 + t * 14) % 180, 4, 4, 'rgba(160,255,200,.22)');
      box(ctx, OX - 5, TOP, COLS * S + 10, H, '#6a3a1c'); box(ctx, OX, TOP, COLS * S, H, full && Math.floor(t * 8) % 2 ? '#4a1020' : '#0a0818');
      ctx.save(); ctx.beginPath(); ctx.rect(OX, TOP, COLS * S, H - TOP); ctx.clip(); const up = Math.round(rise);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] >= 0) bottle(ctx, OX + x * S, TOP + y * S - up, grid[y][x], flash?.has(y * COLS + x) && Math.floor(t * 16) % 2);
      coming.forEach((v, x) => { bottle(ctx, OX + x * S, TOP + ROWS * S - up, v); box(ctx, OX + x * S, TOP + ROWS * S - up, S, S, 'rgba(0,0,0,.5)'); });
      ctx.restore();
      ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.strokeRect(OX + cx * S - 1, TOP + cy * S - up - 1, S * 2 + 2, S + 2);
      if (chain > 1) text(ctx, 'CHAIN', 40, 80, C.gold, 'center'), text(ctx, 'X' + chain, 40, 94, C.gold, 'center', 16);
    };
    return g;
  },
};
