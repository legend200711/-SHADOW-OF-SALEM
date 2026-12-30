/* SALEM SERPENT: eat the mice, grow longer, and mind the gravestones and your own tail. */
import { W, H, TOP, pick, sprite, box, DIRS } from './kit.js';

const COLS = 16, ROWS = 11, S = 16, PER_LEVEL = 8;
const MOUSE = ['........', '.gg.....', '.gggg...', 'kggggg.g', 'ggggggg.', '.g..g...', '........', '........'];

export default {
  id: 'salemSerpent', title: 'Salem Serpent', era: 'gameboy',
  blurb: 'A hungry serpent in the graveyard. Every mouse makes it longer.',
  help: 'Arrows to turn. Eat eight mice to reach the next graveyard. Do not hit walls, stones or your tail. Hold A to go faster.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#ddd');
    for (let i = 0; i < 18; i++) box(ctx, 34 + i * 9, 116 + Math.sin(i * 0.7 + t * 3) * 14, 12, 12, i === 17 ? '#000' : i % 2 ? '#555' : '#333');
    box(ctx, 190, 118 + Math.sin(12 + t * 3) * 14, 3, 3, '#fff'); sprite(ctx, MOUSE, 214, 104, { scale: 3, tint: '#777' });
  },
  create(api) {
    let level = 1, eaten = 0, body, dir, turns, stones, mouse, clock = 0, grow = 0;
    const g = { score: 0, lives: 3, hud: '' };
    const is = (list, x, y) => list.some(([a, b]) => a === x && b === y);
    function place() {
      const free = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!is(body, x, y) && !is(stones, x, y)) free.push([x, y]);
      mouse = pick(free);
    }
    function begin() { body = [[4, 5], [3, 5], [2, 5]]; dir = [1, 0]; turns = []; grow = 0; clock = 0; place(); }
    function graveyard() {
      stones = []; eaten = 0;
      // On odd squares only, so there is always a way round, and never on the first row walked
      const spots = []; for (let y = 1; y < ROWS; y += 2) for (let x = 1; x < COLS - 1; x += 2) if (y !== 5) spots.push([x, y]);
      while (stones.length < Math.min(14, (level - 1) * 3)) stones.push(spots.splice(Math.floor(Math.random() * spots.length), 1)[0]);
      begin(); api.banner('GRAVEYARD ' + level);
    }
    g.press = btn => {
      const d = DIRS[btn], last = turns.at(-1) || dir;
      if (d && turns.length < 2 && !(d[0] === -last[0] && d[1] === -last[1]) && d !== last) turns.push(d);
    };
    g.update = dt => {
      clock += dt * (api.held.a ? 2 : 1);
      const beat = Math.max(0.09, 0.21 - level * 0.012);
      g.hud = `${eaten}/${PER_LEVEL}`;
      if (clock < beat) return;
      clock = 0;
      dir = turns.shift() || dir;
      const x = body[0][0] + dir[0], y = body[0][1] + dir[1];
      const tail = grow ? body : body.slice(0, -1);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS || is(stones, x, y) || is(tail, x, y)) {
        api.sfx('hit');
        if (--g.lives <= 0) { api.over(); return; }
        begin(); api.banner('OUCH!', 0.9); return;
      }
      body.unshift([x, y]);
      if (grow) grow--; else body.pop();
      if (x === mouse[0] && y === mouse[1]) {
        g.score += 10 * level + body.length; eaten++; grow += 2; api.sfx('rune');
        if (eaten >= PER_LEVEL) { g.score += 200 * level; level++; api.sfx('wave'); graveyard(); } else place();
      }
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#ddd'); ctx.translate(0, TOP);
      for (let i = 0; i < 44; i++) box(ctx, (i * 71) % W, (i * 37) % 176, 2, 3, '#aaa');
      for (const [x, y] of stones) { box(ctx, x * S + 3, y * S + 1, 10, 14, '#000'); box(ctx, x * S + 4, y * S + 2, 8, 12, '#888'); box(ctx, x * S + 7, y * S + 4, 2, 7, '#000'); box(ctx, x * S + 5, y * S + 6, 6, 2, '#000'); }
      sprite(ctx, MOUSE, mouse[0] * S, mouse[1] * S, { scale: 2, tint: '#555' });
      body.forEach(([x, y], i) => { box(ctx, x * S + 1, y * S + 1, 14, 14, i ? '#555' : '#000'); if (i) box(ctx, x * S + 5, y * S + 5, 6, 6, '#999'); });
      const [hx, hy] = body[0], side = dir[0] ? [[8, 3], [8, 11]] : [[3, 8], [11, 8]];
      side.forEach(([a, b]) => box(ctx, hx * S + a, hy * S + b, 3, 3, '#fff'));
    };
    graveyard();
    return g;
  },
};
