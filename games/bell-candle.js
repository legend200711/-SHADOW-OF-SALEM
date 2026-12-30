/* BELL & CANDLE: a maze chase. Light every candle; a bell scares the wraiths. */
import { W, H, TOP, C, seeded, sprite, box, glow, Walker, steer, hunt, wantedDir, DIRS } from './kit.js';
import { WITCH8, GHOST8 } from './sprites.js';

const COLS = 15, ROWS = 11, S = 16, OX = 8, OY = TOP;
const BELL = ['...yy...', '..yyyy..', '..yyyy..', '.yyyyyy.', '.yyyyyy.', 'yyyyyyyy', '...ff...', '........'];
const TINTS = [C.red, C.pink, C.blue, C.gold, C.green];

/** Carve a maze, then open the dead ends so there is always a way out. */
function carve(rand) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  const stack = [[1, 1]]; grid[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack.at(-1);
    const next = Object.values(DIRS).map(([a, b]) => [x + a * 2, y + b * 2, x + a, y + b])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1 && grid[ny][nx]);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, mx, my] = next[Math.floor(rand() * next.length)];
    grid[ny][nx] = grid[my][mx] = 0;
    stack.push([nx, ny]);
  }
  for (let y = 1; y < ROWS; y += 2) for (let x = 1; x < COLS; x += 2) {
    const walls = Object.values(DIRS).filter(([a, b]) => grid[y + b][x + a]);
    if (walls.length < 3) continue;
    const ok = walls.filter(([a, b]) => x + a > 0 && y + b > 0 && x + a < COLS - 1 && y + b < ROWS - 1);
    const [a, b] = ok[Math.floor(rand() * ok.length)];
    grid[y + b][x + a] = 0;
  }
  return grid;
}

export default {
  id: 'bellCandle', title: 'Bell & Candle', era: 'atari',
  blurb: 'Light every candle in the maze before the wraiths find you.',
  help: 'D-pad to move. Ring a bell and the wraiths run from you.',
  art(ctx, t) {
    for (let i = 0; i < 6; i++) { box(ctx, 20 + i * 38, 70, 30, 6, C.purple); box(ctx, 20 + i * 38, 146, 30, 6, C.purple); }
    for (let i = 0; i < 4; i++) box(ctx, 120 + i * 18, 110, 4, 8, C.gold);
    sprite(ctx, WITCH8, 68, 92, { scale: 5 });
    sprite(ctx, GHOST8, 196 + Math.sin(t * 2) * 4, 92, { scale: 5, tint: C.pink });
  },
  create(api) {
    let level = 1, grid, dots, bells, hero, wraiths, scare, combo, t = 0, want = null;
    const g = { score: 0, lives: 3, hud: '' };
    const open = (x, y) => grid[y]?.[x] === 0;

    function startLevel() {
      grid = carve(seeded(level * 7919));
      dots = new Set(); bells = new Set(['1,1', '13,1', '1,9', '13,9']);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (open(x, y) && !bells.has(x + ',' + y)) dots.add(x + ',' + y);
      hero = new Walker(7, 9, 4.6 + Math.min(1, level * 0.1));
      dots.delete('7,9');
      wraiths = Array.from({ length: Math.min(5, 2 + level) }, (_, i) => new Walker([7, 5, 9, 3, 11][i], i > 2 ? 3 : 1, 3 + Math.min(1.6, level * 0.2)));
      scare = 0; want = null;
      g.hud = 'CRYPT ' + level;
      api.banner('CRYPT ' + level);
    }

    g.update = dt => {
      t += dt; scare = Math.max(0, scare - dt);
      want = wantedDir(api.held) || want;
      hero.move(dt, open, steer(hero, want, open));
      const key = Math.round(hero.x) + ',' + Math.round(hero.y);
      if (dots.delete(key)) { g.score += 10; api.sfx('move'); }
      if (bells.delete(key)) { g.score += 50; scare = Math.max(3, 7 - level * 0.4); combo = 1; api.sfx('wave'); }
      wraiths.forEach((w, i) => {
        const speed = w.speed;
        if (scare > 0) w.speed *= 0.6;
        w.move(dt, open, hunt(hero, open, { flee: scare > 0, wander: 0.1 + i * 0.1 }));
        w.speed = speed;
      });
      for (const w of wraiths) {
        if (Math.hypot(w.x - hero.x, w.y - hero.y) > 0.65) continue;
        if (scare > 0) { g.score += 200 * combo; combo *= 2; w.home(); api.sfx('boom'); continue; }
        if (--g.lives <= 0) { api.over(); return; }
        api.sfx('hit');
        hero.home(); want = null;
        wraiths.forEach(o => o.home());
        api.banner('READY!');
        break;
      }
      if (!dots.size && !bells.size) { g.score += 500; level++; api.sfx('wave'); startLevel(); }
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, C.bg);
      grid.forEach((row, y) => row.forEach((v, x) => {
        if (!v) return;
        const px = OX + x * S, py = OY + y * S;
        box(ctx, px, py, S, S, '#24104a');
        for (const [a, b] of Object.values(DIRS)) if (open(x + a, y + b)) box(ctx, px + (a > 0 ? 14 : 0), py + (b > 0 ? 14 : 0), a ? 2 : S, b ? 2 : S, C.purple);
      }));
      for (const d of dots) { const [x, y] = d.split(',').map(Number); box(ctx, OX + x * S + 7, OY + y * S + 7, 2, 4, C.white); box(ctx, OX + x * S + 7, OY + y * S + 5, 2, 2, C.gold); }
      for (const b of bells) { const [x, y] = b.split(',').map(Number); sprite(ctx, BELL, OX + x * S + 4, OY + y * S + 4); }
      sprite(ctx, WITCH8, OX + hero.x * S, OY + hero.y * S, { scale: 2, flip: hero.dx < 0 });
      const weak = scare > 0 && !(scare < 2 && Math.floor(t * 6) % 2);
      wraiths.forEach((w, i) => {
        glow(ctx, OX + w.x * S + 8, OY + w.y * S + 8, 16, weak ? '60,90,255' : '240,36,154', 0.25);
        sprite(ctx, GHOST8, OX + w.x * S, OY + w.y * S, { scale: 2, tint: weak ? '#3a5bff' : TINTS[i] });
      });
    };
    startLevel();
    return g;
  },
};
