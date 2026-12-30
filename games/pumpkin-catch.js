/* PUMPKIN CATCH: Chris's sister throws pumpkins off the roof. Catch them, not the bombs. */
import { W, H, TOP, rnd, clamp, sprite, box } from './kit.js';
import { CHRIS, SISTER, PUMPKIN, HEART8 } from './sprites.js';

const BOMB = ['.....rr.', '....k...', '..kkkk..', '.kwkkkk.', '.kkkkkk.', '.kkkkkk.', '..kkkk..', '........'];

export default {
  id: 'pumpkinCatch', title: 'Pumpkin Catch', era: 'gameboy',
  blurb: 'Run under the falling pumpkins with your basket, and let the bombs drop.',
  help: 'Left and right to run, hold A to run faster. Catch every pumpkin. Let the bombs hit the ground.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#ddd'); box(ctx, 0, 176, W, 16, '#444'); box(ctx, 0, 62, W, 6, '#444');
    sprite(ctx, PUMPKIN, 60, 84 + Math.sin(t * 2) * 6, { scale: 3 }); sprite(ctx, PUMPKIN, 176, 104 - Math.sin(t * 2) * 6, { scale: 3 }); sprite(ctx, BOMB, 120, 78, { scale: 3 });
    sprite(ctx, CHRIS, 108, 126, { scale: 5 }); box(ctx, 100, 118, 56, 8, '#000');
  },
  create(api) {
    let x = 116, face = false, sister = 120, goal = 60, throwIn = 1, wave = 1, left = 0, things = [], caught = 0, row = 0, safe = 0, t = 0;
    const g = { score: 0, lives: 4, hud: '' };
    function next() { left = 10 + wave * 3; api.banner('WAVE ' + wave); }
    function hurt() { row = 0; api.sfx('hit'); safe = 1; if (--g.lives <= 0) { api.over(); return true; } return false; }

    g.update = dt => {
      t += dt; throwIn -= dt; safe -= dt;
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), quick = 1 + Math.min(1.3, wave * 0.1);
      if (dx) face = dx < 0;
      x = clamp(x + dx * (k.a ? 185 : 125) * dt, 2, W - 26);
      // She never runs faster than Chris, so every pumpkin can be reached
      sister += clamp(goal - sister, -1, 1) * 62 * quick * dt;
      if (Math.abs(goal - sister) < 2) goal = rnd(8, W - 24);
      if (throwIn <= 0 && left > 0) {
        throwIn = Math.max(0.55, 1.35 - wave * 0.08); left--;
        const bad = Math.random() < Math.min(0.35, 0.1 + wave * 0.03);
        things.push({ x: sister, y: 44, v: 58 * quick, bad, heart: !bad && Math.random() < 0.03 });
      }
      for (const o of things) {
        o.y += o.v * dt;
        if (o.y > 140 && o.y < 158 && o.x + 14 > x - 4 && o.x + 2 < x + 28) {
          o.gone = true;
          if (o.bad) { api.sfx('boom'); if (hurt()) return; continue; }
          if (o.heart) { g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); continue; }
          row++; caught++; g.score += 10 * Math.min(5, 1 + Math.floor(row / 10)); api.sfx('rune');
        } else if (o.y > 170) { o.gone = true; if (!o.bad && !o.heart && hurt()) return; }
      }
      things = things.filter(o => !o.gone);
      if (!left && !things.length) { g.score += wave * 100; wave++; api.sfx('wave'); next(); }
      g.hud = row >= 10 ? `X${Math.min(5, 1 + Math.floor(row / 10))}` : 'WAVE ' + wave;
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#ddd');
      for (let i = 0; i < 5; i++) { box(ctx, 14 + i * 50, 74, 26, 34, '#aaa'); box(ctx, 26 + i * 50, 74, 2, 34, '#ddd'); box(ctx, 14 + i * 50, 90, 26, 2, '#ddd'); }
      box(ctx, 0, 44, W, 6, '#444'); for (let i = 0; i < 16; i++) box(ctx, i * 16, 50, 14, 5, '#888');
      box(ctx, 0, 180, W, 12, '#444');
      sprite(ctx, SISTER, sister, 24, { scale: 2, flip: goal < sister });
      for (const o of things) sprite(ctx, o.bad ? BOMB : o.heart ? HEART8 : PUMPKIN, o.x, o.y, { scale: 2 });
      if (!(safe > 0 && Math.floor(t * 10) % 2)) sprite(ctx, CHRIS, x + 4, 160, { scale: 2, flip: face });
      box(ctx, x - 2, 152, 28, 8, '#000'); for (let i = 0; i < 6; i++) box(ctx, x + i * 4, 154, 2, 4, '#aaa');
    };
    next();
    return g;
  },
};
