/* GHOST HALLS: first person. Clear the haunted halls with your lantern, then find the way out. */
import { W, H, TOP, C, PALETTE, seeded, clamp, box, text } from './kit.js';
import { GHOST8, SKULL8, PUMPKIN, HEART8, DOOR8 } from './sprites.js';

const FOV = 0.62, COLS = 128, MID = 108;
const LOOKS = [['#7a5a9a', '#2a1a4a', '#1a1230', '#5a4a3a'], ['#5a8a6a', '#1a3a2a', '#0e2018', '#4a5a3a'], ['#a86a4a', '#4a2010', '#241008', '#5a3a2a'], ['#5a7ab0', '#1a2a5a', '#0e1630', '#3a4460']];

/** A maze with rooms and extra doorways, so there is always more than one way round. */
export function makeHalls(n) {
  const r = seeded(n * 733 + 21), S = Math.min(21, 11 + n * 2), m = Array.from({ length: S }, () => Array(S).fill(1)), stack = [[1, 1]]; m[1][1] = 0;
  while (stack.length) { const [x, y] = stack.at(-1), ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => m[y + b]?.[x + a] === 1 && x + a > 0 && y + b > 0 && x + a < S - 1 && y + b < S - 1); if (!ways.length) { stack.pop(); continue; } const [a, b] = ways[Math.floor(r() * ways.length)]; m[y + b / 2][x + a / 2] = m[y + b][x + a] = 0; stack.push([x + a, y + b]); }
  for (let i = 0; i < S * 1.6; i++) { const x = 1 + Math.floor(r() * (S - 2)), y = 1 + Math.floor(r() * (S - 2)); if (x % 2 !== y % 2) m[y][x] = 0; }
  for (let i = 0; i < 2 + n / 2; i++) { const x = 1 + 2 * Math.floor(r() * (S - 4) / 2), y = 1 + 2 * Math.floor(r() * (S - 4) / 2); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m[y + b][x + a] = 0; }
  const dist = new Map([['1,1', 0]]), q = [[1, 1]]; while (q.length) { const [x, y] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!m[y + b][x + a] && !dist.has(k)) { dist.set(k, dist.get(x + ',' + y) + 1); q.push([x + a, y + b]); } } }
  const cells = [...dist].sort((a, b) => b[1] - a[1]).map(([k]) => k.split(',').map(Number)), exit = cells[0], far = cells.filter(([x, y]) => dist.get(x + ',' + y) > 5 && (x !== exit[0] || y !== exit[1])).sort(() => r() - 0.5);
  return { m, S, exit, far };
}

const cache = new Map();
function image(rows, tint = '') { const key = rows.join() + tint; let c = cache.get(key); if (!c) { c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PALETTE[ch]) { x.fillStyle = tint || PALETTE[ch]; x.fillRect(i, j, 1, 1); } })); cache.set(key, c); } return c; }
function wall(look, dark) {
  const key = 'wall' + look + dark; let c = cache.get(key); if (c) return c; c = document.createElement('canvas'); c.width = 32; c.height = 32; const x = c.getContext('2d'), [a, b] = LOOKS[look]; x.fillStyle = b; x.fillRect(0, 0, 32, 32);
  for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { x.fillStyle = a; x.fillRect(i * 16 + (j % 2) * 8 + 1, j * 8 + 1, 14, 6); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(i * 16 + (j % 2) * 8 + 1, j * 8 + 1, 14, 1); } if (dark) { x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, 0, 32, 32); } cache.set(key, c); return c;
}
/** Draw the halls from a point. things: { x, y, rows, size, up, tint } */
function view(ctx, map, me, look, things, bob = 0) {
  const [, , top, floor] = LOOKS[look], mid = MID + bob, depth = [], c = Math.cos(me.a), s = Math.sin(me.a); ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 8; i++) { const k = i / 8; box(ctx, 0, mid - 92 * (1 - k), W, 93 * (1 - k), top); box(ctx, 0, mid - 92 * (1 - k), W, 93 * (1 - k), `rgba(0,0,0,${k * 0.16})`); }
  for (let i = 7; i >= 0; i--) { box(ctx, 0, mid, W, (i + 1) * 11.5, floor); box(ctx, 0, mid, W, (i + 1) * 11.5, `rgba(0,0,0,${0.62 - i * 0.08})`); }
  for (let i = 0; i < COLS; i++) {
    const k = (i + 0.5) / COLS * 2 - 1, dx = c - s * k * FOV, dy = s + c * k * FOV; let mx = Math.floor(me.x), my = Math.floor(me.y), side = 0; const ex = Math.abs(1 / dx), ey = Math.abs(1 / dy), sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
    let tx = (sx > 0 ? mx + 1 - me.x : me.x - mx) * ex, ty = (sy > 0 ? my + 1 - me.y : me.y - my) * ey;
    for (let g = 0; g < 60; g++) { if (tx < ty) { tx += ex; mx += sx; side = 0; } else { ty += ey; my += sy; side = 1; } if (map.m[my]?.[mx] !== 0) break; }
    const d = Math.max(0.05, side ? ty - ey : tx - ex), h = 150 / d, hit = side ? me.x + d * dx : me.y + d * dy; depth.push(d); ctx.drawImage(wall(look, side), Math.floor((hit - Math.floor(hit)) * 32), 0, 1, 32, i * 2, mid - h / 2, 2, h); const f = clamp(d / 11, 0, 0.86); if (f > 0.04) { ctx.fillStyle = `rgba(6,4,16,${f})`; ctx.fillRect(i * 2, mid - h / 2 - 1, 2, h + 2); }
  }
  for (const o of things.map(o => { const dx = o.x - me.x, dy = o.y - me.y; return { ...o, d: dx * c + dy * s, r: -dx * s + dy * c }; }).filter(o => o.d > 0.2).sort((a, b) => b.d - a.d)) {
    const u = 150 / o.d, w = u * o.size, x = W / 2 + o.r / o.d / FOV * W / 2 - w / 2, y = mid + u * (0.5 - (o.up || 0)) - w, img = image(o.rows, o.tint);
    for (let i = Math.max(0, Math.floor(x / 2)); i < Math.min(COLS, (x + w) / 2); i++) if (depth[i] > o.d) { const q = Math.floor((i * 2 + 1 - x) / w * img.width); if (q >= 0 && q < img.width) ctx.drawImage(img, q, 0, 1, img.height, i * 2, y, 2, w); }
  }
}
function lantern(ctx, x, y, lit) { if (lit) { const g = ctx.createRadialGradient(x, y - 20, 2, x, y - 20, 60); g.addColorStop(0, 'rgba(255,240,150,.9)'); g.addColorStop(1, 'rgba(255,240,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 60, y - 80, 120, 120); } box(ctx, x - 4, y + 10, 8, 40, C.skin); box(ctx, x - 13, y - 20, 26, 32, '#3a2a1a'); box(ctx, x - 9, y - 15, 18, 22, lit ? '#fff' : '#f0b429'); box(ctx, x - 4, y - 11, 8, 14, '#fff4b0'); box(ctx, x - 7, y - 26, 14, 6, '#5a4a3a'); }

export default {
  id: 'ghostHalls', title: 'Ghost Halls', era: 'n64',
  blurb: 'See through your own eyes: hunt the ghosts in the dark halls of Salem.',
  help: 'Left and right to turn, up and down to walk. A flashes your lantern at what is in front of you. Clear every ghost, then find the door. Gold on the map is the way out.',
  art(ctx, t) { const m = Array.from({ length: 9 }, (_, y) => Array.from({ length: 5 }, (_, x) => (x > 0 && x < 4 && y > 0 && y < 8 && !(x === 1 && y === 4) ? 0 : 1))); view(ctx, { m }, { x: 2.5, y: 1.3, a: Math.PI / 2 + Math.sin(t * 0.7) * 0.12 }, 0, [{ x: 2.9, y: 4.2, rows: GHOST8, size: 0.75, up: 0.12 + Math.sin(t * 3) * 0.06 }, { x: 1.8, y: 5.6, rows: SKULL8, size: 0.6, up: 0.2 }]); lantern(ctx, 176, 168, false); },
  create(api) {
    let n = 1, map, me, foes, items, t = 0, flash = 0, wait = 0, safe = 0, seen, walk = 0, told = 0;
    const g = { score: 0, lives: 5, hud: '' }, open = (x, y) => map.m[Math.floor(y)]?.[Math.floor(x)] === 0;
    const KIND = { ghost: { rows: GHOST8, hp: 1, v: 0.95, size: 0.72, pay: 100 }, skull: { rows: SKULL8, hp: 2, v: 1.35, size: 0.6, pay: 200 }, pumpkin: { rows: PUMPKIN, hp: 5, v: 0.8, size: 0.95, pay: 500 } };
    function load() { map = makeHalls(n); me = { x: 1.5, y: 1.5, a: map.m[1][2] ? Math.PI / 2 : 0 }; seen = new Set(); safe = 2; const spots = [...map.far]; foes = Array.from({ length: Math.min(spots.length - 3, 4 + n * 2) }, (_, i) => { const [x, y] = spots.pop(), kind = n > 1 && i % 5 === 4 ? 'pumpkin' : i % 3 === 2 ? 'skull' : 'ghost'; return { kind, x: x + 0.5, y: y + 0.5, hp: KIND[kind].hp, a: i, flash: 0, back: 0 }; }); items = spots.slice(0, 2).map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 })); api.banner('HALL ' + n); }
    const sight = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y); for (let i = 0.15; i < d; i += 0.15) if (!open(a.x + (b.x - a.x) * i / d, a.y + (b.y - a.y) * i / d)) return false; return true; };
    const step = (o, dx, dy, r) => { if (open(o.x + dx + Math.sign(dx) * r, o.y + r * 0.8) && open(o.x + dx + Math.sign(dx) * r, o.y - r * 0.8)) o.x += dx; if (open(o.x + r * 0.8, o.y + dy + Math.sign(dy) * r) && open(o.x - r * 0.8, o.y + dy + Math.sign(dy) * r)) o.y += dy; };
    g.press = b => {
      if (b !== 'a' || wait > 0) return; wait = 0.34; flash = 0.12; api.sfx('shoot');
      const T = foes.map(f => { const d = Math.hypot(f.x - me.x, f.y - me.y), q = Math.atan2(f.y - me.y, f.x - me.x) - me.a; return { f, d, off: Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) * d }; }).filter(o => o.off < 0.5 && o.d < 9 && Math.cos(Math.atan2(o.f.y - me.y, o.f.x - me.x) - me.a) > 0.5 && sight(me, o.f)).sort((a, b) => a.d - b.d)[0];
      if (!T) return; T.f.hp--; T.f.flash = 0.15; T.f.back = 0.35; if (T.f.hp <= 0) { foes.splice(foes.indexOf(T.f), 1); g.score += KIND[T.f.kind].pay; api.sfx('boom'); if (!foes.length) { api.sfx('wave'); api.banner('FIND THE DOOR!'); } } else api.sfx('brick');
    };
    g.update = dt => {
      t += dt; wait -= dt; flash -= dt; safe -= dt; told -= dt; const k = api.held, dir = (k.up ? 1 : 0) - (k.down ? 1 : 0);
      me.turn = clamp((me.turn || 0) + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 14 * dt, -2.5, 2.5); if (!k.left && !k.right) me.turn = 0; me.a += me.turn * dt;
      if (dir) { step(me, Math.cos(me.a) * dir * 2.3 * dt, Math.sin(me.a) * dir * 2.3 * dt, 0.22); walk += dt; }
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) seen.add((Math.floor(me.x) + a) + ',' + (Math.floor(me.y) + b));
      for (const f of foes) {
        const K = KIND[f.kind], dx = me.x - f.x, dy = me.y - f.y, d = Math.hypot(dx, dy) || 1; f.flash -= dt; f.back -= dt; f.look = (f.look || 0) - dt; if (f.look <= 0) { f.look = 0.3; f.sees = d < 8 && sight(f, me); if (f.sees) f.last = [me.x, me.y]; }
        const v = (K.v + n * 0.05) * dt * (f.back > 0 ? -1.4 : 1); if (f.sees || f.back > 0) step(f, dx / d * v, dy / d * v, 0.2); else if (f.last) { const a = f.last[0] - f.x, b = f.last[1] - f.y, l = Math.hypot(a, b); if (l < 0.3) f.last = null; else step(f, a / l * v, b / l * v, 0.2); } else { const ox = f.x, oy = f.y; step(f, Math.cos(f.a) * v * 0.6, Math.sin(f.a) * v * 0.6, 0.2); if (Math.hypot(f.x - ox, f.y - oy) < v * 0.4) f.a = Math.random() * 6.3; }
        if (d < 0.55 && safe <= 0) { safe = 1.5; f.back = 0.7; api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } }
      }
      items = items.filter(o => { if (Math.hypot(o.x - me.x, o.y - me.y) > 0.5) return true; g.lives = Math.min(7, g.lives + 1); g.score += 50; api.sfx('rune'); return false; });
      if (Math.hypot(me.x - map.exit[0] - 0.5, me.y - map.exit[1] - 0.5) < 0.55) { if (!foes.length) { g.score += 500 * n; n++; api.sfx('wave'); load(); return; } if (told <= 0) told = 2; }
      g.hud = foes.length ? 'GHOSTS ' + foes.length : 'FIND THE DOOR';
    };
    g.draw = ctx => {
      const bob = Math.sin(walk * 10) * 1.5, things = foes.map(f => ({ x: f.x, y: f.y, rows: KIND[f.kind].rows, size: KIND[f.kind].size, up: 0.1 + Math.sin(t * 4 + f.a) * 0.05, tint: f.flash > 0 ? '#ffe070' : '' })); for (const o of items) things.push({ x: o.x, y: o.y, rows: HEART8, size: 0.35, up: 0.15 + Math.sin(t * 4) * 0.04 }); things.push({ x: map.exit[0] + 0.5, y: map.exit[1] + 0.5, rows: DOOR8, size: 0.85, tint: foes.length ? '#5a5a6a' : '' });
      view(ctx, map, me, (n - 1) % 4, things, bob); if (flash > 0) box(ctx, 0, TOP, W, H, `rgba(255,240,170,${flash * 2.6})`); lantern(ctx, 176 + Math.sin(walk * 5) * 3, 168 + Math.abs(bob) + (flash > 0 ? -6 : 0), flash > 0);
      box(ctx, 126, 103, 5, 1, C.white); box(ctx, 128, 101, 1, 5, C.white); if (safe > 0.9 && t > 2.2) box(ctx, 0, TOP, W, H, `rgba(255,30,30,${(safe - 0.9) * 0.6})`);
      const q = 3, ox = 5, oy = 21; box(ctx, ox - 2, oy - 2, map.S * q + 4, map.S * q + 4, 'rgba(0,0,0,.55)'); for (let y = 0; y < map.S; y++) for (let x = 0; x < map.S; x++) if (seen.has(x + ',' + y) && !map.m[y][x]) box(ctx, ox + x * q, oy + y * q, q, q, '#8a90c8'); if (!foes.length || seen.has(map.exit + '')) box(ctx, ox + map.exit[0] * q, oy + map.exit[1] * q, q, q, C.gold); if (foes.length <= 3) for (const f of foes) box(ctx, ox + f.x * q - 1, oy + f.y * q - 1, 2, 2, C.red); box(ctx, ox + me.x * q - 1, oy + me.y * q - 1, 3, 3, C.green); box(ctx, ox + (me.x + Math.cos(me.a)) * q, oy + (me.y + Math.sin(me.a)) * q, 1, 1, C.green);
      if (told > 0) { box(ctx, 40, 84, 176, 18, '#000'); text(ctx, 'CLEAR THE GHOSTS!', W / 2, 89, C.gold, 'center'); }
    };
    load();
    return g;
  },
};
