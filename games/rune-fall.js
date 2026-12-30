/* RUNE FALL: stacks of three runes drop; line up three alike to clear them. */
import { W, H, TOP, C, pick, box, text, stars } from './kit.js';

const COLS = 6, ROWS = 11, S = 16, OX = 80, OY = TOP;
const COLORS = [C.red, C.blue, C.green, C.gold, C.purple];

function rune(ctx, x, y, v, bright) {
  box(ctx, x + 1, y + 1, 14, 14, bright ? C.white : COLORS[v]);
  box(ctx, x + 3, y + 3, 10, 10, '#0b0b1c');
  const c = COLORS[v];
  // A different mark for each rune, so colour is never the only clue
  [[[7, 4, 2, 8]], [[4, 7, 8, 2]], [[4, 4, 8, 2], [4, 10, 8, 2]], [[7, 4, 2, 8], [4, 7, 8, 2]], [[4, 4, 3, 3], [9, 4, 3, 3], [4, 9, 3, 3], [9, 9, 3, 3]]][v]
    .forEach(([a, b, w, h]) => box(ctx, x + a, y + b, w, h, c));
}

export default {
  id: 'runeFall', title: 'Rune Fall', era: 'nintendo',
  blurb: 'Line up three matching runes before the well fills up.',
  help: 'Left and right to move, down to drop faster, A or up to shuffle the stack.',
  art(ctx) {
    stars(ctx);
    [[96, 128, 0], [112, 128, 0], [128, 128, 0], [144, 128, 3], [96, 112, 2], [112, 112, 4], [144, 112, 1], [128, 62, 1], [128, 78, 3], [128, 94, 2]].forEach(([x, y, v]) => rune(ctx, x, y, v));
    box(ctx, 90, 60, 4, 90, C.grey); box(ctx, 162, 60, 4, 90, C.grey); box(ctx, 90, 146, 76, 4, C.grey);
  },
  create(api) {
    let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
    let piece, next = roll(), fall = 0, slide = 0, cleared = 0, level = 1, flash = null, chain = 0;
    const g = { score: 0, hud: 'LEVEL 1' };
    function roll() { return [0, 1, 2].map(() => Math.floor(Math.random() * COLORS.length)); }
    const free = (x, y) => x >= 0 && x < COLS && y < ROWS && (y < 0 || grid[y][x] < 0);
    const fits = (x, y) => [0, 1, 2].every(i => free(x, y + i));

    function spawn() {
      piece = { x: 2, y: -2, v: next };
      next = roll();
      if (!free(2, 0)) api.over();
    }

    function matches() {
      const hit = new Set();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const v = grid[y][x];
        if (v < 0) continue;
        let n = 1;
        while (grid[y + b * n]?.[x + a * n] === v) n++;
        if (n >= 3) for (let i = 0; i < n; i++) hit.add((y + b * i) * COLS + x + a * i);
      }
      return hit;
    }

    function settle() {
      const hit = matches();
      if (!hit.size) { chain = 0; spawn(); return; }
      chain++;
      flash = { hit, for: 0.35 };
      cleared += hit.size;
      g.score += hit.size * 20 * chain * level;
      level = 1 + Math.floor(cleared / 20);
      g.hud = 'LEVEL ' + level;
      api.sfx(chain > 1 ? 'wave' : 'rune');
    }

    g.press = btn => {
      if (!piece || flash) return;
      if (btn === 'a' || btn === 'up') { piece.v = [piece.v[2], piece.v[0], piece.v[1]]; api.sfx('move'); }
      const d = btn === 'left' ? -1 : btn === 'right' ? 1 : 0;
      if (d && fits(piece.x + d, piece.y)) { piece.x += d; slide = -0.12; api.sfx('move'); }
    };

    g.update = dt => {
      if (flash) {
        if ((flash.for -= dt) > 0) return;
        for (const i of flash.hit) grid[Math.floor(i / COLS)][i % COLS] = -1;
        for (let x = 0; x < COLS; x++) {
          const col = grid.map(r => r[x]).filter(v => v >= 0);
          for (let y = 0; y < ROWS; y++) grid[y][x] = y < ROWS - col.length ? -1 : col[y - ROWS + col.length];
        }
        flash = null;
        settle();
        return;
      }
      const d = (api.held.right ? 1 : 0) - (api.held.left ? 1 : 0);
      if (d) { slide += dt; if (slide > 0.09) { slide = 0; if (fits(piece.x + d, piece.y)) piece.x += d; } } else slide = -0.12;
      fall += dt * (api.held.down ? 16 : 1.1 + level * 0.45);
      while (fall >= 1 && piece) {
        fall--;
        if (fits(piece.x, piece.y + 1)) { piece.y++; if (api.held.down) g.score++; continue; }
        const p = piece;
        piece = null; fall = 0;
        api.sfx('brick');
        if (p.y < 0) { api.over(false, 'WELL FULL!'); return; }
        p.v.forEach((v, i) => { grid[p.y + i][p.x] = v; });
        settle();
      }
    };

    g.draw = ctx => {
      stars(ctx);
      box(ctx, OX - 4, OY, COLS * S + 8, ROWS * S, C.grey); box(ctx, OX, OY, COLS * S, ROWS * S, '#000');
      grid.forEach((r, y) => r.forEach((v, x) => { if (v >= 0) rune(ctx, OX + x * S, OY + y * S, v, flash?.hit.has(y * COLS + x)); }));
      piece?.v.forEach((v, i) => { if (piece.y + i >= 0) rune(ctx, OX + piece.x * S, OY + (piece.y + i) * S, v); });
      text(ctx, 'NEXT', 204, 40, C.white); next.forEach((v, i) => rune(ctx, 212, 56 + i * S, v));
      text(ctx, 'RUNES', 18, 40, C.white); text(ctx, String(cleared), 18, 56, C.gold);
      if (chain > 1) text(ctx, 'x' + chain, 18, 88, C.green, 'left', 16);
    };
    spawn();
    return g;
  },
};
