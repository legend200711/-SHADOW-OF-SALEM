/* CRYPT OF ASH: top-down dungeon adventure. Find the key, beat the guardian. */
import { W, H, TOP, C, hits, rnd, clamp, sprite, box, glow, text, DIRS } from './kit.js';
import { WITCH8, SKULL8, BAT8, BRICK8, KEY8, HEART8, GHOST8 } from './sprites.js';

const COLS = 16, ROWS = 11, S = 16;
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Nine rooms joined at random; the guardian waits in the room furthest away. */
function dig(floor) {
  const rooms = new Map(), key = (x, y) => x + ',' + y;
  const add = (x, y, d) => { const r = { x, y, dist: d, doors: {}, seen: false, tiles: null, foes: [], items: [] }; rooms.set(key(x, y), r); return r; };
  const first = add(1, 1, 0), stack = [first];
  while (rooms.size < 9) {
    const r = stack[Math.floor(Math.random() * stack.length)];
    const ways = Object.entries(DIRS).filter(([, [a, b]]) => r.x + a >= 0 && r.x + a < 3 && r.y + b >= 0 && r.y + b < 3 && !rooms.has(key(r.x + a, r.y + b)));
    if (!ways.length) { stack.splice(stack.indexOf(r), 1); continue; }
    const [d, [a, b]] = ways[Math.floor(Math.random() * ways.length)];
    const n = add(r.x + a, r.y + b, r.dist + 1);
    r.doors[d] = n; n.doors[OPP[d]] = r;
    stack.push(n);
  }
  const list = [...rooms.values()];
  const ends = list.filter(r => r !== first && Object.keys(r.doors).length === 1).sort((a, b) => b.dist - a.dist);
  const boss = ends[0];
  boss.boss = true;
  const vault = ends[1] || list.filter(r => r !== boss && r !== first && !Object.values(boss.doors).includes(r))[0];
  for (const r of list) {
    const g = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1));
    if (r.doors.up)    g[0][7] = g[0][8] = false;
    if (r.doors.down)  g[ROWS - 1][7] = g[ROWS - 1][8] = false;
    if (r.doors.left)  g[5][0] = false;
    if (r.doors.right) g[5][COLS - 1] = false;
    if (r !== boss) for (let i = 0; i < 5; i++) {
      // Never side by side, so nothing can be walled in, and never on the paths between doors
      const x = [3, 5, 9, 11][Math.floor(Math.random() * 4)], y = 2 + 2 * Math.floor(Math.random() * 4);
      g[y][x] = true;
    }
    r.tiles = g;
    const spot = () => { for (;;) { const x = 2 + Math.floor(Math.random() * 12), y = 2 + Math.floor(Math.random() * 7); if (!g[y][x]) return { x: x * S + 2, y: y * S + 2 }; } };
    if (r === boss) r.foes.push({ kind: 'boss', x: 112, y: 72, w: 30, h: 30, hp: 6 + floor * 2, vx: 0, vy: 0, turn: 0, shoot: 1.5 });
    else if (r !== first) for (let i = 0; i < Math.min(5, 1 + floor + Math.floor(Math.random() * 2)); i++) {
      const bat = Math.random() < 0.45;
      r.foes.push({ kind: bat ? 'bat' : 'skull', ...spot(), w: 12, h: 12, hp: bat ? 1 : 2, vx: 0, vy: 0, turn: 0 });
    }
    if (r === vault) r.items.push({ kind: 'key', ...spot(), w: 14, h: 12 });
    else if (r !== first && r !== boss && Math.random() < 0.5) r.items.push({ kind: 'gem', ...spot(), w: 10, h: 10 });
  }
  return first;
}

export default {
  id: 'cryptOfAsh', title: 'Crypt of Ash', era: 'nintendo',
  blurb: 'Explore the crypt, find the key and face the guardian.',
  help: 'D-pad to walk, A to swing. The key opens the guardian\'s door.',
  art(ctx, t) {
    for (let x = 0; x < 8; x++) { sprite(ctx, BRICK8, x * 32, 64, { scale: 4 }); sprite(ctx, BRICK8, x * 32, 152, { scale: 4 }); }
    glow(ctx, 90, 124, 50, '240,180,41', 0.35);
    sprite(ctx, WITCH8, 62, 102, { scale: 5 }); box(ctx, 106, 118, 26, 4, C.white); box(ctx, 104, 112, 4, 16, C.gold);
    sprite(ctx, SKULL8, 164 + Math.sin(t * 2) * 4, 102, { scale: 5 });
  },
  create(api) {
    let floor = 1, room, hero, hasKey, swing = 0, rest = 0, safe = 0, shots = [], note = 0, t = 0;
    const g = { score: 0, lives: 4, hud: '' };
    const wall = (x, y) => { const cx = Math.floor(x / S), cy = Math.floor(y / S); return cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS && room.tiles[cy][cx]; };
    const blocked = o => wall(o.x, o.y) || wall(o.x + o.w, o.y) || wall(o.x, o.y + o.h) || wall(o.x + o.w, o.y + o.h);
    function walk(o, dx, dy) {
      let ok = true;
      o.x += dx; if (blocked(o)) { o.x -= dx; ok = false; }
      o.y += dy; if (blocked(o)) { o.y -= dy; ok = false; }
      return ok;
    }
    const inRoom = o => { o.x = clamp(o.x, S, W - S - o.w - 1); o.y = clamp(o.y, S, ROWS * S - S - o.h - 1); };

    function descend() {
      room = dig(floor);
      hero = { x: 123, y: 80, w: 9, h: 10, dir: 'down' };
      hasKey = false; shots = [];
      api.banner('FLOOR ' + floor);
    }

    g.press = btn => { if (btn === 'a' && rest <= 0) { swing = 0.16; rest = 0.3; api.sfx('shoot'); room.foes.forEach(f => { f.cut = false; }); } };

    const blade = () => {
      const [a, b] = DIRS[hero.dir];
      return a ? { x: hero.x + (a > 0 ? 9 : -14), y: hero.y + 1, w: 14, h: 9 } : { x: hero.x, y: hero.y + (b > 0 ? 10 : -14), w: 9, h: 14 };
    };

    function leave(d) {
      const to = room.doors[d];
      if (to.boss && !hasKey) { note = 1.2; return false; }
      room = to; shots = []; swing = 0; safe = Math.max(safe, 0.5);
      if (d === 'left')  hero.x = W - S - 14;
      if (d === 'right') hero.x = S + 4;
      if (d === 'up')    hero.y = ROWS * S - S - 14;
      if (d === 'down')  hero.y = S + 4;
      api.sfx('move');
      return true;
    }

    g.update = dt => {
      t += dt; swing -= dt; rest -= dt; safe -= dt; note -= dt;
      const k = api.held;
      const dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      if (dx || dy) {
        if (!(dx && DIRS[hero.dir][0] === dx) && !(dy && DIRS[hero.dir][1] === dy)) hero.dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        const sp = (dx && dy ? 0.707 : 1) * 78 * dt;
        const ox = hero.x, oy = hero.y;
        walk(hero, dx * sp, dy * sp);
        const out = hero.x < 2 ? 'left' : hero.x > W - 12 ? 'right' : hero.y < 2 ? 'up' : hero.y > ROWS * S - 12 ? 'down' : null;
        if (out && !leave(out)) { hero.x = ox; hero.y = oy; }
      }

      for (const f of room.foes) {
        f.turn -= dt; f.stun = (f.stun || 0) - dt;
        const ax = hero.x - f.x - f.w / 2 + 5, ay = hero.y - f.y - f.h / 2 + 5, d = Math.hypot(ax, ay) || 1;
        if (f.turn <= 0) {
          f.turn = f.kind === 'bat' ? rnd(0.3, 0.8) : rnd(0.4, 0.9);
          const chase = f.kind === 'bat' ? 0.35 : 0.75, a = rnd(0, 6.28);
          const [ux, uy] = Math.random() < chase ? [ax / d, ay / d] : [Math.cos(a), Math.sin(a)];
          const sp = { bat: 58, skull: 30, boss: 30 }[f.kind] + floor * 3;
          f.vx = ux * sp; f.vy = uy * sp;
        }
        if (f.stun <= 0 && !walk(f, f.vx * dt, f.vy * dt)) f.turn = Math.min(f.turn, 0.1);
        if (f.kind === 'boss' && (f.shoot -= dt) <= 0) {
          f.shoot = Math.max(0.8, 1.9 - floor * 0.15);
          for (const s of [-0.35, 0, 0.35]) { const a = Math.atan2(ay, ax) + s; shots.push({ x: f.x + 13, y: f.y + 13, w: 5, h: 5, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85 }); }
        }
        if (swing > 0 && !f.cut && hits(blade(), f)) {
          f.cut = true; f.hp--; f.stun = f.kind === 'boss' ? 0.1 : 0.3; api.sfx('brick');
          const [a, b] = DIRS[hero.dir];
          if (f.kind !== 'boss') for (let i = 0; i < 6; i++) walk(f, a * 2.5, b * 2.5);
        }
        inRoom(f);
      }
      room.foes = room.foes.filter(f => {
        if (f.hp > 0) return true;
        g.score += { bat: 50, skull: 100, boss: 1000 }[f.kind] * (f.kind === 'boss' ? floor : 1);
        api.sfx('boom');
        if (f.kind === 'boss') room.items.push({ kind: 'stairs', x: 120, y: 80, w: 16, h: 16 });
        else if (Math.random() < 0.22) room.items.push({ kind: 'heart', x: f.x, y: f.y, w: 12, h: 12 });
        return false;
      });
      shots.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; });
      shots = shots.filter(s => !wall(s.x + 2, s.y + 2) && s.x > 0 && s.x < W && s.y > 0 && s.y < ROWS * S);

      for (const i of [...room.items]) {
        if (!hits(hero, i)) continue;
        room.items.splice(room.items.indexOf(i), 1);
        if (i.kind === 'key')   { hasKey = true; g.score += 200; api.sfx('wave'); }
        if (i.kind === 'gem')   { g.score += 150; api.sfx('rune'); }
        if (i.kind === 'heart') { g.lives = Math.min(6, g.lives + 1); api.sfx('rune'); }
        if (i.kind === 'stairs') { floor++; g.score += 500; g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); descend(); return; }
      }
      if (safe <= 0 && (room.foes.some(f => hits(hero, { x: f.x + 1, y: f.y + 1, w: f.w - 2, h: f.h - 2 })) || shots.some(s => hits(hero, s)))) {
        if (--g.lives <= 0) { api.over(); return; }
        safe = 1.2; api.sfx('hit');
      }
      g.hud = `F${floor}${hasKey ? ' KEY' : ''}`;
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#0a0a1a');
      ctx.translate(0, TOP);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (room.tiles[y][x]) sprite(ctx, BRICK8, x * S, y * S, { scale: 2 });
        else if ((x * 7 + y * 5) % 6 === 0) box(ctx, x * S + 5, y * S + 7, 3, 1, '#1c1c38');
      }
      if (!hasKey) for (const d in room.doors) if (room.doors[d].boss) {
        const [x, y, w, h] = { up: [112, 0, 32, 16], down: [112, 160, 32, 16], left: [0, 80, 16, 16], right: [240, 80, 16, 16] }[d];
        box(ctx, x, y, w, h, C.brown); box(ctx, x + w / 2 - 2, y + 5, 4, 6, C.gold);
      }
      glow(ctx, hero.x + 5, hero.y + 5, 46, '240,180,41', 0.16);
      for (const i of room.items) {
        if (i.kind === 'key') sprite(ctx, KEY8, i.x, i.y, { scale: 2 });
        if (i.kind === 'heart') sprite(ctx, HEART8, i.x + 2, i.y + 2);
        if (i.kind === 'gem') { box(ctx, i.x + 3, i.y, 4, 10, C.blue); box(ctx, i.x, i.y + 3, 10, 4, C.blue); }
        if (i.kind === 'stairs') for (let s = 0; s < 4; s++) box(ctx, i.x + s * 4, i.y + s * 4, 16 - s * 4, 3, C.white);
      }
      for (const f of room.foes) {
        const tint = f.stun > 0 ? C.white : '';
        if (f.kind === 'boss') { glow(ctx, f.x + 15, f.y + 15, 34, '255,68,68', 0.3); sprite(ctx, GHOST8, f.x - 1, f.y - 1, { scale: 4, tint: tint || C.red }); }
        else sprite(ctx, f.kind === 'bat' ? BAT8 : SKULL8, f.x - 2, f.y - 2, { scale: 2, tint });
      }
      for (const s of shots) box(ctx, s.x, s.y, 5, 5, C.gold);
      if (swing > 0) { const b = blade(); box(ctx, b.x + (b.w < b.h ? 3 : 0), b.y + (b.w > b.h ? 3 : 0), b.w < b.h ? 3 : b.w, b.w < b.h ? b.h : 3, C.white); }
      if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, WITCH8, hero.x - 3, hero.y - 4, { scale: 2, flip: hero.dir === 'left' });
      if (note > 0) { box(ctx, 40, 76, 176, 20, '#000'); text(ctx, 'YOU NEED THE KEY', W / 2, 82, C.gold, 'center'); }
    };
    descend();
    return g;
  },
};
