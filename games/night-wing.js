/* NIGHT WING: a flying broom, a sky full of trouble, and a dragon at the end of each stage. */
import { W, H, TOP, C, hits, rnd, clamp, sprite, edged, box, sky, text } from './kit.js';
import { BAT8, SKULL8, GHOST8 } from './sprites.js';

const BROOM = ['...pp.......', '..pppp......', '.bbbbbb.....', '..ssss......', '.pppppp.....', 'yoooooooooow', 'yy..kk......'];
const DRAKE = ['..........rr....', '.rr......rrrr...', '.rrrr...rr.rr...', '..rrrr.rr.......', 'yrrkrrrrr.......', 'rrrrrrrrrrr.....', 'wrwrrrrrrrrrr..r', '.ffff.rrrrrrrrrr', '......rr..rrrrr.', '.....yy...yy....'];
const SKIES = [['#080a2a', '#3a2a7a'], ['#1a0820', '#8a3050'], ['#04201c', '#1a6a5a'], ['#0a1030', '#4a6ab0']];

function clouds(ctx, d, s) {
  sky(ctx, ...SKIES[s % SKIES.length], TOP, H);
  for (let i = 0; i < 24; i++) box(ctx, (((i * 53 - d * 0.1) % W) + W) % W, 20 + (i * 41) % 130, 1, 1, C.white);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const x = (((i * 74 + k * 31 - d * (0.25 + k * 0.35)) % 444) + 444) % 444 - 90, y = 150 + k * 13; box(ctx, x, y, 84, 50, ['#2a2860', '#1c1a48', '#100e30'][k]); box(ctx, x + 12, y - 7, 48, 8, ['#2a2860', '#1c1a48', '#100e30'][k]); }
}

export default {
  id: 'nightWing', title: 'Night Wing', era: 'sega',
  blurb: 'Fly through the night sky, power up your magic and bring down the dragon.',
  help: 'Arrows to fly in every direction. Hold A to cast. Catch the stars to make your magic stronger.',
  art(ctx, t) { clouds(ctx, t * 80, 0); edged(ctx, BROOM, 28, 104 + Math.sin(t * 2) * 5, { scale: 5 }); for (let i = 0; i < 3; i++) box(ctx, 96 + i * 20 + (t * 60) % 20, 128 + Math.sin(t * 2) * 5, 11, 4, C.green); edged(ctx, DRAKE, 164, 86 + Math.sin(t * 1.4) * 6, { scale: 5 }); },
  create(api) {
    let stage = 1, d = 0, x = 30, y = 95, power = 1, reload = 0, safe = 2, foes = [], shots = [], drops = [], stars = [], bits = [], boss = null, next = 1, t = 0, came = 0;
    const g = { score: 0, lives: 3, hud: '' };
    const quota = () => 9 + stage * 2;
    function group() {
      came++; next = Math.max(0.9, 2.3 - stage * 0.14);
      const k = Math.floor(rnd(0, 3)), at = rnd(40, 150);
      if (k === 0) for (let i = 0; i < 5; i++) foes.push({ kind: 'bat', x: W + 10 + i * 20, y: at, base: at, w: 14, h: 12, hp: 1, v: 78 + stage * 4 });
      if (k === 1) for (let i = 0; i < 3; i++) foes.push({ kind: 'ghost', x: W + 10 + i * 26, y: rnd(30, 165), w: 14, h: 14, hp: 2, v: 48 + stage * 3, shoot: rnd(0.6, 2) });
      if (k === 2) foes.push({ kind: 'skull', x: W + 10, y: at, w: 28, h: 28, hp: 7 + stage, v: 28, shoot: 1.2 });
    }
    const aim = (o, v) => { const dx = x + 10 - o.x, dy = y + 6 - o.y, l = Math.hypot(dx, dy) || 1; drops.push({ x: o.x, y: o.y, w: 5, h: 5, vx: dx / l * v, vy: dy / l * v }); };
    g.update = dt => {
      t += dt; d += 60 * dt; reload -= dt; safe -= dt;
      const k = api.held;
      x = clamp(x + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 115 * dt, 2, W - 60); y = clamp(y + ((k.down ? 1 : 0) - (k.up ? 1 : 0)) * 115 * dt, TOP + 4, H - 20);
      if (k.a && reload <= 0) {
        reload = 0.19; api.sfx('shoot');
        const ways = [[0], [-3, 3], [-6, 0, 6], [-6, -2, 2, 6]][power - 1];
        for (const o of ways) shots.push({ x: x + 22, y: y + 7 + o, w: 8, h: 3, vy: power > 2 ? o * 5 : 0 });
      }
      if (boss) {
        boss.x += clamp(168 - boss.x, -60 * dt, 60 * dt); boss.y = 80 + Math.sin(t * (0.8 + stage * 0.06)) * 52; boss.shoot -= dt;
        if (boss.shoot <= 0 && boss.x < 190) {
          boss.shoot = Math.max(0.75, 1.7 - stage * 0.1);
          if (Math.random() < 0.5) aim({ x: boss.x, y: boss.y + 20 }, 105); else for (let i = -2; i <= 2; i++) drops.push({ x: boss.x, y: boss.y + 22, w: 5, h: 5, vx: -88, vy: i * 26 });
        }
      } else if (came < quota()) { if ((next -= dt) <= 0) group(); }
      else if (!foes.length) { boss = { x: W + 20, y: 80, w: 62, h: 38, hp: 40 + stage * 14, full: 40 + stage * 14, shoot: 2 }; api.banner('THE DRAGON!'); }
      for (const f of foes) {
        f.x -= f.v * dt;
        if (f.kind === 'bat') f.y = f.base + Math.sin(t * 4 + f.x / 26) * 16;
        if (f.shoot !== undefined && f.x < W && f.x > 90 && (f.shoot -= dt) <= 0) { f.shoot = rnd(1.8, 3); aim({ x: f.x, y: f.y + f.h / 2 }, 75 + stage * 4); }
      }
      shots.forEach(s => { s.x += 270 * dt; s.y += s.vy * dt; });
      shots = shots.filter(s => {
        if (boss && hits(s, boss)) { boss.hp--; boss.flash = 0.06; if (boss.hp <= 0) { g.score += 2000 * stage; for (let i = 0; i < 40; i++) bits.push({ x: boss.x + rnd(0, 60), y: boss.y + rnd(0, 40), life: rnd(0.3, 1) }); boss = null; drops = []; came = 0; stage++; next = 2; if (g.lives < 6) g.lives++; api.sfx('wave'); api.banner('STAGE ' + stage); } return false; }
        const f = foes.find(f => hits(s, f));
        if (!f) return s.x < W;
        if (--f.hp <= 0) { foes.splice(foes.indexOf(f), 1); g.score += { bat: 50, ghost: 100, skull: 400 }[f.kind]; api.sfx('boom'); for (let i = 0; i < 6; i++) bits.push({ x: f.x + rnd(0, f.w), y: f.y + rnd(0, f.h), life: 0.35 }); if (f.kind === 'skull' || Math.random() < 0.05) stars.push({ x: f.x, y: f.y, w: 12, h: 12 }); }
        else f.flash = 0.06;
        return false;
      });
      for (const f of [...foes, boss]) if (f) f.flash = (f.flash || 0) - dt;
      drops.forEach(o => { o.x += o.vx * dt; o.y += o.vy * dt; }); drops = drops.filter(o => o.x > -8 && o.x < W + 8 && o.y > TOP && o.y < H);
      foes = foes.filter(f => f.x > -30); bits.forEach(b => { b.life -= dt; }); bits = bits.filter(b => b.life > 0);
      const me = { x: x + 4, y: y + 3, w: 13, h: 8 };
      stars = stars.filter(s => { s.x -= 34 * dt; if (hits(s, { x, y: y - 2, w: 24, h: 18 })) { power = Math.min(4, power + 1); g.score += 200; api.sfx('rune'); return false; } return s.x > -12; });
      if (safe <= 0 && (drops.some(o => hits(o, me)) || foes.some(f => hits(f, me)) || (boss && hits(boss, me)))) {
        if (--g.lives <= 0) { api.over(); return; }
        safe = 2.5; power = Math.max(1, power - 1); drops = []; x = 20; api.sfx('hit');
      }
      g.hud = 'STAGE ' + stage;
    };
    g.draw = ctx => {
      clouds(ctx, d, stage - 1);
      for (const f of foes) { const o = { tint: f.flash > 0 ? C.white : '' }; if (f.kind === 'bat') edged(ctx, BAT8, f.x - 1, f.y - 1, o); if (f.kind === 'ghost') edged(ctx, GHOST8, f.x - 1, f.y - 1, o); if (f.kind === 'skull') edged(ctx, SKULL8, f.x - 2, f.y - 2, { ...o, scale: 4 }); }
      if (boss) { edged(ctx, DRAKE, boss.x - 1, boss.y - 1, { scale: 4, tint: boss.flash > 0 ? C.white : '' }); box(ctx, 128, 22, 122, 6, '#000'); box(ctx, 129, 23, Math.max(0, boss.hp / boss.full * 120), 4, C.red); text(ctx, 'DRAGON', 80, 21, C.white); }
      for (const s of stars) { box(ctx, s.x + 4, s.y, 4, 12, C.gold); box(ctx, s.x, s.y + 4, 12, 4, C.gold); box(ctx, s.x + 4, s.y + 4, 4, 4, C.white); }
      for (const s of shots) { box(ctx, s.x, s.y, 8, 3, C.green); box(ctx, s.x + 5, s.y, 3, 3, C.white); }
      for (const o of drops) { box(ctx, o.x - 1, o.y - 1, 7, 7, C.red); box(ctx, o.x + 1, o.y + 1, 3, 3, C.gold); }
      for (const b of bits) { const s = 3 + b.life * 8; box(ctx, b.x - s / 2, b.y - s / 2, s, s, b.life > 0.2 ? C.gold : C.red); }
      if (!(safe > 0 && Math.floor(t * 10) % 2)) edged(ctx, BROOM, x, y);
    };
    api.banner('STAGE 1');
    return g;
  },
};
