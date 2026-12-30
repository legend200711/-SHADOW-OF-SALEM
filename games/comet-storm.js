/* COMET STORM: turn, fly and blast the falling stars into smaller and smaller pieces. */
import { W, H, TOP, C, rnd, box, stars } from './kit.js';

const SIZES = [0, 7, 13, 21], POINTS = [0, 100, 50, 20], AH = H - TOP;
const wrap = (v, m) => ((v % m) + m) % m;

function rock(ctx, x, y, r, a, shape, color) {
  ctx.beginPath();
  shape.forEach((s, i) => { const b = a + i / shape.length * 6.283; ctx.lineTo(Math.round(x + Math.cos(b) * r * s), Math.round(y + Math.sin(b) * r * s)); });
  ctx.closePath(); ctx.fillStyle = '#1b1430'; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
}
function broom(ctx, x, y, a, s, fire) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  box(ctx, -7 * s, -s / 2, 15 * s, s, C.brown); box(ctx, -10 * s, -2 * s, 4 * s, 4 * s, C.gold);
  box(ctx, -2 * s, -3 * s, 5 * s, 5 * s, C.purple); box(ctx, 0, -5 * s, 3 * s, 3 * s, C.blue);
  if (fire) box(ctx, -15 * s, -s, 5 * s, 2 * s, C.red);
  ctx.restore();
}
const SHAPE = [1, 0.8, 1, 0.9, 0.7, 1, 0.85, 1, 0.75];

export default {
  id: 'cometStorm', title: 'Comet Storm', era: 'atari',
  blurb: 'Falling stars over Salem! Break them up before they hit your broom.',
  help: 'Left and right to turn, up to fly forward, hold A to cast. The edges of the sky join up.',
  art(ctx, t) {
    stars(ctx, t); rock(ctx, 58, 116, 30, t * 0.4, SHAPE, C.gold); rock(ctx, 204, 94, 18, -t * 0.6, SHAPE, C.red); rock(ctx, 190, 150, 11, t, SHAPE, C.blue);
    broom(ctx, 128, 128, -0.4, 3, Math.floor(t * 8) % 2); box(ctx, 168, 108, 6, 4, C.green);
  },
  create(api) {
    let wave = 1, t = 0, safe = 2, reload = 0, rocks, shots = [], bits = [], fire = false, bonus = 5000;
    const me = { x: W / 2, y: AH / 2, a: -1.57, vx: 0, vy: 0 }, g = { score: 0, lives: 3, hud: '' };
    const add = (x, y, size) => { const a = rnd(0, 6.28), v = rnd(14, 26) * (4 - size) * 0.8 + wave * 2; rocks.push({ x, y, size, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 0, spin: rnd(-1.5, 1.5), shape: Array.from({ length: 9 }, () => rnd(0.7, 1.05)) }); };
    function start() {
      rocks = []; g.hud = 'WAVE ' + wave; api.banner('WAVE ' + wave);
      for (let i = 0; i < Math.min(8, 2 + wave); i++) { const a = rnd(0, 6.28); add(wrap(me.x + Math.cos(a) * 95, W), wrap(me.y + Math.sin(a) * 80, AH), 3); }
    }
    // Shortest way round the joined edges
    const near = (a, b, r) => { const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); return Math.hypot(Math.min(dx, W - dx), Math.min(dy, AH - dy)) < r; };

    g.update = dt => {
      t += dt; safe -= dt; reload -= dt;
      const k = api.held;
      me.a += ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 3.9 * dt;
      fire = k.up;
      if (fire) { me.vx += Math.cos(me.a) * 130 * dt; me.vy += Math.sin(me.a) * 130 * dt; }
      const slow = Math.pow(0.55, dt), v = Math.hypot(me.vx, me.vy), cap = v > 130 ? 130 / v : 1;
      me.vx *= slow * cap; me.vy *= slow * cap;
      me.x = wrap(me.x + me.vx * dt, W); me.y = wrap(me.y + me.vy * dt, AH);
      if (k.a && reload <= 0 && shots.length < 5) { reload = 0.24; shots.push({ x: me.x + Math.cos(me.a) * 9, y: me.y + Math.sin(me.a) * 9, vx: Math.cos(me.a) * 210, vy: Math.sin(me.a) * 210, life: 0.8 }); api.sfx('shoot'); }
      for (const s of shots) { s.x = wrap(s.x + s.vx * dt, W); s.y = wrap(s.y + s.vy * dt, AH); s.life -= dt; }
      for (const r of rocks) { r.x = wrap(r.x + r.vx * dt, W); r.y = wrap(r.y + r.vy * dt, AH); r.a += r.spin * dt; }
      for (const s of shots) {
        const r = rocks.find(r => near(s, r, SIZES[r.size] + 2));
        if (!r || s.life <= 0) continue;
        s.life = 0; rocks.splice(rocks.indexOf(r), 1); g.score += POINTS[r.size]; api.sfx('boom');
        for (let i = 0; i < 6; i++) bits.push({ x: r.x, y: r.y, vx: rnd(-50, 50), vy: rnd(-50, 50), life: 0.5 });
        if (r.size > 1) { add(r.x, r.y, r.size - 1); add(r.x, r.y, r.size - 1); }
      }
      shots = shots.filter(s => s.life > 0);
      bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }); bits = bits.filter(b => b.life > 0);
      if (g.score >= bonus) { bonus += 5000; g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); }
      if (safe <= 0 && rocks.some(r => near(me, r, SIZES[r.size] * 0.85 + 4))) {
        if (--g.lives <= 0) { api.over(); return; }
        api.sfx('hit'); safe = 2.5; Object.assign(me, { x: W / 2, y: AH / 2, vx: 0, vy: 0 });
      }
      if (!rocks.length) { g.score += wave * 100; wave++; safe = Math.max(safe, 1.5); api.sfx('wave'); start(); }
    };
    g.draw = ctx => {
      stars(ctx, 0); ctx.translate(0, TOP);
      const COLORS = [0, C.blue, C.red, C.gold];
      for (const r of rocks) for (const ox of [-W, 0, W]) for (const oy of [-AH, 0, AH]) {
        const x = r.x + ox, y = r.y + oy, s = SIZES[r.size] + 2;
        if (x > -s && x < W + s && y > -s && y < AH + s) rock(ctx, x, y, SIZES[r.size], r.a, r.shape, COLORS[r.size]);
      }
      for (const s of shots) box(ctx, s.x - 1, s.y - 1, 3, 3, C.green);
      for (const b of bits) box(ctx, b.x, b.y, 2, 2, C.gold);
      if (!(safe > 0 && Math.floor(t * 8) % 2)) broom(ctx, me.x, me.y, me.a, 1, fire && Math.floor(t * 16) % 2);
    };
    start();
    return g;
  },
};
