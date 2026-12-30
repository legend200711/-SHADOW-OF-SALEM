/* BUMPER ISLAND: four on an island that falls to pieces. The last one standing wins. */
import { C, W, rnd, clamp, box, text } from './kit.js';
import { Scene, heights } from './poly.js';

const N = 9, HALF = 4, R = 0.42;
const WHO = [{ name: 'CHRIS', col: '#00c8ff', look: {} }, { name: 'SISTER', col: '#f0249a', look: { hair: '#f0c030', shirt: '#f0249a', legs: '#c01e7a', long: true } }, { name: 'SHADOW', col: '#39d014', cat: true }, { name: 'WITCH', col: '#a855f7', look: { hair: '#3a1a6a', shirt: '#8a3ad0', legs: '#3a1a6a', long: true } }];
const actor = (S, w, x, y, z, yaw, t, walk) => (w.cat ? S.cat(x, y, z, yaw, t, walk) : S.person(x, y, z, yaw, t, w.look, walk));

export default {
  id: 'bumperIsland', title: 'Bumper Island', era: 'n64',
  blurb: 'Chris, a sister, a cat and a witch push each other off a crumbling island.',
  help: 'Arrows to run, A to charge. Charge the others over the edge. Red squares are about to fall. Be the last one on the island to win the round.',
  art(ctx, t) { heights(ctx, '#d0508a', '#ffd8a0', t); const S = new Scene(ctx, { x: 0, y: 4.4, z: -6.8, pitch: 0.44 }); for (let x = -2; x <= 2; x++) for (let z = -1; z <= 2; z++) S.block(x * 1.1, -0.5, z * 1.1, 1.1, 0.5, 1.1, '#8a5a30', { top: (x + z) & 1 ? '#e8d08a' : '#d8bc70' }); actor(S, WHO[0], -0.9, 0, -0.4, 1.4, t, 1); actor(S, WHO[1], 0.6 + Math.sin(t * 5) * 0.1, 0.2, -0.2, -1.6, t, 1); actor(S, WHO[2], 1.7, 0, 1.4, -2.4, t, 1); actor(S, WHO[3], -1.6, 0, 1.7, 2.6, t, 1); S.flush(); },
  create(api) {
    let round = 1, tiles, all, t = 0, drop, note = '', wait = 0, won = false, wins = 0; const g = { score: 0, lives: 3, hud: '' };
    const at = (x, z) => tiles[Math.round(z) + HALF]?.[Math.round(x) + HALF], solid = (x, z) => { const q = at(x, z); return !!q && q.fall === undefined; };
    function start() { tiles = Array.from({ length: N }, (_, z) => Array.from({ length: N }, (_, x) => (Math.hypot(x - HALF, z - HALF) < 4.7 ? { warn: 0 } : null))); drop = 4; wait = 0; note = ''; all = WHO.map((w, i) => ({ w, me: !i, x: [-2.4, 2.4, 2.4, -2.4][i], z: [-2.4, -2.4, 2.4, 2.4][i], y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, charge: 0, rest: 0.6 + i * 0.4, think: 0, dx: 0, dz: 0 })); api.banner('ROUND ' + round); }
    const dash = p => { if (p.rest > 0 || p.y < 0) return; p.rest = 1.15; p.charge = 0.28; p.vx += Math.sin(p.yaw) * 7.5; p.vz += Math.cos(p.yaw) * 7.5; if (p.me) api.sfx('jump'); };
    g.press = b => { if (b === 'a' && !wait) dash(all[0]); };
    function brain(p, dt) {
      if ((p.think -= dt) > 0) return; p.think = rnd(0.1, 0.24); const live = all.filter(o => o !== p && o.y === 0), T = live.map(o => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) * (o.me ? Math.max(0.8, 2.1 - round * 0.16) : 1) })).sort((a, b) => a.d - b.d)[0]; let gx = 0, gz = 0;
      const risk = [[1, 0], [-1, 0], [0, 1], [0, -1]].reduce((s, [a, b]) => { if (!solid(p.x + a * 0.95 + p.vx * 0.25, p.z + b * 0.95 + p.vz * 0.25)) { gx -= a; gz -= b; return s + 1; } return s; }, 0), here = at(p.x, p.z);
      if (risk || here?.warn > 0) { let best = 1e9; for (let z = -HALF; z <= HALF; z++) for (let x = -HALF; x <= HALF; x++) if (solid(x, z) && !(at(x, z).warn > 0)) { const d = Math.hypot(x - p.x, z - p.z) + Math.hypot(x, z) * 0.7; if (d < best) { best = d; p.dx = x - p.x + gx * 2; p.dz = z - p.z + gz * 2; } } return; }
      if (T) { p.dx = T.o.x - p.x; p.dz = T.o.z - p.z; if (T.d < 1.9 && Math.random() < 0.06 + Math.min(0.6, round * 0.06)) { const l = Math.hypot(p.dx, p.dz) || 1; if (solid(p.x + p.dx / l * 1.9, p.z + p.dz / l * 1.9)) { p.yaw = Math.atan2(p.dx, p.dz); dash(p); } } } if (Math.random() < 0.12) { p.dx = rnd(-1, 1) - p.x * 0.4; p.dz = rnd(-1, 1) - p.z * 0.4; }
    }
    g.update = dt => {
      t += dt; const k = api.held;
      for (const p of all) {
        if (p.y < -12) continue; p.rest -= dt; p.charge -= dt; if (p.me) { p.dx = (k.right ? 1 : 0) - (k.left ? 1 : 0); p.dz = (k.up ? 1 : 0) - (k.down ? 1 : 0); } else if (p.y === 0) brain(p, dt);
        const l = Math.hypot(p.dx, p.dz), top = p.me ? 4.1 : 2.8 + Math.min(1.1, round * 0.12); if (l > 0.1 && p.y === 0) { p.vx += p.dx / l * 17 * dt; p.vz += p.dz / l * 17 * dt; const q = Math.atan2(p.dx, p.dz) - p.yaw; if (p.charge <= 0) p.yaw += clamp(Math.atan2(Math.sin(q), Math.cos(q)), -11 * dt, 11 * dt); } p.walk = l > 0.1;
        const v = Math.hypot(p.vx, p.vz), slow = v > top ? 13 : l > 0.1 ? 0 : 11; if (v) { const m = Math.max(0, v - slow * dt) / v; p.vx *= m; p.vz *= m; } p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.y < 0 || !solid(p.x, p.z)) { if (p.y === 0) { p.vy = 0; if (p.me) api.sfx('back'); } p.vy -= 20 * dt; p.y += p.vy * dt; if (p.y >= 0) p.y = -0.01; if (p.y < -12 && !p.out) { p.out = true; if (!p.me && !wait) { g.score += p.by === all[0] ? 300 : 100; api.sfx('boom'); } } }
      }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = all[i], b = all[j]; if (a.y < 0 || b.y < 0) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d > R * 2) continue; const nx = dx / d, nz = dz / d, o = (R * 2 - d) / 2; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v <= 0) continue; const pa = (a.charge > 0 && b.charge <= 0 ? 0.35 : 1) * (a.me ? 0.72 : 1), pb = b.charge > 0 && a.charge <= 0 ? 0.35 : 1, q = v * 1.05; a.vx -= nx * q * pa; a.vz -= nz * q * pa; b.vx += nx * q * pb; b.vz += nz * q * pb; if (v > 3) { a.by = b; b.by = a; api.sfx('hit'); } }
      if (!wait && (drop -= dt) <= 0) { drop = Math.max(0.45, 1.25 - round * 0.06); const edge = []; tiles.forEach((r, z) => r.forEach((q, x) => { if (q && q.fall === undefined && !q.warn && Math.hypot(x - HALF, z - HALF) > 1.5) edge.push([Math.hypot(x - HALF, z - HALF) + rnd(0, 2.2), q]); })); edge.sort((a, b) => b[0] - a[0]); if (edge[0]) edge[0][1].warn = 1.5; }
      for (const r of tiles) for (const q of r) if (q) { if (q.warn > 0 && (q.warn -= dt) <= 0) { q.fall = 0; api.sfx('brick'); } if (q.fall !== undefined) q.fall += dt; }
      if (wait) { if ((wait -= dt) <= 0) { if (won) round++; else if (--g.lives <= 0) { api.over(); return; } start(); } }
      else { const left = all.filter(p => p.y === 0); if (all[0].y < -3) { won = false; wait = 1.8; note = 'YOU FELL!'; api.sfx('over'); } else if (all[0].y === 0 && left.length === 1) { won = true; wins++; wait = 1.8; note = 'YOU WIN!'; g.score += 500 + round * 100; if (wins % 4 === 0) g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); } }
      g.hud = 'ROUND ' + round;
    };
    g.draw = ctx => {
      const look = [['#d0508a', '#ffd8a0', '#e8d08a', '#d8bc70'], ['#2a68d0', '#c8f0ff', '#7ad06a', '#68bc58'], ['#1a1040', '#8a5ad0', '#a0a8d8', '#8c94c8']][(round - 1) % 3]; heights(ctx, look[0], look[1], t); const S = new Scene(ctx, { x: all[0].y < 0 ? 0 : all[0].x * 0.15, y: 8.3, z: -9.2, pitch: 0.73 }, { fog: look[1], from: 40, to: 80 });
      S.key = 1e4; // the floor first, then whoever stands on it
      tiles.forEach((r, z) => r.forEach((q, x) => { if (!q || q.fall > 1.6) return; const y = q.fall === undefined ? 0 : -q.fall * q.fall * 7; S.block(x - HALF + (q.warn > 0 ? Math.sin(t * 50 + x) * 0.04 : 0), y - 0.6, z - HALF, 1, 0.6, 1, '#8a5a30', { top: q.warn > 0 && Math.floor(t * 8) % 2 ? '#ff5040' : (x + z) & 1 ? look[2] : look[3] }); })); S.key = null;
      for (const p of all) if (p.y > -12) { if (p.y === 0) { S.paint(p.x, 0.02, p.z, (c, k) => { c.strokeStyle = p.w.col; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 0.5 * k, 0.34 * k, 0, 0, 7); c.stroke(); }, -0.6); } const see = S.group; if (p.y < 0 && p.z > 0) S.group = (x, y, z, fn) => { S.key = 2e4; fn(); S.key = null; }; actor(S, p.w, p.x, p.y, p.z, p.yaw, t + p.x, p.walk ? 1 : 0); S.group = see; // fallen off the far side: behind the island
        if (p.me) S.paint(p.x, p.y + 1.6 + Math.sin(t * 6) * 0.06, p.z, (c, k) => { c.fillStyle = C.gold; c.beginPath(); c.moveTo(-0.18 * k, -0.2 * k); c.lineTo(0.18 * k, -0.2 * k); c.lineTo(0, 0.05 * k); c.fill(); }, 3); }
      S.flush(); all.forEach((p, i) => { box(ctx, 6 + i * 13, 21, 11, 7, '#000'); box(ctx, 7 + i * 13, 22, 9, 5, p.y < 0 ? '#444' : p.w.col); }); if (note) { box(ctx, 0, 84, W, 24, 'rgba(0,0,0,.7)'); text(ctx, note, W / 2, 88, won ? C.green : C.red, 'center', 16); }
    };
    start();
    return g;
  },
};
