/* HAUNTED HOOPS: shoot baskets against the clock. Aim, hold, let go. */
import { W, H, C, rnd, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const RIM = 0.44, BALL = 0.21, HIGH = 3, TILT = 0.98, G = 9.8, SPEED = 1.35, LOOKS = [['#1a0a3a', '#6a3a9a', '#c88a4a', '#bc7e40'], ['#0a1a2a', '#2a6a7a', '#5a7a9a', '#52708e'], ['#2a0a0a', '#a04a3a', '#7a5a7a', '#705070']];
/** The throw that drops through the middle from this far away. */
export function rightPower(d) { const c = Math.cos(TILT), up = HIGH - 1.7; return (Math.sqrt(G * d * d / (2 * c * c * (d * Math.tan(TILT) - up))) - 5.2) / 5.4; }
function hoop(S, x, z, t) {
  S.block(x, 0, z + 1.5, 0.3, 3.4, 0.3, '#4a4a5a'); S.block(x, 3.1, z + 1, 0.2, 0.2, 1, '#4a4a5a'); S.block(x, 2.8, z + 0.62, 2.2, 1.5, 0.1, '#f4f0ff', { top: '#fff' }); S.block(x, 3.12, z + 0.55, 0.8, 0.62, 0.03, '#e03a3a'); S.block(x, 3.2, z + 0.53, 0.64, 0.46, 0.03, '#f4f0ff');
  const ring = [], net = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; ring.push([x + Math.cos(a) * RIM, HIGH, z + Math.sin(a) * RIM]); net.push([x + Math.cos(a) * RIM * 0.6, HIGH - 0.55, z + Math.sin(a) * RIM * 0.6 + Math.sin(t * 2) * 0.02]); }
  for (const back of [true, false]) S.paint(x, HIGH, z, ctx => { const o = S.screen(x, HIGH, z), P = p => { const q = S.screen(...p); return [q[0] - o[0], q[1] - o[1]]; }; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); for (let i = 0; i < 14; i++) { if ((i >= 7) === back) continue; ctx.moveTo(...P(ring[i])); ctx.lineTo(...P(net[i])); ctx.lineTo(...P(ring[i + 1])); } ctx.stroke(); ctx.strokeStyle = '#ff6a20'; ctx.lineWidth = Math.max(2, o[2] * 0.07); ctx.beginPath(); for (let i = 0; i < 15; i++) if (back ? i <= 7 : i >= 7) ctx.lineTo(...P(ring[i])); ctx.stroke(); }, back ? -0.3 : 0.5);
}
const skull = (S, b, hot) => { S.ball(b.x, b.y, b.z, BALL, hot ? '#ffd040' : '#f07820'); S.paint(b.x, b.y, b.z, (c, k) => { const q = BALL * k; c.save(); c.rotate(b.spin || 0); c.strokeStyle = '#5a2000'; c.lineWidth = Math.max(1, q * 0.1); c.beginPath(); c.moveTo(-q, 0); c.lineTo(q, 0); c.moveTo(0, -q); c.lineTo(0, q); c.stroke(); c.restore(); }, 0.25); };
const crowd = (S, t, joy) => { for (let i = 0; i < 9; i++) S.ghost(-9 + i * 2.25, 0.6 + (i % 2) * 0.7 + Math.abs(Math.sin(t * (joy ? 8 : 2) + i)) * (joy ? 0.7 : 0.15), 6 + (i % 2), 1.7, t + i, ['#eef0ff', '#c8f0d8', '#f0d0f0'][i % 3]); S.block(0, 0, 5.2, 21, 0.8, 0.3, '#3a1a6a'); };
const flat = (S, x0, x1, z0, z1, col) => { S.key = 1e5; S.face([[x0, 0.01, z0], [x1, 0.01, z0], [x1, 0.01, z1], [x0, 0.01, z1]], col); S.key = null; };

export default {
  id: 'hauntedHoops', title: 'Haunted Hoops', era: 'saturn',
  blurb: 'Basketball after midnight, with a crowd of ghosts. Beat the clock!',
  help: 'Left and right to aim at the hoop. Hold A to fill the bar and let go in the green part to shoot. Three in a row sets the ball on fire for double points. Get enough baskets before time runs out.',
  art(ctx, t) { const S = new Scene(ctx, { x: 0.6, y: 2.3, z: -5, pitch: 0.02 }, { fog: '#6a3a9a', from: 14, to: 40 }); S.floor(...LOOKS[0], 2); crowd(S, t, true); hoop(S, 0, 0, t); S.person(-1.5, Math.abs(Math.sin(t * 2)) * 0.3, -1.8, 0.7, t); const q = (t * 0.6) % 1; skull(S, { x: -1.4 + q * 1.4, y: 1.9 + q * 1.3 + Math.sin(q * Math.PI) * 0.9, z: -1.7 + q * 1.7, spin: t * 5 }); S.flush(); },
  create(api) {
    let n = 1, me, clock, made, need, ball = null, hold = false, power = 0, up = 1, streak = 0, joy = 0, t = 0, hx = 0, word = null, ghost = 0, shots = 0, was = false; const g = { score: 0, hud: '' };
    function spot() { const d = rnd(3.4, Math.min(7.6, 4.8 + n * 0.5)), a = rnd(-0.85, 0.85); me = { x: Math.sin(a) * d, z: -Math.cos(a) * d }; me.aim = Math.atan2(hx - me.x, -me.z) + (Math.random() < 0.5 ? -1 : 1) * rnd(0.06, 0.16); power = 0; hold = false; }
    function load() { made = 0; need = Math.min(12, 4 + n); clock = 45; hx = 0; ball = null; spot(); api.banner(`ROUND ${n}: MAKE ${need}`, 1.6); }
    const slide = () => (n > 1 ? Math.min(2.2, 0.6 + n * 0.2) : 0), far = () => Math.hypot(hx - me.x, me.z), wide = () => Math.max(0.035, 0.075 - n * 0.005);
    function shoot() { hold = false; const v = 5.2 + power * 5.4, c = Math.cos(TILT) * v; ball = { x: me.x, y: 1.7, z: me.z, vx: Math.sin(me.aim) * c, vy: Math.sin(TILT) * v, vz: Math.cos(me.aim) * c, spin: 0, age: 0, touch: 0 }; shots++; api.sfx('jump'); }
    g.update = dt => {
      t += dt; joy -= dt; if (word) word.life -= dt; clock -= dt; const k = api.held; hx = Math.sin(t * 0.7) * slide() * (n > 1 ? 1 : 0); ghost = Math.sin(t * (1.3 + n * 0.08)) * 1.5;
      if (!ball) { me.aim += ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 0.42 * dt; const a = Math.atan2(hx - me.x, -me.z); me.aim = clamp(me.aim, a - 0.4, a + 0.4); if (k.a && !was && !hold) { hold = true; power = 0; up = 1; } if (hold) { power += up * 0.72 * dt; if (power >= 1) { power = 1; up = -1; } if (power <= 0) { power = 0; up = 1; } if (!k.a) shoot(); } } was = k.a;
      if (ball) for (let i = 0; i < 8 && ball; i++) {
        const s = dt * SPEED / 8, b = ball, y0 = b.y; b.age += s; b.vy -= G * s; b.x += b.vx * s; b.y += b.vy * s; b.z += b.vz * s; b.spin -= 9 * s;
        if (b.vz > 0 && b.z + BALL > 0.57 && b.z < 0.8 && Math.abs(b.x - hx) < 1.2 && b.y > 2.7 && b.y < 4.4) { b.z = 0.57 - BALL; b.vz *= -0.55; b.touch++; api.sfx('brick'); }
        const dx = b.x - hx, dz = b.z, l = Math.hypot(dx, dz) || 0.01, ex = dx - dx / l * RIM, ez = dz - dz / l * RIM, ey = b.y - HIGH, e = Math.hypot(ex, ey, ez); if (e < BALL && !b.in) { const a = ex / e, c = ey / e, q = ez / e, v = b.vx * a + b.vy * c + b.vz * q; if (v < 0) { b.vx -= 1.5 * v * a; b.vy -= 1.5 * v * c; b.vz -= 1.5 * v * q; b.touch++; if (v < -1) api.sfx('move'); } }
        if (n > 2 && b.age < 0.6 && !b.blocked) { const q = 1.7 / far(), gx = me.x + (hx - me.x) * q + ghost, gz = me.z * (1 - q); if (Math.hypot(b.x - gx, b.z - gz) < 0.55 && b.y < 2.9) { b.blocked = true; b.vx *= -0.4; b.vz *= -0.4; api.sfx('hit'); say('BLOCKED!', C.red); } }
        if (!b.in && y0 >= HIGH && b.y < HIGH && l < RIM - 0.06) { b.in = true; b.vx *= 0.2; b.vz *= 0.2; made++; streak++; joy = 1.2; const hot = streak > 3 ? 2 : 1, p = (b.touch ? 200 : 300) * hot; g.score += p; clock = Math.min(60, clock + 1); say(streak === 3 ? 'ON FIRE!' : b.touch ? 'GOOD! ' + p : 'SWISH! ' + p, C.green); api.sfx('rune'); }
        if (b.y < BALL) { b.y = BALL; b.vy = Math.abs(b.vy) * 0.6; b.floor = (b.floor || 0) + 1; api.sfx('brick'); if (!b.in) { if (streak >= 3) say('FIRE OUT', C.blue); streak = 0; } } if (b.floor || b.age > 3.2 || (b.in && b.y < 1)) { const good = b.in; ball = null; if (made >= need) { g.score += Math.ceil(clock) * 25 + n * 250; n++; api.sfx('wave'); load(); return; } if (good) spot(); else { power = 0; hold = false; } }
      }
      if (clock <= 0 && !ball) { api.over(false, 'TIME UP!'); return; } g.hud = `IN ${made}/${need} TIME ${Math.max(0, Math.ceil(clock))}`;
    };
    function say(s, c) { word = { s, c, life: 1 }; }
    g.draw = ctx => {
      const L = LOOKS[(n - 1) % 3], a = me.aim, S = new Scene(ctx, { x: me.x - Math.sin(a) * 3.7 + Math.cos(a) * 0.8, y: 2.5, z: me.z - Math.cos(a) * 3.7 - Math.sin(a) * 0.8, yaw: a, pitch: 0.07 }, { fog: L[1], from: 14, to: 36 }); S.floor(...L.slice(0, 4), 2); flat(S, -1.6, 1.6, -4, 0.6, '#a83a6a'); flat(S, -1.6, 1.6, -4.1, -4, '#fff'); crowd(S, t, joy > 0); hoop(S, hx, 0, t);
      S.shadow(me.x, 0, me.z, 0.45); S.person(me.x, ball && ball.age < 0.4 ? 0.3 : 0, me.z, a, t, {}, 0); if (ball) { S.shadow(ball.x, 0, ball.z, 0.22); skull(S, ball, streak > 2); if (streak > 2) for (let i = 1; i < 5; i++) S.ball(ball.x - ball.vx * i * 0.03, ball.y - ball.vy * i * 0.03, ball.z - ball.vz * i * 0.03, 0.2 - i * 0.035, i % 2 ? '#ff5a20' : '#ffb030'); } else { skull(S, { x: me.x + Math.sin(a) * 0.3, y: 1.5 - (hold ? power * 0.25 : 0), z: me.z + Math.cos(a) * 0.3 }, streak > 2); for (let i = 2; i < 11; i++) S.paint(me.x + Math.sin(a) * i * 0.5, 0.04, me.z + Math.cos(a) * i * 0.5, (c, k) => box(c, -0.05 * k, -0.03 * k, 0.1 * k, 0.06 * k, i % 2 ? '#fff' : C.gold)); }
      if (n > 2) { const q = 1.7 / far(); S.ghost(me.x + (hx - me.x) * q + ghost, 0.6 + Math.sin(t * 3) * 0.2, me.z * (1 - q), 1.7, t, '#c0a0f0'); } S.flush();
      if (!ball) { const p = rightPower(far()), e = wide(), y = v => 176 - 116 * v; box(ctx, 232, 58, 16, 120, '#000'); box(ctx, 234, y(1), 12, 116, '#2a2a4a'); box(ctx, 234, y(p + e), 12, 116 * e * 2, C.green); box(ctx, 234, y(power), 12, 116 * power, hold ? 'rgba(255,200,60,.85)' : 'transparent'); box(ctx, 230, y(power) - 1, 20, 3, '#fff'); if (shots < 3) text(ctx, hold ? 'LET GO IN THE GREEN!' : 'AIM, THEN HOLD A', W / 2 - 10, H - 14, C.white, 'center'); }
      if (word?.life > 0) text(ctx, word.s, W / 2, 42, word.c, 'center'); if (clock < 8 && Math.floor(t * 4) % 2) text(ctx, 'HURRY!', W / 2, 24, C.red, 'center');
    };
    load();
    return g;
  },
};
