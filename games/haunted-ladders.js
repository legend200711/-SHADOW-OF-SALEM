/* HAUNTED LADDERS: light every candle in the old house while the ghosts climb after you. */
import { W, H, TOP, C, seeded, sprite, box, glow, Walker, steer, hunt, wantedDir } from './kit.js';
import { CHRIS, GHOST8 } from './sprites.js';

const COLS = 16, ROWS = 11, S = 16, FLOORS = [1, 4, 7, 10];

/** Four floors, each joined to the next by ladders. The same for everyone. */
export function makeHouse(level) {
  const r = seeded(level * 613 + 5), int = n => Math.floor(r() * n);
  const map = Array.from({ length: ROWS }, (_, y) => Array(COLS).fill(FLOORS.includes(y) ? '#' : '.'));
  for (let f = 0; f < 3; f++) {
    const xs = [1 + int(4), 6 + int(4), 11 + int(4)];
    if (level > 2 && r() < 0.5) xs.splice(int(3), 1);
    for (const x of xs) for (let y = FLOORS[f]; y < FLOORS[f + 1]; y++) map[y][x] = 'H';
  }
  const candles = [];
  for (const f of FLOORS) for (let x = 0; x < COLS; x++) if ((x + f) % 3 === level % 3) candles.push({ x, y: f - 1, lit: false });
  return { map, candles };
}

export default {
  id: 'hauntedLadders', title: 'Haunted Ladders', era: 'nintendo',
  blurb: 'Climb through a haunted house with Chris and light every candle.',
  help: 'Arrows to run and climb. A flashes your lantern: ghosts nearby freeze, and you can chase them off. You get three flashes in each house.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#1a0f24'); for (const y of [92, 160]) for (let x = 0; x < 16; x++) { box(ctx, x * 16, y, 15, 7, '#8a4b2a'); box(ctx, x * 16, y + 7, 15, 3, '#4a2614'); }
    for (let i = 0; i < 7; i++) box(ctx, 186, 92 + i * 10, 22, 3, C.gold); box(ctx, 184, 88, 3, 72, C.gold); box(ctx, 207, 88, 3, 72, C.gold);
    glow(ctx, 84, 130, 50, '240,180,41', 0.4); sprite(ctx, CHRIS, 64, 110, { scale: 5 }); sprite(ctx, GHOST8, 126 + Math.sin(t * 2) * 6, 114, { scale: 5 });
  },
  create(api) {
    let level = 1, house, me, ghosts, flashes, flash = 0, safe = 0, t = 0, face = false, want = null;
    const g = { score: 0, lives: 3, hud: '' };
    const tile = (x, y) => (y < 0 || x < 0 || x >= COLS ? null : y >= ROWS ? '#' : house.map[y][x]);
    // Cells to stand in: on a ladder, or right above a floor or ladder
    const open = (x, y) => { const c = tile(x, y); return c === 'H' || (c === '.' && '#H'.includes(tile(x, y + 1) || '?')); };

    function start() {
      house = makeHouse(level); flashes = 3; safe = 2;
      me = new Walker(1, 9, 5.2);
      ghosts = Array.from({ length: Math.min(5, 1 + Math.ceil(level / 2)) }, (_, i) => Object.assign(new Walker(14 - i * 3, i % 2 ? 3 : 0, 2.5 + Math.min(1.7, level * 0.17)), { frozen: 0, wander: 0.12 + i * 0.12 }));
      api.banner('HOUSE ' + level);
    }
    g.press = btn => {
      if (btn !== 'a' || flashes <= 0 || flash > 0) return;
      flashes--; flash = 0.35; api.sfx('wave');
      for (const o of ghosts) if (Math.hypot(o.x - me.x, o.y - me.y) < 5.5) o.frozen = 4;
    };
    g.update = dt => {
      t += dt; flash -= dt; safe -= dt;
      want = wantedDir(api.held);
      if (want?.[0]) face = want[0] < 0;
      // Chris stops when no arrow is held
      if (want || me.k) me.move(dt, open, w => (want ? steer(me, want, open)(w) : null));
      const c = house.candles.find(c => !c.lit && c.x === Math.round(me.x) && c.y === Math.round(me.y));
      if (c) {
        c.lit = true; g.score += 20; api.sfx('rune');
        if (house.candles.every(c => c.lit)) { g.score += 300 * level + flashes * 100; level++; if (level % 2) g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); start(); return; }
      }
      for (const o of ghosts) {
        if (o.frozen > 0) o.frozen -= dt; else o.move(dt, open, hunt(me, open, { wander: o.wander }));
        if (Math.hypot(o.x - me.x, o.y - me.y) > 0.7) continue;
        if (o.frozen > 0) { o.home(); o.frozen = 1.5; g.score += 200; api.sfx('boom'); }
        else if (safe <= 0) {
          api.sfx('hit');
          if (--g.lives <= 0) { api.over(); return; }
          me.home(); ghosts.forEach(o => o.home()); safe = 2; flashes = Math.max(1, flashes); return;
        }
      }
      g.hud = 'FLASH ' + flashes;
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, ['#1a0f24', '#0f1a2a', '#241010', '#0f2418'][level % 4]); ctx.translate(0, TOP);
      for (const f of [2, 5, 8]) for (let i = 0; i < 4; i++) { box(ctx, 22 + i * 62, f * S, 18, 20, '#0a0612'); box(ctx, 30 + i * 62, f * S, 2, 20, '#3a2a50'); box(ctx, 22 + i * 62, f * S + 9, 18, 2, '#3a2a50'); }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const c = house.map[y][x];
        if (c === '#' || FLOORS.includes(y)) { box(ctx, x * S, y * S, 15, 6, C.brown); box(ctx, x * S, y * S + 6, 15, 3, '#4a2614'); }
        if (c === 'H') { box(ctx, x * S + 2, y * S, 2, S, C.gold); box(ctx, x * S + 12, y * S, 2, S, C.gold); for (let i = 2; i < S; i += 5) box(ctx, x * S + 2, y * S + i, 12, 2, C.gold); }
      }
      for (const c of house.candles) {
        const x = c.x * S, y = c.y * S;
        if (c.lit) { glow(ctx, x + 8, y + 6, 14, '240,180,41', 0.45); box(ctx, x + 7, y + 3, 2, 4, C.gold); }
        box(ctx, x + 6, y + 8, 4, 8, c.lit ? C.white : C.grey);
      }
      if (flash > 0) glow(ctx, me.x * S + 8, me.y * S + 8, 88, '255,255,220', flash * 2);
      for (const o of ghosts) sprite(ctx, GHOST8, o.x * S, o.y * S + (o.frozen > 0 ? 0 : Math.sin(t * 6) * 1.5), { scale: 2, tint: o.frozen > 0 ? C.blue : '' });
      if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, CHRIS, me.x * S, me.y * S - 4, { scale: 2, flip: face });
    };
    start();
    return g;
  },
};
