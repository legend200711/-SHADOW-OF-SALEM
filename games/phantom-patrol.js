/* PHANTOM PATROL: aim and shoot, one graveyard stop at a time. Tap the TV or use the arrows. */
import { W, H, C, rnd, pick, clamp, box, text } from './kit.js';
import { SKULL8, PUMPKIN, BAT8 } from './sprites.js';
import { Scene } from './poly.js';

const LOOKS = [['#0a0a30', '#5a4a9a', '#2a5a4a', '#265244', '#7a7a94'], ['#2a0a2a', '#c05a50', '#5a4a3a', '#524234', '#8a5a34'], ['#06202a', '#4a9a9a', '#3a4a6a', '#344460', '#5a6a8a']];
const KIND = { ghost: { hp: 1, pay: 100, h: 1.7 }, skull: { hp: 2, pay: 200, h: 1.6, rows: SKULL8 }, pumpkin: { hp: 3, pay: 300, h: 1.7, rows: PUMPKIN }, bat: { hp: 1, pay: 150, h: 0.9, rows: BAT8, fly: true }, cat: { hp: 1, h: 1, friend: true } };
const STOP = 15, SPOTS = [-4.6, -2.3, 0, 2.3, 4.6];
const cover = (S, c, col) => { if (c.crate) { S.block(c.x, 0, c.z, 1.5, 0.95, 0.5, '#8a5a30', { top: '#a87444' }); S.block(c.x, 0.4, c.z - 0.27, 1.5, 0.14, 0.05, '#5a3818'); } else { S.block(c.x, 0, c.z, 1.4, 0.95, 0.35, col, { top: '#a8a8c0' }); S.block(c.x, 0.95, c.z, 0.9, 0.18, 0.35, col, { top: '#a8a8c0' }); S.block(c.x, 0.35, c.z - 0.2, 0.12, 0.5, 0.05, '#3a3a50'); S.block(c.x, 0.58, c.z - 0.2, 0.4, 0.12, 0.05, '#3a3a50'); } };
const tree = (S, x, z) => { S.block(x, 0, z, 0.4, 3.4, 0.4, '#3a2a3a'); S.block(x + 0.6, 2.2, z, 1.2, 0.2, 0.2, '#3a2a3a'); S.block(x - 0.5, 2.8, z, 1, 0.2, 0.2, '#3a2a3a'); };

export default {
  id: 'phantomPatrol', title: 'Phantom Patrol', era: 'saturn',
  blurb: 'Point and shoot! Ghosts jump out from behind the graves, so be quick.',
  help: 'Tap a ghost on the TV to shoot it, or aim with the arrows and press A. Shoot before its ring turns red and closes. Never shoot Shadow the black cat! Six shots, then you reload.',
  art(ctx, t) { const S = new Scene(ctx, { x: 0, y: 1.7, z: -1, pitch: 0.05 }, { fog: '#5a4a9a', from: 10, to: 40 }), L = LOOKS[0]; S.floor(...L.slice(0, 4)); tree(S, -6, 9); tree(S, 6.4, 12); const u = k => Math.abs(Math.sin(t * 0.9 + k)); cover(S, { x: -1.9, z: 6 }, L[4]); cover(S, { x: 1.9, z: 5.4, crate: true }, L[4]); S.ghost(-1.9, 0, 6.5, 0.7 + u(0) * 1.4, t); S.pic(PUMPKIN, 1.9, 0, 5.9, 0.6 + u(2) * 1.3); S.ghost(0.2, 0.5, 9, 1.8, t); S.flush(); const x = 88 + Math.sin(t) * 26, y = 104 + Math.cos(t * 1.3) * 10; aim(ctx, x, y, C.red); },
  create(api) {
    let n = 1, stop = 0, z = 0, goal = 0, covers, foes = [], queue = [], gap = 0, boss = null, t = 0, ax = W / 2, ay = 100, ammo = 6, load = 0, flash = 0, hurt = 0, combo = 0, marks = [], last = null, rush = 0;
    const g = { score: 0, lives: 5, hud: '' }, cam = () => ({ x: Math.sin(z * 0.5) * 0.12, y: 1.7 + Math.abs(Math.sin(z * 0.9)) * 0.1, z: z - 1, pitch: 0.05 });
    const make = z0 => SPOTS.map((x, i) => ({ x: x + rnd(-0.4, 0.4), z: z0 + rnd(6, 9.5), crate: (i + stop) % 2 === 1 }));
    function wave() {
      if (stop === 4) { boss = { x: 0, y: 1.4, hp: 12 + n * 5, full: 12 + n * 5, t: 0, throw: 1.6 }; api.banner('THE GRAVE KING!'); return; }
      const kinds = ['ghost', 'ghost', 'ghost', 'bat', ...(n > 1 || stop > 1 ? ['skull'] : []), ...(n > 1 ? ['pumpkin', 'skull'] : [])]; queue = Array.from({ length: 4 + stop + Math.min(6, n) }, () => pick(kinds)); queue.splice(1 + Math.floor(rnd(0, queue.length - 1)), 0, 'cat'); if (n > 2) queue.splice(2, 0, 'cat'); gap = 0.4;
    }
    function arrive() { covers = make(goal); foes = []; }
    const middle = f => [f.x, f.y + KIND[f.kind].h * (f.kind === 'cat' ? 0.45 : 0.55) * f.up, f.z];
    function spawn(kind) {
      const K = KIND[kind], free = covers.filter(c => !foes.some(f => f.c === c)); if (!K.fly && !free.length) return false; const c = K.fly ? null : pick(free), time = K.friend ? 2 : Math.max(1.35, 3.5 - n * 0.22 - stop * 0.12);
      foes.push({ kind, c, x: c ? c.x : rnd(-3.5, 3.5), y: c ? 0 : rnd(2, 3.2), z: c ? c.z + 0.45 : z + rnd(7, 10), hp: K.hp, up: 0, left: time, time, w: rnd(0, 6), flash: 0 }); return true;
    }
    function strike() { hurt = 0.5; combo = 0; api.sfx('hit'); if (--g.lives <= 0) api.over(); }
    g.press = (b, at) => {
      if (b !== 'a') return; if (at) { ax = at.x; ay = at.y; } if (load > 0) return; flash = 0.07; api.sfx('shoot'); if (--ammo <= 0) load = 0.75;
      const S = new Scene(null, cam()), reach = at ? 9 : 7, list = foes.filter(f => f.up > 0.35 && !f.gone).map(f => ({ f, p: S.screen(...middle(f)), r: 0.52 * KIND[f.kind].h })); if (boss) list.push({ f: boss, p: S.screen(boss.x, boss.y + 1.6, z + 12), r: 1.4 });
      const hit = list.filter(o => o.p && Math.hypot(o.p[0] - ax, o.p[1] - ay) < o.r * o.p[2] + (o.f.kind === 'cat' ? -2 : reach)).sort((a, b) => Math.hypot(a.p[0] - ax, a.p[1] - ay) / a.p[2] - Math.hypot(b.p[0] - ax, b.p[1] - ay) / b.p[2] + (a.f === boss ? 9 : 0) - (b.f === boss ? 9 : 0))[0];
      if (!hit) { combo = 0; marks.push({ x: ax, y: ay, s: '', life: 0.25 }); return; }
      const f = hit.f, K = KIND[f.kind]; if (K?.friend) { f.gone = true; marks.push({ x: ax, y: ay, s: 'OH NO!', life: 0.9 }); strike(); return; }
      combo++; const m = 1 + Math.min(4, Math.floor(combo / 5)); f.hp--; f.flash = 0.08; f.left = Math.min(f.time || 9, (f.left || 0) + 0.25); const pay = (f === boss ? 50 : f.hp <= 0 ? K.pay : 20) * m; g.score += pay; marks.push({ x: hit.p[0], y: hit.p[1] - 10, s: String(pay), life: 0.6 });
      if (f.hp > 0) { api.sfx('brick'); return; } api.sfx('boom');
      if (f === boss) { boss = null; foes = []; g.score += 2000 * n; n++; stop = -1; if (g.lives < 6) g.lives++; api.sfx('wave'); api.banner('NIGHT ' + n); next(); } else f.gone = true;
    };
    function next() { stop++; goal += STOP; rush = 1; const c = covers; arrive(); covers = [...covers]; covers.old = c; }
    g.update = dt => {
      t += dt; flash -= dt; hurt -= dt; if (load > 0 && (load -= dt) <= 0) { ammo = 6; api.sfx('select'); }
      const P = [...api.pointers.values()].at(-1); if (P && (P.x !== last?.x || P.y !== last?.y)) { ax = P.x; ay = P.y; last = { ...P }; }
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0); g.fast = dx || dy ? Math.min(1, (g.fast || 0.35) + dt * 2.4) : 0.35; ax = clamp(ax + dx * 230 * g.fast * dt, 4, W - 4); ay = clamp(ay + dy * 190 * g.fast * dt, 20, H - 6);
      marks.forEach(m => { m.life -= dt; m.y -= 14 * dt; }); marks = marks.filter(m => m.life > 0);
      if (z < goal) { z = Math.min(goal, z + 7 * dt); if (z >= goal) { covers.old = null; rush = 0; wave(); } g.hud = 'NIGHT ' + n; return; }
      for (const f of foes) { const K = KIND[f.kind]; f.flash -= dt; if (f.gone) { f.up -= 5 * dt; continue; } f.up = Math.min(1, f.up + 4 * dt); f.left -= dt; if (K.fly) { f.x += Math.cos(t * 2 + f.w) * 1.7 * dt; f.y += Math.sin(t * 3 + f.w) * dt; } if (f.shot) { f.z += (z + 1.5 - f.z) * dt / Math.max(0.05, f.left + dt); f.x += (0 - f.x) * dt / Math.max(0.05, f.left + dt); } if (f.left <= 0) { f.gone = true; if (!K.friend) strike(); else g.score += 50; } }
      foes = foes.filter(f => f.up > 0 || !f.gone);
      if (boss) { boss.t += dt; boss.flash -= dt; boss.x = Math.sin(boss.t * 0.8) * 3.2; boss.y = 0.9 + Math.sin(boss.t * 1.7) * 0.5; if ((boss.throw -= dt) <= 0) { boss.throw = Math.max(0.9, 2.2 - n * 0.15); const time = Math.max(1.5, 2.6 - n * 0.1); foes.push({ kind: 'pumpkin', shot: true, x: boss.x, y: boss.y + 0.4, z: z + 11, hp: 1, up: 0.5, left: time, time, w: 0, flash: 0 }); } }
      else { gap -= dt; const live = foes.filter(f => !f.gone).length; if (queue.length && live < 1 + Math.min(3, (n + stop) / 2) && gap <= 0) { if (spawn(queue[0])) queue.shift(); gap = Math.max(0.3, 0.85 - n * 0.07); } if (!queue.length && !foes.length) { g.score += 200; next(); } }
      g.hud = boss ? 'GRAVE KING' : `NIGHT ${n}-${stop + 1}`;
    };
    g.draw = ctx => {
      const L = LOOKS[(n - 1) % 3], S = new Scene(ctx, cam(), { fog: L[1], from: 12, to: 40 }); S.floor(...L.slice(0, 4));
      for (let i = Math.floor(z / 6); i < z / 6 + 7; i++) { tree(S, i % 2 ? -7.5 : 8, i * 6 + 2); for (const s of [-1, 1]) S.block(s * 9.5, 0, i * 6, 0.25, 1.4, 5.4, '#3a3a50'); }
      for (const c of [...covers, ...(covers.old || [])]) cover(S, c, L[4]);
      for (const f of foes) { const K = KIND[f.kind], tint = f.flash > 0 ? '#ffffff' : ''; if (f.up <= 0) continue; if (f.kind === 'cat') S.cat(f.x, 0.5 + f.up * 0.65, f.z - 0.4, Math.PI + Math.sin(t * 2) * 0.4, t); else if (f.kind === 'ghost') S.ghost(f.x, f.y, f.z, K.h * f.up, t + f.w, f.flash > 0 ? '#ff8080' : '#eef0ff'); else S.pic(K.rows, f.x, f.y, f.z, K.h * f.up, tint);
        if (!K.friend && !f.gone && f.up > 0.7) { const q = f.left / f.time; S.paint(...middle(f), (c, k) => { c.strokeStyle = q < 0.35 ? C.red : C.gold; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, (0.55 + q * 0.9) * k, 0, 7); c.stroke(); }, 8); } }
      if (boss) { S.ghost(boss.x, boss.y, z + 12, 3.4, t, boss.flash > 0 ? '#ff8080' : '#b8f0c0'); S.paint(boss.x, boss.y + 3.2, z + 11.9, (c, k) => { c.fillStyle = C.gold; c.beginPath(); c.moveTo(-0.8 * k, 0.3 * k); for (const [a, b] of [[-0.8, -0.5], [-0.4, -0.05], [0, -0.7], [0.4, -0.05], [0.8, -0.5], [0.8, 0.3]]) c.lineTo(a * k, b * k); c.fill(); }, 0.5); }
      S.flush(); if (flash > 0) box(ctx, 0, 0, W, H, 'rgba(255,255,255,.35)'); if (hurt > 0) box(ctx, 0, 0, W, H, `rgba(255,20,20,${hurt * 0.9})`);
      for (const m of marks) if (m.s) text(ctx, m.s, m.x, m.y, m.s === 'OH NO!' ? C.red : C.gold, 'center'); else { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, 7); ctx.stroke(); }
      if (boss) { box(ctx, 67, 22, 122, 7, '#000'); box(ctx, 68, 23, boss.hp / boss.full * 120, 5, '#7ae08a'); } box(ctx, 3, 174, 62, 15, 'rgba(0,0,0,.6)'); for (let i = 0; i < 6; i++) box(ctx, 7 + i * 9, 177, 5, 9, i < ammo && load <= 0 ? C.gold : '#444'); if (load > 0) text(ctx, 'RELOAD', W / 2, 178, C.red, 'center'); if (combo >= 5) text(ctx, 'X' + (1 + Math.min(4, Math.floor(combo / 5))), W - 6, 178, C.green, 'right'); if (rush) text(ctx, 'GO!', W / 2, 40, C.green, 'center', 16);
      aim(ctx, ax, ay, load > 0 ? C.grey : C.red);
    };
    arrive(); api.banner('NIGHT 1'); wave();
    return g;
  },
};
function aim(ctx, x, y, color) { for (const [c, w] of [['#000', 4], [color, 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * 5, y + b * 5); ctx.lineTo(x + a * 13, y + b * 13); } ctx.stroke(); } }
