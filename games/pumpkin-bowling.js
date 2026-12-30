/* PUMPKIN BOWLING: ten frames, real bowling scores, and a pumpkin for a ball. */
import { C, W, H, TOP, rnd, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const LANE = 1.15, HEAD = 15, BR = 0.27, PR = 0.13;
/** Real bowling rules. rolls: pins knocked down by each ball. Returns { total, frames }. */
export function count(rolls) {
  let i = 0, total = 0; const frames = [], at = k => rolls[k] || 0;
  for (let f = 0; f < 10 && i < rolls.length; f++) { const strike = at(i) === 10, spare = !strike && at(i) + at(i + 1) === 10; total += strike || spare ? 10 + at(i + (strike ? 1 : 2)) + (strike ? at(i + 2) : 0) : at(i) + at(i + 1); frames.push(total); i += strike ? 1 : 2; }
  return { total, frames };
}
const ballArt = (S, x, z, roll) => { S.shadow(x, 0, z, BR); S.ball(x, BR, z, BR, '#f07820'); S.paint(x, BR, z, (c, k) => { const q = BR * k; c.save(); c.beginPath(); c.arc(0, 0, q * 0.95, 0, 7); c.clip(); c.fillStyle = '#3a1008'; const y = Math.sin(roll) * q, f = Math.cos(roll); if (f > 0) { for (const s of [-1, 1]) c.fillRect(s * q * 0.36 - q * 0.13, y - q * 0.3 * f, q * 0.26, q * 0.3 * f); c.fillRect(-q * 0.4, y + q * 0.14 * f, q * 0.8, q * 0.22 * f); } else { c.fillStyle = '#2f8a3c'; c.fillRect(-q * 0.14, -y - q * 0.1, q * 0.28, q * 0.24); } c.restore(); }, BR); };
const pinArt = (S, p) => { if (p.gone) return; if (!p.down) S.shadow(p.x, 0, p.z, 0.15); S.paint(p.x, p.y || 0, p.z, (c, k) => { c.rotate(p.fall * p.side * 1.5); const q = 0.78 * k; c.fillStyle = '#c8c8dc'; c.beginPath(); c.ellipse(0, -q * 0.3, q * 0.19, q * 0.32, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -q * 0.76, q * 0.15, 0, 7); c.fill(); c.fillRect(-q * 0.08, -q * 0.7, q * 0.16, q * 0.2); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-q * 0.04, -q * 0.3, q * 0.13, q * 0.28, 0, 0, 7); c.fill(); c.beginPath(); c.arc(-q * 0.03, -q * 0.78, q * 0.11, 0, 7); c.fill(); c.fillStyle = '#e03a3a'; c.fillRect(-q * 0.1, -q * 0.62, q * 0.2, q * 0.07); c.fillStyle = '#14101e'; for (const s of [-1, 1]) c.fillRect(s * q * 0.06 - q * 0.02, -q * 0.82, q * 0.045, q * 0.09); }); };
function hall(ctx, S, t) {
  box(ctx, 0, 0, W, H, '#1a0f30'); for (let i = 0; i < 26; i++) box(ctx, (i * 53) % W, 18 + (i * 29) % 50, 2, 2, ['#f0249a', '#00c8ff', '#f0b429'][(i + Math.floor(t * 2)) % 3]);
  S.key = 1e5; for (let z = -4; z < 20; z++) { S.face([[-LANE, 0, z], [LANE, 0, z], [LANE, 0, z + 1], [-LANE, 0, z + 1]], z & 1 ? '#d8a058' : '#cc944c', 1, 90 - z); for (const s of [-1, 1]) { S.face([[s * LANE, -0.1, z], [s * (LANE + 0.45), -0.1, z], [s * (LANE + 0.45), -0.1, z + 1], [s * LANE, -0.1, z + 1]], '#2a2440', 1, 90 - z); S.face([[s * (LANE + 0.45), 0, z], [s * 9, 0, z], [s * 9, 0, z + 1], [s * (LANE + 0.45), 0, z + 1]], z & 1 ? '#4a2a7a' : '#42246e', 1, 90 - z); } } S.key = null;
  for (const a of [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) S.face([[a - 0.04, 0.005, 4], [a + 0.04, 0.005, 4], [a, 0.005, 4.6]], '#7a3a18', 1, 1e4); S.block(0, 1.35, 18.6, 9, 2.4, 0.3, '#6a2ab0'); for (const s of [-1, 1]) S.block(s * 1.9, 0, 17, 0.55, 1.6, 4, '#3a1a6a'); S.face([[-1.7, 0, 18.5], [1.7, 0, 18.5], [1.7, 1.4, 18.5], [-1.7, 1.4, 18.5]], '#08040f', 1); for (let i = 0; i < 9; i++) S.ball(-2 + i * 0.5, 1.5, 18.2, 0.09, (i + Math.floor(t * 4)) % 2 ? '#ffd23f' : '#ff5a5a');
}
const rack = () => { const p = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) p.push({ x: (i - r / 2) * 0.5, z: HEAD + r * 0.44, vx: 0, vz: 0, fall: 0, side: 1 }); return p; };

export default {
  id: 'pumpkinBowling', title: 'Pumpkin Bowling', era: 'n64',
  blurb: 'Roll a pumpkin at ten ghostly pins. Ten frames, real bowling scores.',
  help: 'First left and right to choose your spot, then A. A again to stop the arrow, A again to stop the power. While it rolls, left and right bend its path.',
  art(ctx, t) { const S = new Scene(ctx, { x: 0, y: 1.5, z: 8.6, pitch: 0.13 }); hall(ctx, S, t); rack().forEach(p => pinArt(S, p)); ballArt(S, Math.sin(t) * 0.4, 11, -t * 6); S.flush(); },
  create(api) {
    let pins = rack(), ball, step = 'spot', aim = 0, power = 0, t = 0, rolls = [], frame = 0, shot = 0, note = '', wait = 0, camz = -3.4, extra = 0, before = 10; const g = { score: 0, hud: 'FRAME 1' };
    const place = () => { ball = { x: 0, z: 0, vx: 0, vz: 0, roll: 0 }; step = 'spot'; t = 0; before = pins.filter(p => !p.down).length; };
    g.press = b => { if (b !== 'a' || wait > 0) return; if (step === 'spot') { step = 'aim'; t = 0; api.sfx('select'); } else if (step === 'aim') { step = 'power'; t = 0; api.sfx('select'); } else if (step === 'power') { step = 'roll'; const v = 7.5 + power * 5; ball.vx = Math.sin(aim) * v; ball.vz = Math.cos(aim) * v; t = 0; api.sfx('boom'); } };
    /** Work out what happens after a ball: next ball, next frame, or the end. */
    function settle() {
      const down = before - pins.filter(p => !p.down).length, last = frame === 9; rolls.push(down); shot++; const clear = pins.every(p => p.down), res = count(rolls); g.score = res.total;
      if (clear && before === 10) { note = 'STRIKE!'; api.sfx('wave'); } else if (clear) { note = 'SPARE!'; api.sfx('wave'); } else { note = down ? down + (down === 1 ? ' PIN' : ' PINS') : 'GUTTER!'; if (!down && !ball.gutter) note = 'MISSED!'; api.sfx(down ? 'rune' : 'back'); }
      wait = 1.7; step = 'wait'; if (!last) { if (clear || shot === 2) { frame++; shot = 0; extra = 1; } else extra = 0; } else { const first = rolls.length - shot, bonus = rolls[first] === 10 || rolls[first] + (rolls[first + 1] ?? 0) === 10; if (shot === 3 || (shot === 2 && !bonus)) extra = 2; else extra = clear ? 1 : 0; }
    }
    g.update = dt => {
      t += dt; const k = api.held, dir = (k.right ? 1 : 0) - (k.left ? 1 : 0); g.hud = 'FRAME ' + Math.min(10, frame + 1);
      if (wait > 0) { if ((wait -= dt) <= 0) { note = ''; wait = 0; if (extra === 2) { api.over(g.score >= 100, g.score >= 200 ? 'AMAZING!' : ''); return; } pins = extra === 1 ? rack() : pins.filter(p => !p.down); place(); } }
      if (step === 'spot') ball.x = clamp(ball.x + dir * 0.9 * dt, -0.8, 0.8); if (step === 'aim') aim = Math.sin(t * 2.2) * 0.11; if (step === 'power') power = 0.5 - 0.5 * Math.cos(t * 3);
      if (step === 'roll' || step === 'wait') for (let i = 0; i < 6; i++) {
        const s = dt / 6; if (step === 'roll') { if (!ball.gutter && ball.z < HEAD - 1) ball.vx += dir * 0.75 * s; ball.x += ball.vx * s; ball.z += ball.vz * s; ball.roll -= ball.vz * s / BR; if (!ball.gutter && Math.abs(ball.x) > LANE - 0.05 && ball.z < HEAD + 2) { ball.gutter = true; ball.x = Math.sign(ball.x) * (LANE + 0.22); ball.vx = 0; api.sfx('back'); } }
        for (const p of pins) {
          if (!ball.gutter && step === 'roll' && !p.hit) { const dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz); if (d < BR + PR) { const a = dx / d, b = dz / d, v = ball.vx * a + ball.vz * b; if (v > 0) { const e = rnd(0.75, 1.05); p.vx += a * v * e + rnd(-0.7, 0.7); p.vz += b * v * e; ball.vx -= a * v * 0.2; ball.vz -= b * v * 0.2; p.hit = true; topple(p); } } }
          if (!p.down) continue; p.x += p.vx * s; p.z += p.vz * s; const v = Math.hypot(p.vx, p.vz), m = v ? Math.max(0, v - 11 * s) / v : 0; p.vx *= m; p.vz *= m; p.fall = Math.min(1, p.fall + 4.5 * s); if (Math.abs(p.x) > 1.55) { p.x = Math.sign(p.x) * 1.55; p.vx *= -0.5; } if (p.z > 18.2) p.gone = true;
          if (v > 1.4) for (const q of pins) if (q !== p && !q.down) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d < PR * 2 + 0.02) { const a = dx / d, b = dz / d, w = Math.max(0.8, p.vx * a + p.vz * b); q.vx += a * w * 0.7; q.vz += b * w * 0.7; p.vx -= a * w * 0.6; p.vz -= b * w * 0.6; topple(q); } }
        }
      }
      if (step === 'roll' && (ball.z > 19 || t > 6) && !pins.some(p => p.down && Math.hypot(p.vx, p.vz) > 0.4)) settle();
      const want = step === 'roll' || step === 'wait' ? clamp(ball.z - 3.4, -3.4, 9.2) : -3.4; camz += (want - camz) * Math.min(1, 6 * dt);
    };
    function topple(p) { p.down = true; p.side = Math.sign(p.vx) || (rnd(0, 1) < 0.5 ? 1 : -1); api.sfx('brick'); }
    g.draw = ctx => {
      const S = new Scene(ctx, { x: 0, y: 1.55, z: camz, pitch: 0.13 }, { fog: '#1a0f30', from: 26, to: 60 }); hall(ctx, S, t); pins.forEach(p => pinArt(S, p)); if (ball.z < 18.4) ballArt(S, ball.x, ball.z, ball.roll);
      if (step === 'aim' || step === 'power') for (let i = 1; i < 9; i++) S.paint(ball.x + Math.sin(aim) * i * 0.8, 0.03, i * 0.8, (c, k) => { c.fillStyle = i % 2 ? '#ff5a5a' : '#fff'; c.beginPath(); c.ellipse(0, 0, 0.06 * k, 0.03 * k, 0, 0, 7); c.fill(); }); S.flush();
      if (step === 'spot') { text(ctx, '<', 74, 164, C.gold); text(ctx, '>', 176, 164, C.gold); text(ctx, 'MOVE, THEN A', W / 2, 180, C.white, 'center'); } if (step === 'aim') text(ctx, 'A: AIM', W / 2, 180, C.white, 'center'); if (step === 'power') { box(ctx, 232, 80, 14, 84, '#000'); box(ctx, 234, 82 + 80 * (1 - power), 10, 80 * power, power > 0.85 ? C.red : power > 0.5 ? C.gold : C.green); text(ctx, 'A: ROLL', W / 2, 180, C.white, 'center'); }
      box(ctx, 2, TOP + 2, 252, 23, '#000'); const R = count(rolls); let i = 0;
      for (let f = 0; f < 10; f++) { const x = 3 + f * 25; box(ctx, x, TOP + 3, 24, 21, f === frame ? '#3a2a7a' : '#1c1838'); if (i >= rolls.length) continue; const a = rolls[i], strike = a === 10, m = v => (v === 10 ? 'X' : v ? String(v) : '-'); let s; if (f === 9) { const q = rolls.slice(i); s = q.map((v, j) => (j && v !== 10 && q[j - 1] !== 10 && q[j - 1] + v === 10 && !(j === 2 && q[0] !== 10) ? '/' : m(v))).join(''); i = rolls.length; } else if (strike) { s = 'X'; i++; } else { const b = rolls[i + 1]; s = m(a) + (b === undefined ? '' : a + b === 10 ? '/' : m(b)); i += 2; } text(ctx, s, x + 12, TOP + 5, C.gold, 'center'); if (R.frames[f] !== undefined) text(ctx, String(R.frames[f]), x + 12, TOP + 15, C.white, 'center'); }
      if (note) { box(ctx, 0, 84, W, 26, 'rgba(0,0,0,.65)'); text(ctx, note, W / 2, 89, note[0] === 'S' ? C.green : C.white, 'center', 16); }
    };
    place();
    return g;
  },
};
