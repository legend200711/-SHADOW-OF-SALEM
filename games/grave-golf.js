/* GRAVE GOLF: mini golf in the old graveyard. Nine holes, then again with ghosts in the way. */
import { W, H, TOP, C, clamp, edged, box, text, hits } from './kit.js';
import { CHRIS, GHOST8 } from './sprites.js';

const S = 16;
// # wall, w water, : sand, S start, O hole, g a ghost that floats up and down
export const HOLES = [
  { par: 2, map: ['################', '################', '################', '##............##', '##............##', '##.S........O.##', '##............##', '##............##', '################', '################', '################'] },
  { par: 3, map: ['################', '#.......########', '#.......########', '#..S....########', '#.......########', '#..............#', '#..............#', '########.......#', '########.....O.#', '########.......#', '################'] },
  { par: 3, map: ['################', '################', '#......##......#', '#......##......#', '#..............#', '#.S....##....O.#', '#..............#', '#......##......#', '#......##......#', '################', '################'] },
  { par: 3, map: ['################', '#..............#', '#..............#', '#....wwwwww....#', '#....wwwwww....#', '#.S..wwwwww..O.#', '#....wwwwww....#', '#....wwwwww....#', '#..............#', '#..............#', '################'] },
  { par: 4, map: ['################', '#....#....#....#', '#....#....#....#', '#.S..#....#....#', '#....#....#....#', '#....#....#....#', '#.........#....#', '#.........#....#', '#....#.......O.#', '#....#.........#', '################'] },
  { par: 3, map: ['################', '#..............#', '#..............#', '#....::::::....#', '#.S..::::::....#', '#....::::::..O.#', '#....::::::....#', '#....::::::....#', '#.......ww.....#', '#.......ww.....#', '################'] },
  { par: 4, map: ['################', '#.S............#', '#..............#', '#############..#', '#..............#', '#..............#', '#..#############', '#..............#', '#............O.#', '#..............#', '################'] },
  { par: 3, map: ['################', '#..............#', '#......g.......#', '#..............#', '#....#...#.....#', '#.S..#...#...O.#', '#....#...#.....#', '#..............#', '#..........g...#', '#..............#', '################'] },
  { par: 4, map: ['################', '#wwwwww........#', '#wwwwww......O.#', '#wwwwww........#', '#wwwwww..#######', '#..........wwww#', '#..........wwww#', '#.S..::....wwww#', '#....::....wwww#', '#..........wwww#', '################'] },
];

function green(ctx, map, t) {
  map.forEach((row, y) => [...row].forEach((c, x) => {
    const a = x * S, b = y * S;
    if (c === '#') { box(ctx, a, b, S, S, '#2a3a4a'); if ((x * 3 + y * 5) % 7 === 0) { box(ctx, a + 4, b + 3, 8, 12, '#8a90a8'); box(ctx, a + 5, b + 1, 6, 3, '#8a90a8'); box(ctx, a + 7, b + 5, 2, 7, '#5a6078'); box(ctx, a + 5, b + 7, 6, 2, '#5a6078'); } else if ((x + y * 3) % 5 === 0) { box(ctx, a + 3, b + 8, 2, 5, '#3f6a5a'); box(ctx, a + 7, b + 6, 2, 7, '#3f6a5a'); } return; }
    if (c === 'w') { box(ctx, a, b, S, S, '#2a78d8'); box(ctx, a + 3 + Math.sin(t * 2 + x + y) * 2, b + 5, 7, 2, '#8ad0ff'); return; }
    if (c === ':') { box(ctx, a, b, S, S, '#e8cc80'); box(ctx, a + 3, b + 4, 2, 2, '#c8a858'); box(ctx, a + 10, b + 10, 2, 2, '#c8a858'); return; }
    box(ctx, a, b, S, S, (x + y) % 2 ? '#58c048' : '#4eb440');
    if (map[y - 1]?.[x] === '#') box(ctx, a, b, S, 3, '#2f7a30');
  }));
}
function flag(ctx, x, y, t) { box(ctx, x - 5, y - 4, 10, 8, '#0a1a0a'); box(ctx, x - 6, y - 2, 12, 5, '#0a1a0a'); box(ctx, x, y - 22, 2, 22, C.white); box(ctx, x + 2, y - 22, 11, 4, C.red); box(ctx, x + 2, y - 18, 7 + Math.sin(t * 6) * 2, 4, C.red); }

export default {
  id: 'graveGolf', title: 'Grave Golf', era: 'gbcolor',
  blurb: 'Nine holes of mini golf between the graves, with water, sand and ghosts.',
  help: 'Left and right to aim. Hold A to fill the power bar and let go to hit the ball. Water costs a stroke. Eight strokes and you lose a ball.',
  art(ctx, t) { ctx.save(); ctx.translate(0, TOP); green(ctx, HOLES[3].map, t); ctx.restore(); edged(ctx, CHRIS, 40, 98, { scale: 5 }); box(ctx, 82, 122, 4, 32, '#c8c8e0'); box(ctx, 82, 150, 13, 6, '#c8c8e0'); box(ctx, 100, 148, 8, 8, C.white); ctx.save(); ctx.translate(208, 140); ctx.scale(2.4, 2.4); flag(ctx, 0, 0, t); ctx.restore(); },
  create(api) {
    let n = 0, map, par, ball, hole, ghosts, aim, power = -1, up = 1, strokes, from, t = 0, note = '', wait = 0, sunk = false, turn = 0;
    const g = { score: 0, lives: 3, hud: '' };
    const at = (x, y) => map[Math.floor(y / S)]?.[Math.floor(x / S)] ?? '#';
    function load() {
      ({ map, par } = HOLES[n % HOLES.length]); ghosts = []; strokes = 0; sunk = false; power = -1; note = '';
      map.forEach((r, y) => [...r].forEach((c, x) => { const p = { x: x * S + 8, y: y * S + 8 }; if (c === 'S') { ball = { ...p, vx: 0, vy: 0 }; from = p; } if (c === 'O') hole = p; if (c === 'g') ghosts.push({ ...p, dy: 1 }); }));
      if (n >= HOLES.length) for (let i = 0; i < 1 + Math.min(2, Math.floor(n / HOLES.length) - 1); i++) { const x = (ball.x + hole.x) / 2 + 20 - i * 40; if (at(x, 5 * S + 8) !== '#') ghosts.push({ x, y: 5 * S + 8, dy: i % 2 ? 1 : -1 }); }
      aim = Math.atan2(hole.y - ball.y, hole.x - ball.x); api.banner(`HOLE ${n + 1}  PAR ${par}`, 1.4);
    }
    const still = () => !ball.vx && !ball.vy;
    g.press = btn => { if (btn === 'a' && still() && !wait) { power = 0; up = 1; } };
    g.update = dt => {
      t += dt; const k = api.held;
      for (const o of ghosts) { const ny = o.y + o.dy * 34 * dt; if (at(o.x, ny + o.dy * 8) === '#') o.dy *= -1; else o.y = ny; }
      if (wait > 0) { if ((wait -= dt) <= 0) { wait = 0; note = ''; if (sunk) n++; if (sunk === false && strokes >= 8) { if (--g.lives <= 0) { api.over(); return; } n++; } if (sunk || strokes >= 8) load(); } return; }
      if (still()) {
        const d = (k.right ? 1 : 0) - (k.left ? 1 : 0); turn = d ? Math.min(2.4, turn + 3 * dt) : 0; aim += d * (0.25 + turn) * dt;
        if (power >= 0) { if (k.a) { power += up * 0.85 * dt; if (power > 1) { power = 1; up = -1; } if (power < 0) { power = 0; up = 1; } } else { const v = 40 + power * 250; from = { x: ball.x, y: ball.y }; ball.vx = Math.cos(aim) * v; ball.vy = Math.sin(aim) * v; strokes++; power = -1; api.sfx('brick'); } }
      } else for (let i = 0; i < 6 && !still(); i++) {
        const s = dt / 6, v = Math.hypot(ball.vx, ball.vy), slow = Math.max(0, v - (at(ball.x, ball.y) === ':' ? 330 : 74) * s);
        ball.vx *= slow / v; ball.vy *= slow / v; if (slow < 3) ball.vx = ball.vy = 0;
        const hit = (x, y) => [[-3, 0], [3, 0], [0, -3], [0, 3]].some(([a, b]) => at(x + a, y + b) === '#');
        if (hit(ball.x + ball.vx * s, ball.y)) { ball.vx *= -0.8; if (v > 40) api.sfx('move'); } else ball.x += ball.vx * s;
        if (hit(ball.x, ball.y + ball.vy * s)) { ball.vy *= -0.8; if (v > 40) api.sfx('move'); } else ball.y += ball.vy * s;
        const b = { x: ball.x - 3, y: ball.y - 3, w: 6, h: 6 };
        for (const o of ghosts) if (hits(b, { x: o.x - 7, y: o.y - 7, w: 14, h: 14 })) { const dx = ball.x - o.x, dy = ball.y - o.y, l = Math.hypot(dx, dy) || 1, p = Math.max(50, slow * 0.8), nx = ball.x + dx / l * 3, ny = ball.y + dy / l * 3; ball.vx = dx / l * p; ball.vy = dy / l * p; if (!hit(nx, ny)) { ball.x = nx; ball.y = ny; } api.sfx('hit'); break; }
        const d = Math.hypot(ball.x - hole.x, ball.y - hole.y);
        if (d < 6.5 && slow < 150) { ball.x = hole.x; ball.y = hole.y; ball.vx = ball.vy = 0; sunk = true; wait = 1.7; const u = strokes - par; note = strokes === 1 ? 'HOLE IN ONE!' : u < 0 ? 'UNDER PAR!' : u === 0 ? 'PAR!' : 'IN THE HOLE'; g.score += strokes === 1 ? 1500 : Math.max(100, 500 - u * 150); if (strokes === 1) g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); break; }
        if (d < 11 && slow < 90) { ball.vx += (hole.x - ball.x) * 14 * s; ball.vy += (hole.y - ball.y) * 14 * s; }
        if (at(ball.x, ball.y) === 'w') { ball.x = from.x; ball.y = from.y; ball.vx = ball.vy = 0; strokes++; note = 'SPLASH!'; wait = 1; api.sfx('back'); break; }
      }
      if (still() && !wait && strokes >= 8) { note = 'TOO MANY!'; wait = 1.7; api.sfx('over'); }
      g.hud = `HOLE ${n + 1} SHOT ${strokes + 1}`;
    };
    g.draw = ctx => {
      box(ctx, 0, 0, W, H, '#2a3a4a'); ctx.translate(0, TOP); green(ctx, map, t);
      if (!sunk) { box(ctx, ball.x - 3, ball.y + 1, 7, 4, 'rgba(0,0,0,.3)'); box(ctx, ball.x - 3, ball.y - 2, 6, 4, C.white); box(ctx, ball.x - 2, ball.y - 3, 4, 6, C.white); }
      flag(ctx, hole.x, hole.y, t); if (sunk) box(ctx, hole.x - 2, hole.y - 1, 4, 3, C.white);
      for (const o of ghosts) edged(ctx, GHOST8, o.x - 8, o.y - 8 + Math.sin(t * 5) * 1);
      if (still() && !wait) {
        for (let i = 1; i < 9; i++) box(ctx, ball.x + Math.cos(aim) * i * 8 - 1, ball.y + Math.sin(aim) * i * 8 - 1, 2, 2, i % 2 ? C.gold : C.white);
        if (power >= 0) { const bx = clamp(ball.x - 25, 4, W - 54), by = ball.y > 140 ? ball.y - 24 : ball.y + 12; box(ctx, bx, by, 50, 9, '#000'); box(ctx, bx + 2, by + 2, Math.round(46 * power), 5, power > 0.8 ? C.red : power > 0.45 ? C.gold : '#2fc060'); }
      }
      if (note) { box(ctx, 0, 76, W, 24, 'rgba(0,0,0,.75)'); text(ctx, note, W / 2, 84, C.gold, 'center'); }
    };
    load();
    return g;
  },
};
