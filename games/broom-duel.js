/* BROOM DUEL: bat the cursed orb past your rival. One or two players. */
import { W, H, TOP, C, rnd, clamp, box, text, glow, stars } from './kit.js';

const PH = 34;

export default {
  id: 'broomDuel', title: 'Broom Duel', era: 'atari',
  blurb: 'Bat the cursed orb past your rival. Play alone or with a friend.',
  help: '1 player: up and down, or drag. 2 players: W/S against the arrow keys, two gamepads, or one thumb on each side of the screen.',
  modes: ['1 PLAYER', '2 PLAYERS'],
  art(ctx, t) {
    stars(ctx);
    for (let y = 66; y < 150; y += 12) box(ctx, 127, y, 2, 6, C.grey);
    box(ctx, 30, 78, 7, 40, C.purple); box(ctx, 219, 98, 7, 40, C.green);
    const x = 128 + Math.sin(t * 1.4) * 70;
    glow(ctx, x, 108, 18, '240,180,41', 0.6); box(ctx, x - 4, 104, 8, 8, C.gold);
  },
  create(api, mode) {
    const two = mode === 1;
    let y1 = 90, y2 = 90, s1 = 0, s2 = 0, ball, wait;
    const g = two ? { hud: '' } : { score: 0, lives: 5, hud: '' };

    function serve(dir) { ball = { x: W / 2 - 3, y: rnd(60, 140), vx: dir * 105, vy: rnd(-60, 60) }; wait = 0.7; }
    serve(1);

    const drag = (left, y, dt) => {
      const f = [...api.pointers.values()].find(p => (p.x < W / 2) === left);
      return f ? y + clamp(f.y - PH / 2 - y, -260 * dt, 260 * dt) : y;
    };

    g.update = dt => {
      const v = p => ((p.down ? 1 : 0) - (p.up ? 1 : 0)) * 150 * dt;
      if (two) {
        y1 = drag(true, y1 + v(api.p1), dt);
        y2 = drag(false, y2 + v(api.p2), dt);
      } else {
        const f = [...api.pointers.values()].at(-1), m = v(api.held);
        if (m) { y1 += m; api.pointers.clear(); } else if (f) y1 += clamp(f.y - PH / 2 - y1, -260 * dt, 260 * dt);
        // The rival gets quicker with every goal against it
        const aim = ball.vx > 0 ? ball.y - PH / 2 + 3 : 86;
        const quick = Math.min(150, 62 + s1 * 7) * dt;
        y2 += clamp(aim - y2, -quick, quick);
      }
      y1 = clamp(y1, TOP + 2, H - PH - 2); y2 = clamp(y2, TOP + 2, H - PH - 2);
      if ((wait -= dt) > 0) return;

      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.y < TOP + 2 || ball.y > H - 8) { ball.vy *= -1; ball.y = clamp(ball.y, TOP + 2, H - 8); api.sfx('move'); }
      const bounce = (py, dir) => {
        const a = clamp((ball.y + 3 - py - PH / 2) / (PH / 2), -1, 1);
        const sp = Math.min(270, Math.hypot(ball.vx, ball.vy) * 1.05);
        ball.vx = dir * sp * Math.cos(a * 0.9); ball.vy = sp * Math.sin(a * 0.9);
        api.sfx('brick');
      };
      if (ball.vx < 0 && ball.x < 18 && ball.x > 6 && ball.y + 6 > y1 && ball.y < y1 + PH) { ball.x = 18; bounce(y1, 1); if (!two) g.score += 10; }
      if (ball.vx > 0 && ball.x > W - 24 && ball.x < W - 12 && ball.y + 6 > y2 && ball.y < y2 + PH) { ball.x = W - 24; bounce(y2, -1); }
      if (ball.x > W) { s1++; api.sfx('rune'); if (!two) g.score += 100; serve(-1); }
      else if (ball.x < -6) { s2++; api.sfx('hit'); if (!two) g.lives--; serve(1); }
      if (two && (s1 >= 7 || s2 >= 7)) api.over(true, s1 > s2 ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS');
      if (!two && g.lives <= 0) api.over();
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, C.bg);
      for (let y = TOP + 4; y < H; y += 14) box(ctx, W / 2 - 1, y, 2, 7, C.dark);
      text(ctx, String(s1), W / 2 - 36, TOP + 12, C.purple, 'center', 16);
      text(ctx, String(s2), W / 2 + 36, TOP + 12, C.green, 'center', 16);
      box(ctx, 12, y1, 6, PH, C.purple); box(ctx, W - 18, y2, 6, PH, C.green);
      glow(ctx, ball.x + 3, ball.y + 3, 12, '240,180,41', 0.5); box(ctx, ball.x, ball.y, 6, 6, C.gold);
    };
    return g;
  },
};
