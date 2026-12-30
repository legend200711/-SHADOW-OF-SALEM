/* BAT CAVE: one button. Hold to flap up, let go to drop. How far can you fly? */
import { W, H, TOP, hits, rnd, clamp, sprite, box } from './kit.js';
import { BAT8 } from './sprites.js';

const COL = 8, MID = TOP + (H - TOP) / 2, WINGS = ['........', '........', '..pkkp..', '.prpprp.', 'pppppppp', 'pppppppp', 'pp.pp.pp', 'p......p'];

export default {
  id: 'batCave', title: 'Bat Cave', era: 'gameboy',
  blurb: 'Flap through a cave that keeps getting tighter and faster.',
  help: 'Hold A to fly up and let go to drop. Do not touch the rocks. Eat moths for more points.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#ddd');
    for (let i = 0; i < 32; i++) { const a = 66 + Math.sin(i * 0.6 + t) * 8, b = 156 + Math.sin(i * 0.5 + t * 1.2) * 10; box(ctx, i * 8, 0, 8, a, '#333'); box(ctx, i * 8, b, 8, H - b, '#333'); }
    sprite(ctx, Math.floor(t * 6) % 2 ? BAT8 : WINGS, 100, 90 + Math.sin(t * 2) * 6, { scale: 6, tint: '#000' });
  },
  create(api) {
    let cols = [], shift = 0, y = MID, v = 0, dist = 0, safe = 2, t = 0, moths = [], eaten = 0, aim = MID, stage = 0;
    const g = { score: 0, lives: 3, hud: '' }, X = 56;
    const speed = () => Math.min(135, 68 + dist / 90);
    function grow() {
      const last = cols.at(-1) || { mid: MID, half: 74 };
      const half = Math.max(27, 74 - dist / 110);
      if (Math.abs(aim - last.mid) < 5) aim = rnd(TOP + half + 6, H - half - 6);
      // Gentle slopes the bat can always follow
      cols.push({ mid: clamp(last.mid + clamp(aim - last.mid, -3, 3), TOP + half + 4, H - half - 4), half: last.half + clamp(half - last.half, -1, 1), rough: rnd(0, 5) });
      if (cols.length > 34 && Math.random() < 0.07) moths.push({ x: W + 8, y: cols.at(-1).mid + rnd(-half / 2, half / 2), w: 8, h: 8 });
    }
    while (cols.length < 34) grow();

    g.update = dt => {
      t += dt; safe -= dt;
      const go = speed() * dt;
      dist += go; shift += go;
      while (shift >= COL) { shift -= COL; cols.shift(); grow(); }
      const onScreen = [...api.pointers.values()].length > 0 && matchMedia('(pointer: coarse)').matches; // a finger works too
      v = clamp(v + (api.held.a || api.held.up || onScreen ? -330 : 300) * dt, -115, 115);
      y += v * dt;
      const c = cols[Math.floor((X + 8 + shift) / COL)];
      if (y - 5 < c.mid - c.half || y + 5 > c.mid + c.half) {
        if (safe > 0) { y = clamp(y, c.mid - c.half + 6, c.mid + c.half - 6); v = 0; }
        else { api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } safe = 2; y = c.mid; v = 0; }
      }
      moths.forEach(m => { m.x -= go; m.y += Math.sin(t * 5 + m.x / 20) * 12 * dt; });
      moths = moths.filter(m => {
        if (hits(m, { x: X, y: y - 7, w: 16, h: 14 })) { eaten++; api.sfx('rune'); return false; }
        return m.x > -10;
      });
      g.score = Math.floor(dist / 10) + eaten * 25;
      g.hud = Math.floor(dist / 10) + ' FT';
      if (Math.floor(dist / 2500) > stage) { stage++; g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); api.banner('BONUS BAT!', 0.8); }
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#ddd');
      cols.forEach((c, i) => {
        const x = Math.round(i * COL - shift), a = c.mid - c.half - c.rough, b = c.mid + c.half + c.rough;
        box(ctx, x, 0, COL + 1, a, '#555'); box(ctx, x, a - 4, COL + 1, 4, '#000'); box(ctx, x, b, COL + 1, H, '#555'); box(ctx, x, b, COL + 1, 4, '#000');
      });
      for (const m of moths) { box(ctx, m.x + 3, m.y, 2, 8, '#000'); const f = Math.floor(t * 8) % 2; box(ctx, m.x - f, m.y + 1, 3 + f, 4, '#888'); box(ctx, m.x + 5, m.y + 1, 3 + f, 4, '#888'); }
      if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, v < 0 && Math.floor(t * 12) % 2 ? WINGS : BAT8, X, y - 7, { scale: 2, tint: '#000' });
    };
    api.banner('HOLD A TO FLY');
    return g;
  },
};
