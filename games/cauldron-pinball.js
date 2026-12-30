/* CAULDRON PINBALL: a tall table that scrolls with the ball. Light S A L E M. */
import { W, H, TOP, C, rnd, clamp, edged, box, sky, text } from './kit.js';
import { GHOST8, WITCH8 } from './sprites.js';

const OX = 48, TALL = 322, R = 4, G = 235, MID = 74, FL = 27, PIV = [[42, 280], [106, 280]];
const POTS = [[44, 104, 11, '#c03aff'], [104, 104, 11, '#ff8c32'], [74, 70, 11, '#2fc060'], [74, 138, 9, '#3fa0ff']];
const LETTERS = [[22, 170], [48, 160], [74, 172], [100, 160], [126, 170]];
const arch = Array.from({ length: 19 }, (_, i) => { const a = Math.PI * i / 18; return [80 + Math.cos(a) * 76, 58 - Math.sin(a) * 54]; });
const mirror = p => [MID * 2 - p[0], p[1]];
const chain = pts => pts.slice(1).map((p, i) => [...pts[i], ...p]);
const SLING = [[20, 212], [38, 252], [20, 236]];
const WALLS = [...chain(arch), [4, 58, 4, 238], [4, 238, 42, 279], [144, 72, 144, 238], [144, 238, 106, 279], [144, 238, 144, 322], [156, 58, 156, 322]];
const SLINGS = [chain([...SLING, SLING[0]]), chain([...SLING, SLING[0]].map(mirror))].flat();
const GATE = [144, 72, 157, 60];

function pot(ctx, x, y, r, c, hot, t) { ctx.fillStyle = '#14101e'; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 7); ctx.fill(); ctx.fillStyle = hot ? C.white : c; ctx.beginPath(); ctx.arc(x, y, r - 2, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) ctx.fillRect(x - 5 + i * 4, y - 3 + Math.round(Math.sin(t * 4 + i * 2) * 3), 2, 2); }
function line(ctx, s, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }

export default {
  id: 'cauldronPinball', title: 'Cauldron Pinball', era: 'gbcolor',
  blurb: 'Knock the silver ball round the bubbling cauldrons.',
  help: 'Hold A and let go to launch the ball. Left moves the left flipper. Right or A moves the right one. Roll over S A L E M for more points.',
  art(ctx, t) { sky(ctx, '#2a1450', '#0a4a6a'); POTS.slice(0, 3).forEach(([, , , c], i) => { ctx.save(); ctx.translate(56 + i * 72, 104 + (i === 1 ? -12 : 0)); ctx.scale(2.2, 2.2); pot(ctx, 0, 0, 11, c, Math.floor(t * 3) % 3 === i, t); ctx.restore(); }); line(ctx, [66, 146, 112, 158 - Math.abs(Math.sin(t * 3)) * 22], C.red, 10); line(ctx, [190, 146, 144, 158], C.red, 10); ctx.fillStyle = '#e8e8ff'; ctx.beginPath(); ctx.arc(120, 128 - Math.abs(Math.sin(t * 3)) * 10, 8, 0, 7); ctx.fill(); },
  create(api) {
    let ball, flips = [0, 0], spin = [0, 0], out = false, charge = -1, lit, mult = 1, t = 0, cam = 144, glowing = POTS.map(() => 0), slow = 0, saver = 0, pops = [], ghost = { x: 74, d: 1, hit: 0 }, extra = 20000;
    const g = { score: 0, lives: 3, hud: '' };
    const serve = () => { ball = { x: 150, y: 306, vx: 0, vy: 0 }; out = false; charge = -1; slow = 0; };
    const seg = i => { const a = 0.5 - flips[i] * 1.05, s = i ? -1 : 1; return [...PIV[i], PIV[i][0] + s * Math.cos(a) * FL, PIV[i][1] + Math.sin(a) * FL]; };
    const pay = (n, x, y) => { g.score += n * mult; pops.push({ x, y, s: String(n * mult), life: 0.6 }); };
    /** Push the ball out of a line and bounce it. Returns how hard it hit, or 0. */
    function bounce(s, soft, r = R, move) {
      const dx = s[2] - s[0], dy = s[3] - s[1], k = clamp(((ball.x - s[0]) * dx + (ball.y - s[1]) * dy) / (dx * dx + dy * dy), 0, 1), px = s[0] + dx * k, py = s[1] + dy * k, nx = ball.x - px, ny = ball.y - py, d = Math.hypot(nx, ny);
      if (d >= r || !d) return 0;
      const a = nx / d, b = ny / d, [mx, my] = move ? move(px, py) : [0, 0], v = (ball.vx - mx) * a + (ball.vy - my) * b;
      ball.x = px + a * r; ball.y = py + b * r; if (v < 0) { ball.vx -= a * v * (1 + soft); ball.vy -= b * v * (1 + soft); }
      return Math.max(0.01, -v);
    }
    g.press = btn => { if (btn === 'a' && !out && ball.y > 290) charge = 0; };
    g.update = dt => {
      t += dt; saver -= dt; const k = api.held, want = [k.left, out && (k.right || k.a)];
      if (charge >= 0) { if (k.a) charge = Math.min(1, charge + dt * 1.1); else { ball.vy = -(375 + charge * 110) - rnd(0, 14); charge = -1; api.sfx('boom'); } }
      ghost.x += ghost.d * 24 * dt; if (Math.abs(ghost.x - MID) > 42) ghost.d = ghost.x > MID ? -1 : 1; ghost.hit -= dt;
      glowing = glowing.map(v => v - dt); lit.wait -= dt;
      for (let n = 0; n < 8; n++) {
        const s = dt / 8;
        for (const i of [0, 1]) { const was = flips[i]; flips[i] = clamp(was + (want[i] ? 13 : -9) * s, 0, 1); spin[i] = (flips[i] - was) / s * 1.05; if (want[i] && !was) api.sfx('move'); }
        ball.vy += G * s; const v = Math.hypot(ball.vx, ball.vy); if (v > 480) { ball.vx *= 480 / v; ball.vy *= 480 / v; }
        ball.x += ball.vx * s; ball.y += ball.vy * s;
        if (!out && ball.x < 136) { out = true; saver = 7; }
        for (const w of WALLS) bounce(w, 0.4);
        if (out) bounce(GATE, 0.5);
        if (!out && ball.y > 306) { ball.y = 306; ball.vy = Math.min(0, ball.vy); ball.vx = 0; }
        for (const w of SLINGS) { const h = bounce(w, 0.6); if (h > 40) { const l = Math.hypot(ball.vx, ball.vy) || 1; ball.vx += ball.vx / l * 70; ball.vy += ball.vy / l * 70; pay(10, ball.x, ball.y); api.sfx('brick'); } }
        for (const i of [0, 1]) bounce(seg(i), 0.25, R + 3, (px, py) => { const w = spin[i] * (i ? 1 : -1); return [-(py - PIV[i][1]) * w, (px - PIV[i][0]) * w]; });
        POTS.forEach(([x, y, r], i) => { const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy); if (d < r + R && d) { ball.x = x + dx / d * (r + R); ball.y = y + dy / d * (r + R); const p = Math.max(170, Math.hypot(ball.vx, ball.vy) * 0.8); ball.vx = dx / d * p + rnd(-8, 8); ball.vy = dy / d * p; glowing[i] = 0.15; pay(50, x, y - 14); api.sfx('rune'); } });
      }
      if (ghost.hit <= 0 && Math.hypot(ball.x - ghost.x, ball.y - 196) < 12) { ghost.hit = 5; pay(500, ghost.x, 190); ball.vy = -Math.abs(ball.vy) * 0.9 - 40; api.sfx('hit'); }
      LETTERS.forEach(([x, y], i) => { if (!lit[i] && lit.wait <= 0 && Math.hypot(ball.x - x, ball.y - y) < 11) { lit[i] = true; pay(100, x, y); api.sfx('rune'); if (lit.every(v => v)) { pay(2000, MID, 150); mult = Math.min(5, mult + 1); lit.fill(false); lit.wait = 1; api.sfx('wave'); api.banner('POINTS X' + mult, 1); } } });
      if (g.score >= extra) { extra += 40000; g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); }
      // A ball that has come to rest somewhere gets a nudge
      slow = out && Math.hypot(ball.vx, ball.vy) < 12 && ball.y < 268 ? slow + dt : 0; if (slow > 1.2) { ball.vx = rnd(-90, 90); ball.vy = -120; slow = 0; }
      if (ball.y > TALL + 8 || ball.x < -10 || ball.x > 170 || ball.y < -20) { if (saver > 0) { serve(); api.banner('TRY AGAIN!', 1); saver = 0; } else { api.sfx('over'); if (--g.lives <= 0) { api.over(); return; } serve(); } }
      cam += (clamp(ball.y - 96, 0, TALL - (H - TOP)) - cam) * Math.min(1, 9 * dt);
      pops.forEach(p => { p.life -= dt; p.y -= 14 * dt; }); pops = pops.filter(p => p.life > 0); g.hud = 'X' + mult;
    };
    g.draw = ctx => {
      sky(ctx, '#160a34', '#0a2a4a');
      LETTERS.forEach((_, i) => { box(ctx, 14, 44 + i * 24, 20, 20, lit[i] ? C.gold : '#2a2050'); text(ctx, 'SALEM'[i], 24, 50 + i * 24, lit[i] ? '#14101e' : C.grey, 'center'); });
      edged(ctx, WITCH8, 216, 60 + Math.sin(t * 2) * 3, { scale: 4 }); text(ctx, 'X' + mult, 232, 104, C.gold, 'center', 16);
      ctx.save(); ctx.beginPath(); ctx.rect(OX - 2, TOP, 166, H); ctx.clip(); ctx.translate(OX, TOP - Math.round(cam));
      ctx.fillStyle = '#1f5a7a'; ctx.beginPath(); ctx.moveTo(4, TALL); arch.slice().reverse().forEach(p => ctx.lineTo(...p)); ctx.lineTo(156, TALL); ctx.fill();
      for (let i = 0; i < 26; i++) box(ctx, 10 + (i * 47) % 128, 40 + (i * 61) % 250, 2, 2, i % 3 ? '#2f7a9a' : '#8ad0ff');
      LETTERS.forEach(([x, y], i) => { ctx.fillStyle = lit[i] ? C.gold : '#14384e'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); text(ctx, 'SALEM'[i], x + 1, y - 4, lit[i] ? '#14101e' : '#8ad0ff', 'center'); });
      for (const s of [SLING, SLING.map(mirror)]) { ctx.fillStyle = '#c01e5a'; ctx.beginPath(); s.forEach(p => ctx.lineTo(...p)); ctx.fill(); }
      for (const w of WALLS) line(ctx, w, '#f4c04a', 3); if (out) line(ctx, GATE, C.red, 2);
      POTS.forEach(([x, y, r, c], i) => pot(ctx, x, y, r, c, glowing[i] > 0, t));
      if (ghost.hit <= 0 || Math.floor(t * 10) % 2 && ghost.hit < 1) edged(ctx, GHOST8, ghost.x - 8, 188);
      for (const i of [0, 1]) { const s = seg(i); line(ctx, s, '#14101e', 9); line(ctx, s, C.red, 6); }
      const p = charge >= 0 ? charge * 9 : 0; box(ctx, 146, 311 + p, 9, 12, C.grey);
      ctx.fillStyle = '#14101e'; ctx.beginPath(); ctx.arc(ball.x, ball.y + p, R + 1, 0, 7); ctx.fill(); ctx.fillStyle = '#e8e8ff'; ctx.beginPath(); ctx.arc(ball.x, ball.y + p, R, 0, 7); ctx.fill(); box(ctx, ball.x - 2, ball.y - 2 + p, 2, 2, '#fff');
      for (const q of pops) text(ctx, q.s, clamp(q.x, 20, 128), q.y, C.white, 'center');
      ctx.restore();
      if (!out && charge < 0 && ball.y > 300 && Math.floor(t * 2) % 2) { box(ctx, 66, 88, 112, 16, '#000'); text(ctx, 'HOLD A', 122, 92, C.green, 'center'); }
    };
    lit = [false, false, false, false, false]; lit.wait = 0;
    serve(); api.banner('BALL 1', 1);
    return g;
  },
};
