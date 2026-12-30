/* FROST RUN: Chris's sister on a sled, straight down the mountain. */
import { W, H, TOP, C, rnd, clamp, hits, edged, box } from './kit.js';
import { SISTER } from './sprites.js';

function tree(ctx, x, y) { box(ctx, x + 7, y + 20, 5, 6, C.brown); for (let i = 0; i < 3; i++) { box(ctx, x + 4 - i * 2, y + i * 7, 11 + i * 4, 8, i % 2 ? '#1c5a3c' : '#17492f'); box(ctx, x + 5 - i * 2, y + i * 7, 7, 2, C.white); } }
function snow(ctx, d) { box(ctx, 0, 0, W, H, '#dfe8fa'); for (let i = 0; i < 40; i++) box(ctx, (i * 71) % W, (((i * 53 - d) % 200) + 200) % 200, 8, 2, '#c4d2ee'); }
function sled(ctx, x, y, s = 2, lean = 0) { box(ctx, x - 1 * s, y + 9 * s, 11 * s, 2 * s, C.red); box(ctx, x - 2 * s, y + 11 * s, 13 * s, s, '#6a3a1c'); edged(ctx, SISTER, x + lean * s, y, { scale: s }); }

export default {
  id: 'frostRun', title: 'Frost Run', era: 'sega',
  blurb: "Chris's sister takes the fast way down. Through the flags, round the trees.",
  help: 'Left and right to steer. Down to go faster, up to brake. Go between the flags for more time. Ramps fly you over trees.',
  art(ctx, t) { snow(ctx, t * 120); tree(ctx, 22, 96); tree(ctx, 214, 72); tree(ctx, 196, 140); sled(ctx, 106 + Math.sin(t * 2) * 10, 92, 5, Math.cos(t * 2) * 0.6); },
  create(api) {
    let d = 0, x = 118, vx = 0, v = 70, air = 0, safe = 2, t = 0, clock = 32, next = 260, side = 0, gates = 0, row = 0, things = [], trail = [];
    const g = { score: 0, lives: 3, hud: '' };
    let path = 128; // the open way down; nothing grows on it
    function plant() {
      while (next < d + 420) {
        const hard = Math.min(1, next / 14000), was = path;
        path = clamp(path + rnd(-52, 52), 46, W - 46); row++;
        const wide = 46 - hard * 16;
        if (row % 5 === 0) things.push({ kind: 'gate', x: path, y: next, half: 34 - hard * 10 });
        else {
          for (let i = 0; i < 3 + Math.floor(hard * 3); i++) { const tx = rnd(-6, W - 14); if (Math.abs(tx + 9 - path) > wide && Math.abs(tx + 9 - was) > wide * 0.8) things.push({ kind: Math.random() < 0.75 ? 'tree' : 'rock', x: tx, y: next + rnd(-12, 12) }); }
          if (Math.random() < 0.16) things.push({ kind: 'ramp', x: path - 14, y: next }); else if (Math.random() < 0.4) things.push({ kind: 'gem', x: path - 5, y: next });
        }
        next += 74;
      }
    }
    g.update = dt => {
      t += dt; clock -= dt; safe -= dt; air -= dt;
      const k = api.held, dir = (k.right ? 1 : 0) - (k.left ? 1 : 0), top = Math.min(190, 118 + d / 160);
      side += clamp(dir - side, -6 * dt, 6 * dt);
      v += clamp((k.down || k.a ? top * 1.3 : k.up ? 55 : top) - v, -170 * dt, 60 * dt);
      vx = side * 145; x = clamp(x + vx * dt, 2, W - 22); d += v * dt;
      plant();
      const me = { x: x + 3, y: d + 78, w: 13, h: 9 };
      for (const o of things) {
        if (o.gone) continue;
        if (o.kind === 'gate') { if (o.y < d + 84) { o.gone = true; o.hit = Math.abs(x + 9 - o.x) < o.half; if (o.hit) { gates++; clock = Math.min(45, clock + Math.max(3.4, 6 - d / 6000)); g.score += 100 + Math.min(10, gates) * 20; api.sfx('rune'); } else { gates = 0; api.sfx('back'); } } continue; }
        if (air > 0) continue;
        const b = { x: o.x + 3, y: o.y + (o.kind === 'tree' ? 14 : 2), w: o.kind === 'ramp' ? 24 : 13, h: 10 };
        if (!hits(me, b)) continue;
        if (o.kind === 'ramp') { air = 0.95; g.score += 50; api.sfx('jump'); o.gone = true; }
        else if (o.kind === 'gem') { g.score += 75; api.sfx('rune'); o.gone = o.eaten = true; }
        else if (safe <= 0) { o.gone = true; v = 25; safe = 2; gates = 0; api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } }
      }
      things = things.filter(o => o.y > d - 40 && !o.eaten);
      if (air <= 0) trail.push([x + 9, d + 90]); trail = trail.filter(p => p[1] > d - 10).slice(-70);
      g.score += v * dt / 10; g.hud = 'TIME ' + Math.max(0, Math.ceil(clock));
      if (clock <= 0) api.over(false, 'OUT OF TIME');
    };
    g.draw = ctx => {
      snow(ctx, d);
      for (const [a, b] of trail) { box(ctx, a - 7, b - d + 8, 2, 4, '#b4c4e4'); box(ctx, a + 5, b - d + 8, 2, 4, '#b4c4e4'); }
      const fly = air > 0 ? Math.sin((0.95 - air) / 0.95 * 3.14) * 26 : 0; let shown = false;
      const rider = () => { shown = true; if (fly) box(ctx, x, 94, 20, 5, 'rgba(60,80,130,.35)'); if (!(safe > 0 && Math.floor(t * 10) % 2)) sled(ctx, x + 1, 68 - fly, 2, side); };
      for (const o of [...things].sort((a, b) => a.y - b.y)) {
        const y = o.y - d; if (!shown && y + 22 > 92) rider();
        if (y > H) continue;
        if (o.kind === 'tree') tree(ctx, o.x, y);
        if (o.kind === 'rock') { box(ctx, o.x, y + 3, 18, 10, '#6a7090'); box(ctx, o.x + 3, y, 11, 5, '#8890b0'); box(ctx, o.x + 4, y, 7, 2, C.white); }
        if (o.kind === 'ramp') for (let i = 0; i < 5; i++) box(ctx, o.x, y + i * 3, 28, 3, i % 2 ? C.blue : '#3a78d0');
        if (o.kind === 'gem') { box(ctx, o.x + 3, y, 5, 11, C.purple); box(ctx, o.x, y + 3, 11, 5, C.purple); }
        if (o.kind === 'gate') for (const s of [-1, 1]) { box(ctx, o.x + s * o.half - 1, y - 14, 3, 20, '#444'); box(ctx, o.x + s * o.half + 2, y - 14, 11, 8, o.gone ? (o.hit ? C.green : C.grey) : s < 0 ? C.red : '#2744c8'); }
      }
      if (!shown) rider();
      ctx.fillStyle = C.white; for (let i = 0; i < 14; i++) ctx.fillRect((i * 37 + t * 30) % W, TOP + (i * 61 + t * 50) % 176, 2, 2);
    };
    plant();
    api.banner('DOWN WE GO!');
    return g;
  },
};
