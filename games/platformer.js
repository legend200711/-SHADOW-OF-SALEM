/* Side-scrolling engine. A game supplies pictures and levels.
   Level letters: # block, E enemy, T treasure, S spikes, P start, G door. */
import { W, H, TOP, hits, clamp, sprite, box } from './kit.js';

export const ROWS = 11;
const S = 16;
const TILES = { '#': 'block', S: 'spike', G: 'goal' };

function find(level, cols, ch) {
  const out = [];
  [...level].forEach((c, i) => { if (c === ch) out.push([i % cols, Math.floor(i / cols)]); });
  return out;
}

export function platformer(api, { spr, bg, level: getLevel, scenery }) {
  let n = 0, map, cols, hero, enemies, coins, start, cam = 0, safe = 0, clock, t = 0;
  let ground = 0, jumpWant = 0, face = 1;
  const g = { score: 0, lives: 3, hud: '' };
  const at    = (x, y) => (x < 0 || x >= cols) ? '#' : (y < 0 || y >= ROWS) ? '.' : map[y * cols + x];
  const solid = (x, y) => at(x, y) === '#';

  function load() {
    const l = getLevel(n);
    if (!l) { api.over(true); return; }
    cols = l.length / ROWS;
    map = [...l].map(c => '#SG'.includes(c) ? c : '.');
    start = find(l, cols, 'P')[0] || [1, 1];
    coins = find(l, cols, 'T').map(([x, y]) => ({ x: x * S + 3, y: y * S + 3, w: 10, h: 10 }));
    enemies = find(l, cols, 'E').map(([x, y]) => ({ x: x * S + 2, y: y * S + 4, w: 12, h: 12, vx: -26, vy: 0 }));
    clock = 0;
    respawn();
    g.hud = 'LEVEL ' + (n + 1);
    api.banner('LEVEL ' + (n + 1), 1);
  }
  function respawn() { hero = { x: start[0] * S + 3, y: start[1] * S + 2, w: 10, h: 14, vx: 0, vy: 0 }; safe = 1.2; }

  /** Move against the blocks. Returns 'floor', 'roof', 'wall' or ''. */
  function slide(o, dx, dy) {
    let hit = '';
    const touching = () => {
      for (let y = Math.floor(o.y / S); y <= Math.floor((o.y + o.h - 0.01) / S); y++)
        for (let x = Math.floor(o.x / S); x <= Math.floor((o.x + o.w - 0.01) / S); x++) if (solid(x, y)) return [x, y];
      return null;
    };
    o.x += dx;
    let b = touching();
    if (b) { o.x = dx > 0 ? b[0] * S - o.w : (b[0] + 1) * S; hit = 'wall'; }
    o.y += dy;
    b = touching();
    if (b) { o.y = dy > 0 ? b[1] * S - o.h : (b[1] + 1) * S; hit = dy > 0 ? 'floor' : 'roof'; }
    return hit;
  }

  function hurt() {
    if (--g.lives <= 0) { api.over(); return; }
    api.sfx('hit');
    respawn();
  }

  g.press = btn => { if (btn === 'a' || btn === 'up') jumpWant = 0.12; };

  g.update = dt => {
    t += dt; clock += dt; safe -= dt; jumpWant -= dt; ground -= dt;
    const k = api.held, dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (dir) face = dir;
    hero.vx += clamp(dir * 96 - hero.vx, -620 * dt, 620 * dt);
    hero.vy = Math.min(300, hero.vy + 640 * dt);
    if (jumpWant > 0 && ground > 0) { hero.vy = -268; jumpWant = ground = 0; api.sfx('jump'); }
    if (hero.vy < -110 && !k.a && !k.up) hero.vy = -110; // short press, short jump
    const falling = hero.vy > 0;
    const hit = slide(hero, hero.vx * dt, hero.vy * dt);
    if (hit === 'floor') { hero.vy = 0; ground = 0.08; }
    if (hit === 'roof')  hero.vy = 0;

    for (const e of enemies) {
      if (Math.abs(e.x - hero.x) > W) continue;
      e.vy = Math.min(300, e.vy + 640 * dt);
      const bx = e.x, h = slide(e, e.vx * dt, e.vy * dt);
      if (h === 'floor') e.vy = 0;
      const edge = h === 'floor' && !solid(Math.floor((e.vx > 0 ? e.x + e.w : e.x) / S), Math.floor((e.y + e.h + 2) / S));
      if (e.x === bx || h === 'wall' || edge) { e.vx *= -1; if (edge) e.x = bx; }
    }
    enemies = enemies.filter(e => {
      if (e.y > ROWS * S) return false;
      if (!e.dead && hits(hero, e)) {
        if (falling && hero.y + hero.h < e.y + 9) { hero.vy = k.a || k.up ? -250 : -170; g.score += 100; api.sfx('boom'); return false; }
        if (safe <= 0) e.bite = true;
      }
      return true;
    });
    coins = coins.filter(c => { if (!hits(hero, c)) return true; g.score += 50; api.sfx('rune'); return false; });

    const cx = Math.floor((hero.x + 5) / S), cy = Math.floor((hero.y + 10) / S);
    const spiked = at(cx, cy) === 'S' && (hero.y + hero.h) % S > 6;
    if (at(cx, cy) === 'G') {
      g.score += 500 + Math.max(0, Math.floor(120 - clock)) * 5;
      n++; api.sfx('wave'); load();
      return;
    }
    const bitten = enemies.some(e => e.bite);
    enemies.forEach(e => { e.bite = false; });
    if (hero.y > ROWS * S + 10 || bitten || (spiked && safe <= 0)) { hurt(); return; }
    cam = clamp(hero.x - W / 2 + 20, 0, Math.max(0, cols * S - W));
  };

  g.draw = ctx => {
    box(ctx, 0, 0, W, H, bg);
    scenery?.(ctx, cam, n);
    ctx.translate(-Math.round(cam), TOP);
    const from = Math.floor(cam / S);
    for (let y = 0; y < ROWS; y++) for (let x = from; x <= Math.min(cols - 1, from + 16); x++) {
      const c = at(x, y);
      if (c !== '.') sprite(ctx, spr[TILES[c]], x * S, y * S, { scale: 2 });
    }
    coins.forEach(c => sprite(ctx, spr.treasure, c.x - 3, c.y - 3 + Math.sin(t * 4 + c.x) * 1.5, { scale: 2 }));
    enemies.forEach(e => sprite(ctx, spr.enemy, e.x - 2, e.y - 4, { scale: 2, flip: e.vx < 0 }));
    if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, spr.hero, hero.x - 3, hero.y - 2 + (ground > 0 && hero.vx && Math.floor(t * 10) % 2 ? -1 : 0), { scale: 2, flip: face < 0 });
  };
  load();
  return g;
}
