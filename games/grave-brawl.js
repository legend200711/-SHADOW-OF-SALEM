/* GRAVE BRAWL: Chris against the walking dead, street by street. */
import { W, H, C, rnd, clamp, edged, box, sky, text } from './kit.js';
import { CHRIS } from './sprites.js';

const ZOMBIE = ['..tttt..', '.tntntt.', '.tktktt.', '..nnnn..', 'nggggg..', 'nnggggnn', '.gggggg.', '.dddddd.', '.dd..dd.', '.kk..kk.'];
const BONES  = ['..wwww..', '.wwwwww.', '.wkwkww.', '..wwww..', '...ww...', 'wwwwwwww', '..wwww..', '...ww...', '..w..w..', '.ww..ww.'];
const OGRE   = ['..pppp..', '.pppppp.', '.pypypp.', '.ppwwpp.', 'pppppppp', 'pprrrrpp', 'pprrrrpp', '.oooooo.', '.pp..pp.', '.pp..pp.'];
const KINDS = { zombie: { art: ZOMBIE, hp: 3, v: 26, hit: 1, pay: 100, s: 3 }, bones: { art: BONES, hp: 2, v: 46, hit: 1, pay: 150, s: 3 }, ogre: { art: OGRE, hp: 14, v: 30, hit: 2, pay: 1000, s: 5 } };

function street(ctx, cam) {
  sky(ctx, '#10082e', '#6a2a5a', 0, 100);
  box(ctx, 196, 28, 24, 24, '#f4e8c0'); box(ctx, 192, 32, 32, 16, '#f4e8c0');
  for (let i = 0; i < 6; i++) { const x = (((i * 78 - cam * 0.4) % 468) + 468) % 468 - 78; box(ctx, x, 50, 56, 50, '#1a0f2e'); for (let k = 0; k < 7; k++) box(ctx, x - 3 + k * 4, 50 - k * 4, 62 - k * 8, 4, '#241440'); box(ctx, x + 10, 64, 10, 12, i % 2 ? C.gold : '#0a0614'); box(ctx, x + 34, 64, 10, 12, i % 3 ? '#0a0614' : C.gold); }
  box(ctx, 0, 98, W, 94, '#3a3448'); box(ctx, 0, 98, W, 5, '#5a5270');
  for (let i = 0; i < 22; i++) box(ctx, (((i * 47 - cam) % 300) + 300) % 300 - 22, 108 + (i * 29) % 80, 16, 2, '#302a3e');
  for (let i = 0; i < 5; i++) { const x = (((i * 92 - cam) % 460) + 460) % 460 - 60; box(ctx, x, 82, 16, 20, '#7a7590'); box(ctx, x + 3, 78, 10, 5, '#7a7590'); box(ctx, x + 7, 86, 2, 9, '#4a4560'); box(ctx, x + 4, 88, 8, 2, '#4a4560'); }
}

export default {
  id: 'graveBrawl', title: 'Grave Brawl', era: 'sega',
  blurb: 'Zombies in the streets of Salem! Chris clears them out, one punch at a time.',
  help: 'Arrows to walk in every direction. A to punch: the third punch knocks them flying. Stand level with them to hit. Pick up food to heal.',
  art(ctx, t) { street(ctx, t * 12); edged(ctx, CHRIS, 74, 108, { scale: 6 }); box(ctx, 120, 134, 18, 9, C.skin); edged(ctx, ZOMBIE, 150 + Math.sin(t * 9) * 2, 108, { scale: 6, flip: true }); for (const [x, y] of [[138, 124], [146, 148], [134, 154]]) box(ctx, x, y, 7, 7, C.gold); },
  create(api) {
    let part = 1, cam = 0, scroll = 0, foes = [], waiting = [], food = [], t = 0, combo = 0, since = 9, punch = 0, stun = 0, safe = 0, hp = 10, sparks = [];
    const me = { x: 60, y: 145, face: 1 }, g = { score: 0, lives: 3, hud: '' };
    function wave() {
      waiting = [];
      if (part % 4 === 0) waiting.push('ogre');
      for (let i = 0; i < Math.min(9, 2 + part); i++) waiting.push(part > 1 && Math.random() < 0.4 ? 'bones' : 'zombie');
      api.banner(part % 4 === 0 ? 'WATCH OUT!' : 'STREET ' + part);
    }
    g.press = btn => {
      if (btn !== 'a' || punch > 0.1 || stun > 0) return;
      combo = since < 0.55 ? combo % 3 + 1 : 1; since = 0; punch = 0.2; api.sfx('move');
      for (const f of foes) {
        const d = (f.x - me.x) * me.face, big = f.kind === 'ogre';
        if (d < -4 || d > (big ? 40 : 32) || Math.abs(f.y - me.y) > 13 || f.down > 0) continue;
        f.hp -= combo === 3 ? 2 : 1; f.stun = big ? 0.12 : 0.4; f.wind = 0; g.score += 10; api.sfx('brick');
        sparks.push({ x: f.x - me.face * 6, y: f.y - 18, life: 0.15 });
        if (combo === 3 && !big) { f.push = me.face * 190; f.down = 0.7; }
      }
    };
    g.update = dt => {
      t += dt; since += dt; punch -= dt; stun -= dt; safe -= dt;
      const k = api.held;
      if (scroll > 0) { const go = Math.min(scroll, 110 * dt); scroll -= go; cam += go; me.x = Math.max(40, me.x - go * 0.6); food.forEach(f => { f.x -= go; }); if (scroll <= 0) wave(); }
      if (stun <= 0 && punch <= 0) {
        const dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0);
        if (dx) me.face = dx;
        me.walk = dx || dy;
        me.x = clamp(me.x + dx * 74 * dt, 14, W - 14); me.y = clamp(me.y + dy * 50 * dt, 112, 184);
      }
      while (waiting.length && foes.length < Math.min(4, 2 + Math.floor(part / 3))) { const kind = waiting.shift(), side = Math.random() < 0.6 ? 1 : -1; foes.push({ kind, x: side > 0 ? W + 20 + rnd(0, 30) : -20 - rnd(0, 30), y: rnd(118, 180), hp: KINDS[kind].hp + (kind === 'ogre' ? part : 0), stun: 0, down: 0, push: 0, wind: 0, rest: rnd(0.3, 1), side: rnd(-1, 1) }); }
      foes.sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x));
      foes.forEach((f, i) => {
        const K = KINDS[f.kind], dx = me.x - f.x, dy = me.y - f.y;
        f.stun -= dt; f.rest -= dt; f.down -= dt;
        f.x += f.push * dt; f.push -= clamp(f.push, -400 * dt, 400 * dt);
        if (f.stun > 0 || f.down > 0) return;
        const reach = f.kind === 'ogre' ? 32 : 24;
        if (f.wind > 0) { // arm raised: time to step away or punch first
          if ((f.wind -= dt) <= 0) { f.rest = rnd(0.7, 1.4); if (Math.abs(dx) < reach + 5 && Math.abs(dy) < 13 && safe <= 0) { hp -= K.hit; stun = 0.25; safe = 0.7; me.x = clamp(me.x + Math.sign(dx) * 12, 14, W - 14); api.sfx('hit'); } }
          return;
        }
        if (Math.abs(dx) < reach && Math.abs(dy) < 9) { if (f.rest <= 0) f.wind = f.kind === 'ogre' ? 0.55 : 0.42; return; }
        const crowd = i > 1 ? 46 : 0, gx = me.x - Math.sign(dx || 1) * (reach - 5 + crowd), gy = me.y + (crowd ? f.side * 30 : 0), d = Math.hypot(gx - f.x, gy - f.y) || 1, v = (K.v + part) * dt; // only two at a time
        f.x += (gx - f.x) / d * Math.min(v, d); f.y = clamp(f.y + (gy - f.y) / d * Math.min(v, d), 112, 184);
      });
      foes = foes.filter(f => { if (f.hp > 0) return true; g.score += KINDS[f.kind].pay; api.sfx('boom'); for (let i = 0; i < 5; i++) sparks.push({ x: f.x + rnd(-10, 10), y: f.y - rnd(4, 26), life: 0.35 }); if (Math.random() < 0.16 || f.kind === 'ogre') food.push({ x: clamp(f.x, 20, W - 20), y: f.y }); return false; });
      food = food.filter(f => { if (Math.abs(f.x - me.x) > 14 || Math.abs(f.y - me.y) > 10) return f.x > -10; hp = Math.min(10, hp + 4); g.score += 50; api.sfx('rune'); return false; });
      sparks.forEach(s => { s.life -= dt; }); sparks = sparks.filter(s => s.life > 0);
      if (hp <= 0) { if (--g.lives <= 0) { api.over(); return; } hp = 10; safe = 2.5; api.sfx('over'); foes.forEach(f => { f.push = Math.sign(f.x - me.x || 1) * 200; f.down = 0.8; }); }
      if (!foes.length && !waiting.length && scroll <= 0) { part++; g.score += 200; hp = Math.min(10, hp + 2); scroll = 200; api.sfx('wave'); }
      g.hud = 'STREET ' + part;
    };
    g.draw = ctx => {
      street(ctx, cam);
      const all = [...foes.map(f => ({ y: f.y, f })), ...food.map(m => ({ y: m.y, m })), { y: me.y, me }].sort((a, b) => a.y - b.y);
      for (const o of all) {
        if (o.m) { box(ctx, o.m.x - 7, o.y - 8, 14, 8, C.brown); box(ctx, o.m.x - 5, o.y - 10, 10, 4, '#d88a4a'); box(ctx, o.m.x + 6, o.y - 5, 5, 2, C.white); continue; }
        const x = o.f ? o.f.x : me.x, s = o.f ? KINDS[o.f.kind].s : 3;
        box(ctx, x - 4 * s, o.y - 2, 8 * s, 4, 'rgba(0,0,0,.35)');
        if (o.f) {
          const f = o.f, left = me.x < f.x, y = o.y - 10 * s + (f.down > 0 ? 8 : 0);
          edged(ctx, KINDS[f.kind].art, x - 4 * s, y + (Math.floor(t * 6 + f.side * 3) % 2), { scale: s, flip: left, tint: f.stun > 0 ? C.white : f.wind > 0 && Math.floor(t * 16) % 2 ? C.red : '' });
          if (f.wind > 0) box(ctx, x + (left ? -5 * s : 3 * s), y + 2 * s, 2 * s, 3 * s, C.red);
        } else if (!(safe > 0 && Math.floor(t * 12) % 2)) {
          edged(ctx, CHRIS, x - 12, o.y - 30 - (me.walk && Math.floor(t * 9) % 2), { scale: 3, flip: me.face < 0 });
          if (punch > 0) box(ctx, x + (me.face > 0 ? 10 : -10 - (combo === 3 ? 22 : 16)), o.y - 19, combo === 3 ? 22 : 16, 5, C.skin);
        }
      }
      for (const s of sparks) { box(ctx, s.x - 5, s.y - 1, 11, 3, C.gold); box(ctx, s.x - 1, s.y - 5, 3, 11, C.gold); }
      box(ctx, 6, 22, 64, 8, '#000'); box(ctx, 8, 24, Math.max(0, hp) * 6, 4, hp > 3 ? C.green : C.red);
      if (scroll > 0 && Math.floor(t * 4) % 2) text(ctx, 'GO >', 210, 60, C.gold);
    };
    wave();
    return g;
  },
};
