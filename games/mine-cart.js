/* CART CHASE: a runaway mine cart. Jump the broken rails, duck under the beams. */
import { W, H, TOP, C, hits, rnd, clamp, edged, box, sky } from './kit.js';
import { CHRIS } from './sprites.js';

const X = 54, LOW = CHRIS.slice(0, 5);

function cave(ctx, d) {
  sky(ctx, '#0a0612', '#3a1c30', TOP, H);
  for (let i = 0; i < 9; i++) { const x = (((i * 52 - d * 0.25) % 468) + 468) % 468 - 60; box(ctx, x, TOP, 30, 20 + (i * 17) % 40, '#1c0f22'); box(ctx, x + 8, TOP, 12, 32 + (i * 17) % 40, '#1c0f22'); box(ctx, x + 10, 150 - (i * 23) % 40, 34, 60, '#1c0f22'); }
  for (let i = 0; i < 4; i++) { const x = (((i * 110 - d * 0.6) % 440) + 440) % 440 - 40; box(ctx, x, TOP, 6, H, '#4a2a18'); box(ctx, x + 1, 60, 4, 8, C.gold); }
}
function cart(ctx, x, y, low, t) {
  edged(ctx, low ? LOW : CHRIS, x + 6, y - (low ? 24 : 32));
  box(ctx, x, y - 16, 28, 12, '#55556a'); box(ctx, x - 2, y - 18, 32, 4, '#8a8aa8'); box(ctx, x + 3, y - 12, 22, 2, '#3a3a4c');
  for (const w of [4, 18]) { box(ctx, x + w, y - 6, 7, 6, '#101018'); box(ctx, x + w + 2 + (Math.floor(t * 14) % 2), y - 4, 2, 2, C.grey); }
}

export default {
  id: 'mineCart', title: 'Cart Chase', era: 'sega',
  blurb: 'Chris is stuck in a runaway mine cart and the rails are falling apart.',
  help: 'A or up to jump, hold for longer. Hold down to duck under beams. Grab the gems. It never slows down!',
  art(ctx, t) { cave(ctx, t * 90); box(ctx, 0, 158, 150, 4, C.grey); box(ctx, 190, 158, 80, 4, C.grey); for (let i = 0; i < 17; i++) if (i < 9 || i > 11) box(ctx, i * 16, 162, 8, 5, C.brown); ctx.save(); ctx.translate(74, 132); ctx.scale(2.4, 2.4); cart(ctx, 0, 0, false, t); ctx.restore(); },
  create(api) {
    let d = 0, y = 150, vy = 0, on = true, safe = 2, t = 0, want = 0, rails = [], beams = [], gems = [], edge = 0, level = 150, mark = 1500;
    const g = { score: 0, lives: 3, hud: '' }, speed = () => Math.min(235, 120 + d / 170);
    function lay() {
      while (edge < d + W + 200) {
        const v = 120 + Math.min(115, edge / 170), first = edge < 500;
        const len = first ? 700 : v * rnd(1.1, 1.9), r = { x: edge, w: len, y: level };
        rails.push(r);
        // One thing at a time, with room to land first
        if (!first && len > v * 1.35 && Math.random() < 0.65) {
          if (Math.random() < 0.5) beams.push({ x: edge + len * 0.62, y: level - 58, w: 12, h: 34 });
          else beams.push({ x: edge + len * 0.62, y: level - 13, w: 14, h: 13, rock: true });
        }
        for (let i = 0; i < 4; i++) if (Math.random() < 0.8) gems.push({ x: edge + 30 + i * 18, y: level - 22, w: 9, h: 9 });
        const gap = first ? 40 : v * rnd(0.26, 0.42);
        gems.push({ x: edge + len + gap / 2 - 4, y: level - 56, w: 9, h: 9 });
        edge += len + gap;
        level = clamp(level + rnd(-24, 30), 112, 166);
      }
    }
    g.press = btn => { if (btn === 'a' || btn === 'up') want = 0.14; };
    g.update = dt => {
      t += dt; safe -= dt; want -= dt;
      const k = api.held, go = speed() * dt, was = y;
      d += go; lay();
      if (want > 0 && on) { vy = -285; on = false; want = 0; api.sfx('jump'); }
      if (vy < -130 && !k.a && !k.up) vy = -130;
      vy = Math.min(420, vy + 700 * dt); y += vy * dt;
      const wx = d + X, under = rails.find(r => wx + 24 > r.x && wx + 4 < r.x + r.w);
      on = false;
      if (under && vy >= 0 && was <= under.y + 7 && y >= under.y) { y = under.y; vy = 0; on = true; }
      const low = k.down && on, me = { x: wx + 5, y: y - (low ? 22 : 31), w: 18, h: low ? 20 : 29 };
      if (y > H + 30 || (safe <= 0 && beams.some(b => hits(b, me)))) {
        api.sfx('hit');
        if (--g.lives <= 0) { api.over(); return; }
        const fell = y > H + 30; safe = 2.2;
        if (fell) { const r = rails.find(r => r.x > wx - 20) || rails.at(-1); d = Math.max(d, r.x - X + 6); y = r.y; vy = 0; on = true; }
      }
      gems = gems.filter(o => { if (hits(o, { x: wx, y: y - 34, w: 30, h: 34 })) { g.score += 25; api.sfx('rune'); return false; } return o.x > d - 20; });
      rails = rails.filter(r => r.x + r.w > d - 60); beams = beams.filter(b => b.x > d - 40);
      g.score += go / 10;
      if (d > mark) { mark += 3000; g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); }
      g.hud = Math.floor(d / 10) + ' M';
    };
    g.draw = ctx => {
      cave(ctx, d); const c = Math.round(d);
      for (const r of rails) { const x = r.x - c; if (x > W) continue; box(ctx, x, r.y, r.w, 3, '#b8b8d0'); for (let i = 6; i < r.w - 4; i += 14) if (x + i > -10 && x + i < W) box(ctx, x + i, r.y + 3, 8, 4, C.brown); for (let i = 20; i < r.w; i += 70) if (x + i > -10 && x + i < W) box(ctx, x + i, r.y + 7, 5, H, '#2c1810'); }
      for (const b of beams) if (b.rock) { box(ctx, b.x - c, b.y, b.w, b.h, '#7a7590'); box(ctx, b.x - c + 2, b.y + 2, 6, 4, '#a8a4bc'); } else { box(ctx, b.x - c + 3, TOP, 6, b.y - TOP, '#4a2a18'); box(ctx, b.x - c, b.y, b.w, b.h, '#c84a30'); box(ctx, b.x - c, b.y + b.h - 8, b.w, 4, C.gold); }
      for (const o of gems) { box(ctx, o.x - c + 2, o.y, 5, 9, C.blue); box(ctx, o.x - c, o.y + 2, 9, 5, C.blue); box(ctx, o.x - c + 3, o.y + 2, 2, 2, C.white); }
      if (!(safe > 0 && Math.floor(t * 10) % 2)) cart(ctx, X, y, api.held.down && on, t);
      if (on) for (let i = 0; i < 3; i++) box(ctx, X - 3 - (t * 90 + i * 7) % 16, y - 2 - i * 2, 2, 2, C.gold);
    };
    lay();
    api.banner('HOLD ON!');
    return g;
  },
};
