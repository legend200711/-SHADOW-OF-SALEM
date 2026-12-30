/* BROOM RALLY: a race down the night road. Reach each gate before the clock runs out. */
import { W, H, TOP, C, seeded, rnd, clamp, sprite, box, text } from './kit.js';
import { PUMPKIN } from './sprites.js';

const RIDER = ['.....pp.....', '....pppp....', '...pppppp...', '..bbbbbbbb..', '....oooo....', '...oooooo...', '..pppppppp..', '..pppppppp..', '.pp.pppp.pp.', '.....yy.....', '....yyyy....', '....yfyf....'];
const HZ = 84, DEEP = 60, MINE = 15, LEG = 5200, TOPSPEED = 330;
const LANDS = [['#120c3a', '#0f3a22', '#0c2e1b'], ['#2a0c1c', '#4a2a14', '#3c210f'], ['#08202e', '#c8d4ec', '#a8b8d8'], ['#1c0f2e', '#33294a', '#2a213e']];
/** How big things look: 1 right in front of you, near 0 far away. */
const near = z => DEEP / (z + DEEP);

function road(ctx, pos, side, bend, land) {
  const [sky, g1, g2] = LANDS[land];
  box(ctx, 0, 0, W, HZ, sky);
  for (let i = 0; i < 26; i++) box(ctx, (((i * 71 - bend * 30) % W) + W) % W, 20 + (i * 29) % 50, 1, 1, C.white);
  for (let i = 0; i < 8; i++) { const x = (((i * 46 - bend * 55) % 368) + 368) % 368 - 60; for (let k = 0; k < 5; k++) box(ctx, x + k * 6, HZ - 4 - k * 4, 60 - k * 12, 4, g2); }
  for (let y = HZ; y < H; y += 2) {
    const p = (y - HZ + 1) / (H - HZ), z = DEEP / p - DEEP, on = Math.floor((z + pos) / 40) % 2;
    const half = p * 118, mid = W / 2 + bend * 90 * (1 - p) ** 2 - side * half * 0.9;
    box(ctx, 0, y, W, 2, on ? g1 : g2);
    box(ctx, mid - half - half * 0.09, y, half * 2.18, 2, on ? C.white : C.red);
    box(ctx, mid - half, y, half * 2, 2, on ? '#3a3a4c' : '#343446');
    if (on) box(ctx, mid - half * 0.02 - 0.5, y, Math.max(1, half * 0.05), 2, C.gold);
  }
}
/** Screen place of something `z` ahead and `x` across the road. */
function spot(z, x, side, bend) {
  const p = near(z), half = p * 118;
  return { p, x: W / 2 + bend * 90 * (1 - p) ** 2 + (x - side * 0.9) * half, y: HZ + p * (H - HZ) };
}

export default {
  id: 'broomRally', title: 'Broom Rally', era: 'nintendo',
  blurb: 'Race your broom down the night road, past the other witches, gate after gate.',
  help: 'Hold A or up to speed up, down to brake, left and right to steer. Reach the gate before time runs out. Stay on the road.',
  art(ctx, t) { road(ctx, t * 200, 0, Math.sin(t * 0.5), 0); sprite(ctx, RIDER, 104, 124, { scale: 4 }); },
  create(api) {
    let pos = 0, v = 0, x = 0, bend = 0, leg = 1, clock = 38, others = [], things = [], t = 0, crash = 0, passed = 0, gate = LEG, r = seeded(99), nextBend = 300, want = 0, coming = 200;
    const g = { score: 0, hud: '' };
    g.update = dt => {
      t += dt; clock -= dt; crash -= dt;
      const k = api.held, off = Math.abs(x) > 1.02, cap = off ? 110 : TOPSPEED;
      if (crash <= 0) v += (k.a || k.up ? (v < cap ? 130 : -260) : -90) * dt;
      if (k.down) v -= 260 * dt;
      v = clamp(v, 0, TOPSPEED);
      const go = v * dt, f = v / TOPSPEED;
      pos += go;
      x = clamp(x + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 1.7 * Math.min(1, f * 1.6) * dt - bend * f * f * 0.72 * dt, -1.5, 1.5);
      if (pos > nextBend) { want = (r() * 2 - 1) * Math.min(1, 0.55 + leg * 0.09); if (r() < 0.3) want = 0; nextBend = pos + 500 + r() * 900; }
      bend += clamp(want - bend, -0.7 * dt, 0.7 * dt) * Math.max(0.2, f);
      if (pos > coming) {
        coming = pos + Math.max(110, 260 - leg * 18) * rnd(0.7, 1.3);
        if (Math.random() < 0.7) others.push({ z: 620, x: rnd(-0.75, 0.75), v: rnd(120, 185), drift: rnd(-0.12, 0.12) * Math.min(3, leg) });
        else things.push({ z: 620, x: rnd(-0.8, 0.8), w: 0.16 });
        things.push({ z: 620, x: (Math.random() < 0.5 ? -1 : 1) * rnd(1.35, 2.2), tree: true, w: 0.2 });
      }
      for (const o of others) { o.z += o.v * dt - go; o.x += o.drift * dt; if (Math.abs(o.x) > 0.8) o.drift *= -1; if (!o.done && o.z < MINE - 12) { o.done = true; passed++; g.score += 50; } }
      for (const o of things) o.z -= go;
      if (crash <= 0) for (const o of [...others, ...things]) if (Math.abs(o.z - MINE) < 7 && Math.abs(o.x - x * 0.9) < 0.2 + (o.w || 0.12)) {
        crash = 1; v *= 0.25; o.z = -50; o.done = true; api.sfx('hit'); break;
      }
      others = others.filter(o => o.z > -20 && o.z < 900); things = things.filter(o => o.z > -20);
      g.score += go / 20;
      if (pos >= gate) { leg++; gate += LEG; clock = Math.min(60, clock + Math.max(21, 27 - leg * 0.8)); g.score += 500; api.sfx('wave'); api.banner('GATE ' + (leg - 1) + '!', 0.7); }
      g.hud = 'TIME ' + Math.max(0, Math.ceil(clock));
      if (clock <= 0) { g.score = Math.floor(g.score); api.over(false, 'OUT OF TIME'); }
    };
    g.draw = ctx => {
      road(ctx, pos, x, bend, (leg - 1) % LANDS.length);
      const gz = gate - pos + MINE;
      const all = [...things, ...others, ...(gz < 900 ? [{ z: gz, gate: true, x: 0 }] : []), { z: MINE, me: true }].filter(o => o.z > -8).sort((a, b) => b.z - a.z);
      for (const o of all) {
        if (o.me) { if (!(crash > 0 && Math.floor(t * 12) % 2)) sprite(ctx, RIDER, W / 2 - 18 + (api.held.right ? 3 : 0) - (api.held.left ? 3 : 0), H - 46 + Math.sin(t * 9) * 1.5, { scale: 3 }); continue; }
        const { p, x: sx, y } = spot(o.z, o.x, x, bend);
        if (o.gate) { const h = p * 118; box(ctx, sx - h - 4 * p, y - 90 * p, 8 * p + 1, 90 * p, C.gold); box(ctx, sx + h - 4 * p, y - 90 * p, 8 * p + 1, 90 * p, C.gold); box(ctx, sx - h, y - 90 * p, h * 2, 16 * p + 1, C.pink); continue; }
        if (o.tree) { box(ctx, sx - 3 * p, y - 30 * p, 7 * p + 1, 30 * p, C.brown); for (let i = 0; i < 4; i++) box(ctx, sx - (22 - i * 5) * p, y - (38 + i * 13) * p, (44 - i * 10) * p + 1, 14 * p + 1, '#0a2414'); continue; }
        const s = Math.max(1, Math.round(p * 4)), art = o.v ? RIDER : PUMPKIN;
        sprite(ctx, art, sx - art[0].length * s / 2, y - art.length * s, { scale: s, tint: '' });
      }
      const f = Math.round(v / TOPSPEED * 20);
      box(ctx, 6, TOP + 6, 84, 8, '#000'); for (let i = 0; i < f; i++) box(ctx, 8 + i * 4, TOP + 8, 3, 4, i > 15 ? C.red : i > 10 ? C.gold : C.green);
      text(ctx, 'PASSED ' + passed, W - 6, TOP + 6, C.white, 'right');
    };
    api.banner('READY... GO!');
    return g;
  },
};
