/* SALEM RUN: side-scrolling jump and run. Levels are generated, the same for everyone. */
import { W, H, C, seeded, sprite, box, glow } from './kit.js';
import { platformer, ROWS } from './platformer.js';
import { WITCH8, SLIME8, COIN8, DOOR8, SPIKE8 } from './sprites.js';

const SOIL = ['tttttttt', 'nntntnnt', 'oooooooo', 'ookooooo', 'oooooook', 'oooooooo', 'okoooooo', 'oooookoo'];

/** Built only from pieces the hero can always clear: gaps up to 3 wide, walls up to 2 high. */
export function makeLevel(n) {
  const r = seeded(1692 + n * 101), int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const cols = [];
  const col = (o = {}) => { const c = Array(ROWS).fill('.'); if (!o.gap) c[9] = c[10] = '#'; for (const [y, ch] of o.put || []) c[y] = ch; cols.push(c); };
  const run = k => { for (let i = 0; i < k; i++) col(); };

  run(2); col({ put: [[8, 'P']] }); run(5);
  const pieces = 9 + Math.min(9, n * 2);
  for (let i = 0; i < pieces; i++) {
    const kind = int(0, n ? 6 : 4);
    if (kind === 0) for (let k = int(2, n > 1 ? 3 : 2); k > 0; k--) col({ gap: true, put: [[6, 'T']] });
    if (kind === 1) { const h = int(1, 2); for (let k = 0; k < 3; k++) col({ put: [...Array(h)].map((_, y) => [8 - y, '#']).concat(k === 1 ? [[7 - h, 'T']] : []) }); }
    if (kind === 2) { for (let k = 0; k < 4; k++) col({ put: [[6, '#'], [5, 'T'], ...(k === 2 ? [[8, 'E']] : [])] }); }
    if (kind === 3) { col(); col({ put: [[8, 'E']] }); run(2); if (n) col({ put: [[8, 'E']] }); }
    if (kind === 4) for (let k = 0; k < 3; k++) col({ put: [[8, 'T']] });
    if (kind === 5) for (let k = int(1, 2); k > 0; k--) col({ put: [[8, 'S']] });
    if (kind === 6) { col({ gap: true }); col({ gap: true }); for (let k = 0; k < 3; k++) col({ gap: true, put: [[7, '#'], ...(k === 1 ? [[6, 'T']] : [])] }); col({ gap: true }); col({ gap: true }); }
    run(int(3, 4));
  }
  run(3); col({ put: [[8, 'G']] }); run(3);
  return Array.from({ length: ROWS }, (_, y) => cols.map(c => c[y]).join('')).join('');
}

function scenery(ctx, cam) {
  glow(ctx, 200, 50, 40, '240,240,200', 0.35); box(ctx, 190, 40, 20, 20, '#e8e4c0'); box(ctx, 186, 44, 28, 12, '#e8e4c0');
  for (let i = 0; i < 14; i++) box(ctx, (i * 67) % W, 24 + (i * 31) % 70, 1, 1, C.white);
  for (let i = 0; i < 6; i++) { // hills, then houses, each slower than the ground
    const x = ((i * 70 - cam * 0.2) % 420 + 420) % 420 - 80;
    for (let k = 0; k < 8; k++) box(ctx, x + k * 5, 150 - k * 7, 80 - k * 10, 40, '#1a1450');
  }
  for (let i = 0; i < 6; i++) {
    const x = ((i * 92 - cam * 0.45) % 552 + 552) % 552 - 60;
    box(ctx, x, 128, 34, 40, '#0b0826'); for (let k = 0; k < 6; k++) box(ctx, x - 2 + k * 3, 128 - k * 3, 38 - k * 6, 3, '#0b0826');
    box(ctx, x + 8, 138, 6, 7, C.gold); box(ctx, x + 21, 138, 6, 7, i % 2 ? C.gold : '#2a2250');
  }
}

export default {
  id: 'salemRun', title: 'Salem Run', era: 'nintendo',
  blurb: 'Run, jump and stomp across the rooftops and graves of Salem.',
  help: 'Left and right to run, A or up to jump (hold for higher). Land on slimes to squash them.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#120c3a'); scenery(ctx, t * 30);
    for (let x = 0; x < 16; x++) sprite(ctx, SOIL, x * 16, 176, { scale: 2 });
    sprite(ctx, WITCH8, 70, 98, { scale: 5 }); sprite(ctx, COIN8, 128, 90, { scale: 3 }); sprite(ctx, SLIME8, 176, 126, { scale: 4 });
  },
  create: api => platformer(api, {
    bg: '#120c3a', scenery, level: makeLevel,
    spr: { hero: WITCH8, enemy: SLIME8, block: SOIL, treasure: COIN8, spike: SPIKE8, goal: DOOR8 },
  }),
};
