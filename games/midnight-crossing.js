/* MIDNIGHT CROSSING: get Shadow over the road and the river, into the five open doors. */
import { W, H, TOP, sprite, box } from './kit.js';
import { SHADOW } from './sprites.js';

const S = 16, DOORS = [24, 72, 120, 168, 216], TIME = 40;

function cart(ctx, x, y, w, left) {
  box(ctx, x, y + 3, w, 8, '#444'); box(ctx, x + 2, y + 1, w - 4, 3, '#000');
  for (let i = 4; i < w; i += 14) { box(ctx, x + i, y + 10, 5, 5, '#000'); box(ctx, x + i + 2, y + 12, 1, 1, '#fff'); }
  box(ctx, left ? x - 3 : x + w, y + 5, 3, 3, '#fff');
}
function log(ctx, x, y, w) { box(ctx, x, y + 2, w, 12, '#333'); box(ctx, x + 2, y + 4, w - 4, 7, '#999'); for (let i = 8; i < w - 6; i += 12) box(ctx, x + i, y + 6, 6, 1, '#333'); }

export default {
  id: 'midnightCrossing', title: 'Midnight Crossing', era: 'gameboy',
  blurb: 'Lead Shadow over a busy road and a river of logs before the candle burns down.',
  help: 'Each press of an arrow is one hop. Dodge the carts, ride the logs, and fill all five doors.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#999'); box(ctx, 0, 72, W, 44, '#555'); box(ctx, 0, 124, W, 68, '#ddd');
    log(ctx, (t * 20) % 300 - 60, 80, 70); log(ctx, (t * 20 + 150) % 300 - 60, 80, 60); log(ctx, 200 - (t * 26) % 300, 98, 80);
    cart(ctx, (t * 50) % 340 - 60, 168, 40); cart(ctx, 256 - (t * 40) % 340, 128, 40, true); sprite(ctx, SHADOW, 110, 142, { scale: 3 });
  },
  create(api) {
    let level = 1, lanes, home, x, row, far, clock, t = 0, hop = 0, flip = false, pause = 0;
    const g = { score: 0, lives: 4, hud: '' };
    const gap = (v, m) => ((v % m) + m) % m;

    function build() {
      home = DOORS.map(() => false);
      lanes = [];
      for (let r = 1; r < 10; r++) {
        if (r === 5) continue;
        const river = r < 5, dir = r % 2 ? 1 : -1, fast = 1 + Math.min(1.2, (level - 1) * 0.14);
        const w = river ? [0, 80, 64, 96, 56][r] : [34, 24, 44, 24][r - 6], n = river ? 2 + (r % 2 && level < 5 ? 1 : 0) : Math.min(3, 1 + Math.ceil((level + r % 2) / 3));
        const span = W + 100;
        lanes[r] = { river, w, v: dir * fast * (river ? 20 + r * 4 : 26 + (9 - r) * 9), span, at: Array.from({ length: n }, (_, i) => i * span / n + r * 37) };
      }
      start();
      api.banner('NIGHT ' + level);
    }
    function start() { x = 120; row = far = 10; clock = TIME; }
    const cars = l => l.at.map(a => gap(a, l.span) - 80);

    function die() {
      api.sfx('hit');
      if (--g.lives <= 0) { api.over(); return; }
      pause = 0.5; start();
    }

    g.press = btn => {
      if (pause > 0 || btn === 'a') return;
      if (btn === 'left' || btn === 'right') { const n = x + (btn === 'left' ? -S : S); if (n >= 0 && n <= W - S) x = n; flip = btn === 'left'; }
      if (btn === 'down' && row < 10) row++;
      if (btn === 'up') {
        if (row === 1) {
          const d = DOORS.findIndex(d => Math.abs(d - x) < 14);
          if (d < 0 || home[d]) return; // a wall, or somebody is in already
          home[d] = true; g.score += 100 + Math.floor(clock) * 5; api.sfx('wave');
          if (home.every(Boolean)) { g.score += 500 * level; level++; g.lives = Math.min(6, g.lives + 1); build(); } else start();
          return;
        }
        row--;
        if (row < far) { far = row; g.score += 10; }
      }
      hop = 0.1; api.sfx('jump');
    };

    g.update = dt => {
      t += dt; hop -= dt; pause -= dt;
      for (const l of lanes) if (l) l.at = l.at.map(a => a + l.v * dt);
      if (pause > 0) return;
      clock -= dt;
      const l = lanes[row];
      if (l?.river) {
        if (cars(l).some(c => x + 11 > c && x + 5 < c + l.w)) x += l.v * dt; else return die();
        if (x < -10 || x > W - 6) return die();
      } else if (l && cars(l).some(c => x + 13 > c && x + 3 < c + l.w)) return die();
      if (clock <= 0) return die();
      g.hud = 'TIME ' + Math.ceil(clock);
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#888'); ctx.translate(0, TOP);
      box(ctx, 0, 0, W, 16, '#000');
      DOORS.forEach((d, i) => { box(ctx, d - 3, 1, 22, 15, home[i] ? '#fff' : '#888'); if (home[i]) sprite(ctx, SHADOW, d - 1, 5); });
      box(ctx, 0, 16, W, 64, '#555');
      for (let i = 0; i < 24; i++) box(ctx, (i * 53 + t * 8) % W, 20 + (i * 23) % 58, 6, 1, '#888');
      box(ctx, 0, 96, W, 64, '#ddd');
      for (let r = 7; r < 10; r++) for (let i = 0; i < 16; i += 2) box(ctx, i * 16 + 4, r * S, 8, 1, '#888');
      lanes.forEach((l, r) => l && cars(l).forEach(c => (l.river ? log(ctx, c, r * S, l.w) : cart(ctx, c, r * S, l.w, l.v < 0))));
      if (pause <= 0 || Math.floor(t * 12) % 2) sprite(ctx, SHADOW, x - 4, row * S - 4 - (hop > 0 ? 4 : 0), { scale: 2, flip });
    };
    build();
    return g;
  },
};
