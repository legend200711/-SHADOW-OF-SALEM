/* STORM RIDERS: four water bikes, big waves, and buoys to weave between. */
import { W, H, C, seeded, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const LONG = 640, WIDE = 9, G = 13;
const SEAS = [['#1a6ac8', '#c8f0ff', '#1a8ac0', '#2aa0d0', '#e8d090'], ['#4a1a5a', '#ffa070', '#8a4a9a', '#a05aa8', '#c08a6a'], ['#0a1020', '#4a5a7a', '#1a3a5a', '#24486a', '#5a6a6a'], ['#0a4a3a', '#d0f0a0', '#1a9a7a', '#2cb08a', '#f0e0a0']];
const RIDERS = [{ name: 'CHRIS', col: '#e03a3a', look: {} }, { name: 'SISTER', col: '#f0249a', look: { hair: '#f0c030', shirt: '#f0249a', legs: '#c01e7a', long: true } }, { name: 'SHADOW', col: '#39c014', cat: true }, { name: 'WITCH', col: '#a855f7', look: { hair: '#3a1a6a', shirt: '#8a3ad0', legs: '#3a1a6a', long: true } }];
/** Buoys and ramps for race n, along a river that bends. */
export function makeSea(n) {
  const r = seeded(n * 467 + 13), a = [r() * 6, r() * 6], bend = 5 + Math.min(9, n * 1.4), mid = z => (Math.sin(z / 61 + a[0]) - Math.sin(a[0])) * bend + (Math.sin(z / 27 + a[1]) - Math.sin(a[1])) * bend * 0.32, buoys = [], ramps = [];
  for (let z = 50, i = 0; z < LONG - 25; z += 27 + r() * 8 - Math.min(5, n * 0.6), i++) { const side = i % 2 ? 1 : -1; if (i % 4 === 3) ramps.push({ z: z + 13, x: mid(z + 13) }); buoys.push({ z, side, x: mid(z) - side * (0.4 + r() * 2) + side * Math.min(2.4, n * 0.4) }); }
  return { mid, buoys, ramps, high: 0.28 + Math.min(0.5, n * 0.07) };
}
const swell = (x, z, t, high) => high * (Math.sin(z * 0.42 + t * 1.5) + 0.6 * Math.sin(x * 0.5 - t * 1.1 + z * 0.17));
function bike(S, w, x, y, z, yaw, t, lean = 0, nose = 0) {
  S.group(x, y, z, () => { const s = Math.sin(yaw), c = Math.cos(yaw), put = (b, yy, ww, h, d, col, top) => S.block(x + b * s, y + yy, z + b * c, ww, h, d, col, { yaw, top }); put(-0.1, 0, 0.62, 0.3, 1.5, w.col, '#fff'); put(0.75, 0.1 + nose, 0.4, 0.26, 0.5, w.col, w.col); put(0.45, 0.3, 0.3, 0.42, 0.3, '#2a2a36'); });
  const px = x - Math.sin(yaw) * 0.25 + Math.cos(yaw) * lean * 0.18, pz = z - Math.cos(yaw) * 0.25 - Math.sin(yaw) * lean * 0.18; S.group(x, y, z - 0.1, () => { if (w.cat) S.cat(px, y + 0.28, pz, yaw, t, 0); else S.person(px, y + 0.12, pz, yaw, t, w.look, 0); });
}
function water(S, L, sea, t) {
  const Q = 2.4, x0 = Math.floor(S.cam.x / Q), z0 = Math.floor(S.cam.z / Q), hs = new Map(), h = (i, j) => { const k = i * 1000 + j; let v = hs.get(k); if (v === undefined) hs.set(k, v = swell(i * Q, j * Q, t, sea.high)); return v; };
  S.key = 1e5; for (let j = z0 - 1; j < z0 + 17; j++) { const half = 3 + Math.ceil((j - z0) * 0.72); for (let i = x0 - half; i <= x0 + half; i++) { const a = h(i, j), b = h(i, j + 1); S.face([[i * Q, a, j * Q], [(i + 1) * Q, h(i + 1, j), j * Q], [(i + 1) * Q, h(i + 1, j + 1), (j + 1) * Q], [i * Q, b, (j + 1) * Q]], (i + j) & 1 ? L[2] : L[3], 1 + (b - a) * 0.5); } } S.key = null;
}
const buoy = (S, b, y, t) => { const red = b.side > 0, col = red ? '#e8302a' : '#ffd020'; S.ball(b.x, y + 0.35, b.z, 0.55, col); S.block(b.x, y + 0.8, b.z, 0.14, 0.7, 0.14, '#fff'); S.paint(b.x, y + 2.2 + Math.sin(t * 5) * 0.12, b.z, (c, k) => { c.fillStyle = b.done === true ? C.green : b.done === false ? '#555' : col; c.strokeStyle = '#000'; c.lineWidth = Math.max(1, 0.06 * k); c.beginPath(); for (const [u, v] of [[0.7, 0], [0, -0.55], [0, -0.2], [-0.6, -0.2], [-0.6, 0.2], [0, 0.2], [0, 0.55]]) c.lineTo(u * b.side * k, v * k); c.closePath(); c.fill(); c.stroke(); }, 0.4); };

export default {
  id: 'stormRiders', title: 'Storm Riders', era: 'saturn',
  blurb: 'Race a water bike over the waves against a sister, a cat and a witch.',
  help: 'Hold A to go, left and right to steer. Pass each buoy on the side its arrow points: every one makes you faster. In the air, press an arrow to spin for points. Finish first or second to move on.',
  art(ctx, t) { const L = SEAS[0], sea = { high: 0.34 }, z = t * 6, S = new Scene(ctx, { x: 0, y: 2.6, z, pitch: 0.14 }, { fog: L[1], from: 16, to: 40 }); back(ctx, S, L); water(S, L, sea, t); const p = (w, x, d, yaw) => bike(S, w, x, swell(x, z + d, t, 0.34) + 0.05, z + d, yaw, t); p(RIDERS[0], -0.9, 5.4, 0.35 + Math.sin(t) * 0.2); p(RIDERS[2], 2, 8, -0.3); p(RIDERS[3], -3.2, 11, 0.2); const q = Math.ceil(z / 24) * 24 + 4; buoy(S, { x: 1.4, z: q, side: 1 }, swell(1.4, q, t, 0.34), t); S.flush(); },
  create(api) {
    let n = 1, sea, all, me, t = 0, start = 0, spray = [], cam, word = null, ended = 0, place = 4; const g = { score: 0, lives: 3, hud: '' }, sfxAt = [3, 2, 1];
    function load() { sea = makeSea(n); all = [0, 1, 2, 3].map(i => ({ w: RIDERS[i], i, x: [1.2, -1.4, -4, 3.8][i], z: [3, 5, 4, 5.5][i], yaw: 0, v: 0, y: 0, vy: 0, power: 0, bi: 0, skill: [0, 0.95, 0.99, 0.9][i], spin: 0 })); me = all[0]; cam = { x: 1.2, y: 2.6, z: -3, yaw: 0 }; start = 3; ended = 0; word = null; api.banner('RACE ' + n); }
    const say = (s, c = C.white) => { word = { s, c, life: 0.9 }; };
    g.press = b => { if (!ended && me.air > 0.12 && me.spin <= 0 && b !== 'a') { me.spin = 0.5; me.way = b === 'left' ? -1 : 1; me.tricks = (me.tricks || 0) + 1; api.sfx('jump'); } };
    function ride(p, dt, gas, steer) {
      const top = p.i ? (11.3 + Math.min(4.2, n * 0.45) + p.power * 0.7) * p.skill : 12 + p.power * 1.1; p.lean = (p.lean || 0) + (steer - (p.lean || 0)) * Math.min(1, 7 * dt); if (!p.air) { p.v += clamp(gas * top - p.v, -7 * dt, (p.v < 6 ? 11 : 5) * dt); p.yaw = clamp(p.yaw + p.lean * 1.75 * dt, -1.15, 1.15); if (!steer && !p.i) p.yaw += (Math.atan(sea.mid(p.z + 1) - sea.mid(p.z)) - p.yaw) * 0.9 * dt; }
      p.slip = (p.slip ?? p.yaw) + (p.yaw - (p.slip ?? p.yaw)) * Math.min(1, 4.2 * dt); p.x += Math.sin(p.slip) * p.v * dt; p.z += Math.cos(p.slip) * p.v * dt; const m = sea.mid(p.z); if (Math.abs(p.x - m) > WIDE - 0.8) { p.x = m + Math.sign(p.x - m) * (WIDE - 0.8); if (p.v > 7) p.v -= 16 * dt; }
      const h = swell(p.x, p.z, t, sea.high), up = (h - (p.h ?? h)) / dt; p.h = h; p.vy -= G * dt; p.y += p.vy * dt; if (p.y <= h) { if (p.air > 0.3 && !p.i) { api.sfx('brick'); splash(p, 10); if (p.spin > 0.12) { p.v *= 0.55; say('WIPE OUT!', C.red); api.sfx('hit'); } else if (p.tricks) { const s = 100 * p.tricks * p.tricks; g.score += s; say('TRICK ' + s, C.green); api.sfx('rune'); } } p.y = h; p.vy = p.v > 9 ? clamp(up, -3, 5) : 0; p.air = 0; p.tricks = 0; p.spin = 0; } else if (p.y > h + 0.12) p.air = (p.air || 0) + dt; p.spin -= dt;
      for (const r of sea.ramps) if (Math.abs(p.z - r.z) < 0.9 && Math.abs(p.x - r.x) < 1.7 && p.y < h + 1 && p.v > 5) { p.vy = 6.6; p.y = Math.max(p.y, h + 0.9); p.air = Math.max(p.air || 0, 0.05); if (!p.i) api.sfx('jump'); }
      const b = sea.buoys[p.bi]; if (b && p.z > b.z) { p.bi++; const ok = (p.x - b.x) * b.side > 0; p.power = ok ? Math.min(5, p.power + 1) : 0; if (!p.i) { b.done = ok; if (ok) { g.score += 50 + p.power * 10; api.note(440 + p.power * 80, 0.1); if (p.power === 5) say('MAX POWER!', C.gold); } else { say('WRONG SIDE!', C.red); api.sfx('back'); } } }
    }
    function splash(p, k) { for (let i = 0; i < k; i++) spray.push({ x: p.x + Math.random() - 0.5, y: p.y + 0.1, z: p.z - 0.6, vx: Math.random() * 4 - 2, vy: 1 + Math.random() * 3, vz: p.v * 0.5, life: 0.5 }); }
    g.update = dt => {
      t += dt; if (word) word.life -= dt; const k = api.held; if (start > 0) { if (sfxAt.includes(Math.ceil(start)) && Math.ceil(start) !== Math.ceil(start - dt)) api.sfx(start > 1.02 ? 'move' : 'select'); start -= dt; for (const p of all) p.y = p.h = swell(p.x, p.z, t, sea.high); g.hud = 'GET READY'; follow(dt); return; }
      for (const p of all) {
        if (!p.i && !ended) ride(p, dt, k.a ? 1 : k.down ? 0 : 0.35, (k.right ? 1 : 0) - (k.left ? 1 : 0)); else { const b = sea.buoys[p.bi], see = b && b.z - p.z < 24, tz = see ? b.z + 1 : p.z + 9, tx = see ? b.x + b.side * (1.5 + p.i * 0.5) : sea.mid(tz) + (p.i - 1.5) * 1.6, want = Math.atan2(tx - p.x, Math.max(2, tz - p.z)); if (p.bi !== p.slipAt) { p.slipAt = p.bi; if (p.i && Math.random() < 0.13) p.power = 0; } ride(p, dt, p.i ? 1 : 0.6, clamp((want - p.yaw) * 4, -1, 1)); if (p.i) p.v = Math.min(p.v, 40) * (p.z - me.z > 26 ? 1 - 0.16 * dt : 1); } if (p.v > 8 && !p.air && Math.random() < 0.6) splash(p, 1); if (p.z > LONG && !p.done) { p.done = all.filter(q => q.done).length + 1; }
      }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.2 && Math.abs(a.y - b.y) < 1) { const m = (1.2 - d) / 2; a.x -= dx / d * m; b.x += dx / d * m; a.z -= dz / d * m * 0.4; b.z += dz / d * m * 0.4; } }
      for (const b of sea.buoys) if (Math.hypot(b.x - me.x, b.z - me.z) < 0.9 && me.y < swell(b.x, b.z, t, sea.high) + 0.9) { me.x += (me.x >= b.x ? 1 : -1) * 5 * dt; me.v *= 1 - 1.6 * dt; }
      spray.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 9 * dt; s.life -= dt; }); spray = spray.filter(s => s.life > 0); place = me.done || 1 + all.filter(p => p !== me && (p.done || p.z > me.z)).length;
      if (me.done && !ended) { ended = 2.6; place = me.done; g.score += [1500, 800, 300, 100][place - 1] + n * 100; api.sfx(place < 3 ? 'wave' : 'over'); if (place > 2) g.lives--; } if (ended && (ended -= dt) <= 0) { if (g.lives <= 0) { api.over(); return; } if (place < 3) n++; load(); return; }
      follow(dt); g.hud = `RACE ${n} ${['1ST', '2ND', '3RD', '4TH'][place - 1]}`;
    };
    function follow(dt) { const e = Math.min(1, 6 * dt), a = me.slip ?? 0; cam.yaw += (a * 0.8 - cam.yaw) * Math.min(1, 4 * dt); cam.x += (me.x - Math.sin(cam.yaw) * 5.6 - cam.x) * Math.min(1, 9 * dt); cam.y += (Math.max(me.y, -0.2) + 2.7 - cam.y) * e; cam.z = me.z - Math.cos(cam.yaw) * 5.6; }
    g.draw = ctx => {
      const L = SEAS[(n - 1) % 4], S = new Scene(ctx, { ...cam, pitch: 0.16 }, { fog: L[1], from: 16, to: 42 }); back(ctx, S, L); water(S, L, sea, t);
      for (let j = Math.floor(cam.z / 5); j < cam.z / 5 + 9; j++) for (const s of [-1, 1]) { const z = j * 5, x = sea.mid(z) + s * (WIDE + 3.6); S.block(x, -0.6, z, 7, 1.4, 5.4, L[4], { top: L[4] }); if ((j * 7 + s) % 3 === 0) { S.block(x, 0.8, z, 0.3, 2.4, 0.3, '#7a5030'); for (const [a, b] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) S.block(x + a, 3, z + b, a ? 1.5 : 0.5, 0.2, b ? 1.5 : 0.5, '#2f9a48'); } else if ((j * 5 + s) % 4 === 0) S.ball(x - s * 2, 1, z, 0.8, '#8a8a94'); }
      for (const r of sea.ramps) if (r.z > cam.z && r.z < cam.z + 42) { const y = swell(r.x, r.z, t, sea.high) - 0.1; S.group(r.x, y, r.z, () => { S.block(r.x, y - 0.3, r.z + 0.6, 3.4, 1.2, 0.3, '#a06a30'); S.face([[r.x - 1.7, y - 0.1, r.z - 1.6], [r.x + 1.7, y - 0.1, r.z - 1.6], [r.x + 1.7, y + 0.95, r.z + 0.7], [r.x - 1.7, y + 0.95, r.z + 0.7]], '#e8a040', 1.05); S.face([[r.x - 0.5, y - 0.05, r.z - 1.4], [r.x + 0.5, y - 0.05, r.z - 1.4], [r.x, y + 0.9, r.z + 0.5]], '#fff', 1, 0); }); }
      for (const b of sea.buoys) if (b.z > cam.z && b.z < cam.z + 42) buoy(S, b, swell(b.x, b.z, t, sea.high), t); if (LONG < cam.z + 44) { const x = sea.mid(LONG); for (const s of [-1, 1]) S.block(x + s * 6, 0, LONG, 0.5, 4.6, 0.5, '#f0f0ff'); for (let i = 0; i < 12; i++) S.block(x - 5.5 + i, 4.2, LONG, 1, 0.8, 0.3, i % 2 ? '#fff' : '#14101e'); }
      for (const p of all) if (p.z > cam.z) bike(S, p.w, p.x, p.y + 0.05, p.z, p.yaw + (p.spin > 0 ? (1 - p.spin / 0.5) * Math.PI * 2 * (p.way || 1) : 0), t, p.lean, p.air ? 0.15 : 0); for (const s of spray) S.ball(s.x, s.y, s.z, 0.08 + s.life * 0.12, '#ffffff'); S.flush();
      box(ctx, 6, 176, 62, 12, 'rgba(0,0,0,.6)'); for (let i = 0; i < 5; i++) box(ctx, 9 + i * 12, 186 - 3 - i * 1.4, 9, 3 + i * 1.4, i < me.power ? C.gold : '#555'); box(ctx, 80, 184, 168, 3, '#000'); for (const p of [...all].reverse()) box(ctx, 80 + clamp(p.z / LONG, 0, 1) * 165, p.i ? 182 : 180, p.i ? 4 : 5, p.i ? 7 : 10, p.w.col);
      if (start > 0) text(ctx, String(Math.ceil(start)), W / 2, 50, C.gold, 'center', 24); if (word?.life > 0) text(ctx, word.s, W / 2, 40, word.c, 'center'); if (ended) { box(ctx, 0, 84, W, 26, 'rgba(0,0,0,.65)'); text(ctx, ['1ST PLACE!', '2ND PLACE!', '3RD PLACE', '4TH PLACE'][place - 1], W / 2, 89, place < 3 ? C.green : C.red, 'center', 16); }
    };
    load();
    return g;
  },
};
function back(ctx, S, L) { const h = clamp(S.horizon, 20, H); for (let i = 0; i < 12; i++) { const k = i / 11; ctx.globalAlpha = 1; box(ctx, 0, h * i / 12, W, h / 12 + 1, L[0]); ctx.globalAlpha = k; box(ctx, 0, h * i / 12, W, h / 12 + 1, L[1]); } ctx.globalAlpha = 1; box(ctx, 0, h, W, H - h, L[1]); }
