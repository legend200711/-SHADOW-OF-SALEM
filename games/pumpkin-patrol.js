/* PUMPKIN PATROL: one field, one lantern gun, and pumpkins from every side. */
import { W, H, TOP, C, rnd, pick, clamp, sprite, edged, box, glow } from './kit.js';
import { CHRIS, PUMPKIN, HEART8, GHOST8 } from './sprites.js';

function field(ctx, n) {
  const [a, b] = [['#16301c', '#1c3a22'], ['#3a2414', '#442c1a'], ['#1c1a3a', '#242248'], ['#301420', '#3a1a28']][n % 4];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) box(ctx, x * 32, y * 32, 32, 32, (x + y) % 2 ? a : b);
  for (let i = 0; i < 30; i++) box(ctx, (i * 67) % W, 20 + (i * 43) % 165, 3, 2, a === '#16301c' ? '#2c5a34' : 'rgba(255,255,255,.08)');
}

export default {
  id: 'pumpkinPatrol', title: 'Pumpkin Patrol', era: 'sega',
  blurb: 'The pumpkins have woken up, and they are coming from every side.',
  help: 'Arrows to move and aim. Hold A to keep firing: while you hold it you keep facing the same way. Grab the power-ups.',
  art(ctx, t) { field(ctx, 0); glow(ctx, 128, 126, 70, '240,180,41', 0.35); edged(ctx, CHRIS, 108, 102, { scale: 5 }); [[24, 84], [196, 80], [28, 140], [200, 138]].forEach(([x, y], i) => edged(ctx, PUMPKIN, x + Math.sin(t * 3 + i) * 5, y, { scale: 4 })); for (const x of [160, 176]) box(ctx, x + (t * 60) % 14, 126, 7, 4, C.gold); },
  create(api) {
    let wave = 1, left, foes = [], shots = [], gifts = [], bits = [], t = 0, reload = 0, safe = 2, spawn = 0, wide = 0, quick = 0, aim = [1, 0];
    const me = { x: W / 2, y: 104 }, g = { score: 0, lives: 4, hud: '' };
    function start() { left = 8 + wave * 5; spawn = 0.4; g.hud = 'WAVE ' + wave; api.banner('WAVE ' + wave); }
    function add() {
      const s = Math.floor(rnd(0, 4)), x = s === 0 ? -12 : s === 1 ? W + 12 : rnd(10, W - 10), y = s === 2 ? TOP - 10 : s === 3 ? H + 12 : rnd(30, H - 10), k = Math.random();
      const kind = wave > 2 && k < 0.18 ? 'big' : wave > 1 && k < 0.42 ? 'ghost' : 'pumpkin';
      foes.push({ kind, x, y, hp: { big: 6, ghost: 1, pumpkin: 2 }[kind], r: kind === 'big' ? 15 : 8, v: ({ big: 22, ghost: 50, pumpkin: 32 }[kind] + wave * 1.6) * rnd(0.85, 1.15), wob: rnd(0, 6) });
    }
    g.update = dt => {
      t += dt; reload -= dt; safe -= dt; wide -= dt; quick -= dt;
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0), l = Math.hypot(dx, dy) || 1;
      me.x = clamp(me.x + dx / l * 84 * dt, 8, W - 8); me.y = clamp(me.y + dy / l * 84 * dt, TOP + 12, H - 8);
      if ((dx || dy) && !k.a) aim = [dx / l, dy / l];
      if (k.a && reload <= 0) {
        reload = quick > 0 ? 0.09 : 0.18; api.sfx('shoot');
        for (const s of wide > 0 ? [-0.3, 0, 0.3] : [0]) { const a = Math.atan2(aim[1], aim[0]) + s; shots.push({ x: me.x, y: me.y - 2, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230 }); }
      }
      if (left > 0 && (spawn -= dt) <= 0 && foes.length < 14) { spawn = Math.max(0.3, 1.1 - wave * 0.07); left--; add(); }
      for (const f of foes) {
        const a = Math.atan2(me.y - f.y, me.x - f.x) + (f.kind === 'ghost' ? Math.sin(t * 3 + f.wob) * 0.9 : 0);
        f.x += Math.cos(a) * f.v * dt; f.y += Math.sin(a) * f.v * dt; f.flash = (f.flash || 0) - dt;
        for (const o of foes) if (o !== f) { const ox = f.x - o.x, oy = f.y - o.y, d = Math.hypot(ox, oy) || 1; if (d < (f.r + o.r) * 0.8) { f.x += ox / d * 20 * dt; f.y += oy / d * 20 * dt; } }
      }
      shots = shots.filter(s => {
        s.x += s.vx * dt; s.y += s.vy * dt;
        const f = foes.find(f => Math.hypot(f.x - s.x, f.y - s.y) < f.r + 2);
        if (!f) return s.x > 0 && s.x < W && s.y > TOP && s.y < H;
        f.hp--; f.flash = 0.06; f.x += s.vx * 0.012; f.y += s.vy * 0.012;
        if (f.hp <= 0) { foes.splice(foes.indexOf(f), 1); g.score += { big: 300, ghost: 80, pumpkin: 50 }[f.kind]; api.sfx('boom'); for (let i = 0; i < 7; i++) bits.push({ x: f.x, y: f.y, vx: rnd(-70, 70), vy: rnd(-70, 70), life: 0.4 }); if (Math.random() < (f.kind === 'big' ? 0.6 : 0.07)) gifts.push({ x: clamp(f.x, 12, W - 12), y: clamp(f.y, 30, H - 12), kind: pick(['wide', 'quick', 'heart']), life: 9 }); }
        return false;
      });
      gifts = gifts.filter(o => { o.life -= dt; if (Math.hypot(o.x - me.x, o.y - me.y) > 14) return o.life > 0; if (o.kind === 'heart') g.lives = Math.min(6, g.lives + 1); if (o.kind === 'wide') wide = 10; if (o.kind === 'quick') quick = 10; g.score += 100; api.sfx('wave'); return false; });
      bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }); bits = bits.filter(b => b.life > 0);
      if (safe <= 0 && foes.some(f => Math.hypot(f.x - me.x, f.y - me.y) < f.r + 4)) {
        if (--g.lives <= 0) { api.over(); return; }
        safe = 2; api.sfx('hit'); for (const f of foes) { const a = Math.atan2(f.y - me.y, f.x - me.x); f.x += Math.cos(a) * 34; f.y += Math.sin(a) * 34; }
      }
      if (!left && !foes.length) { g.score += wave * 200; wave++; api.sfx('wave'); start(); }
    };
    g.draw = ctx => {
      field(ctx, wave - 1); glow(ctx, me.x, me.y, 60, '240,180,41', 0.22);
      for (const o of gifts) if (o.life > 2 || Math.floor(t * 8) % 2) { box(ctx, o.x - 8, o.y - 8, 16, 16, '#000'); if (o.kind === 'heart') sprite(ctx, HEART8, o.x - 4, o.y - 4); if (o.kind === 'wide') for (const a of [-4, 0, 4]) box(ctx, o.x - 4, o.y + a - 1, 8, 2, C.green); if (o.kind === 'quick') { box(ctx, o.x - 1, o.y - 5, 3, 10, C.blue); box(ctx, o.x - 5, o.y - 1, 10, 3, C.blue); } }
      for (const f of [...foes].sort((a, b) => a.y - b.y)) { const s = f.kind === 'big' ? 4 : 2; box(ctx, f.x - 4 * s, f.y + 3 * s, 8 * s, 3, 'rgba(0,0,0,.3)'); edged(ctx, f.kind === 'ghost' ? GHOST8 : PUMPKIN, f.x - 4 * s, f.y - 4 * s + Math.sin(t * 8 + f.wob), { scale: s, tint: f.flash > 0 ? C.white : '' }); }
      for (const s of shots) { box(ctx, s.x - 2, s.y - 2, 5, 5, C.gold); box(ctx, s.x - 1, s.y - 1, 2, 2, C.white); }
      for (const b of bits) box(ctx, b.x, b.y, 3, 3, '#ff8c32');
      if (!(safe > 0 && Math.floor(t * 10) % 2)) { edged(ctx, CHRIS, me.x - 8, me.y - 12, { flip: aim[0] < 0 }); box(ctx, me.x + aim[0] * 11 - 2, me.y + aim[1] * 11 - 2, 5, 5, C.gold); }
    };
    start();
    return g;
  },
};
