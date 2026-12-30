/* MOON FISHING: lower the hook, catch what glows, keep away from the jellyfish. */
import { W, H, TOP, C, rnd, clamp, sprite, edged, box, sky, text } from './kit.js';
import { CHRIS, FISH, SKULL8 } from './sprites.js';

const TOPW = 62, BED = 184;
const JELLY = ['..mmmm..', '.mmwmmm.', 'mmmmmmmm', 'mkmmmkmm', 'mmmmmmmm', '.m.mm.m.', 'm..m.m..', '.m..m..m'];
const GOLD = FISH.map(r => r.replace(/w/g, 'y')), REEF = FISH.map(r => r.replace(/w/g, 'f')), EEL = ['..........nn', 'nnnnnnnnnnnk', '.nnnnnnnnnnn'];
const KINDS = [{ art: FISH, pay: 20, v: 26, from: 74, to: 112 }, { art: REEF, pay: 40, v: 40, from: 98, to: 142 }, { art: EEL, pay: 80, v: 62, from: 126, to: 172 }, { art: GOLD, pay: 250, v: 88, from: 150, to: 172 }];

function lake(ctx, t, n = 0) {
  sky(ctx, ...[['#141a50', '#5a5ab0'], ['#2a1450', '#b05a9a'], ['#0a2a4a', '#4a9ab0']][n % 3], 0, TOPW, 8); for (const [w, h] of [[22, 14], [14, 22]]) box(ctx, 208 - w / 2, 34 - h / 2, w, h, '#fff4c8');
  for (let i = 0; i < 7; i++) box(ctx, i * 40 - 10, 52 - (i * 7) % 9, 34, 12, '#1a2a4a');
  sky(ctx, '#2a78c8', '#0a1a50', TOPW, H, 10); for (let i = 0; i < 16; i++) box(ctx, i * 17 + Math.sin(t * 2 + i) * 3, TOPW + (i % 3) * 3, 9, 1, '#8ad0ff');
  for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) box(ctx, i * 30 + 8 + Math.sin(t * 1.5 + k + i) * 2, BED - 4 - k * 5, 3, 6, '#1f8a5a');
  box(ctx, 0, BED, W, 10, '#c8a060'); for (let i = 0; i < 14; i++) box(ctx, i * 19, BED + 2 + (i % 2) * 2, 5, 2, '#a07c44');
}
function boat(ctx, x, y) { edged(ctx, CHRIS, x - 14, y - 22); box(ctx, x - 22, y - 7, 44, 5, C.brown); box(ctx, x - 18, y - 2, 36, 5, '#5a2c16'); box(ctx, x + 2, y - 16, 16, 2, '#d8a860'); }

export default {
  id: 'moonFishing', title: 'Moon Fishing', era: 'gbcolor',
  blurb: 'A quiet lake, a small boat, and golden fish a long way down.',
  help: 'Left and right to row. Hold A to let the hook down, let go to pull it up. Bring fish to the boat. Jellyfish and bones cut your line.',
  art(ctx, t) { lake(ctx, t); ctx.save(); ctx.translate(112, 62 + Math.sin(t * 2) * 1.5); ctx.scale(1.6, 1.6); boat(ctx, 0, 0); ctx.restore(); box(ctx, 140, 40, 1, 84, C.white); edged(ctx, GOLD, 132, 118, { scale: 3 }); edged(ctx, FISH, 30 + (t * 14) % 60, 108, { scale: 3, flip: true }); edged(ctx, JELLY, 200, 112 + Math.sin(t * 2) * 5, { scale: 3 }); },
  create(api) {
    let night = 1, x = 100, hook = 0, load = [], fish = [], bad = [], left, caught, goal, t = 0, next = 0, safe = 0, pops = [], ready = false;
    const g = { score: 0, lives: 3, hud: '' }, rod = () => ({ x: x + 18, y: TOPW - 14 + hook });
    function start() { left = 60; caught = 0; goal = Math.min(24, 6 + night * 2); fish = []; bad = []; load = []; hook = 0; for (let i = 0; i < 6; i++) add(true); for (let i = 0; i < Math.min(6, 1 + night); i++) hazard(true); api.banner(`NIGHT ${night}: ${goal} FISH`, 1.8); }
    function add(any) { const r = Math.random(), k = r < 0.4 ? 0 : r < 0.72 ? 1 : r < 0.93 ? 2 : 3, K = KINDS[k], d = Math.random() < 0.5 ? 1 : -1; fish.push({ k, d, x: any ? rnd(0, W) : d > 0 ? -20 : W + 20, y: rnd(K.from, K.to), v: K.v * rnd(0.8, 1.2) * (1 + night * 0.04), w: rnd(0, 6) }); }
    function hazard(any) { const d = Math.random() < 0.5 ? 1 : -1; bad.push({ d, bone: Math.random() < 0.35, x: any ? rnd(0, W) : d > 0 ? -16 : W + 16, y: rnd(92, 168), v: rnd(12, 24) + night * 1.5, w: rnd(0, 6) }); }
    g.press = btn => { if (btn === 'a') ready = true; };
    g.update = dt => {
      t += dt; left -= dt; safe -= dt; next -= dt; const k = api.held;
      x = clamp(x + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * (hook > 24 ? 48 : 82) * dt, 24, W - 28);
      hook = clamp(hook + (k.a && ready ? 82 : -(96 - load.length * 12)) * dt, 0, BED - TOPW + 8);
      const h = rod();
      if (next <= 0) { next = 0.7; if (fish.length < 9) add(); if (bad.length < Math.min(6, 1 + night)) hazard(); }
      for (const f of fish) { f.x += f.d * f.v * dt; f.y += Math.sin(t * 2 + f.w) * 5 * dt; }
      fish = fish.filter(f => { if (load.length < 3 && hook > 20 && Math.abs(f.x - h.x) < 10 && Math.abs(f.y - h.y) < 8) { load.push(f.k); api.sfx('rune'); return false; } return f.x > -30 && f.x < W + 30; });
      for (const b of bad) { b.x += b.d * b.v * dt; b.y += Math.sin(t * 1.6 + b.w) * 9 * dt; if (safe <= 0 && hook > 20 && Math.abs(b.x - h.x) < 10 && Math.abs(b.y - h.y) < 10) { safe = 1.5; load = []; hook = 0; ready = false; api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } pops.push({ x: h.x, y: h.y, s: 'SNAP!', life: 1 }); } }
      bad = bad.filter(b => b.x > -24 && b.x < W + 24);
      if (hook <= 2 && load.length) { const pay = load.reduce((s, k) => s + KINDS[k].pay, 0) * load.length; g.score += pay; caught += load.length; pops.push({ x, y: 34, s: '+' + pay, life: 1.1 }); load = []; api.sfx('wave'); }
      pops.forEach(p => { p.life -= dt; p.y -= 12 * dt; }); pops = pops.filter(p => p.life > 0);
      g.hud = `${caught}/${goal} TIME ${Math.max(0, Math.ceil(left))}`;
      if (caught >= goal) { g.score += Math.floor(left) * 10 + night * 200; night++; if (night % 3 === 0) g.lives = Math.min(5, g.lives + 1); start(); }
      else if (left <= 0) { if (--g.lives <= 0) { api.over(false, 'MORNING IS HERE'); return; } api.sfx('over'); start(); }
    };
    g.draw = ctx => {
      lake(ctx, t, night - 1); const h = rod();
      for (const f of fish) edged(ctx, KINDS[f.k].art, f.x - KINDS[f.k].art[0].length, f.y - KINDS[f.k].art.length, { flip: f.k === 2 ? f.d < 0 : f.d > 0 });
      for (const b of bad) edged(ctx, b.bone ? SKULL8 : JELLY, b.x - 8, b.y - 8);
      box(ctx, h.x, TOPW - 16, 1, h.y - TOPW + 16, C.white); box(ctx, h.x - 1, h.y, 3, 4, C.gold); box(ctx, h.x - 4, h.y + 4, 6, 2, C.gold); box(ctx, h.x - 4, h.y + 1, 2, 3, C.gold);
      load.forEach((k, i) => sprite(ctx, KINDS[k].art, h.x - 8 + (i - 1) * 5, h.y + 4 + i * 5, { scale: 2 }));
      boat(ctx, x, TOPW + Math.sin(t * 2) * 1.2);
      for (const p of pops) { text(ctx, p.s, p.x + 1, p.y + 1, '#000', 'center'); text(ctx, p.s, p.x, p.y, C.gold, 'center'); }
    };
    start();
    return g;
  },
};
