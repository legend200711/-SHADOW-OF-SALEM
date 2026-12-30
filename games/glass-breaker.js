/* GLASS BREAKER: smash the stained glass with a bouncing orb. */
import { W, H, TOP, C, hits, rnd, clamp, box, stars, text, glow } from './kit.js';

const COLORS = [C.red, C.gold, C.green, C.blue, C.purple, C.pink];
const BW = 24, BH = 9, COLS = 10, LEFT = 8;

export default {
  id: 'glassBreaker', title: 'Glass Breaker', era: 'atari',
  blurb: 'Bounce the orb and smash every pane.',
  help: 'Left and right, or drag. A launches the orb.',
  art(ctx) {
    stars(ctx);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) if ((r * 5 + c * 3) % 7) box(ctx, 34 + c * 24, 68 + r * 12, 22, 10, COLORS[(r + c) % 6]);
    glow(ctx, 150, 128, 16, '240,240,255', 0.6); box(ctx, 146, 124, 8, 8, C.white);
    box(ctx, 104, 146, 52, 7, C.blue);
  },
  create(api) {
    let level = 1, bricks, balls, gems, x = W / 2, width, wideFor = 0;
    const g = { score: 0, lives: 3, hud: '' };
    const speed = () => Math.min(190, 112 + level * 9);

    function serve() { balls = [{ x: 0, y: 0, vx: 0, vy: 0, held: true }]; gems = []; width = 40; wideFor = 0; }

    function startLevel() {
      bricks = [];
      // Four window patterns, in turn
      const shape = [
        () => true,
        (r, c) => Math.abs(c - 4.5) + r < 7,
        (r, c) => (r + c) % 2 === 0 || r > 3,
        (r, c) => c < 4 || c > 5,
      ][(level - 1) % 4];
      for (let r = 0; r < 6; r++) for (let c = 0; c < COLS; c++)
        if (shape(r, c)) bricks.push({ x: LEFT + c * BW, y: TOP + 14 + r * (BH + 2), w: BW - 2, h: BH, hp: r === 0 && level > 1 ? 2 : 1, color: COLORS[(r + level) % 6], pts: (6 - r) * 10 });
      serve();
      g.hud = 'WINDOW ' + level;
      api.banner('WINDOW ' + level, 1);
    }

    g.press = btn => {
      if (btn !== 'a') return;
      for (const b of balls) if (b.held) { b.held = false; b.vx = rnd(-0.5, 0.5) * speed(); b.vy = -Math.sqrt(speed() ** 2 - b.vx ** 2); api.sfx('jump'); }
    };

    g.update = dt => {
      const k = api.held, dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const finger = [...api.pointers.values()].at(-1);
      if (dir) { x += dir * 190 * dt; api.pointers.clear(); } else if (finger) x += clamp(finger.x - x, -420 * dt, 420 * dt);
      if (wideFor > 0 && (wideFor -= dt) <= 0) width = 40;
      x = clamp(x, width / 2, W - width / 2);
      const bat = { x: x - width / 2, y: H - 14, w: width, h: 6 };

      for (const b of balls) {
        if (b.held) { b.x = x - 2; b.y = H - 19; continue; }
        // Small steps, so the orb can never pass through a pane
        for (let i = 0; i < 4; i++) {
          b.x += b.vx * dt / 4;
          if (b.x < 0 || b.x > W - 5) { b.vx *= -1; b.x = clamp(b.x, 0, W - 5); }
          hitBrick(b, 'vx', dt);
          b.y += b.vy * dt / 4;
          if (b.y < TOP) { b.vy = Math.abs(b.vy); b.y = TOP; }
          hitBrick(b, 'vy', dt);
          if (b.vy > 0 && hits({ x: b.x, y: b.y, w: 5, h: 5 }, bat)) {
            const a = clamp((b.x + 2.5 - x) / (width / 2), -1, 1) * 1.05;
            b.vx = Math.sin(a) * speed(); b.vy = -Math.cos(a) * speed();
            b.y = bat.y - 5;
            api.sfx('move');
          }
        }
      }
      balls = balls.filter(b => b.y < H + 4);
      gems.forEach(o => { o.y += 55 * dt; });
      gems = gems.filter(o => {
        if (hits(o, bat)) {
          g.score += 100; api.sfx('rune');
          if (o.kind === 'W') { width = 60; wideFor = 12; }
          else { const b = balls.find(b => !b.held) || balls[0]; if (b && !b.held) for (const s of [-1, 1]) balls.push({ ...b, vx: s * speed() * 0.5, vy: -speed() * 0.86 }); }
          return false;
        }
        return o.y < H;
      });
      if (!bricks.length) { g.score += 500; level++; api.sfx('wave'); startLevel(); return; }
      if (!balls.length) {
        if (--g.lives <= 0) { api.over(); return; }
        api.sfx('hit'); serve();
      }
    };

    function hitBrick(b, axis, dt) {
      const i = bricks.findIndex(p => hits({ x: b.x, y: b.y, w: 5, h: 5 }, p));
      if (i < 0) return;
      const p = bricks[i];
      b[axis] *= -1;
      b[axis === 'vx' ? 'x' : 'y'] += b[axis] * dt / 4;
      api.sfx('brick');
      if (--p.hp > 0) return;
      bricks.splice(i, 1);
      g.score += p.pts;
      if (Math.random() < 0.1) gems.push({ x: p.x + 7, y: p.y, w: 9, h: 9, kind: Math.random() < 0.5 ? 'W' : 'M' });
    }

    g.draw = ctx => {
      stars(ctx);
      for (const p of bricks) { box(ctx, p.x, p.y, p.w, p.h, p.color); box(ctx, p.x, p.y, p.w, 2, 'rgba(255,255,255,.4)'); if (p.hp > 1) box(ctx, p.x + 3, p.y + 3, p.w - 6, p.h - 5, C.white); }
      for (const o of gems) { box(ctx, o.x, o.y, 9, 9, C.gold); text(ctx, o.kind, o.x + 1, o.y + 1, '#000'); }
      box(ctx, x - width / 2, H - 14, width, 6, C.blue); box(ctx, x - width / 2, H - 14, width, 2, C.white);
      for (const b of balls) { glow(ctx, b.x + 2, b.y + 2, 9, '240,240,255', 0.5); box(ctx, b.x, b.y, 5, 5, C.white); }
      if (balls.some(b => b.held)) text(ctx, 'PRESS A', W / 2, 130, C.green, 'center');
    };
    startLevel();
    return g;
  },
};
