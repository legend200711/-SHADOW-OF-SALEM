/* STAR ISLANDS: Chris jumps across islands in the sky and collects every star. */
import { C, seeded, clamp } from './kit.js';
import { Scene, heights } from './poly.js';

const SKIES = [['#2a68d0', '#bfe8ff', '#4ab84a', '#8a5a30'], ['#5a2a8a', '#ffb0a0', '#e0a040', '#7a3a28'], ['#0a1440', '#5a78c8', '#9ac8f0', '#4a5a8a'], ['#125a5a', '#c8f0b0', '#c060b0', '#4a3060']];
const JUMP = 9.4, G = 22, SPEED = 5.2;

/** A chain of islands; every gap is one that a single jump can cross, both ways. */
export function makeIslands(n) {
  const r = seeded(n * 389 + 17), isles = [{ x: 0, y: 0, z: 0, w: 4, d: 4, kind: 'land' }], stars = [], foes = [];
  let at = isles[0]; const add = o => { isles.push(o); return o; };
  for (let i = 0, last = 'land'; i < 7 + Math.min(9, n * 1.5); i++) {
    const roll = r(), kind = last !== 'land' ? 'land' : roll < 0.22 ? 'move' : roll < 0.22 + Math.min(0.24, n * 0.06) ? 'crumble' : 'land', small = kind !== 'land';
    const w = small ? 2.2 : 3 + r() * 1.6, d = small ? 2.2 : 3 + r() * 2, gap = 1.1 + r() * Math.min(1.1, 0.5 + n * 0.1);
    at = add({ x: at.x + (r() - 0.5) * 3, y: at.y + (r() - 0.45) * 1.9, z: at.z + at.d / 2 + gap + d / 2, w, d, kind, p: r() * 6 }); last = kind;
    if (kind === 'land' && i > 0 && r() < 0.5) foes.push({ isle: at, a: r() * 6 });
    if (kind === 'land' && r() < 0.55) { const s = r() < 0.5 ? -1 : 1, b = add({ x: at.x + s * (at.w / 2 + 1.3 + 1.1), y: at.y + 0.3 + r() * 0.7, z: at.z, w: 2.2, d: 2.2, kind: 'land' }); stars.push({ x: b.x, y: b.y + 1, z: b.z }); }
    else if (i % 2) stars.push({ x: at.x, y: at.y + (small ? 1.6 : 1), z: at.z, isle: small ? at : null });
  }
  const end = add({ x: at.x, y: at.y, z: at.z + at.d / 2 + 1.3 + 2, w: 4, d: 4, kind: 'land', end: true });
  return { isles, stars, foes: foes.filter(f => f.isle !== end), end };
}
const isle = (S, p, top, side, dx = 0) => { S.key = S.see(p.x, p.y - 0.4, p.z + p.d / 2)[2] + 0.4; S.block(p.x + dx, p.y - 1.3, p.z, p.w * 0.72, 0.9, p.d * 0.72, side); S.key = null; S.block(p.x + dx, p.y - 0.4, p.z, p.w, 0.4, p.d, top); };

export default {
  id: 'starIslands', title: 'Star Islands', era: 'n64',
  blurb: 'Run and jump in 3D across islands in the sky and catch every star.',
  help: 'Arrows to run in any direction, A to jump (hold for higher). Your round shadow shows where you will land. Collect every star, then touch the big one.',
  art(ctx, t) { heights(ctx, '#2a68d0', '#bfe8ff', t); const S = new Scene(ctx, { x: 0, y: 3.2, z: -5.4, pitch: 0.34 }); isle(S, { x: 0, y: 0, z: 0, w: 4.4, d: 3 }, '#4ab84a', '#8a5a30'); isle(S, { x: -4, y: 0.4, z: 5, w: 3, d: 3 }, '#4ab84a', '#8a5a30'); isle(S, { x: 4.4, y: 0.8, z: 7, w: 3, d: 3 }, '#4ab84a', '#8a5a30'); S.person(-0.6, Math.abs(Math.sin(t * 3)) * 0.5, -0.6, 2.7 + Math.sin(t) * 0.3, t, {}, 1); S.star(1.1, 1, 0, 0.55, t); S.star(-4, 1.7, 5, 0.6, t + 1); S.star(4.4, 2.2, 7, 0.7, t + 2); S.flush(); },
  create(api) {
    let n = 1, L, me, cam, t = 0, safe, jump = 0, got, spark = [];
    const g = { score: 0, lives: 4, hud: '' }, off = p => (p.kind === 'move' ? Math.sin(t * 1.1 + p.p) * 1.5 : 0);
    function put(p) { me = { ...me, x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, on: p, home: p }; safe = 1.5; }
    function load() { L = makeIslands(n); got = 0; me = { yaw: 0 }; put(L.isles[0]); cam = { x: 0, y: 4.4, z: -7 }; api.banner('WORLD ' + n); }
    function hurt() { api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } put(me.home); }
    g.press = b => { if (b === 'a') jump = 0.13; };
    g.update = dt => {
      t += dt; safe -= dt; jump -= dt; const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dz = (k.up ? 1 : 0) - (k.down ? 1 : 0), l = Math.hypot(dx, dz) || 1, a = me.on ? 34 : 24;
      me.vx += clamp(dx / l * SPEED - me.vx, -a * dt, a * dt); me.vz += clamp(dz / l * SPEED - me.vz, -a * dt, a * dt);
      if (dx || dz) { const w = Math.atan2(dx, dz), q = Math.atan2(Math.sin(w - me.yaw), Math.cos(w - me.yaw)); me.yaw += clamp(q, -13 * dt, 13 * dt); }
      if (me.on?.kind === 'move') me.x += Math.cos(t * 1.1 + me.on.p) * 1.65 * dt;
      if (jump > 0 && (me.on || me.late > 0)) { me.vy = JUMP; me.on = null; me.late = 0; jump = 0; api.sfx('jump'); }
      if (me.vy > 4 && !k.a) me.vy = 4;
      const was = me.y; me.vy -= G * dt; me.x += me.vx * dt; me.y += me.vy * dt; me.z += me.vz * dt;
      const under = L.isles.filter(p => !(p.gone > 0) && Math.abs(me.x - p.x - off(p)) < p.w / 2 + 0.16 && Math.abs(me.z - p.z) < p.d / 2 + 0.16);
      const stood = me.on; me.on = null; me.late -= dt;
      for (const p of under) if (me.vy <= 0 && was >= p.y - 0.12 && me.y <= p.y) { me.y = p.y; me.vy = 0; me.on = p; me.late = 0.1; if (p.kind === 'land') me.home = p; }
      if (!me.on) for (const p of under) if (me.y < p.y - 0.12 && me.y + 1.1 > p.y - 0.4 && was + 1.1 <= p.y - 0.36) { me.y = p.y - 1.52; me.vy = Math.min(0, me.vy); }
      if (me.on && !stood) api.sfx('move');
      me.floor = under.filter(p => p.y <= me.y + 0.1).sort((a, b) => b.y - a.y)[0];
      for (const p of L.isles) if (p.kind === 'crumble') { if (p === me.on) p.shake = (p.shake || 0) + dt; if (p.shake > 0.9) { p.shake = 0; p.gone = 3; api.sfx('brick'); } if (p.gone > 0) p.gone -= dt; else if (p !== me.on) p.shake = 0; }
      if (me.y < me.home.y - 9) return hurt();
      L.stars = L.stars.filter(s => { if (Math.hypot(me.x - s.x - (s.isle ? off(s.isle) : 0), me.y + 0.6 - s.y, me.z - s.z) > 0.95) return true; got++; g.score += 100; spark.push({ x: s.x, y: s.y, z: s.z, life: 0.5 }); api.sfx('rune'); return false; });
      L.foes = L.foes.filter(f => { f.a += dt * (0.9 + n * 0.05); f.x = f.isle.x + Math.cos(f.a) * (f.isle.w / 2 - 0.6); f.z = f.isle.z + Math.sin(f.a) * (f.isle.d / 2 - 0.6); if (Math.hypot(me.x - f.x, me.z - f.z) > 0.72 || me.y > f.isle.y + 0.9) return true; if (me.vy < -1 && me.y > f.isle.y + 0.25) { me.vy = 7.5; me.on = null; g.score += 150; spark.push({ x: f.x, y: f.isle.y + 0.4, z: f.z, life: 0.5 }); api.sfx('boom'); return false; } if (safe <= 0) f.bite = true; return true; });
      if (L.foes.some(f => f.bite)) { L.foes.forEach(f => { f.bite = false; }); return hurt(); }
      spark.forEach(s => { s.life -= dt; }); spark = spark.filter(s => s.life > 0);
      if (!L.stars.length && Math.hypot(me.x - L.end.x, me.y + 0.6 - L.end.y - 1.2, me.z - L.end.z) < 1.4) { g.score += 500 * n; n++; if (n % 2) g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); load(); return; }
      const e = Math.min(1, 5 * dt); cam.x += (me.x - cam.x) * e; cam.y += ((me.on ? me.y : Math.min(me.y, me.home.y + 2)) + 4.4 - cam.y) * e * 0.8; cam.z += (me.z - 7 - cam.z) * e;
      g.hud = `STARS ${got}/${got + L.stars.length}`;
    };
    g.draw = ctx => {
      const [top, low, grass, soil] = SKIES[(n - 1) % 4]; heights(ctx, top, low, t, cam.x + cam.z * 0.3);
      const S = new Scene(ctx, { ...cam, pitch: 0.42 }, { fog: low, from: 16, to: 40 });
      for (const p of L.isles) if (p.z > cam.z - 3 && p.z < cam.z + 44 && !(p.gone > 0)) { isle(S, p, p.kind === 'move' ? '#e8c83a' : p.kind === 'crumble' ? '#c07a50' : grass, p.kind === 'move' ? '#a8842a' : soil, off(p) + (p.shake > 0 ? Math.sin(t * 60) * 0.07 : 0)); if (p.kind === 'land' && p.w > 3.2 && !p.end) { S.block(p.x + p.w / 2 - 0.35, p.y, p.z + p.d / 2 - 0.35, 0.16, 0.4, 0.16, '#7a4a24'); S.ball(p.x + p.w / 2 - 0.35, p.y + 0.72, p.z + p.d / 2 - 0.35, 0.42, '#2f9a48'); } }
      for (const s of L.stars) { const x = s.x + (s.isle ? off(s.isle) : 0); S.star(x, s.y + Math.sin(t * 3 + s.z) * 0.1, s.z, 0.4, t + s.z); }
      const E = L.end; if (L.stars.length) { S.paint(E.x, E.y + 1.2, E.z, (c, k) => { c.strokeStyle = C.white; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.arc(0, 0, 0.8 * k, 0, 7); c.stroke(); }); } else S.star(E.x, E.y + 1.3, E.z, 0.95, t);
      for (const f of L.foes) if (f.x !== undefined) { S.shadow(f.x, f.isle.y, f.z, 0.36); S.ball(f.x, f.isle.y + 0.36 + Math.abs(Math.sin(t * 6)) * 0.12, f.z, 0.4, '#8a3ad0'); S.paint(f.x, f.isle.y + 0.44, f.z, (c, k) => { for (const s of [-0.17, 0.08]) { c.fillStyle = '#fff'; c.fillRect(s * k, -0.1 * k, 0.12 * k, 0.16 * k); c.fillStyle = '#14101e'; c.fillRect((s + 0.04) * k, -0.05 * k, 0.06 * k, 0.1 * k); } }, 0.5); }
      if (me.floor) S.shadow(me.x, me.floor.y, me.z, 0.36);
      if (!(safe > 0 && Math.floor(t * 10) % 2)) S.person(me.x, me.y, me.z, me.yaw, t, {}, me.on ? Math.min(1, Math.hypot(me.vx, me.vz) / 3) : 1);
      for (const s of spark) for (let i = 0; i < 6; i++) { const q = (0.5 - s.life) * 3; S.ball(s.x + Math.cos(i) * q, s.y + Math.sin(i * 2) * q, s.z, 0.1, C.gold); }
      S.flush();
    };
    load();
    return g;
  },
};
