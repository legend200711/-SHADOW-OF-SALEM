/* MOON MARBLE: roll a glass marble along a road in the sky before the time runs out. */
import { C, H, seeded, clamp, text } from './kit.js';
import { Scene, heights } from './poly.js';

const R = 0.36, SKIES = [['#1a1450', '#9a7ad8', ['#58c0e8', '#3a98c8'], '#28587a'], ['#4a1a3a', '#ffb070', ['#f0c04a', '#e0a030'], '#8a4a20'], ['#0a3a3a', '#a0e8c8', ['#e87aa8', '#d05a90'], '#6a2a5a'], ['#2a3a6a', '#e8f0ff', ['#a0d860', '#80bc48'], '#3a6a3a']];

/** The road always goes forward, so it never crosses itself. */
export function makeRoad(n) {
  const r = seeded(n * 557 + 31), tiles = new Map(), movers = [], gems = [], put = (x, z, h) => tiles.set(x + ',' + z, h); let x = 0, z = 0, h = 0;
  const strip = (len, half) => { for (let i = 0; i < len; i++, z++) for (let a = -half; a <= half; a++) put(x + a, z, h); };
  strip(4, 1); let last = -1;
  for (let i = 0; i < 6 + Math.min(12, n * 2); i++) {
    let k = Math.floor(r() * 6); if (k === last) k = (k + 1) % 6; last = k;
    if (k === 0) { const len = 3 + Math.floor(r() * 3); gems.push({ x, z: z + 1, h }); strip(len, n > 2 ? 0 : 1); strip(2, 1); }
    if (k === 1) { const by = (2 + Math.floor(r() * 4)) * (r() < 0.5 ? -1 : 1); for (let a = Math.min(0, by) - 1; a <= Math.max(0, by) + 1; a++) for (let b = 0; b < 2; b++) put(x + a, z + b, h); gems.push({ x: x + by, z, h }); z += 2; x += by; strip(2, 1); }
    if (k === 2) { strip(2, 1); h -= 0.8; strip(3, 1); }
    if (k === 3) { movers.push({ x, z: z + 2, h, p: r() * 6, v: 1.1 + Math.min(1, n * 0.12) }); if (n > 1) movers.push({ x, z: z + 4, h, p: r() * 6, v: 1.3 + Math.min(1, n * 0.12) }); strip(6, 1); }
    if (k === 4) { let way = 0; for (let b = 0; b < 6; b++) { const go = clamp(way + Math.floor(r() * 3) - 1, -2, 2); for (let a = -2; a <= 2; a++) if (a === way || a === go || r() < 0.42) put(x + a, z, h); way = go; z++; } gems.push({ x: x + way, z: z - 1, h }); for (let a = Math.min(0, way) - 1; a <= Math.max(0, way) + 1; a++) put(x + a, z, h); z++; strip(1, 1); }
    if (k === 5) { strip(1, 1); h -= 0.35; strip(1, 1); h -= 0.35; strip(1, 1); h -= 0.35; strip(3, 1); gems.push({ x, z: z - 2, h }); }
  }
  strip(4, 1); return { tiles, movers, gems, end: { x, z: z - 2, h }, long: z };
}
function marble(S, x, y, z, roll) { S.ball(x, y, z, R, '#c8d8ff'); S.paint(x, y, z, (c, k) => { const q = R * k; c.save(); c.beginPath(); c.arc(0, 0, q * 0.92, 0, 7); c.clip(); c.fillStyle = 'rgba(168,85,247,.75)'; for (let i = 0; i < 3; i++) { const a = Math.sin(roll + i * 2.1), b = Math.cos(roll + i * 2.1); if (b > -0.3) { c.beginPath(); c.ellipse((i - 1) * q * 0.35, a * q * 0.8, q * 0.3, q * 0.18 * (0.4 + Math.max(0, b)), 0, 0, 7); c.fill(); } } c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(-q * 0.35, -q * 0.4, q * 0.16, 0, 7); c.fill(); c.restore(); }, R); }
const arch = (S, e, t) => { for (const s of [-1.4, 1.4]) S.block(e.x + s, e.h, e.z, 0.24, 2.2, 0.24, '#f0f0ff'); S.block(e.x, e.h + 2.2, e.z, 3.1, 0.4, 0.3, Math.floor(t * 3) % 2 ? '#f0b429' : '#f0249a'); };

export default {
  id: 'moonMarble', title: 'Moon Marble', era: 'n64',
  blurb: 'Roll your marble down a narrow road in the sky. Do not look down!',
  help: 'Arrows to roll. Hold A to slow down. Purple blocks push you off, gems give you more time. Roll under the arch to finish.',
  art(ctx, t) { heights(ctx, '#1a1450', '#9a7ad8', t); const S = new Scene(ctx, { x: 0, y: 3, z: -4.6, pitch: 0.4 }); for (let z = 0; z < 12; z++) for (let x = -1; x <= 1; x++) if (z < 4 || Math.abs(x - Math.round(Math.sin(z * 0.7) * 1.4)) < 1) S.block(x, -0.4, z, 1, 0.4, 1, '#28587a', { top: (x + z) & 1 ? '#58c0e8' : '#3a98c8' }); S.shadow(Math.sin(t) * 0.6, 0, 0.6, 0.7); S.ball(Math.sin(t) * 0.6, 0.75, 0.6, 0.75, '#c8d8ff'); S.ball(Math.sin(t) * 0.6 + 0.2, 0.8, 0.5, 0.3, '#a855f7', 1); S.flush(); },
  create(api) {
    let n = 1, L, me, cam, clock, t = 0, home, wait = 0;
    const g = { score: 0, lives: 4, hud: '' }, tile = (x, z) => L.tiles.get(Math.round(x) + ',' + Math.round(z)), shift = m => Math.sin(t * m.v + m.p) * 1.5;
    function put() { me = { x: home.x, y: home.h + R, z: home.z, vx: 0, vy: 0, vz: 0, roll: 0 }; }
    function load() { L = makeRoad(n); home = { x: 0, z: 1, h: 0 }; put(); clock = 22 + L.long * 0.62; cam = { x: 0, y: 4, z: -5 }; api.banner('ROAD ' + n); }
    function lose() { api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } put(); clock = Math.max(clock, 15); }
    g.update = dt => {
      t += dt; clock -= dt; const k = api.held, ax = (k.right ? 1 : 0) - (k.left ? 1 : 0), az = (k.up ? 1 : 0) - (k.down ? 1 : 0), l = Math.hypot(ax, az) || 1;
      for (let i = 0; i < 3; i++) {
        const s = dt / 3, drag = Math.exp(-(k.a ? 3.4 : 0.85) * s); me.vx = (me.vx + ax / l * 8 * s) * drag; me.vz = (me.vz + az / l * 8 * s) * drag; me.vy -= 20 * s;
        for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) { const d = me[v] * s, q = { x: me.x, z: me.z }; q[p] += d + Math.sign(d) * R * 0.8; const h = tile(q.x, q.z); if (h !== undefined && h > me.y - R + 0.25 && h < me.y + 1) me[v] *= -0.5; else me[p] += d; }
        me.y += me.vy * s; const h = tile(me.x, me.z); me.on = false; if (h !== undefined && me.y - R <= h && me.y > h - 0.3) { if (me.vy < -3) api.sfx('brick'); me.y = h + R; me.vy = me.vy < -3 ? -me.vy * 0.3 : 0; me.on = true; }
        for (const m of L.movers) { const cx = clamp(me.x, m.x + shift(m) - 0.5, m.x + shift(m) + 0.5), cz = clamp(me.z, m.z - 0.4, m.z + 0.4), dx = me.x - cx, dz = me.z - cz, d = Math.hypot(dx, dz); if (d < R && Math.abs(me.y - m.h - 0.4) < 0.8) { const a = d ? dx / d : Math.sign(me.x - m.x - shift(m)) || 1, b = d ? dz / d : 0; me.x = cx + a * (R + 0.01); me.z = cz + b * (R + 0.01); const v = me.vx * a + me.vz * b; if (v < 1.5) { me.vx += a * (1.8 - v); me.vz += b * (1.8 - v); if (wait <= 0) { api.sfx('move'); wait = 0.3; } } } }
      }
      wait -= dt; me.roll += me.vz * dt / R; me.hold = me.on ? (me.hold || 0) + dt : 0;
      const hx = Math.round(me.x), hz = Math.round(me.z); if (me.hold > 0.2 && [-1, 0, 1].every(a => tile(hx + a, hz) !== undefined && tile(hx + a, hz + 1) !== undefined) && hz > home.z && !L.movers.some(m => Math.abs(m.z - hz) < 1.6)) home = { x: hx, z: hz, h: tile(hx, hz) };
      L.gems = L.gems.filter(o => { if (Math.hypot(o.x - me.x, o.z - me.z) > 0.7 || Math.abs(o.h + 0.5 - me.y) > 0.9) return true; clock += 4; g.score += 100; api.sfx('rune'); return false; });
      if (me.y < home.h - 8) return lose(); if (clock <= 0) return lose();
      if (me.z > L.end.z - 0.2 && Math.abs(me.x - L.end.x) < 1.5 && me.on) { g.score += 500 * n + Math.floor(clock) * 20; n++; if (n % 3 === 0) g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); load(); return; }
      const e = Math.min(1, 6 * dt); cam.x += (me.x - cam.x) * e; cam.y += (Math.max(me.y, home.h - 1.5) + 3.7 - cam.y) * e * 0.6; cam.z += (me.z - 5.6 - cam.z) * e; g.hud = `ROAD ${n} TIME ${Math.max(0, Math.ceil(clock))}`;
    };
    g.draw = ctx => {
      const [top, low, [a, b], side] = SKIES[(n - 1) % 4]; heights(ctx, top, low, t, cam.x + cam.z * 0.2); const S = new Scene(ctx, { ...cam, pitch: 0.42 }, { fog: low, from: 13, to: 30 });
      for (const [k, h] of L.tiles) { const i = k.indexOf(','), x = +k.slice(0, i), z = +k.slice(i + 1); if (z > cam.z && z < cam.z + 29) S.block(x, h - 0.4, z, 1, 0.4, 1, side, { top: (x + z) & 1 ? a : b }); }
      for (const m of L.movers) if (m.z < cam.z + 29) S.group(m.x + shift(m), m.h, m.z, () => S.block(m.x + shift(m), m.h, m.z, 1, 0.75, 0.8, '#8a3ad0', { top: '#b06af0' }));
      for (const o of L.gems) S.paint(o.x, o.h + 0.55 + Math.sin(t * 3 + o.z) * 0.08, o.z, (c, k) => { const q = 0.28 * k, w = q * (0.35 + 0.65 * Math.abs(Math.cos(t * 2.5))); for (const [m, col] of [[1, '#0a7a4a'], [0.75, '#4aff9a']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -q * m * 1.2); c.lineTo(w * m, 0); c.lineTo(0, q * m * 1.2); c.lineTo(-w * m, 0); c.fill(); } });
      arch(S, L.end, t); const h = tile(me.x, me.z); if (h !== undefined && me.y > h) S.shadow(me.x, h, me.z, R); marble(S, me.x, me.y, me.z, me.roll); S.flush(); if (clock < 8 && Math.floor(t * 4) % 2) text(ctx, 'HURRY!', 128, H - 16, C.red, 'center');
    };
    load();
    return g;
  },
};
