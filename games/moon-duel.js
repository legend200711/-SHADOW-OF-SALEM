/* MOON DUEL: one against one under the full moon. Best of three rounds. */
import { W, H, C, rnd, clamp, edged, box, sky, text } from './kit.js';
import { CHRIS, SISTER, WITCH8, SKULL8 } from './sprites.js';

const FLOOR = 172, BODY = r => [...r, '.rrrrrr.', 'rrrrrrrr'].slice(0, 10);
const FOES = [
  { name: 'SISTER', art: SISTER, v: 62, think: 0.42 }, { name: 'WITCH', art: [...WITCH8, '.pp..pp.', '.kk..kk.'], v: 58, think: 0.36 },
  { name: 'BONES', art: BODY(SKULL8), v: 74, think: 0.3 }, { name: 'SHADOW TWIN', art: CHRIS, tint: '#5a3a9a', v: 82, think: 0.23 },
];
const PLACES = [['#0a1040', '#5a3a8a'], ['#1a0a20', '#a03a4a'], ['#04201c', '#2a7a6a'], ['#0a0818', '#3a3a6a']];

function arena(ctx, n) {
  sky(ctx, ...PLACES[n % 4], 0, 150); for (const [a, w] of [[0, 44], [-6, 56]]) box(ctx, 128 - w / 2, 40 - a - (a ? 0 : 6), w, a ? 32 : 56, '#f4ecc8');
  for (let i = 0; i < 5; i++) { box(ctx, 6 + i * 56, 122, 20, 34, '#14102a'); box(ctx, 9 + i * 56, 117, 14, 6, '#14102a'); }
  for (let i = 0; i < 8; i++) box(ctx, 0, 152 + i * 5, W, 5, i % 2 ? '#4a4468' : '#524c72'); box(ctx, 0, 152, W, 2, '#8a84b0');
}

export default {
  id: 'moonDuel', title: 'Moon Duel', era: 'snes',
  blurb: 'Chris fights a line of challengers, one on one, under the full moon.',
  help: 'A to punch, down and A for a low kick, up to jump, A in the air for a jump kick. Walk away from a punch to block it.',
  art(ctx, t) { arena(ctx, 0); const b = Math.floor(t * 4) % 2 * 3; edged(ctx, CHRIS, 58, 100 + b, { scale: 6 }); edged(ctx, FOES[1].art, 150, 103 - b, { scale: 6, flip: true }); box(ctx, 104, 124 + b, 16, 8, C.skin); text(ctx, 'VS', 128, 84, C.red, 'center', 16); },
  create(api) {
    let n = 0, me, foe, wins, clock, pause = 0, note = '', t = 0, sparks = [];
    const g = { score: 0, lives: 3, hud: '' };
    const man = (x, face) => ({ x, y: 0, vy: 0, face, hp: 100, act: '', at: 0, stun: 0, push: 0, wait: 0.5, plan: '', block: false, hit: false });
    function round() { me = man(74, 1); foe = man(182, -1); clock = 60; }
    function next() { wins = [0, 0]; round(); api.banner('VS ' + FOES[n % 4].name); }
    const MOVES = { punch: { time: 0.26, from: 0.07, to: 0.17, reach: 35, dmg: 8 }, kick: { time: 0.38, from: 0.12, to: 0.24, reach: 41, dmg: 11 }, air: { time: 0.5, from: 0.04, to: 0.4, reach: 32, dmg: 13 } };
    function strike(o, low) { if (o.act || o.stun > 0) return; o.act = o.y > 0 ? 'air' : low ? 'kick' : 'punch'; o.at = 0; o.hit = false; api.sfx('move'); }
    const jump = o => { if (o.y === 0 && o.stun <= 0 && !o.act) { o.vy = 235; o.y = 0.1; api.sfx('jump'); } };
    g.press = btn => { if (pause > 0) return; if (btn === 'a') strike(me, api.held.down); if (btn === 'up') jump(me); };

    function move(o, other, dx, v, dt) {
      o.stun -= dt; o.block = false;
      if (o.y > 0 || o.vy > 0) { o.y += o.vy * dt; o.vy -= 640 * dt; if (o.y <= 0) { o.y = 0; o.vy = 0; if (o.act === 'air') o.act = ''; } }
      if (o.stun <= 0 && (!o.act || o.y > 0)) { o.x += dx * v * dt; o.walk = dx; if (dx && dx !== o.face && o.y === 0) o.block = true; } else o.walk = 0;
      o.x += o.push * dt; o.push -= clamp(o.push, -500 * dt, 500 * dt); o.x = clamp(o.x, 16, W - 16);
      if (!o.act && o.y === 0) o.face = other.x > o.x ? 1 : -1;
      if (o.act) {
        const m = MOVES[o.act]; o.at += dt;
        const d = (other.x - o.x) * o.face;
        if (!o.hit && o.at > m.from && o.at < m.to && d > -6 && d < m.reach && Math.abs(o.y - other.y) < 26) {
          o.hit = true; const safe = other.block && o.act !== 'kick' || (o.act === 'kick' && other.y > 8);
          sparks.push({ x: other.x - o.face * 6, y: FLOOR - 20 - other.y, life: 0.15, c: safe ? C.blue : C.gold });
          if (safe) { other.push = o.face * 60; api.sfx('brick'); } else { other.hp -= m.dmg; other.stun = 0.26; other.act = ''; other.push = o.face * 130; api.sfx('hit'); if (o === me) g.score += m.dmg * 10; }
        }
        if (o.at > m.time) o.act = '';
      }
    }
    g.update = dt => {
      t += dt; sparks.forEach(s => { s.life -= dt; }); sparks = sparks.filter(s => s.life > 0);
      if (pause > 0) { pause -= dt; if (pause <= 0) { note = ''; if (wins[0] > 1) { n++; next(); } else if (wins[1] > 1) { if (--g.lives <= 0) { api.over(); return; } next(); } else round(); } return; }
      clock -= dt;
      const k = api.held, F = FOES[n % 4], hard = Math.min(1, n / 9);
      move(me, foe, (k.right ? 1 : 0) - (k.left ? 1 : 0), 84, dt);
      // The other side thinks now and then, faster in later fights
      const gap = Math.abs(foe.x - me.x), toward = Math.sign(me.x - foe.x) || 1;
      if ((foe.wait -= dt) <= 0) {
        foe.wait = Math.max(0.12, F.think - hard * 0.12) * rnd(0.7, 1.4); const r = Math.random();
        foe.plan = gap > 44 ? (r < 0.72 ? 'near' : r < 0.84 ? 'jump' : 'rest') : r < 0.34 + hard * 0.2 ? 'hit' : r < 0.46 + hard * 0.2 ? 'low' : r < 0.7 + hard * 0.15 ? 'far' : 'rest';
        if (me.act && gap < 48 && Math.random() < 0.25 + hard * 0.45) foe.plan = 'far';
        if (foe.plan === 'hit') strike(foe, false); if (foe.plan === 'low') strike(foe, true); if (foe.plan === 'jump') jump(foe);
      }
      if (foe.y > 12 && gap < 32 && foe.vy < 0) strike(foe, false);
      move(foe, me, foe.plan === 'near' || foe.y > 0 ? toward : foe.plan === 'far' ? -toward : 0, F.v + n * 2, dt);
      if (Math.abs(me.x - foe.x) < 20 && Math.abs(me.y - foe.y) < 22) { const s = Math.sign(me.x - foe.x) || 1, p = (20 - Math.abs(me.x - foe.x)) / 2; me.x = clamp(me.x + s * p, 16, W - 16); foe.x = clamp(foe.x - s * p, 16, W - 16); const left = 20 - Math.abs(me.x - foe.x); if (left > 0.5) { if (me.x <= 16 || me.x >= W - 16) foe.x -= s * left; else me.x += s * left; } }
      if (me.hp <= 0 || foe.hp <= 0 || clock <= 0) { const won = me.hp > foe.hp; wins[won ? 0 : 1]++; pause = 2; note = won ? 'YOU WIN' : 'YOU LOSE'; if (won) { g.score += 500 + Math.max(0, me.hp) * 5 + Math.ceil(clock) * 5; } api.sfx(won ? 'wave' : 'over'); }
      g.hud = String(Math.max(0, Math.ceil(clock)));
    };
    g.draw = ctx => {
      arena(ctx, n); const F = FOES[n % 4];
      for (const [o, art, tint] of [[foe, F.art, F.tint], [me, CHRIS, '']]) {
        const down = o.hp <= 0, y = FLOOR - 40 - o.y + (down ? 16 : 0) + (o.walk && Math.floor(t * 9) % 2 ? -1 : 0);
        box(ctx, o.x - 16, FLOOR - 2, 32, 4, 'rgba(0,0,0,.35)');
        edged(ctx, down ? art.slice(0, 6) : art, o.x - 16 + (o.act ? o.face * 3 : 0), y, { scale: 4, flip: o.face < 0, tint: o.stun > 0 && Math.floor(t * 20) % 2 ? C.white : tint || '' });
        if (o.act) { const m = MOVES[o.act], out = o.at > m.from && o.at < m.to ? 1 : 0.4, len = Math.round((m.reach - 14) * out), h = o.act === 'punch' ? 20 : o.act === 'kick' ? 36 : 30; box(ctx, o.face > 0 ? o.x + 12 : o.x - 12 - len, y + h, len, 6, o.act === 'punch' ? C.skin : '#2744c8'); }
        if (o.block) box(ctx, o.x + o.face * 14 - 2, y + 14, 4, 16, C.blue);
      }
      for (const s of sparks) { box(ctx, s.x - 8, s.y - 1, 17, 4, s.c); box(ctx, s.x - 1, s.y - 8, 4, 17, s.c); }
      for (const [o, x, dir] of [[me, 8, 1], [foe, 148, -1]]) { box(ctx, x - 1, 21, 102, 9, '#000'); const w = Math.max(0, o.hp); box(ctx, dir > 0 ? x + 100 - w : x, 23, w, 5, o.hp > 30 ? C.gold : C.red); }
      text(ctx, 'CHRIS', 8, 34); text(ctx, F.name, W - 8, 34, C.white, 'right'); for (let i = 0; i < 2; i++) { box(ctx, 60 + i * 9, 35, 6, 6, wins[0] > i ? C.green : '#222'); }
      for (let i = 0; i < 2; i++) box(ctx, 112 + i * 9 + 8, 21, 6, 6, wins[1] > i ? C.red : '#222');
      if (note) text(ctx, note, W / 2, 84, note === 'YOU WIN' ? C.green : C.red, 'center', 16);
    };
    next();
    return g;
  },
};
