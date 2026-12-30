/* PUMPKIN TANKS: drive your tank round the arena and blow up all the others. */
import { W, H, C, seeded, rnd, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const N = 13, U = 2, SKIES = [['#1a2a6a', '#e8a070', '#8a9a5a', '#7e8e50', '#8a6a9a'], ['#0a0a2a', '#4a5aa8', '#4a5a8a', '#42507c', '#7a8ac0'], ['#4a1a1a', '#f0b060', '#b8854a', '#ac7a42', '#c86a40']];
/** Arena n: 1 is a wall. Everywhere that is open can always be reached. */
export function makeArena(n) {
  const r = seeded(n * 271 + 3), m = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x && y && x < N - 1 && y < N - 1 ? 0 : 1)));
  const whole = () => { const q = [[6, 1]], s = new Set(['6,1']); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!m[y + b][x + a] && !s.has(k)) { s.add(k); q.push([x + a, y + b]); } } } return s.size === m.flat().filter(v => !v).length; };
  for (let i = 0; i < 16 + Math.min(10, n); i++) { const x = 1 + Math.floor(r() * 6), y = 2 + Math.floor(r() * (N - 4)), o = N - 1 - x; if (m[y][x] || (Math.abs(x - 6) < 2 && y < 4)) continue; m[y][x] = m[y][o] = 1; if (!whole()) m[y][x] = m[y][o] = 0; }
  const open = []; for (let y = 5; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (!m[y][x]) open.push([x, y]); open.sort(() => r() - 0.5); return { m, open };
}
function tank(S, o, body, head) {
  const s = Math.sin(o.a), c = Math.cos(o.a), z = o.big ? 1.5 : 1, at = (a, b) => [o.x + (a * c + b * s) * z, o.z + (-a * s + b * c) * z], put = (a, y, b, w, h, d, col, top) => { const [x, q] = at(a, b); S.block(x, y * z, q, w * z, h * z, d * z, col, { yaw: o.a, top }); };
  S.group(o.x, 0, o.z, () => { for (const e of [-0.52, 0.52]) put(e, 0, 0, 0.3, 0.38, 1.4, '#2a2a36', '#44444e'); put(0, 0.16, 0, 0.8, 0.36, 1.24, body, body); const T = Math.sin(o.gun ?? o.a), Q = Math.cos(o.gun ?? o.a), bx = o.x + T * 0.7 * z, bz = o.z + Q * 0.7 * z; const barrel = () => S.block(bx, 0.66 * z, bz, 0.17 * z, 0.17 * z, 0.8 * z, '#4a4a58', { yaw: o.gun ?? o.a }), away = (S.cam.x - o.x) * T + (S.cam.z - o.z) * Q < 0; if (away) barrel(); const depth = S.see(o.x, 0.8, o.z)[2]; S.ball(o.x, 0.82 * z, o.z, 0.42 * z, o.flash > 0 ? '#ffffff' : head, 1); S.paint(o.x, 0.82 * z, o.z, (x, k) => { const q = 0.42 * z * k; x.fillStyle = '#2f8a3c'; x.fillRect(-q * 0.14, -q * 1.3, q * 0.28, q * 0.36); if (!away) { x.fillStyle = '#3a1008'; for (const e of [-1, 1]) { x.beginPath(); x.moveTo(e * q * 0.6, -q * 0.05); x.lineTo(e * q * 0.15, -q * 0.05); x.lineTo(e * q * 0.45, -q * 0.45); x.fill(); } x.fillRect(-q * 0.5, q * 0.25, q, q * 0.2); } }, 1.1); if (!away) { S.items.at(-1).depth = depth - 2; const n = S.items.length; barrel(); for (let i = n; i < S.items.length; i++) S.items[i].depth = depth - 3; } });
}

export default {
  id: 'pumpkinTanks', title: 'Pumpkin Tanks', era: 'saturn',
  blurb: 'Drive a pumpkin tank round a walled arena and be the last one rolling.',
  help: 'Left and right to turn, up and down to drive, A to fire. Your gun turns to a tank in front of you by itself. Hide behind walls. Blow them all up to win.',
  art(ctx, t) { const L = SKIES[0], S = new Scene(ctx, { x: 0, y: 2.6, z: -5.6, pitch: 0.24 }, { fog: L[1], from: 16, to: 40 }); S.floor(...L.slice(0, 4), 2); for (const x of [-4, -2, 6]) S.block(x, 0, 6, 2, 1.3, 2, L[4], { top: '#b094c0' }); tank(S, { x: -1.3, z: 0, a: 2.4 + Math.sin(t) * 0.2 }, '#3a8a4a', '#f07820', t); tank(S, { x: 2.2, z: 3.4, a: 3.7 }, '#c03a3a', '#8a4ad0'); const q = (t * 9) % 14; if (q < 9) S.ball(-0.8 + q * 0.6, 0.8, -0.8 - q * 0.6, 0.14, '#ffe070'); S.flush(); },
  create(api) {
    let n = 1, A, me, foes, shells = [], bits = [], hearts, map, mapFor = 0, t = 0, cam = 0, reload = 0, safe = 0; const g = { score: 0, lives: 5, hud: '' }, wall = (x, z) => A.m[Math.floor(z / U)]?.[Math.floor(x / U)] !== 0, cell = o => [Math.floor(o.x / U), Math.floor(o.z / U)];
    function load() {
      A = makeArena(n); me = { x: 13, z: 3, a: 0, gun: 0 }; cam = 0; safe = 2; shells = []; map = null; const spots = A.open.filter(([x, y]) => Math.hypot(x - 6, y - 1) > 5), many = Math.min(7, 2 + Math.floor(n * 0.6)); foes = Array.from({ length: many }, (_, i) => { const [x, y] = spots[i], big = n % 4 === 0 && i === 0, hard = i % 3 === 1 && n > 1; return { x: x * U + 1, z: y * U + 1, a: Math.PI, big, hard, hp: big ? 6 : hard ? 2 : 1, wait: rnd(1.5, 3), flash: 0 }; }); hearts = [{ x: spots.at(-1)[0] * U + 1, z: spots.at(-1)[1] * U + 1 }]; api.banner('ARENA ' + n);
    }
    const slide = (o, dx, dz, r) => { let hit = false; for (const [k, d] of [['x', dx], ['z', dz]]) { const q = { x: o.x, z: o.z }; q[k] += d; if ([[r, r], [r, -r], [-r, r], [-r, -r]].some(([a, b]) => wall(q.x + a, q.z + b))) hit = true; else o[k] = q[k]; } return hit; };
    const sight = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z); for (let i = 0.3; i < d; i += 0.3) if (wall(a.x + (b.x - a.x) * i / d, a.z + (b.z - a.z) * i / d)) return false; return true; }, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const burst = (x, z, k, col) => { for (let i = 0; i < k; i++) bits.push({ x, y: 0.7, z, vx: rnd(-4, 4), vy: rnd(1, 6), vz: rnd(-4, 4), life: rnd(0.3, 0.8), col }); }, shoot = (o, mine) => { const s = Math.sin(o.gun ?? o.a), c = Math.cos(o.gun ?? o.a), d = o.big ? 1.6 : 1.1; shells.push({ x: o.x + s * d, z: o.z + c * d, vx: s, vz: c, v: mine ? 16 : 6.2 + Math.min(4.5, n * 0.4), mine, life: 2.4 }); };
    g.press = b => { if (b !== 'a' || reload > 0) return; reload = 0.48; shoot(me, true); api.sfx('shoot'); };
    g.update = dt => {
      t += dt; reload -= dt; safe -= dt; const k = api.held; if (k.a && reload <= 0) g.press('a'); me.turn = clamp((me.turn || 0) + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 11 * dt, -2.1, 2.1); if (k.left === k.right) me.turn = 0; me.a += me.turn * dt; const go = ((k.up ? 1 : 0) - (k.down ? 0.7 : 0)) * 4.6; me.v = (me.v || 0) + clamp(go - (me.v || 0), -14 * dt, 14 * dt); if (slide(me, Math.sin(me.a) * me.v * dt, Math.cos(me.a) * me.v * dt, 0.62)) me.v *= 0.9; cam += turn(cam, me.a) * Math.min(1, 7 * dt);
      const T = foes.map(f => [f, turn(me.a, Math.atan2(f.x - me.x, f.z - me.z)), Math.hypot(f.x - me.x, f.z - me.z)]).filter(q => Math.abs(q[1]) < 0.42 && q[2] < 17 && sight(me, q[0])).sort((a, b) => a[2] - b[2])[0]; me.gun += turn(me.gun, T ? me.a + T[1] : me.a) * Math.min(1, 9 * dt); me.lock = T?.[0];
      if ((mapFor -= dt) <= 0 || !map) { mapFor = 0.4; map = A.m.map(r => r.map(() => 99)); const [x, y] = cell(me), q = [[x, y]]; map[y][x] = 0; while (q.length) { const [a, b] = q.shift(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!A.m[b + j][a + i] && map[b + j][a + i] === 99) { map[b + j][a + i] = map[b][a] + 1; q.push([a + i, b + j]); } } }
      const hunters = [...foes].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, n < 6 ? 2 : 3); // the others wait their turn
      for (const f of foes) {
        f.flash -= dt; f.wait -= dt; const d = Math.hypot(me.x - f.x, me.z - f.z), see = d < 13 && hunters.includes(f) && sight(f, me); let want, v = f.big ? 1.5 : 1.8 + Math.min(1.2, n * 0.1);
        f.seen = see ? (f.seen || 0) + dt : 0; if (see) { want = Math.atan2(me.x - f.x, me.z - f.z); if (d < 5.5) v = 0; if (Math.abs(turn(f.a, want)) < 0.09 && f.wait <= 0 && f.seen > 0.6) { f.wait = Math.max(1.1, (f.hard ? 2.3 : 3.1) - n * 0.09); shoot(f); if (f.big) for (const e of [-0.25, 0.25]) shoot({ ...f, a: f.a + e }); api.sfx('brick'); } }
        else { const [x, y] = cell(f), w = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [a, b, map[y + b]?.[x + a] ?? 99]).sort((a, b) => a[2] - b[2])[0], tx = (x + w[0]) * U + 1, tz = (y + w[1]) * U + 1; want = Math.atan2(tx - f.x, tz - f.z); if (!hunters.includes(f)) v = 0; }
        const q = turn(f.a, want), spin = (f.big ? 1.3 : 2) * dt; f.a += clamp(q, -spin, spin); if (Math.abs(q) < 0.5) slide(f, Math.sin(f.a) * v * dt, Math.cos(f.a) * v * dt, 0.6); for (const o of [...foes, me]) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, l = Math.hypot(a, b) || 1, m = (f.big ? 2 : 1.5) - l; if (m > 0) { slide(f, a / l * m, b / l * m, 0.6); if (o === me) slide(me, -a / l * m * 0.3, -b / l * m * 0.3, 0.6); } }
      }
      shells = shells.filter(s => {
        for (let i = 0; i < 2; i++) { s.x += s.vx * s.v * dt / 2; s.z += s.vz * s.v * dt / 2; if (wall(s.x, s.z)) { burst(s.x - s.vx * 0.3, s.z - s.vz * 0.3, 4, '#ffd070'); return false; } if (s.mine) { const f = foes.find(f => Math.hypot(f.x - s.x, f.z - s.z) < (f.big ? 1.25 : 0.85)); if (f) { f.hp--; f.flash = 0.1; f.wait = Math.max(f.wait, 0.4); burst(s.x, s.z, 6, '#ff8c32'); if (f.hp <= 0) { foes.splice(foes.indexOf(f), 1); g.score += f.big ? 1500 : f.hard ? 400 : 200; burst(f.x, f.z, 24, '#ff8c32'); if (hearts.length < 2 && Math.random() < 0.3) hearts.push({ x: f.x, z: f.z }); api.sfx('boom'); } else api.sfx('brick'); return false; } } else if (Math.hypot(me.x - s.x, me.z - s.z) < 0.75) { if (safe <= 0) { safe = 1.2; api.sfx('hit'); burst(me.x, me.z, 10, C.red); if (--g.lives <= 0) api.over(); } return false; } } return (s.life -= dt) > 0; });
      hearts = hearts.filter(h => { if (g.lives > 5 || Math.hypot(h.x - me.x, h.z - me.z) > 1) return true; g.lives++; g.score += 50; api.sfx('rune'); return false; }); bits.forEach(b => { b.x += b.vx * dt; b.y = Math.abs(b.y + b.vy * dt); b.z += b.vz * dt; b.vy -= 14 * dt; b.life -= dt; }); bits = bits.filter(b => b.life > 0);
      if (!foes.length && g.lives > 0) { g.score += 500 * n; n++; g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); load(); return; } g.hud = `ARENA ${n} LEFT ${foes.length}`;
    };
    g.draw = ctx => {
      const L = SKIES[(n - 1) % 3], c = { x: me.x - Math.sin(cam) * 5.4, y: 3.5, z: me.z - Math.cos(cam) * 5.4, yaw: cam, pitch: 0.33 }, S = new Scene(ctx, c, { fog: L[1], from: 14, to: 32 }); S.floor(...L.slice(0, 4), 2);
      A.m.forEach((r, y) => r.forEach((v, x) => { if (!v) return; const X = x * U + 1, Z = y * U + 1, d = S.see(X, 0.6, Z)[2]; if (d < 1.2 || d > 32) return; S.group(X, 0, Z, () => S.block(X, 0, Z, U, 1.25, U, L[4], { top: (x + y) % 2 ? '#b8a8d0' : '#aa9ac4' })); }));
      for (const h of hearts) S.paint(h.x, 0.7 + Math.sin(t * 4) * 0.1, h.z, (x, k) => text(x, '♥', 0, -0.5 * k, C.red, 'center', Math.max(6, Math.round(0.9 * k)))); for (const f of foes) { S.shadow(f.x, 0, f.z, f.big ? 1.3 : 0.9); tank(S, f, f.big ? '#2a2a3a' : f.hard ? '#c03a3a' : '#4a6ac8', f.big ? '#e03a3a' : f.hard ? '#8a4ad0' : '#c8d0e8'); if (f === me.lock) S.paint(f.x, 0.8, f.z, (x, k) => { x.strokeStyle = C.red; x.lineWidth = 1; x.strokeRect(-0.9 * k, -0.9 * k, 1.8 * k, 1.8 * k); }, 3); }
      S.shadow(me.x, 0, me.z, 0.9); if (!(safe > 0 && Math.floor(t * 10) % 2)) tank(S, me, '#3a8a4a', '#f07820'); for (const s of shells) S.ball(s.x, 0.75, s.z, 0.17, s.mine ? '#ffe070' : '#ff5a4a'); for (const b of bits) S.ball(b.x, b.y, b.z, 0.12, b.col); S.flush();
      const q = 3, ox = W - N * q - 5, oy = 21; box(ctx, ox - 2, oy - 2, N * q + 4, N * q + 4, 'rgba(0,0,0,.6)'); A.m.forEach((r, y) => r.forEach((v, x) => { if (v) box(ctx, ox + x * q, oy + (N - 1 - y) * q, q, q, '#6a6f9c'); })); const dot = (o, col) => box(ctx, ox + o.x / U * q - 1, oy + (N - o.z / U) * q - 1, 3, 3, col); for (const h of hearts) dot(h, C.pink); for (const f of foes) dot(f, C.red); dot(me, C.green); box(ctx, 6, H - 10, 40, 5, '#000'); box(ctx, 7, H - 9, 38 * clamp(1 - reload / 0.48, 0, 1), 3, C.gold);
    };
    load();
    return g;
  },
};
