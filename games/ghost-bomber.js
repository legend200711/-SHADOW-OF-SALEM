/* GHOST BOMBER: blast the crates, clear the ghosts, find the way out. */
import { W, H, TOP, C, pick, sprite, edged, box, glow, Walker, steer, hunt, wantedDir, DIRS } from './kit.js';
import { CHRIS, GHOST8, SKULL8, DOOR8 } from './sprites.js';

const COLS = 15, ROWS = 11, S = 16, OX = 8;
const THEMES = [['#2a6a3a', '#317644', '#8a8aa8'], ['#8a5a30', '#966438', '#6a5a78'], ['#2a3a7a', '#324488', '#a0a8d0'], ['#4a2050', '#54285c', '#c08ab0']];

function pillar(ctx, x, y, c) { box(ctx, x, y, 16, 16, '#14101e'); box(ctx, x + 1, y + 1, 14, 12, c); box(ctx, x + 2, y + 2, 12, 3, 'rgba(255,255,255,.35)'); }
function crate(ctx, x, y) { box(ctx, x, y, 16, 16, '#3a1f10'); box(ctx, x + 1, y + 1, 14, 14, '#b87a3a'); box(ctx, x + 3, y + 3, 10, 10, '#8a5424'); box(ctx, x + 6, y + 1, 4, 14, '#b87a3a'); }
function bomb(ctx, x, y, big) { const s = big ? 1 : 0; box(ctx, x + 4 - s, y + 3 - s, 8 + s * 2, 11 + s * 2, '#101018'); box(ctx, x + 2 - s, y + 5 - s, 12 + s * 2, 7 + s * 2, '#101018'); box(ctx, x + 5, y + 5, 3, 3, C.white); box(ctx, x + 9, y + 1, 2, 3, C.gold); box(ctx, x + 10, y - 1, 3, 3, C.red); }

export default {
  id: 'ghostBomber', title: 'Ghost Bomber', era: 'snes',
  blurb: 'Drop bombs in the haunted maze. Do not stand too close.',
  help: 'Arrows to walk, A to leave a bomb. Get out of the way! Beat every ghost to open the door hidden under a crate.',
  art(ctx, t) { for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) box(ctx, x * 16, y * 16, 16, 16, (x + y) % 2 ? '#2a6a3a' : '#317644'); ctx.save(); ctx.scale(2, 2); for (const [x, y] of [[8, 36], [104, 36], [8, 74], [104, 74]]) pillar(ctx, x, y, '#8a8aa8'); crate(ctx, 24, 74); crate(ctx, 88, 36); bomb(ctx, 58, 58, Math.floor(t * 5) % 2); ctx.restore(); edged(ctx, CHRIS, 58, 98, { scale: 5 }); edged(ctx, GHOST8, 166 + Math.sin(t * 2) * 5, 102, { scale: 5 }); },
  create(api) {
    let level = 1, map, me, ghosts, bombs, fires, gifts, exit, t = 0, safe = 0, max = 1, reach = 1, speed = 4.4, face = false, clock;
    const g = { score: 0, lives: 3, hud: '' }, at = (x, y) => map[y]?.[x] ?? '#';
    const bombAt = (x, y) => bombs.find(b => b.x === x && b.y === y);
    const open = (x, y) => at(x, y) === '.' && !bombAt(x, y);
    function load() {
      map = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (!x || !y || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0) ? '#' : '.')));
      const spots = []; for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (map[y][x] === '.' && x + y > 4) spots.push([x, y]);
      spots.sort(() => Math.random() - 0.5);
      gifts = new Map(); const soft = spots.splice(0, 30 + Math.min(14, level * 2));
      soft.forEach(([x, y], i) => { map[y][x] = 'o'; if (i === 0) exit = { x, y }; else if (i < 4) gifts.set(x + ',' + y, pick(['bomb', 'fire', 'fire', 'shoe'])); });
      bombs = []; fires = []; me = new Walker(1, 1, speed); safe = 2; clock = 150;
      const far = spots.filter(([x, y]) => x + y > 10);
      ghosts = Array.from({ length: Math.min(8, 2 + level) }, (_, i) => { const [x, y] = far[i % far.length], tough = level > 2 && i % 3 === 0; return Object.assign(new Walker(x, y, (tough ? 2.6 : 1.7) + Math.min(1, level * 0.1)), { tough, wander: tough ? 0.35 : 0.85 }); });
      api.banner('MAZE ' + level);
    }
    function boom(b) {
      bombs.splice(bombs.indexOf(b), 1); api.sfx('boom'); const cells = [[b.x, b.y]];
      for (const [dx, dy] of Object.values(DIRS)) for (let i = 1; i <= b.reach; i++) {
        const x = b.x + dx * i, y = b.y + dy * i; if (at(x, y) === '#') break;
        cells.push([x, y]); const other = bombAt(x, y); if (other) other.fuse = Math.min(other.fuse, 0.06);
        if (at(x, y) === 'o') { map[y][x] = '.'; g.score += 10; break; }
        const key = x + ',' + y; if (gifts.has(key)) { gifts.delete(key); break; }
      }
      fires.push({ cells, life: 0.45 });
    }
    g.press = btn => { if (btn !== 'a' || bombs.length >= max) return; const x = Math.round(me.x), y = Math.round(me.y); if (bombAt(x, y) || at(x, y) !== '.') return; bombs.push({ x, y, fuse: 2.1, reach }); api.sfx('brick'); };
    function die() { api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } me.home(); max = Math.max(1, max - 1); safe = 2.5; clock = Math.max(clock, 60); }
    g.update = dt => {
      t += dt; safe -= dt; clock -= dt;
      const want = wantedDir(api.held); if (want?.[0]) face = want[0] < 0;
      me.speed = speed; if (want || me.k) me.move(dt, open, w => (want ? steer(me, want, open)(w) : null));
      for (const b of [...bombs]) if ((b.fuse -= dt) <= 0) boom(b);
      fires.forEach(f => { f.life -= dt; }); fires = fires.filter(f => f.life > 0);
      const burning = o => fires.some(f => f.life > 0.08 && f.cells.some(([x, y]) => Math.abs(x - o.x) < 0.7 && Math.abs(y - o.y) < 0.7));
      for (const o of ghosts) o.move(dt, open, hunt(me, open, { wander: o.wander }));
      ghosts = ghosts.filter(o => { if (!burning(o)) return true; g.score += o.tough ? 400 : 200; api.sfx('wave'); return false; });
      const key = Math.round(me.x) + ',' + Math.round(me.y), gift = at(Math.round(me.x), Math.round(me.y)) === '.' && gifts.get(key);
      if (gift) { gifts.delete(key); g.score += 100; api.sfx('rune'); if (gift === 'bomb') max = Math.min(6, max + 1); if (gift === 'fire') reach = Math.min(6, reach + 1); if (gift === 'shoe') speed = Math.min(6.2, speed + 0.5); }
      if (!ghosts.length && at(exit.x, exit.y) === '.' && Math.hypot(me.x - exit.x, me.y - exit.y) < 0.4) { g.score += 500 * level + Math.floor(clock) * 5; level++; if (level % 3 === 0) g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); load(); return; }
      if (safe <= 0 && (burning(me) || ghosts.some(o => Math.hypot(o.x - me.x, o.y - me.y) < 0.65) || clock <= 0)) { if (clock <= 0) clock = 60; die(); if (g.lives <= 0) return; }
      g.hud = ghosts.length ? 'GHOSTS ' + ghosts.length : 'FIND THE DOOR';
    };
    g.draw = ctx => {
      const [a, b, c] = THEMES[(level - 1) % 4]; box(ctx, 0, 0, W, H, '#14101e'); ctx.translate(OX, TOP);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const v = map[y][x]; if (v === '#') pillar(ctx, x * S, y * S, c); else box(ctx, x * S, y * S, S, S, (x + y) % 2 ? a : b); }
      if (at(exit.x, exit.y) === '.') { sprite(ctx, DOOR8, exit.x * S, exit.y * S, { scale: 2, tint: ghosts.length ? '#555' : '' }); if (!ghosts.length) glow(ctx, exit.x * S + 8, exit.y * S + 8, 20, '255,210,60', 0.5); }
      for (const [key, kind] of gifts) { const [x, y] = key.split(',').map(Number); if (at(x, y) !== '.') continue; box(ctx, x * S + 1, y * S + 1, 14, 14, C.white); box(ctx, x * S + 2, y * S + 2, 12, 12, { bomb: '#2744c8', fire: C.red, shoe: '#1f7a5a' }[kind]); if (kind === 'bomb') box(ctx, x * S + 5, y * S + 5, 6, 6, '#101018'); if (kind === 'fire') { box(ctx, x * S + 6, y * S + 4, 4, 8, C.gold); } if (kind === 'shoe') { box(ctx, x * S + 5, y * S + 4, 3, 7, C.white); box(ctx, x * S + 5, y * S + 9, 7, 3, C.white); } }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (map[y][x] === 'o') crate(ctx, x * S, y * S);
      for (const o of bombs) bomb(ctx, o.x * S, o.y * S, Math.floor(o.fuse * (o.fuse < 0.7 ? 12 : 4)) % 2);
      for (const f of fires) for (const [x, y] of f.cells) { const i = f.life > 0.15 ? 0 : 4; box(ctx, x * S + i, y * S + i, 16 - i * 2, 16 - i * 2, C.red); box(ctx, x * S + 2 + i / 2, y * S + 2 + i / 2, 12 - i, 12 - i, C.gold); box(ctx, x * S + 5, y * S + 5, 6, 6, C.white); }
      for (const o of ghosts) edged(ctx, o.tough ? SKULL8 : GHOST8, o.x * S, o.y * S - 1 + Math.sin(t * 6 + o.hx), {});
      if (!(safe > 0 && Math.floor(t * 10) % 2)) edged(ctx, CHRIS, me.x * S, me.y * S - 5, { flip: face });
    };
    load();
    return g;
  },
};
