/* SHADOW DASH: the fastest black cat alive. Hills, springs, loops and flames. */
import { W, H, C, seeded, clamp, hits, sprite, edged, box, sky, rnd } from './kit.js';
import { SHADOW, SHADOW_LOW, SLIME8, FLAME, DOOR8 } from './sprites.js';

const BALL = ['..kkkk..', '.kkppkk.', 'kkpkkpkk', 'kpkkkkpk', 'kpkkkkpk', 'kkpkkpkk', '.kkppkk.', '..kkkk..'];
const R = 40, LOOP_SPEED = 175, MAX = 310;
const ZONES = [['#1b1450', '#b04a8a', '#1c7a3c', '#5a3318'], ['#0a2a4a', '#4ab0a0', '#c89a30', '#6a4418'], ['#300c18', '#e07030', '#8a3cc0', '#331a4a'], ['#06142e', '#5078d0', '#d8e4ff', '#44547a']];

/** Hills with pits, springs, slimes and loops at places a running cat can clear. */
export function makeZone(n) {
  const r = seeded(n * 431 + 9), length = 3600 + n * 350, waves = [0, 1, 2].map(i => [r() * 6.28, 0.004 + i * 0.004 + r() * 0.003, 14 - i * 4]);
  const pits = [], springs = [], foes = [], flames = [], loops = [];
  for (let x = 420; x < length - 380;) {
    const k = r();
    if (k < 0.2) { pits.push({ x, w: 34 + r() * Math.min(26, 8 + n * 4) }); for (let i = 0; i < 4; i++) flames.push({ x: x - 8 + i * 18, up: 48 + (i === 1 || i === 2 ? 14 : 0) }); }
    else if (k < 0.4) { loops.push({ x: x + 40 }); for (let i = 0; i < 6; i++) flames.push({ x: x - 90 + i * 16, up: 12 }); x += 110; }
    else if (k < 0.55) { springs.push({ x }); for (let i = 0; i < 6; i++) flames.push({ x: x + 34 + i * 16, up: 104 - Math.abs(i - 2.5) * 7 }); x += 90; }
    else if (k < 0.8) { for (let i = 0; i < 1 + Math.min(2, n / 2); i++) foes.push({ x: x + i * 50, from: x + i * 50 }); x += 60; }
    else for (let i = 0; i < 6; i++) flames.push({ x: x + i * 16, up: 12 });
    x += 170 + r() * 130;
  }
  const flat = x => loops.reduce((m, l) => Math.min(m, clamp((Math.abs(x - l.x) - 40) / 90, 0, 1)), clamp((x - 100) / 150, 0, 1));
  const ground = x => 158 - flat(x) * waves.reduce((s, [p, f, a]) => s + (Math.sin(x * f + p) + 0.4) * a * 0.8, 0);
  return { length, pits, springs, foes, flames, loops, ground };
}

export default {
  id: 'shadowDash', title: 'Shadow Dash', era: 'sega',
  blurb: 'Shadow at full speed: roll down hills, fly off springs and run round the loops.',
  help: 'Hold right to run faster and faster. A to jump and spin into slimes. You need speed for the loops. Flames protect you: with none, a hit costs a life.',
  art(ctx, t) {
    sky(ctx, '#1b1450', '#b04a8a', 0, 150); for (let x = 0; x < W; x += 8) { const y = 150 - Math.sin(x / 40 + t * 2) * 8; box(ctx, x, y, 8, 50, '#5a3318'); box(ctx, x, y, 8, 6, '#1c7a3c'); }
    ctx.strokeStyle = '#1c7a3c'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(186, 106, 38, 0, 7); ctx.stroke(); ctx.strokeStyle = '#5a3318'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(186, 106, 42, 0, 7); ctx.stroke();
    for (let i = 0; i < 4; i++) box(ctx, 8 + (i * 29) % 50, 96 + i * 11, 34, 2, C.white);
    edged(ctx, SHADOW, 66, 98 + Math.sin(t * 14) * 2, { scale: 4, edge: '#c8b8ff' }); for (let i = 0; i < 3; i++) sprite(ctx, FLAME, 124 + i * 14, 134);
  },
  create(api) {
    let n = 1, z, x, y, vx, vy, ground, loop, angle, passed, spin, safe, t = 0, clock, held = 0, loose = [], cam = 0, jump = 0, end;
    const g = { score: 0, lives: 3, hud: '' };
    const pit = px => z.pits.find(p => px > p.x && px < p.x + p.w);
    function put(at) { while (pit(at)) at += 10; x = at; y = z.ground(x); vx = vy = 0; ground = true; loop = null; passed = null; spin = false; safe = 2; cam = x - 80; }
    function load() { z = makeZone(n); clock = 0; end = 0; loose = []; put(60); api.banner('ZONE ' + n); }
    function die() { api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } held = 0; put(Math.max(60, x - 160)); }

    g.press = btn => { if (btn === 'a' || btn === 'up') jump = 0.12; };
    g.update = dt => {
      t += dt; safe -= dt; jump -= dt;
      const k = api.held;
      if (end) { x += 160 * dt; y = z.ground(x); if ((end -= dt) <= 0) { n++; load(); } return; }
      clock += dt;
      if (loop) { // round the loop at the speed you came in with
        angle += vx / R * dt; vx = Math.max(150, vx - 30 * dt);
        x = loop.x + Math.sin(angle) * R; y = z.ground(loop.x) - R + Math.cos(angle) * R;
        if (angle >= 6.283) { passed = loop; x = loop.x + 2; loop = null; y = z.ground(x); g.score += 100; }
      } else {
        const dir = (k.right ? 1 : 0) - (k.left ? 1 : 0), was = x;
        if (dir) vx += dir * (vx * dir < 0 ? 420 : 135) * dt; else vx -= clamp(vx, -120 * dt, 120 * dt);
        if (ground) vx += (z.ground(x + 4) - z.ground(x - 4)) / 8 * 230 * dt;
        vx = clamp(vx, -200, MAX);
        x = Math.max(8, x + vx * dt); if (x === 8) vx = 0;
        if (ground) {
          const gy = z.ground(x);
          if (pit(x)) { ground = false; vy = 0; }
          else y = gy;
          if (jump > 0 && !pit(x)) { ground = false; vy = -275; spin = true; jump = 0; api.sfx('jump'); }
          const l = z.loops.find(l => l !== passed && was < l.x && x >= l.x);
          if (ground && l && vx > LOOP_SPEED) { loop = l; angle = 0; api.sfx('wave'); }
        } else {
          vy += 640 * dt; if (vy < -120 && spin && !k.a && !k.up) vy = -120;
          y += vy * dt;
          const gy = z.ground(x);
          if (vy > 0 && y >= gy && !pit(x) && y < gy + 22) { y = gy; ground = true; spin = false; vy = 0; }
          if (y > H + 20) return die();
        }
        for (const s of z.springs) if (Math.abs(x - s.x) < 11 && ground) { vy = -400; vx = Math.max(vx, 130); ground = false; spin = false; y -= 4; api.sfx('jump'); }
      }
      const me = { x: x - 9, y: y - 18, w: 18, h: 18 };
      z.flames = z.flames.filter(f => {
        const fy = z.ground(f.x) - f.up;
        if (!hits(me, { x: f.x - 5, y: fy - 5, w: 10, h: 10 })) return true;
        held++; g.score += 10; api.sfx('rune');
        if (held % 50 === 0) { g.lives = Math.min(6, g.lives + 1); api.sfx('wave'); }
        return false;
      });
      for (const f of z.foes) {
        f.x = f.from + Math.sin(t * 1.3 + f.from) * 18;
        if (loop || !hits(me, { x: f.x - 7, y: z.ground(f.x) - 13, w: 14, h: 13 })) continue;
        if (spin || vy > 40) { f.gone = true; vy = -190; ground = false; spin = true; g.score += 100; api.sfx('boom'); }
        else if (safe <= 0) {
          if (!held) return die();
          for (let i = 0; i < Math.min(12, held); i++) loose.push({ x, y: y - 10, vx: rnd(-90, 90), vy: rnd(-200, -80), life: 1.2 });
          held = 0; safe = 2; vx = -110; vy = -160; ground = false; api.sfx('hit');
        }
      }
      z.foes = z.foes.filter(f => !f.gone);
      loose.forEach(f => { f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt; }); loose = loose.filter(f => f.life > 0);
      cam += clamp(Math.max(0, x - 80 - vx * 0.08) - cam, -420 * dt, 420 * dt);
      if (x > z.length) { end = 1.4; g.score += 500 + held * 20 + Math.max(0, Math.floor(90 - clock)) * 10; api.sfx('wave'); }
      g.hud = 'FLAMES ' + held;
    };

    g.draw = ctx => {
      const [a, b, top, soil] = ZONES[(n - 1) % ZONES.length], c = Math.round(cam);
      sky(ctx, a, b, 0, 160);
      for (let i = 0; i < 7; i++) { const px = (((i * 80 - c * 0.15) % 560) + 560) % 560 - 120; for (let j = 0; j < 9; j++) box(ctx, px + j * 7, 140 - j * 7, 126 - j * 14, 8, a); }
      for (let i = 0; i < 9; i++) { const px = (((i * 60 - c * 0.45) % 540) + 540) % 540 - 60; box(ctx, px + 9, 112, 5, 50, soil); box(ctx, px, 96, 24, 20, top); box(ctx, px + 4, 90, 16, 8, top); }
      for (let sx = -(c % 4); sx < W; sx += 4) {
        const wx = sx + c; if (pit(wx) || pit(wx + 2)) continue;
        const y0 = z.ground(wx); box(ctx, sx, y0, 4, H - y0, soil); box(ctx, sx, y0, 4, 6, top);
        if (Math.floor(wx / 16) % 2) box(ctx, sx, y0 + 14, 4, 8, 'rgba(0,0,0,.18)');
      }
      for (const l of z.loops) if (Math.abs(l.x - c - 100) < 260) {
        const lx = l.x - c, ly = z.ground(l.x) - R;
        ctx.lineWidth = 7; ctx.strokeStyle = soil; ctx.beginPath(); ctx.arc(lx, ly, R + 5, 0, 7); ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = top; ctx.beginPath(); ctx.arc(lx, ly, R + 1, 0, 7); ctx.stroke();
      }
      for (const s of z.springs) { const sy = z.ground(s.x); box(ctx, s.x - c - 8, sy - 7, 16, 4, C.red); box(ctx, s.x - c - 5, sy - 3, 10, 3, C.gold); }
      for (const f of z.flames) if (f.x > c - 10 && f.x < c + W + 10) sprite(ctx, FLAME, f.x - c - 4, z.ground(f.x) - f.up - 4 + Math.sin(t * 6 + f.x) * 1);
      for (const f of loose) sprite(ctx, FLAME, f.x - c, f.y);
      for (const f of z.foes) edged(ctx, SLIME8, f.x - c - 8, z.ground(f.x) - 15);
      sprite(ctx, DOOR8, z.length - c - 16, z.ground(z.length) - 32, { scale: 4 });
      if (safe > 0 && Math.floor(t * 10) % 2) return;
      const o = { edge: '#c8b8ff' };
      ctx.translate(x - c, y - 9);
      if (loop) ctx.rotate(-angle);
      if (spin && !ground) { ctx.rotate(t * 18); edged(ctx, BALL, -8, -8, o); }
      else edged(ctx, Math.abs(vx) > 200 ? SHADOW_LOW : SHADOW, -12, Math.abs(vx) > 200 ? -4 : -11 - (ground && Math.abs(vx) > 10 ? Math.floor(t * 12) % 2 : 0), { ...o, flip: vx < -5 });
      if (vx > 230) for (let i = 0; i < 3; i++) box(ctx, -34 - i * 7, -4 + i * 4, 16, 1, C.white);
    };
    load();
    return g;
  },
};
