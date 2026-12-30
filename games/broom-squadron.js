/* BROOM SQUADRON: fly through towers and rings, straight at the giant pumpkin. */
import { C, H, W, rnd, clamp, box } from './kit.js';
import { Scene } from './poly.js';

const V = 13, LANDS = [['#1a1448', '#c8608a', '#2a6a4a', '#256042'], ['#0a2a5a', '#7ac8e8', '#c8a860', '#bc9c54'], ['#200a28', '#e07040', '#5a3a5a', '#523452']];
const witch = (S, x, y, z, bank, t) => S.group(x, y, z, () => {
  S.block(x, y, z, 0.12, 0.12, 1.7, '#8a4b2a', { yaw: bank * 0.3 }); S.block(x - bank * 0.25, y - 0.08, z - 0.95, 0.36, 0.28, 0.5, '#f0b429', { yaw: bank * 0.3 });
  S.block(x, y + 0.1, z, 0.42, 0.44, 0.36, '#8a3ad0'); S.block(x, y + 0.54, z, 0.34, 0.28, 0.32, '#e8c8a8'); S.block(x, y + 0.8, z, 0.66, 0.08, 0.62, '#3a1a6a'); S.block(x, y + 0.88, z, 0.34, 0.24, 0.32, '#3a1a6a'); S.block(x + 0.05, y + 1.1, z - 0.05, 0.18, 0.2, 0.18, '#3a1a6a'); S.block(x + bank * 0.1, y + 0.1 + Math.sin(t * 20) * 0.04, z - 0.36, 0.5, 0.36, 0.3, '#6a2ab0');
});
const pumpkin = (S, x, y, z, r, t, hot, open) => { S.ball(x, y, z, r, hot ? '#ffffff' : '#f07820'); S.paint(x, y, z, (c, k) => { const q = r * k; c.strokeStyle = 'rgba(120,40,0,.45)'; c.lineWidth = q * 0.06; for (const m of [0.35, 0.75]) { c.beginPath(); c.ellipse(0, 0, q * m, q * 0.96, 0, 0, 7); c.stroke(); } c.fillStyle = '#2f8a3c'; c.fillRect(-q * 0.1, -q * 1.25, q * 0.2, q * 0.32); c.fillStyle = open ? '#fff04a' : '#3a1008'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * q * 0.55, -q * 0.12); c.lineTo(s * q * 0.18, -q * 0.12); c.lineTo(s * q * 0.42, -q * 0.5); c.fill(); } c.beginPath(); c.moveTo(-q * 0.6, q * 0.18); for (let i = 0; i <= 6; i++) c.lineTo(-q * 0.6 + i * q * 0.2, q * (i % 2 ? 0.34 : 0.2)); c.lineTo(0, q * (0.6 + Math.sin(t * 5) * 0.06)); c.fill(); }, r); };

export default {
  id: 'broomSquadron', title: 'Broom Squadron', era: 'n64',
  blurb: 'Fly low over haunted lands, blast the ghosts and bring down the giant pumpkin.',
  help: 'Arrows to fly, hold A to shoot. Fly through the gold rings: three rings mend a heart. Stay away from the towers. Hit the pumpkin until it bursts.',
  art(ctx, t) { const S = new Scene(ctx, { x: 0, y: 3.6, z: t * 9, pitch: 0.12 }, { fog: '#c8608a', from: 12, to: 40 }); S.world(...LANDS[0]); const z = t * 9; for (let i = 0; i < 5; i++) { const q = (Math.floor(z / 9) + i + 1) * 9; S.block(i % 2 ? 6 : -6, 0, q, 1.8, 5 + (i % 3), 1.8, '#5a4a7a'); } witch(S, Math.sin(t) * 0.9, 2.1 + Math.sin(t * 1.7) * 0.3, z + 5.6, Math.cos(t), t); pumpkin(S, 3, 3.9, z + 14, 1.7, t); S.ghost(-2.6, 3, z + 11, 1.6, t); S.flush(); },
  create(api) {
    let stage = 1, z = 0, x = 0, y = 2.5, bank = 0, reload = 0, safe = 2, t = 0, foes = [], shots = [], bolts = [], towers = [], rings = [], bits = [], boss = null, next = 1.5, laid = 30, way = 0, run = 0;
    const g = { score: 0, lives: 5, hud: '' }, LONG = 520;
    const burst = (a, b, c, n = 8, col = C.gold) => { for (let i = 0; i < n; i++) bits.push({ x: a, y: b, z: c, vx: rnd(-5, 5), vy: rnd(-4, 6), vz: rnd(-3, 3) + V, life: rnd(0.3, 0.8), col }); };
    function lay() { while (laid < z + 60 && laid < way + LONG - 30) { laid += rnd(9, 15) - Math.min(3, stage * 0.4); const r = Math.random(); if (r < 0.32) rings.push({ x: rnd(-3.6, 3.6), y: rnd(1.5, 5), z: laid }); else if (r < 0.75) { const a = rnd(-5, 5); towers.push({ x: a, z: laid, w: rnd(1.4, 2.2), h: rnd(3, 8) }); if (stage > 1 && Math.random() < 0.5) towers.push({ x: a > 0 ? a - rnd(5, 7) : a + rnd(5, 7), z: laid, w: 1.8, h: rnd(3, 8) }); } else towers.push({ x: rnd(-1, 1), z: laid, w: 12, h: rnd(1, 2.2), wall: true }); for (const s of [-1, 1]) towers.push({ x: s * rnd(9, 15), z: laid, w: 2, h: rnd(2, 7), far: true }); } }
    function hurt() { if (safe > 0) return; safe = 1.6; api.sfx('hit'); burst(x, y, z + 4, 8, C.red); if (--g.lives <= 0) api.over(); }
    g.update = dt => {
      t += dt; reload -= dt; safe -= dt; z += V * dt; lay(); const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.up ? 1 : 0) - (k.down ? 1 : 0);
      bank += clamp(dx - bank, -5 * dt, 5 * dt); x = clamp(x + bank * 6.4 * dt, -5, 5); y = clamp(y + dy * 5 * dt, 0.7, 6); const me = z + 6.4;
      if (k.a && reload <= 0) { reload = 0.16; api.sfx('shoot'); for (const s of [-0.3, 0.3]) shots.push({ x: x + s, y: y + 0.2, z: me + 1 }); }
      const marks = boss ? [boss, ...foes] : foes;
      shots = shots.filter(s => {
        const pz = s.z; s.z += 46 * dt; const T = marks.filter(f => f.z > pz - 1 && Math.hypot(f.x - s.x, f.y - s.y) < 2.4).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; // a little help with aiming
        if (T) { s.x += clamp(T.x - s.x, -7 * dt, 7 * dt); s.y += clamp(T.y - s.y, -7 * dt, 7 * dt); }
        for (const f of foes) if (f.z > pz - 0.8 && f.z < s.z + 0.8 && Math.hypot(f.x - s.x, f.y - s.y) < 1) { if (--f.hp <= 0) { f.dead = true; g.score += 100; burst(f.x, f.y, f.z, 8, '#eef0ff'); api.sfx('boom'); } else f.flash = 0.08; return false; }
        if (boss && boss.z < s.z + 1 && Math.hypot(boss.x - s.x, boss.y - s.y) < 2.1) { boss.hp--; boss.flash = 0.06; g.score += 10; return false; }
        if (towers.some(w => w.z > pz && w.z < s.z && Math.abs(w.x - s.x) < w.w / 2 && s.y < w.h)) return false; return s.z < z + 58;
      });
      if (!boss) {
        run = z - way; if (run < LONG - 60 && (next -= dt) <= 0) { next = Math.max(1.5, 3.2 - stage * 0.25); const a = rnd(-3, 3), b = rnd(2, 6.4), c = Math.random() < 0.5; for (let i = 0; i < 2 + Math.min(3, stage); i++) foes.push({ x: 0, y: 0, z: 0, bx: c ? -3.6 + i * 1.9 : a, by: c ? b : 1.6 + i * 1.1, r: 46 + i * 3, stay: 3.4, w: rnd(0, 6), hp: 2, shoot: rnd(1.4, 3) }); }
        if (run > LONG) { boss = { x: 0, y: 4, z: z + 50, r: 50, hp: 50 + stage * 25, full: 50 + stage * 25, shoot: 2, n: 0 }; api.banner('THE GIANT PUMPKIN!'); }
      } else {
        boss.r = Math.max(17, boss.r - 14 * dt); boss.z = z + boss.r; boss.x = Math.sin(t * 0.9) * 3.4; boss.y = 3.6 + Math.sin(t * 1.4) * 1.3; boss.flash = (boss.flash || 0) - dt;
        if (boss.r <= 17 && (boss.shoot -= dt) <= 0) { boss.n++; boss.shoot = Math.max(0.7, 1.5 - stage * 0.12); const list = boss.n % 3 ? [[0, 0]] : [[-2.4, 0], [0, 0], [2.4, 0], [0, 1.8]]; for (const [a, b] of list) fire(boss, a, b); }
        if (boss.hp <= 0) { g.score += 2000 * stage; burst(boss.x, boss.y, boss.z, 50, '#ff8c32'); boss = null; bolts = []; stage++; way = z; laid = z + 40; next = 2; if (g.lives < 6) g.lives++; api.sfx('wave'); api.banner('LAND ' + stage); }
      }
      for (const f of foes) { f.stay -= f.r < 17 ? dt : 0; f.r -= (f.stay > 0 ? Math.max(0, f.r - 15) * 1.6 : 16) * dt; f.x = f.bx + Math.sin(t * 1.6 + f.w) * 0.9; f.y = f.by + Math.cos(t * 2 + f.w) * 0.5; f.z = z + f.r; f.flash = (f.flash || 0) - dt; if (f.r < 24 && f.r > 9 && (f.shoot -= dt) <= 0) { f.shoot = 2.6; fire(f, 0, 0); } if (Math.abs(f.z - me) < 0.8 && Math.hypot(f.x - x, f.y - y - 0.4) < 0.95) { f.dead = true; hurt(); } }
      function fire(o, a, b) { const T = (o.z - me) / (11 + stage * 0.5); bolts.push({ x: o.x, y: o.y, z: o.z, vx: (x + a - o.x) / T, vy: (y + 0.4 + b - o.y) / T, vz: V - 11 - stage * 0.5 }); }
      foes = foes.filter(f => !f.dead && f.r > 1);
      bolts = bolts.filter(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (Math.abs(b.z - me) < 0.5 && Math.hypot(b.x - x, b.y - y - 0.4) < 0.68) { hurt(); return false; } return b.z > z + 1 && b.y > 0; });
      for (const w of towers) if (!w.far && Math.abs(w.z - me) < w.w * (w.wall ? 0.05 : 0.5) + 0.3 && Math.abs(w.x - x) < w.w / 2 + 0.3 && y < w.h) { hurt(); }
      rings = rings.filter(r => { if (Math.abs(r.z - me) < 0.6 && Math.hypot(r.x - x, r.y - y - 0.4) < 1.25) { g.score += 150; g.rings = (g.rings || 0) + 1; if (g.rings % 3 === 0) g.lives = Math.min(6, g.lives + 1); burst(r.x, r.y, r.z, 8); api.sfx('rune'); return false; } return r.z > z; });
      towers = towers.filter(w => w.z > z - 2); bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 9 * dt; b.life -= dt; }); bits = bits.filter(b => b.life > 0);
      g.hud = `LAND ${stage} RINGS ${(g.rings || 0) % 3}`;
    };
    g.draw = ctx => {
      const L = LANDS[(stage - 1) % 3], S = new Scene(ctx, { x: x * 0.62, y: y * 0.7 + 2.1, z, pitch: 0.12 }, { fog: L[1], from: 20, to: 54 }); S.world(...L);
      for (const w of towers) { S.block(w.x, 0, w.z, w.w, w.h, w.wall ? 0.6 : w.w, w.wall ? '#7a6a8a' : '#6a5a90', { top: '#9a8ac0' }); if (!w.wall) { S.block(w.x, w.h, w.z, w.w * 1.25, 0.4, w.w * 1.25, '#8a7ab0'); for (const s of [0.35, 0.65]) S.paint(w.x, w.h * s, w.z - w.w / 2 - 0.05, (c, k) => box(c, -0.14 * k, -0.2 * k, 0.28 * k, 0.4 * k, C.gold), 0.6); } }
      for (const r of rings) S.paint(r.x, r.y, r.z, (c, k) => { for (const [w, col] of [[0.34, '#a06a08'], [0.18, '#ffd84a']]) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.ellipse(0, 0, 1.15 * k * (0.8 + 0.2 * Math.abs(Math.cos(t * 2))), 1.15 * k, 0, 0, 7); c.stroke(); } });
      for (const f of foes) S.ghost(f.x, f.y - 0.8, f.z, 1.7, t + f.w, f.flash > 0 ? '#ff8080' : '#eef0ff'); if (boss) pumpkin(S, boss.x, boss.y, boss.z, 2.1, t, boss.flash > 0, boss.shoot < 0.35);
      for (const s of shots) { S.ball(s.x, s.y, s.z, 0.13, '#4aff6a'); S.ball(s.x, s.y, s.z - 0.6, 0.09, '#2fc060'); } for (const b of bolts) S.ball(b.x, b.y, b.z, 0.32, '#ff5a2a'); for (const b of bits) S.ball(b.x, b.y, b.z, 0.14, b.col);
      S.shadow(x, 0, z + 6.4, 0.5); if (!(safe > 0 && Math.floor(t * 12) % 2)) witch(S, x, y, z + 6.4, bank, t);
      S.paint(x, y + 0.3, z + 15, (c, k) => { c.strokeStyle = C.green; c.lineWidth = 1; c.strokeRect(-0.5 * k, -0.5 * k, k, k); }); S.flush();
      if (boss) { box(ctx, 67, 22, 122, 7, '#000'); box(ctx, 68, 23, Math.max(0, boss.hp / boss.full * 120), 5, '#ff8c32'); } else box(ctx, 0, H - 3, W * clamp(run / LONG, 0, 1), 3, C.gold);
    };
    api.banner('LAND 1');
    return g;
  },
};
