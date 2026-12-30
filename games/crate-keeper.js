/* CRATE KEEPER: push every crate onto a mark. Rooms are made by working backwards
   from the finished room, so every one can be solved. */
import { W, H, TOP, seeded, sprite, box, DIRS } from './kit.js';
import { CHRIS } from './sprites.js';

const COLS = 10, ROWS = 8, S = 20, OX = 28, OY = TOP + 8, ALL = Object.values(DIRS);
const at = (x, y) => y * COLS + x;

/** { walls, goals, crates, me }: cells are numbers, y * COLS + x. */
export function makeRoom(level) {
  const count = Math.min(5, 1 + Math.ceil(level / 2)), steps = ALL.map(([x, y]) => at(x, y));
  let best = null;
  for (let go = 0; go < 14; go++) {
    const r = seeded(level * 977 + go * 31), int = n => Math.floor(r() * n);
    const walls = new Set();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!x || !y || x === COLS - 1 || y === ROWS - 1) walls.add(at(x, y));
    for (let i = 0; i < 9; i++) walls.add(at(1 + int(COLS - 2), 1 + int(ROWS - 2)));
    const free = [...Array(COLS * ROWS).keys()].filter(c => !walls.has(c));
    const flood = (from, crates) => { const seen = new Set([from]), q = [from]; while (q.length) { const c = q.pop(); for (const d of steps) { const n = c + d; if (!walls.has(n) && !crates.includes(n) && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen; };
    const goals = [];
    while (goals.length < count) { const c = free[int(free.length)]; if (!goals.includes(c)) goals.push(c); }
    const crates = [...goals];
    const rest = free.filter(c => !goals.includes(c));
    let me = rest[int(rest.length)], pulls = 0;
    for (let i = 0; i < 30 + level * 8; i++) {
      const can = flood(me, crates), ways = [];
      crates.forEach((c, k) => steps.forEach(d => { if (can.has(c + d) && !walls.has(c + 2 * d) && !crates.includes(c + 2 * d)) ways.push([k, d]); }));
      if (!ways.length) break;
      const [k, d] = ways[int(ways.length)];
      crates[k] += d; me = crates[k] + d; pulls++;
    }
    const away = crates.filter(c => !goals.includes(c)).length;
    const dist = crates.reduce((s, c, k) => s + Math.abs(c % COLS - goals[k] % COLS) + Math.abs(Math.floor(c / COLS) - Math.floor(goals[k] / COLS)), 0);
    const worth = away * 100 + dist;
    if (!best || worth > best.worth) best = { walls, goals, crates, me, worth };
  }
  return best;
}

function crate(ctx, x, y, done) { box(ctx, x, y, 18, 18, '#000'); box(ctx, x + 2, y + 2, 14, 14, done ? '#fff' : '#888'); for (let i = 0; i < 12; i++) { box(ctx, x + 3 + i, y + 3 + i, 2, 2, '#000'); box(ctx, x + 14 - i, y + 3 + i, 2, 2, '#000'); } }

export default {
  id: 'crateKeeper', title: 'Crate Keeper', era: 'gameboy',
  blurb: 'Help Chris push every crate onto its mark in the castle cellar.',
  help: 'Walk into a crate to push it. You cannot pull. A takes back your last move. Finish before the candle burns out.',
  art(ctx) {
    box(ctx, 0, 0, W, H, '#ddd'); for (let i = 0; i < 13; i++) { box(ctx, i * 20, 172, 18, 18, '#555'); box(ctx, i * 20, 64, 18, 8, '#555'); }
    ctx.save(); ctx.translate(140, 104); ctx.scale(3, 3); crate(ctx, 0, 0); ctx.restore(); sprite(ctx, CHRIS, 84, 108, { scale: 6 });
  },
  create(api) {
    let level = 1, room, past, clock, wait = 0, face = false, t = 0, done = 0;
    const g = { score: 0, hud: '' };
    function load() { room = makeRoom(level); past = []; clock = 90 + room.crates.length * 25; done = 0; api.banner('ROOM ' + level); }
    const onMark = () => room.crates.filter(c => room.goals.includes(c)).length;

    function step(dir) {
      const d = at(...DIRS[dir]), to = room.me + d, k = room.crates.indexOf(to);
      if (dir === 'left' || dir === 'right') face = dir === 'left';
      wait = 0.17;
      if (room.walls.has(to) || (k >= 0 && (room.walls.has(to + d) || room.crates.includes(to + d)))) return;
      past.push([room.me, [...room.crates]]);
      room.me = to;
      if (k >= 0) {
        room.crates[k] += d; api.sfx(room.goals.includes(room.crates[k]) ? 'rune' : 'brick');
        if (onMark() === room.goals.length) { done = 0.7; g.score += level * 100 + Math.ceil(clock) * 5; api.sfx('wave'); }
      }
    }
    g.room = () => room; // the tests solve every room with this
    g.press = btn => {
      if (done > 0) return;
      if (DIRS[btn]) step(btn);
      else if (past.length) { [room.me, room.crates] = past.pop(); api.sfx('back'); }
    };
    g.update = dt => {
      t += dt;
      if (done > 0) { if ((done -= dt) <= 0) { level++; load(); } return; }
      clock -= dt; wait -= dt;
      if (wait <= 0) for (const d in DIRS) if (api.held[d]) { step(d); break; }
      g.hud = 'TIME ' + Math.max(0, Math.ceil(clock));
      if (clock <= 0) api.over(false, 'OUT OF LIGHT');
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#000');
      const px = c => OX + (c % COLS) * S, py = c => OY + Math.floor(c / COLS) * S;
      for (let c = 0; c < COLS * ROWS; c++) {
        if (room.walls.has(c)) { box(ctx, px(c), py(c), 19, 9, '#555'); box(ctx, px(c), py(c) + 10, 8, 9, '#555'); box(ctx, px(c) + 9, py(c) + 10, 10, 9, '#555'); }
        else box(ctx, px(c), py(c), S, S, '#ddd');
        if (room.goals.includes(c)) { box(ctx, px(c) + 5, py(c) + 5, 10, 10, '#555'); box(ctx, px(c) + 7, py(c) + 7, 6, 6, '#ddd'); }
      }
      room.crates.forEach(c => crate(ctx, px(c) + 1, py(c) + 1, room.goals.includes(c)));
      sprite(ctx, CHRIS, px(room.me) + 2, py(room.me) - 1, { scale: 2, flip: face });
    };
    load();
    return g;
  },
};
