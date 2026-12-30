/* LANTERN QUEST: Chris explores a haunted cellar, room by room. Find the key, then the stairs. */
import { W, H, TOP, C, seeded, rnd, clamp, hits, sprite, edged, box, text, DIRS } from './kit.js';
import { CHRIS, SLIME8, BAT8, SKULL8, GHOST8, HEART8, KEY8 } from './sprites.js';

const COLS = 16, ROWS = 11, S = 16;
const LOOKS = [['#3a5a8a', '#2a4470', '#d8c8a0', '#cdbb90'], ['#8a4a5a', '#6a3444', '#e0b89a', '#d4aa8a'], ['#3a7a5a', '#285a42', '#c0d8a0', '#b2cc90'], ['#6a4a9a', '#4e3478', '#c8b8e8', '#baa8de']];
const FOES = { slime: { art: SLIME8, hp: 2, v: 22 }, bat: { art: BAT8, hp: 1, v: 48 }, skull: { art: SKULL8, hp: 3, v: 34 }, boss: { art: GHOST8, hp: 16, v: 36 } };

/** Rooms on a grid, joined so that every room can be reached. */
export function makeFloor(n) {
  const r = seeded(n * 977 + 5), size = n > 3 ? 4 : 3, rooms = Array.from({ length: size * size }, () => ({ ways: {}, pillars: new Set(), foes: null, cleared: false }));
  const back = { up: 'down', down: 'up', left: 'right', right: 'left' }, seen = new Set([0]), path = [0], depth = [0];
  while (seen.size < rooms.length) {
    const at = path.at(-1), ways = Object.entries(DIRS).filter(([, [x, y]]) => { const a = at % size + x, b = Math.floor(at / size) + y; return a >= 0 && b >= 0 && a < size && b < size && !seen.has(b * size + a); });
    if (!ways.length) { path.pop(); continue; }
    const [d, [x, y]] = ways[Math.floor(r() * ways.length)], to = at + x + y * size;
    rooms[at].ways[d] = to; rooms[to].ways[back[d]] = at; seen.add(to); depth[to] = depth[at] + 1; path.push(to);
  }
  const ends = rooms.map((_, i) => i).sort((a, b) => depth[b] - depth[a]), stairs = ends[0], key = ends.find(i => i !== stairs && i && Object.keys(rooms[i].ways).length === 1) ?? ends[1];
  // Pillars stand alone on every other square, so they can never close a way off
  rooms.forEach((room, i) => { if (i) for (let y = 2; y < ROWS - 2; y += 2) for (let x = 3; x < COLS - 3; x += 2) if (r() < 0.2 && Math.abs(x - 7.5) > 1 && !(i === stairs)) room.pillars.add(x + ',' + y); });
  return { rooms, size, stairs, key };
}

function room(ctx, look, ways, pillars) {
  const [wall, dark, a, b] = LOOKS[look % LOOKS.length];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const edge = !x || !y || x === COLS - 1 || y === ROWS - 1, gap = (x === 7 || x === 8) && ((!y && ways.up !== undefined) || (y === ROWS - 1 && ways.down !== undefined)) || y === 5 && ((!x && ways.left !== undefined) || (x === COLS - 1 && ways.right !== undefined));
    if ((edge && !gap) || pillars.has(x + ',' + y)) { box(ctx, x * S, y * S, S, S, dark); box(ctx, x * S, y * S, 15, 11, wall); box(ctx, x * S + 2, y * S + 2, 6, 2, 'rgba(255,255,255,.35)'); }
    else box(ctx, x * S, y * S, S, S, (x + y) % 2 ? a : b);
  }
}

export default {
  id: 'lanternQuest', title: 'Lantern Quest', era: 'gbcolor',
  blurb: 'Explore the haunted cellar, find the key and take the stairs down.',
  help: 'Arrows to walk, A to swing the sword. Clear a room to find what it hides. The key opens the stairs to the next floor.',
  art(ctx, t) { ctx.save(); ctx.translate(0, TOP); room(ctx, 0, {}, new Set()); ctx.restore(); edged(ctx, CHRIS, 72, 84, { scale: 5 }); box(ctx, 114, 104, 34, 6, C.white); box(ctx, 110, 98, 5, 18, C.gold); edged(ctx, SLIME8, 166, 92 + Math.abs(Math.sin(t * 4)) * -6, { scale: 5 }); edged(ctx, KEY8, 28, 100, { scale: 4 }); },
  create(api) {
    let floor = 1, map, at, foes, drops, me, swing = 0, safe = 0, keyed, t = 0, shots, seen;
    const g = { score: 0, lives: 5, hud: '' };
    const solid = (x, y) => { const c = Math.floor(x / S), r = Math.floor(y / S), w = map.rooms[at].ways; if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false; if (map.rooms[at].pillars.has(c + ',' + r)) return true; if (r === 0) return !((c === 7 || c === 8) && w.up !== undefined); if (r === ROWS - 1) return !((c === 7 || c === 8) && w.down !== undefined); if (c === 0) return !(r === 5 && w.left !== undefined); if (c === COLS - 1) return !(r === 5 && w.right !== undefined); return false; };
    const free = (x, y, s) => ![[-s, -s], [s - 0.1, -s], [-s, s - 0.1], [s - 0.1, s - 0.1]].some(([a, b]) => solid(x + a, y + b));
    const slide = (o, dx, dy, s) => { let ok = true; if (free(o.x + dx, o.y, s)) o.x += dx; else ok = false; if (free(o.x, o.y + dy, s)) o.y += dy; else ok = false; return ok; };
    function enter(i) {
      at = i; seen.add(i); foes = []; shots = []; drops = map.rooms[i].drops ||= []; const R = map.rooms[i];
      if (R.cleared || !i) { R.cleared = true; return; }
      const boss = i === map.stairs && floor % 3 === 0, list = boss ? ['boss'] : Array.from({ length: 2 + Math.min(4, Math.floor(floor / 2)) + (Math.random() < 0.5 ? 1 : 0) }, () => ['slime', 'slime', 'bat', floor > 1 ? 'skull' : 'bat'][Math.floor(rnd(0, 4))]);
      for (const kind of list) for (let k = 0; k < 60; k++) { const x = (2 + Math.floor(rnd(0, 12))) * S + 8, y = (2 + Math.floor(rnd(0, 7))) * S + 8; if (free(x, y, 7) && Math.hypot(x - me.x, y - me.y) > 70) { foes.push({ kind, x, y, hp: FOES[kind].hp + (kind === 'boss' ? floor * 2 : 0), a: rnd(0, 6.3), turn: 0, kx: 0, ky: 0, shoot: 2, flash: 0 }); break; } }
      if (boss) api.banner('THE CELLAR GHOST!');
    }
    function start() { map = makeFloor(floor); seen = new Set(); keyed = false; me = { x: 128, y: 88, dir: [0, 1] }; safe = 1; enter(0); api.banner('FLOOR ' + floor); }
    function hurt(from) { if (safe > 0) return; safe = 1.2; api.sfx('hit'); const d = Math.hypot(me.x - from.x, me.y - from.y) || 1; for (let i = 0; i < 8; i++) slide(me, (me.x - from.x) / d * 2, (me.y - from.y) / d * 2, 5); if (--g.lives <= 0) api.over(); }

    g.press = btn => { if (btn === 'a' && swing <= 0) { swing = 0.24; me.cut = new Set(); api.sfx('move'); } };
    g.update = dt => {
      t += dt; swing -= dt; safe -= dt;
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0), l = Math.hypot(dx, dy) || 1;
      if (swing <= 0) {
        if (dx || dy) me.dir = dx ? [dx, 0] : [0, dy];
        const ox = me.x, oy = me.y; slide(me, dx / l * 78 * dt, dy / l * 78 * dt, 5); me.walk = ox !== me.x || oy !== me.y;
        // Help round corners: drift towards the middle of a doorway
        if (dy && !dx && oy === me.y && Math.abs(me.x - 128) < 22) slide(me, clamp(128 - me.x, -50 * dt, 50 * dt), 0, 5);
        if (dx && !dy && ox === me.x && Math.abs(me.y - 88) < 14) slide(me, 0, clamp(88 - me.y, -50 * dt, 50 * dt), 5);
      }
      const w = map.rooms[at].ways;
      for (const [way, out, x, y] of [['left', me.x < 2, W - 14, 88], ['right', me.x > W - 2, 14, 88], ['up', me.y < 2, me.x, ROWS * S - 14], ['down', me.y > ROWS * S - 2, me.x, 14]]) if (out && w[way] !== undefined) { me.x = x; me.y = y; safe = Math.max(safe, 0.6); enter(w[way]); return; }
      const blade = swing > 0 && { x: me.x + me.dir[0] * 15 - (me.dir[0] ? 10 : 11), y: me.y + me.dir[1] * 15 - (me.dir[1] ? 10 : 11), w: me.dir[0] ? 20 : 22, h: me.dir[1] ? 20 : 22 };
      for (const f of foes) {
        const F = FOES[f.kind], r = f.kind === 'boss' ? 13 : 6; f.flash -= dt;
        if (Math.abs(f.kx) + Math.abs(f.ky) > 8) { slide(f, f.kx * dt, f.ky * dt, r); f.kx *= 0.86; f.ky *= 0.86; }
        else {
          if ((f.turn -= dt) <= 0) { f.turn = rnd(0.5, 1.3); f.a = f.kind === 'slime' || Math.random() < 0.3 ? rnd(0, 6.3) : Math.atan2(me.y - f.y, me.x - f.x); }
          const v = F.v + floor * 1.5; if (!slide(f, Math.cos(f.a) * v * dt, Math.sin(f.a) * v * dt, r)) f.turn = Math.min(f.turn, 0.1);
          f.x = clamp(f.x, S + r, W - S - r); f.y = clamp(f.y, S + r, ROWS * S - S - r);
        }
        if (f.kind === 'boss' && (f.shoot -= dt) <= 0) { f.shoot = 1.9; const a = Math.atan2(me.y - f.y, me.x - f.x); for (const s of [-0.35, 0, 0.35]) shots.push({ x: f.x, y: f.y, vx: Math.cos(a + s) * 78, vy: Math.sin(a + s) * 78 }); }
        const b = { x: f.x - r, y: f.y - r, w: r * 2, h: r * 2 };
        if (blade && !me.cut.has(f) && hits(blade, b)) { me.cut.add(f); f.hp--; f.flash = 0.12; if (f.kind !== 'boss') { f.kx = me.dir[0] * 190; f.ky = me.dir[1] * 190; } api.sfx('brick'); }
        else if (hits(b, { x: me.x - 5, y: me.y - 5, w: 10, h: 10 })) { hurt(f); if (g.lives <= 0) return; }
      }
      shots = shots.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x - me.x, s.y - me.y) < 8) { hurt(s); return false; } return s.x > S && s.x < W - S && s.y > S && s.y < ROWS * S - S; });
      if (g.lives <= 0) return;
      foes = foes.filter(f => { if (f.hp > 0) return true; g.score += { slime: 50, bat: 60, skull: 100, boss: 1500 }[f.kind]; api.sfx('boom'); if (Math.random() < 0.16) drops.push({ kind: 'heart', x: f.x, y: f.y }); else if (Math.random() < 0.4) drops.push({ kind: 'coin', x: f.x, y: f.y }); return false; });
      const R = map.rooms[at];
      if (!foes.length && !R.cleared) { R.cleared = true; g.score += 100; api.sfx('wave'); if (at === map.key) drops.push({ kind: 'key', x: 128, y: 88 }); }
      for (const d of [...drops]) if (Math.hypot(d.x - me.x, d.y - me.y) < 13) { drops.splice(drops.indexOf(d), 1); api.sfx('rune'); if (d.kind === 'heart') g.lives = Math.min(7, g.lives + 1); if (d.kind === 'coin') g.score += 50; if (d.kind === 'key') { keyed = true; g.score += 200; api.banner('GOT THE KEY!'); } }
      if (at === map.stairs && R.cleared && Math.hypot(me.x - 128, me.y - 88) < 11) { if (keyed) { g.score += 500 * floor; floor++; g.lives = Math.min(7, g.lives + 1); api.sfx('wave'); start(); return; } R.told = 2; }
      if (R.told) R.told = Math.max(0, R.told - dt);
      g.hud = 'FLOOR ' + floor + (keyed ? ' KEY' : '');
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#000'); ctx.translate(0, TOP); const R = map.rooms[at]; room(ctx, floor - 1, R.ways, R.pillars);
      if (at === map.stairs) { box(ctx, 118, 78, 20, 20, '#14101e'); if (R.cleared) for (let i = 0; i < 4; i++) box(ctx, 120 + i * 2, 80 + i * 4, 16 - i * 4, 3, keyed ? C.gold : C.grey); else for (let i = 0; i < 4; i++) box(ctx, 119 + i * 5, 78, 3, 20, C.grey); }
      for (const d of drops) { const y = d.y - 8 + Math.sin(t * 5) * 1.5; if (d.kind === 'coin') { box(ctx, d.x - 3, y + 4, 7, 9, C.gold); box(ctx, d.x - 1, y + 6, 2, 5, C.white); } else edged(ctx, d.kind === 'key' ? KEY8 : HEART8, d.x - (d.kind === 'key' ? 8 : 4), y, { scale: d.kind === 'key' ? 2 : 1 }); }
      for (const f of foes) { const s = f.kind === 'boss' ? 4 : 2; box(ctx, f.x - 3 * s, f.y + 3 * s, 6 * s, 3, 'rgba(0,0,0,.25)'); edged(ctx, FOES[f.kind].art, f.x - 4 * s, f.y - 4 * s + Math.sin(t * 7 + f.a) * 1.5, { scale: s, tint: f.flash > 0 ? C.white : '' }); }
      for (const s of shots) { box(ctx, s.x - 3, s.y - 3, 7, 7, C.purple); box(ctx, s.x - 1, s.y - 1, 3, 3, C.white); }
      const [a, b] = me.dir, blade = () => { if (swing <= 0) return; const n = swing > 0.05 ? 17 : 9; box(ctx, me.x + (a > 0 ? 8 : a < 0 ? -8 - n : -2), me.y + (b > 0 ? 8 : b < 0 ? -8 - n : 0), a ? n : 4, b ? n : 4, C.white); box(ctx, me.x + a * 8 - (a ? 1 : 5), me.y + b * 8 - (a ? 4 : 1), a ? 3 : 10, a ? 11 : 3, C.gold); };
      if (b < 0) blade();
      if (!(safe > 0 && Math.floor(t * 12) % 2)) edged(ctx, CHRIS, me.x - 8, me.y - 13 - (me.walk && Math.floor(t * 9) % 2), { flip: a < 0 });
      if (b >= 0) blade();
      map.rooms.forEach((r, i) => { const x = W - 6 - (map.size - i % map.size) * 8, y = 4 + Math.floor(i / map.size) * 7; box(ctx, x - 1, y - 1, 9, 8, '#000'); if (seen.has(i)) box(ctx, x, y, 7, 6, i === at ? C.blue : i === map.stairs ? C.gold : C.grey); });
      if (R.told > 0) { box(ctx, 56, 112, 144, 16, '#000'); text(ctx, 'FIND THE KEY!', 128, 116, C.gold, 'center'); }
    };
    start();
    return g;
  },
};
