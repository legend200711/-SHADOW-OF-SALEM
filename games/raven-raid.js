/* RAVEN RAID: fixed-screen shooter with diving ravens. */
import { W, H, TOP, C, hits, rnd, pick, clamp, sprite, box, stars, glow } from './kit.js';
import { RAVEN8, BAT8, WITCH8 } from './sprites.js';

const BROOM = ['...pp.....', '..pppp....', '.bbbbbb...', '..ssss....', '.pppppp...', 'ooooooooyy', '........yy'];

export default {
  id: 'ravenRaid', title: 'Raven Raid', era: 'atari',
  blurb: 'Shoot down the flock before it reaches Salem.',
  help: 'Left and right to fly. Hold A to cast.',
  art(ctx, t) {
    stars(ctx, t);
    for (let i = 0; i < 4; i++) sprite(ctx, i % 2 ? BAT8 : RAVEN8, 40 + i * 48 + Math.sin(t) * 6, 72 + (i % 2) * 12, { scale: 4 });
    box(ctx, 126, 112, 4, 14, C.green);
    sprite(ctx, BROOM, 108, 130, { scale: 4 });
  },
  create(api) {
    let wave = 1, t = 0, x = W / 2 - 8, safe = 0, reload = 0, birds, shots, drops, sway;
    const g = { score: 0, lives: 3, hud: '' };

    function startWave() {
      birds = []; shots = []; drops = []; sway = 0;
      const rows = Math.min(5, 2 + Math.ceil(wave / 2));
      for (let r = 0; r < rows; r++) for (let c = 0; c < 8; c++)
        birds.push({ hx: 32 + c * 24, hy: TOP + 10 + r * 17, x: 0, y: -20, w: 14, h: 11, kind: r === 0 ? 1 : 0, dive: 0 });
      g.hud = 'WAVE ' + wave;
      api.banner('WAVE ' + wave);
    }

    g.update = dt => {
      t += dt; sway += dt; reload -= dt; safe -= dt;
      const k = api.held;
      x = clamp(x + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 120 * dt, 2, W - 22);
      if (k.a && reload <= 0 && shots.length < 4) { shots.push({ x: x + 9, y: H - 30, w: 2, h: 7 }); reload = 0.26; api.sfx('shoot'); }

      const diving = birds.filter(b => b.dive).length;
      if (birds.length && diving < Math.min(4, 1 + wave / 2) && Math.random() < dt * (0.5 + wave * 0.12)) {
        const b = pick(birds.filter(b => !b.dive));
        if (b) { b.dive = 0.01; b.vx = 0; }
      }
      for (const b of birds) {
        const hx = b.hx + Math.sin(sway * 1.1) * 14;
        if (b.dive) {
          b.dive += dt;
          b.y += (62 + wave * 5) * dt;
          b.x += clamp(x - b.x, -1, 1) * (26 + wave * 2) * dt + Math.sin(b.dive * 6) * 60 * dt;
          if (b.y > H) { b.dive = 0; b.y = -12; b.x = hx; }
        } else {
          b.x = hx;
          b.y += clamp(b.hy - b.y, -80 * dt, 80 * dt);
        }
        if (Math.random() < dt * (b.dive ? 0.5 : 0.02) && b.y > TOP && b.y < 130) drops.push({ x: b.x + 6, y: b.y + 10, w: 3, h: 5 });
      }
      shots.forEach(s => { s.y -= 230 * dt; });
      drops.forEach(d => { d.y += (80 + wave * 4) * dt; });
      shots = shots.filter(s => {
        const b = birds.find(b => hits(s, b));
        if (!b) return s.y > TOP;
        birds.splice(birds.indexOf(b), 1);
        g.score += (b.kind ? 80 : 50) * (b.dive ? 2 : 1);
        api.sfx('boom');
        return false;
      });
      drops = drops.filter(d => d.y < H);
      const me = { x: x + 4, y: H - 21, w: 12, h: 11 };
      if (safe <= 0 && (drops.some(d => hits(d, me)) || birds.some(b => hits(b, me)))) {
        if (--g.lives <= 0) { api.over(); return; }
        api.sfx('hit'); safe = 2; drops = [];
      }
      if (!birds.length) { g.score += 200 + wave * 50; wave++; api.sfx('wave'); startWave(); }
    };

    g.draw = ctx => {
      stars(ctx, t);
      box(ctx, 0, H - 6, W, 6, '#12082a');
      for (let i = 0; i < 16; i++) box(ctx, i * 17, H - 9 - (i * 7) % 5, 9, 9, '#12082a');
      for (const b of birds) sprite(ctx, b.kind ? BAT8 : RAVEN8, b.x - 1, b.y, { scale: 2 });
      for (const s of shots) box(ctx, s.x, s.y, 2, 7, C.green);
      for (const d of drops) box(ctx, d.x, d.y, 3, 5, C.red);
      if (!(safe > 0 && Math.floor(t * 8) % 2)) { glow(ctx, x + 10, H - 16, 18, '168,85,247', 0.25); sprite(ctx, BROOM, x, H - 24, { scale: 2 }); }
    };
    startWave();
    return g;
  },
};
