/* SALEM KART: three laps, four karts, and a flat track turned into a road by drawing it in perspective. */
import { W, H, TOP, C, seeded, clamp, edged, box, sky, text } from './kit.js';
import { CHRIS, SISTER, CAT, PUMPKIN } from './sprites.js';

const N = 512, HZ = 74, LIFT = 24, F = 170, BACK = 46, ROAD = 30, LAPS = 3;
const KART = ['..........', '..........', '..........', '..........', '.k......k.', '.krrrrrrk.', 'krrrrrrrrk', 'kkrwrrwrkk', 'kk.rrrr.kk', 'kk......kk'];
const LANDS = [['#1c5a30', '#22683a', '#55556a', '#1b1450', '#a04a8a'], ['#8a5a28', '#966432', '#4a4456', '#300c18', '#e07030'], ['#c4d4f0', '#d4e0f8', '#5a6488', '#06142e', '#5078d0']];
const RIVALS = [{ art: SISTER, name: 'SISTER' }, { art: CAT, name: 'CAT' }, { art: PUMPKIN, name: 'PUMPKIN' }];

/** A closed track round the middle of the map, as 240 points. */
export function makeTrack(n) {
  const r = seeded(n * 271 + 3), a = [r() * 6.28, r() * 6.28], pts = [];
  for (let i = 0; i < 240; i++) {
    const b = i / 240 * 6.2832, d = 168 + Math.sin(b * 2 + a[0]) * 26 + Math.sin(b * 3 + a[1]) * (22 + Math.min(10, n * 2));
    pts.push([N / 2 + Math.cos(b) * d, N / 2 + Math.sin(b) * d]);
  }
  return pts;
}
function paintMap(pts, land) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true }), [g1, g2, road] = LANDS[land];
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { x.fillStyle = (i + j) % 2 ? g1 : g2; x.fillRect(i * 16, j * 16, 16, 16); }
  const line = (w, color, dash = []) => { x.lineWidth = w; x.strokeStyle = color; x.setLineDash(dash); x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.closePath(); x.stroke(); };
  line(ROAD * 2 + 8, '#f0f0ff'); line(ROAD * 2 + 8, '#e03a3a', [12, 12]); line(ROAD * 2, road); line(2, '#f0b429', [10, 14]);
  const [a, b] = [pts[0], pts[2]]; x.save(); x.translate(...a); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) { x.fillStyle = (i + k) % 2 ? '#fff' : '#111'; x.fillRect(k * 5, -ROAD + i * 5, 5, 5); }
  x.restore();
  return new Uint32Array(x.getImageData(0, 0, N, N).data.buffer);
}
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export default {
  id: 'salemKart', title: 'Salem Kart', era: 'snes',
  blurb: 'Chris races a sister, a cat and a pumpkin for the Salem cup.',
  help: 'Hold A or up to drive, down to brake, left and right to steer. Three laps. Finish in the first three to go to the next track.',
  art(ctx, t) {
    sky(ctx, '#1b1450', '#a04a8a', 0, 92); for (let y = 92; y < H; y += 2) { const p = (y - 90) / 100, on = Math.floor(9 / p + t * 6) % 2; box(ctx, 0, y, W, 2, on ? '#1c5a30' : '#22683a'); box(ctx, 128 - 130 * p, y, 260 * p, 2, on ? '#fff' : '#e03a3a'); box(ctx, 128 - 116 * p, y, 232 * p, 2, '#55556a'); }
    for (const [art, x, y, s] of [[SISTER, 66, 92, 3], [CHRIS, 104, 116, 5]]) { edged(ctx, KART, x - s, y + s * 2, { scale: s }); edged(ctx, art.slice(0, 7), x, y, { scale: s }); }
  },
  create(api) {
    let cup = 1, pts, map, karts, count, t = 0, img, view, ended = 0, dust = 0, place = 4;
    const g = { score: 0, lives: 3, hud: '' };
    const nearest = (k, wide) => { let best = 1e9, at = k.i; for (let j = -wide; j <= wide; j++) { const i = (k.i + j + 240) % 240, d = Math.hypot(pts[i][0] - k.x, pts[i][1] - k.y); if (d < best) { best = d; at = i; } } return [at, best]; };
    function load() {
      pts = makeTrack(cup); map = paintMap(pts, (cup - 1) % LANDS.length); count = 3; ended = 0;
      const a = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
      karts = [null, ...RIVALS].map((r, i) => { const s = (i % 2 ? 1 : -1) * 13, b = 8 + i * 11; return { ...r, me: !i, x: pts[0][0] - Math.cos(a) * b - Math.sin(a) * s, y: pts[0][1] - Math.sin(a) * b + Math.cos(a) * s, a, v: 0, i: 236, lap: 0, lane: s, top: 100 + Math.min(48, cup * 7) - i * 5, wob: i * 2 }; });
      api.banner('TRACK ' + cup, 1);
    }
    /** Laps count only when driving round the right way. */
    function advance(k) { const [at, off] = nearest(k, 14), step = wrapA((at - k.i) / 240 * 6.2832) / 6.2832 * 240; k.along = (k.along ?? -4) + step; k.i = at; k.lap = Math.floor(k.along / 240) + 1; return off; }

    g.update = dt => {
      t += dt; const h = api.held;
      if (count > -1) { const was = Math.ceil(count); count -= dt; if (count > 0 && Math.ceil(count) !== was) api.sfx('move'); if (was === 1 && count <= 0) api.sfx('wave'); }
      if (ended > 0) { ended -= dt; if (ended <= 0) { if (place < 4) { cup++; if (g.lives < 6 && place === 1) g.lives++; } else if (--g.lives <= 0) { api.over(); return; } load(); return; } }
      if (count > 0) return;
      for (const k of karts) {
        const off = advance(k), rough = off > ROAD;
        k.hit = (k.hit || 0) - dt;
        if (k.me && !ended) {
          const top = rough ? 52 : 134 + Math.min(20, cup * 2);
          if (h.a || h.up) k.v += (k.v < top ? 78 : -150) * dt; else k.v -= 62 * dt;
          if (h.down) k.v -= 170 * dt;
          k.v = Math.max(0, k.v); dust = rough && k.v > 20 ? 1 : 0;
          const turn = (h.right ? 1 : 0) - (h.left ? 1 : 0);
          k.a += turn * 1.75 * Math.min(1, k.v / 60) * dt; k.v -= Math.abs(turn) * k.v * 0.09 * dt;
          if (off > ROAD + 60) { const p = pts[k.i], q = pts[(k.i + 2) % 240]; k.x = p[0]; k.y = p[1]; k.a = Math.atan2(q[1] - p[1], q[0] - p[0]); k.v = 0; } // far off the road: put back
        } else {
          const to = pts[(k.i + 9) % 240], up = pts[(k.i + 11) % 240], a = Math.atan2(up[1] - to[1], up[0] - to[0]), lane = k.lane + Math.sin(t * 0.5 + k.wob) * 7;
          const want = Math.atan2(to[1] + Math.cos(a) * lane - k.y, to[0] - Math.sin(a) * lane - k.x);
          k.a += clamp(wrapA(want - k.a), -2.8 * dt, 2.8 * dt);
          const gap = karts[0].along - (k.along ?? 0), top = k.me ? 80 : k.top + clamp(gap, -20, 30) * 0.35;
          k.v += clamp(top - k.v, -80 * dt, 62 * dt);
        }
        k.x += Math.cos(k.a) * k.v * dt; k.y += Math.sin(k.a) * k.v * dt;
      }
      for (const a of karts) for (const b of karts) if (a !== b) { const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 11) { a.x += dx / d * (11 - d) / 2; a.y += dy / d * (11 - d) / 2; if (a.me && a.hit <= 0 && a.v > b.v) { a.v *= 0.8; a.hit = 0.6; api.sfx('brick'); } } }
      const me = karts[0]; if (!ended) place = 1 + karts.filter(k => k.along > me.along).length;
      if (!ended && me.lap > LAPS) { ended = 3; g.score += [0, 2000, 1200, 700, 100][place] * (1 + cup * 0.25); api.sfx(place < 4 ? 'wave' : 'over'); }
      if (me.lap > (me.seen || 1) && me.lap <= LAPS) { me.seen = me.lap; g.score += 100; api.sfx('rune'); }
      g.score = Math.round(g.score); g.hud = `LAP ${clamp(me.lap, 1, LAPS)}/${LAPS}`;
    };

    g.draw = ctx => {
      const me = karts[0], [, , , s1, s2] = LANDS[(cup - 1) % LANDS.length], cos = Math.cos(me.a), sin = Math.sin(me.a), cx = me.x - cos * BACK, cy = me.y - sin * BACK;
      sky(ctx, s1, s2, 0, HZ);
      for (let i = 0; i < 12; i++) { const x = (((i * 64 - me.a * 122) % 768) + 768) % 768 - 90; for (let j = 0; j < 6; j++) box(ctx, x + j * 8, HZ - 5 - j * 5, 96 - j * 16, 6, s1); }
      if (!img) { img = ctx.createImageData(W, H - HZ); view = new Uint32Array(img.data.buffer); }
      const grass = map[0];
      for (let y = 0; y < H - HZ; y++) {
        const d = LIFT * F / (y + 1.5), sx = d / F; let u = cx + cos * d + sin * 128 * sx, v = cy + sin * d - cos * 128 * sx;
        const du = -sin * sx, dv = cos * sx; let o = y * W;
        for (let x = 0; x < W; x++, u += du, v += dv) view[o++] = u < 0 || v < 0 || u >= N || v >= N ? grass : map[(v | 0) * N + (u | 0)];
      }
      ctx.putImageData(img, 0, HZ);
      const seen = karts.map(k => { const dx = k.x - cx, dy = k.y - cy; return { k, d: dx * cos + dy * sin, s: -dx * sin + dy * cos }; }).filter(o => o.d > 14 && o.d < 420).sort((a, b) => b.d - a.d);
      for (const { k, d, s } of seen) {
        const z = Math.max(1, Math.round(130 / d)), x = 128 + s * F / d, y = HZ + LIFT * F / d, art = k.me ? CHRIS : k.art, lean = k.me ? (api.held.right ? 2 : 0) - (api.held.left ? 2 : 0) : 0;
        box(ctx, x - 5 * z, y - z, 10 * z, 2 * z, 'rgba(0,0,0,.3)');
        edged(ctx, KART, x - 5 * z + lean, y - 10 * z, { scale: z }); edged(ctx, art.slice(0, 7), x - art[0].length / 2 * z + lean, y - 11 * z - (k.v > 20 ? Math.floor(t * 14 + k.wob) % 2 : 0), { scale: z });
        if (k.me && dust) for (let i = 0; i < 4; i++) box(ctx, x - 22 + (i * 13 + t * 90) % 44, y - 3 - (t * 60 + i * 5) % 9, 4, 4, 'rgba(255,255,255,.5)');
      }
      text(ctx, ['', '1ST', '2ND', '3RD', '4TH'][place], W - 6, 22, place < 4 ? C.gold : C.red, 'right', 16);
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(6, 20, 46, 46); for (let i = 0; i < 240; i += 4) box(ctx, 7 + pts[i][0] / N * 42, 21 + pts[i][1] / N * 42, 2, 2, C.white); karts.forEach(k => box(ctx, 6 + k.x / N * 42, 20 + k.y / N * 42, 4, 4, k.me ? C.blue : C.red));
      if (count > -0.8) text(ctx, count > 0 ? String(Math.ceil(count)) : 'GO!', W / 2, 88, C.green, 'center', 24);
      if (ended) text(ctx, place < 4 ? 'FINISH!' : 'TOO SLOW', W / 2, 88, place < 4 ? C.green : C.red, 'center', 16);
    };
    load();
    return g;
  },
};
