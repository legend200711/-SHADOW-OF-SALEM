/* SKY CASTLES: Chris jumps from cloud to cloud through six kinds of sky. */
import { W, H, C, seeded, sprite, edged, box, sky } from './kit.js';
import { platformer, ROWS } from './platformer.js';
import { CHRIS, GHOST8, COIN8, DOOR8, SPIKE8 } from './sprites.js';

const CLOUD = ['.wwwwww.', 'wwwwwwww', 'wwwwwwww', 'swwwwwws', 'ssswwsss', 'gssssssg', '.gssssg.', '..gggg..'];
const DAYS = [['#3a78d0', '#c8e8ff'], ['#7a3a8a', '#ffb48a'], ['#0a1440', '#4a5ab0'], ['#1a6a6a', '#d8f0b0'], ['#5a1a2a', '#e8844a'], ['#1c1040', '#8a5ad0']];

/** Islands at different heights. Every step is one a single jump can make. */
export function makeSky(n) {
  const r = seeded(4242 + n * 137), int = (a, b) => a + Math.floor(r() * (b - a + 1)), cols = [];
  let top = 8; // the row Chris stands on is top - 1
  const col = (y, put = []) => { const c = Array(ROWS).fill('.'); if (y !== null) { c[y] = '#'; if (y + 1 < ROWS) c[y + 1] = '#'; } for (const [k, ch] of put) if (k >= 0) c[k] = ch; cols.push(c); };
  col(top); col(top); col(top, [[top - 1, 'P']]); for (let i = 0; i < 4; i++) col(top);
  for (let i = 0; i < 11 + Math.min(12, n * 2); i++) {
    const step = int(-2, 2), to = Math.max(4, Math.min(9, top + step)), up = top - to, gap = up > 0 ? int(1, 2) : int(1, n > 1 ? 3 : 2);
    for (let k = 0; k < gap; k++) col(null, [[Math.min(top, to) - 3, 'T']]);
    top = to;
    const len = int(4, 7), kind = int(0, 4);
    for (let k = 0; k < len; k++) {
      const put = [];
      if (kind === 0 && k === len - 2) put.push([top - 1, 'E']);
      if (kind === 1 && len > 5 && k === 3) put.push([top - 1, 'S']);
      if (kind === 2 && k > 0 && k < len - 1) put.push([top - 1, 'T']);
      if (kind === 3 && len > 5 && k > 1 && k < 5) put.push([top - 4, '#'], [top - 5, k === 3 ? 'T' : '.']);
      if (kind === 4 && n > 1 && len > 5 && (k === 2 || k === len - 1)) put.push([top - 1, 'E']);
      col(top, put);
    }
  }
  col(null, [[top - 3, 'T']]); for (let i = 0; i < 6; i++) col(top, i === 3 ? [[top - 1, 'G']] : []);
  return Array.from({ length: ROWS }, (_, y) => cols.map(c => c[y]).join('')).join('');
}

function scenery(ctx, cam, n = 0) {
  sky(ctx, ...DAYS[n % DAYS.length]);
  const castle = (x, y, s, c) => { box(ctx, x, y, 40 * s, 60 * s, c); for (const a of [-6, 34]) { box(ctx, x + a * s, y - 14 * s, 12 * s, 80 * s, c); for (let k = 0; k < 6; k++) box(ctx, x + (a + k) * s, y - (14 + k * 3) * s, (12 - k * 2) * s, 3 * s, C.pink); } box(ctx, x + 16 * s, y + 14 * s, 8 * s, 10 * s, C.gold); };
  for (let i = 0; i < 3; i++) castle((((i * 170 - cam * 0.12) % 510) + 510) % 510 - 70, 82 + (i % 2) * 24, 1, 'rgba(255,255,255,.35)');
  for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const x = (((i * 84 + k * 40 - cam * (0.25 + k * 0.25)) % 504) + 504) % 504 - 90, y = 60 + ((i * 37 + k * 50) % 110); ctx.globalAlpha = 0.35 + k * 0.2; box(ctx, x, y, 64, 12, C.white); box(ctx, x + 10, y - 7, 34, 8, C.white); box(ctx, x + 6, y + 12, 48, 3, C.white); ctx.globalAlpha = 1; }
}

export default {
  id: 'skyCastle', title: 'Sky Castles', era: 'snes',
  blurb: 'Chris runs and jumps across the clouds, from castle to castle.',
  help: 'Left and right to run, A or up to jump (hold for higher). Land on ghosts to pop them. Do not fall!',
  art(ctx, t) { scenery(ctx, t * 40); for (const [x, y, k] of [[20, 160, 5], [150, 142, 6]]) for (let i = 0; i < k; i++) sprite(ctx, CLOUD, x + i * 16, y, { scale: 2 }); edged(ctx, CHRIS, 92, 92 - Math.abs(Math.sin(t * 3)) * 10, { scale: 4 }); sprite(ctx, COIN8, 132, 86, { scale: 3 }); edged(ctx, GHOST8, 196, 110, { scale: 4 }); },
  create: api => platformer(api, { bg: '#3a78d0', scenery, level: makeSky, spr: { hero: CHRIS, enemy: GHOST8, block: CLOUD, treasure: COIN8, spike: SPIKE8, goal: DOOR8 } }),
};
