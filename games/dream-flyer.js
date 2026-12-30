/* DREAM FLYER: asleep, Chris's sister can fly. Round and round a floating dream, catching lights. */
import { W, H, C, seeded, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const R = 15, TAU = Math.PI * 2;
const DREAMS = [['#2a1a7a', '#f0a0d0', '#5ac88a', '#4ab87c', '#e8d0f0', '#ff7ac0'], ['#0a4a8a', '#c0f0ff', '#f0d890', '#e4c878', '#ffffff', '#3ab0e0'], ['#1a0a3a', '#7a5ad8', '#3a4a9a', '#34428c', '#a8b8f8', '#f0b429'], ['#7a2a1a', '#ffc870', '#b86a4a', '#aa5e40', '#ffe8c0', '#c83a5a']];
const at = (a, y, r = R) => [Math.sin(a) * r, y, -Math.cos(a) * r];
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** The sister, stretched out and flying along the ring at angle a. */
function flyer(S, a, y, dir, lift, t) {
  const f = dir < 0 ? -1 : 1, yaw = Math.PI / 2 - a + (f < 0 ? Math.PI : 0), p = d => at(a + f * d * Math.cos(lift) / R, y + d * Math.sin(lift)), q = Math.sin(t * 12) * 0.06;
  S.group(...at(a, y), () => { const put = (d, dy, w, h, l, col) => { const [x, yy, z] = p(d); S.block(x, yy + dy, z, w, h, l, col, { yaw }); }; put(-0.85, -0.05 + q, 0.16, 0.16, 0.6, '#c01e7a'); put(-0.8, 0.02 - q, 0.34, 0.12, 0.55, '#c01e7a'); put(-0.25, -0.08, 0.44, 0.34, 0.7, '#f0249a'); put(-0.45, 0.24 + q, 0.5, 0.07, 1, '#ffd84a'); put(0.3, -0.05, 0.4, 0.4, 0.4, '#e8c8a8'); put(0.2, 0.2, 0.48, 0.24, 0.52, '#f0c030'); put(0.75, 0 + q, 0.34, 0.12, 0.5, '#e8c8a8'); });
}
function land(S, D, t) {
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3, r = 10.6 - (i % 3) * 1.2, [x, , z] = at(a, 0, r), h = 0.8 + (i % 4) * 0.3; S.block(x, 0, z, 0.3, h, 0.3, '#8a5a40'); S.ball(x, h + 0.7, z, 0.95, i % 2 ? D[5] : '#58d070'); }
  S.block(0, 0, 0, 7, 2.6, 7, D[4]); for (const [x, z] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) { S.block(x, 0, z, 1.7, 4.4, 1.7, D[4]); S.block(x, 4.4, z, 2, 0.5, 2, D[5]); S.block(x, 4.9, z, 1.1, 0.8, 1.1, D[5]); } S.block(0, 2.6, 0, 3.4, 4 + Math.sin(t) * 0.1, 3.4, D[4]); S.block(0, 6.7, 0, 3.9, 0.6, 3.9, D[5]); S.block(0, 7.3, 0, 2.2, 1.1, 2.2, D[5]);
}
const view = (a, y) => { const [x, , z] = at(a, 0, R + 9.5); return { x, y: y * 0.75 + 2.4, z, yaw: -a, pitch: 0.13 }; };

export default {
  id: 'dreamFlyer', title: 'Dream Flyer', era: 'saturn',
  blurb: 'In a dream, Chris\'s sister can fly. Loop, swoop and catch the lights before morning.',
  help: 'Arrows to fly, hold A to go fast. Catch enough blue lights to open the golden gate, then fly into it. Rings fill up your speed and make a chain. Dark nightmares cost you 5 seconds.',
  art(ctx, t) { const D = DREAMS[0], a = t * 0.25, S = new Scene(ctx, view(a, 3), { fog: D[1], from: 20, to: 50 }); S.floor(...D.slice(0, 4)); land(S, D, t); for (let i = 0; i < 5; i++) S.ball(...at(a - 0.12 + i * 0.09, 3.2 + Math.sin(i + t) * 0.6), 0.22, '#4ab0ff'); flyer(S, a - 0.08, 3 + Math.sin(t * 2) * 0.3, 1, Math.cos(t * 2) * 0.35, t); S.flush(); },
  create(api) {
    let n = 1, NEED = 20, D, me, cam, got, clock, lights, rings, foes, chain = 0, hold = 0, t = 0, trail = [], notes = [], safe = 0; const g = { score: 0, lives: 3, hud: '' };
    function load() {
      const r = seeded(n * 911 + 5); D = DREAMS[(n - 1) % 4]; got = 0; NEED = Math.min(32, 18 + n * 2); clock = Math.max(32, 58 - n * 2); me = { a: 0, y: 3, u: 3, v: 0, dir: 1, lift: 0, fuel: 1 }; cam = { a: 0, y: 3 }; chain = 0; lights = []; rings = []; foes = [];
      for (let i = 0; i < 9; i++) { const a0 = 0.45 + i * 0.63, y0 = 1.8 + r() * 5, kind = Math.floor(r() * 3); for (let j = 0; j < 4; j++) lights.push({ a: a0 + (kind === 2 ? Math.cos(j * TAU / 4) * 0.08 : j * 0.075), y: clamp(y0 + (kind === 0 ? 0 : kind === 1 ? j * 0.6 * (y0 > 4 ? -1 : 1) : Math.sin(j * TAU / 4) * 1.1), 1, 8) }); rings.push({ a: a0 + 0.37, y: 1.8 + r() * 5 }); }
      for (let i = 0; i < 2 + Math.min(9, n * 1.3); i++) foes.push({ a: 1 + r() * 4.8, y0: 2 + r() * 5, y: 3, w: r() * 6, v: (r() < 0.5 ? -1 : 1) * (0.05 + n * 0.012) }); api.banner('DREAM ' + n);
    }
    const say = (s, a, y) => notes.push({ s, a, y, life: 0.7 });
    g.update = dt => {
      t += dt; safe -= dt; hold -= dt; if (hold <= 0) chain = 0; clock -= dt; const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.up ? 1 : 0) - (k.down ? 1 : 0), l = Math.hypot(dx, dy) || 1, fast = k.a && me.fuel > 0, top = fast ? 14 : 8.4;
      me.fuel = clamp(me.fuel + (k.a ? -0.3 : 0.07) * dt, 0, 1); const go = dx || dy ? top : 1.4, wu = dx || dy ? dx / l * go : me.dir * go, wv = dx || dy ? dy / l * go : Math.sin(t * 2.4) * 0.5, e = Math.min(1, 6 * dt); me.u += (wu - me.u) * e; me.v += (wv - me.v) * e;
      me.a += me.u / R * dt; me.y = clamp(me.y + me.v * dt, 0.8, 8.6); if (Math.abs(me.u) > 0.6) me.dir = Math.sign(me.u); me.lift = Math.atan2(me.v, Math.abs(me.u) + 0.3); cam.a += (me.a + me.dir * 0.1 - cam.a) * Math.min(1, 3.4 * dt); cam.y += (me.y - cam.y) * Math.min(1, 4 * dt);
      trail.push({ a: me.a - me.dir * 0.08, y: me.y, life: fast ? 0.7 : 0.35 }); trail.forEach(q => { q.life -= dt; }); trail = trail.filter(q => q.life > 0); notes.forEach(q => { q.life -= dt; q.y += dt; }); notes = notes.filter(q => q.life > 0);
      const by = (o, d) => Math.hypot(near(o.a, me.a) * R, o.y - me.y) < d, link = () => { chain++; hold = 1.5; return Math.min(10, chain); };
      lights = lights.filter(o => { if (!by(o, 0.95)) return true; const m = link(); got++; g.score += 10 * m * (got > NEED ? 2 : 1); if (m > 2) say('X' + m, o.a, o.y); api.note(440 * 2 ** (Math.min(12, chain) / 12), 0.08); if (got === NEED) { api.sfx('wave'); say('GATE OPEN!', me.a, me.y + 1); } return false; });
      for (const o of rings) { o.rest = (o.rest || 0) - dt; if (o.rest <= 0 && by(o, 1.1)) { o.rest = 5; const m = link(); me.fuel = Math.min(1, me.fuel + 0.45); g.score += 20 * m; say('X' + m, o.a, o.y); api.sfx('rune'); } }
      for (const f of foes) { f.a += f.v * dt; f.y = clamp(f.y0 + Math.sin(t * 1.3 + f.w) * 1.4, 1, 8.4); if (safe <= 0 && by(f, 1)) { if (fast) { f.a += Math.PI; g.score += 50; say('POP!', me.a, me.y); api.sfx('boom'); } else { safe = 1.5; clock -= 5; chain = 0; me.u *= -1; say('-5', me.a, me.y + 0.6); api.sfx('hit'); } } }
      if (got >= NEED && Math.abs(near(0, me.a)) * R < 1.3 && Math.abs(me.y - 3.2) < 2.1) { g.score += Math.floor(clock) * 20 + 500; n++; if (n % 3 === 0) g.lives = Math.min(5, g.lives + 1); api.sfx('wave'); load(); return; }
      if (clock <= 0) { api.sfx('back'); if (--g.lives <= 0) { api.over(false, 'WAKE UP!'); return; } load(); return; }
      g.hud = `${Math.min(99, got)}/${NEED} TIME ${Math.max(0, Math.ceil(clock))}`;
    };
    g.draw = ctx => {
      const S = new Scene(ctx, view(cam.a, cam.y), { fog: D[1], from: 20, to: 50 }); S.floor(...D.slice(0, 4)); land(S, D, t);
      const [gx, , gz] = at(0, 0); for (const s of [-1, 1]) { const [x, , z] = at(s * 1.5 / R, 0); S.block(x, 0, z, 0.4, 5.2, 0.4, got >= NEED ? '#ffd84a' : '#8a8aa0'); } S.block(gx, 5.2, gz, 3.6, 0.5, 0.5, got >= NEED ? '#ffd84a' : '#8a8aa0'); if (got >= NEED) S.paint(gx, 3.2, gz, (c, k) => { for (let i = 0; i < 4; i++) { c.strokeStyle = `rgba(255,${200 + i * 14},90,.8)`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, ((t * 1.2 + i * 0.35) % 1.4) * k, 0, 7); c.stroke(); } }); else S.paint(gx, 5.9, gz, (c, k) => text(c, String(NEED - got), 0, -k * 0.4, C.white, 'center'), 1);
      for (const o of lights) { const p = at(o.a, o.y + Math.sin(t * 3 + o.a * 9) * 0.08); S.ball(...p, 0.26, '#4ab0ff'); }
      for (const o of rings) S.paint(...at(o.a, o.y), (c, k) => { c.strokeStyle = o.rest > 0 ? 'rgba(255,255,255,.3)' : '#ffd84a'; c.lineWidth = 0.2 * k; c.beginPath(); c.ellipse(0, 0, 0.55 * k, 1.05 * k, 0, 0, 7); c.stroke(); });
      for (const f of foes) { S.ball(...at(f.a, f.y), 0.62, '#3a1a5a'); S.paint(...at(f.a, f.y), (c, k) => { c.fillStyle = C.red; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.42 * k, -0.28 * k); c.lineTo(s * 0.08 * k, -0.02 * k); c.lineTo(s * 0.38 * k, 0.02 * k); c.fill(); } c.fillStyle = '#fff'; for (let i = -2; i < 2; i++) { c.beginPath(); c.moveTo(i * 0.15 * k, 0.2 * k); c.lineTo((i + 1) * 0.15 * k, 0.2 * k); c.lineTo((i + 0.5) * 0.15 * k, 0.36 * k); c.fill(); } }, 0.7); }
      for (const q of trail) S.ball(...at(q.a, q.y), 0.05 + q.life * 0.14, q.life > 0.34 ? '#ffe89a' : '#ffb0e0'); S.shadow(...at(me.a, 0), 0.5); if (!(safe > 0 && Math.floor(t * 12) % 2)) flyer(S, me.a, me.y, me.dir, me.lift, t); for (const q of notes) S.paint(...at(q.a, q.y + 0.6), c => text(c, q.s, 0, 0, q.s[0] === '-' ? C.red : C.white, 'center'), 4);
      S.flush(); box(ctx, 6, 180, 74, 7, '#000'); box(ctx, 7, 181, 72 * me.fuel, 5, C.gold); text(ctx, 'A: FAST', 84, 180, C.white); if (clock < 10 && Math.floor(t * 4) % 2) text(ctx, 'HURRY!', W / 2, 24, C.red, 'center'); const w = near(0, me.a); if (got >= NEED && Math.abs(w) > 0.5) text(ctx, w > 0 ? 'GATE >' : '< GATE', w > 0 ? W - 6 : 6, H / 2, C.gold, w > 0 ? 'right' : 'left');
    };
    load();
    return g;
  },
};
