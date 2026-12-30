/* TOWER GUARD: build towers along the road and keep the monsters out of the castle. */
import { W, TOP, C, edged, box, text } from './kit.js';
import { SLIME8, BAT8, SKULL8, GHOST8 } from './sprites.js';

const COLS = 16, ROWS = 10, S = 16, COST = 40;
// Roads as corners, from the edge of the map to the castle
const ROADS = [
  [[-1, 2], [4, 2], [4, 7], [9, 7], [9, 2], [13, 2], [13, 7], [15, 7]],
  [[-1, 5], [3, 5], [3, 1], [7, 1], [7, 8], [11, 8], [11, 3], [15, 3]],
  [[-1, 8], [12, 8], [12, 5], [2, 5], [2, 2], [15, 2]],
];
const KINDS = [{ art: SLIME8, hp: 1, v: 1.5, pay: 6 }, { art: BAT8, hp: 0.7, v: 2.5, pay: 7 }, { art: GHOST8, hp: 1.8, v: 1.6, pay: 9 }, { art: SKULL8, hp: 9, v: 1, pay: 40, big: true }];
const GRASS = [['#2a6a3a', '#317644', '#c89a5a'], ['#7a5a90', '#84649a', '#3a2c4a'], ['#c4d4f0', '#d2def6', '#8a7a68']];

function tower(ctx, x, y, lvl) { box(ctx, x + 2, y - 4, 12, 19, '#14101e'); box(ctx, x + 3, y - 3, 10, 17, ['', '#8a8aa8', '#5a8ad0', '#d0a03a'][lvl]); for (const a of [2, 7, 12]) box(ctx, x + a - 1, y - 8, 4, 5, '#14101e'), box(ctx, x + a, y - 7, 2, 4, '#c8c8e0'); box(ctx, x + 6, y + 2, 4, 5, '#14101e'); for (let i = 0; i < lvl; i++) box(ctx, x + 4 + i * 3, y + 10, 2, 2, C.white); }
function castle(ctx, x, y) { box(ctx, x, y, 26, 26, '#8a84b0'); for (const a of [0, 10, 20]) box(ctx, x + a, y - 6, 6, 7, '#8a84b0'); box(ctx, x + 9, y + 12, 8, 14, '#3a1f10'); box(ctx, x + 5, y + 4, 4, 5, C.gold); box(ctx, x + 17, y + 4, 4, 5, C.gold); }

export default {
  id: 'towerGuard', title: 'Tower Guard', era: 'snes',
  blurb: 'Monsters march on the castle. Build your towers in the right places.',
  help: 'Arrows to move the frame. A builds a tower next to the road for 40 gold, or makes one stronger. Every monster that gets in takes a heart.',
  art(ctx, t) { for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) box(ctx, x * 16, y * 16, 16, 16, (x + y) % 2 ? '#2a6a3a' : '#317644'); box(ctx, 0, 126, W, 30, '#c89a5a'); ctx.save(); ctx.translate(196, 74); ctx.scale(2.2, 2.2); castle(ctx, 0, 0); ctx.restore(); ctx.save(); ctx.translate(108, 84); ctx.scale(2.4, 2.4); tower(ctx, 0, 0, 2); ctx.restore(); for (let i = 0; i < 3; i++) edged(ctx, SLIME8, (t * 20 + i * 44) % 190 - 20, 124, { scale: 3 }); },
  create(api) {
    let wave = 0, land = 0, road, walk, towers, foes, shots = [], gold, cx = 5, cy = 4, rest = 8, queue = [], gap = 0, t = 0, repeat = 0, puffs = [];
    const g = { score: 0, lives: 9, hud: '' };
    function place() {
      road = new Set(); walk = []; const p = ROADS[land % ROADS.length];
      for (let i = 1; i < p.length; i++) { let [x, y] = p[i - 1]; const [a, b] = p[i]; while (x !== a || y !== b) { walk.push([x, y]); road.add(x + ',' + y); x += Math.sign(a - x); y += Math.sign(b - y); } }
      walk.push(p.at(-1)); road.add(p.at(-1) + ''); towers = []; foes = []; gold = 130 + land * 230; rest = 9; api.banner('CASTLE ' + (land + 1));
    }
    const where = f => { const i = Math.min(walk.length - 1, Math.floor(f.p)), n = walk[Math.min(walk.length - 1, i + 1)], k = f.p - i; return [walk[i][0] + (n[0] - walk[i][0]) * k, walk[i][1] + (n[1] - walk[i][1]) * k]; };
    function send() {
      wave++; const boss = wave % 5 === 0, count = 6 + Math.floor(wave * 1.3); queue = [];
      for (let i = 0; i < count; i++) queue.push(wave > 3 && i % 4 === 3 ? 2 : wave > 1 && i % 3 === 2 ? 1 : 0);
      if (boss) queue.push(3); gap = 0; api.sfx('wave');
    }
    const step = b => { if (b === 'left') cx = Math.max(0, cx - 1); if (b === 'right') cx = Math.min(COLS - 1, cx + 1); if (b === 'up') cy = Math.max(0, cy - 1); if (b === 'down') cy = Math.min(ROWS - 1, cy + 1); };
    const price = tw => tw.lvl * 50 + 10;
    g.press = btn => {
      if (btn !== 'a') { step(btn); repeat = 0.25; return; }
      const tw = towers.find(o => o.x === cx && o.y === cy);
      if (tw) { if (tw.lvl < 3 && gold >= price(tw)) { gold -= price(tw); tw.lvl++; api.sfx('wave'); } else api.sfx('back'); return; }
      if (road.has(cx + ',' + cy) || (cx > 13 && Math.abs(cy - walk.at(-1)[1]) < 2) || gold < COST) { api.sfx('back'); return; }
      gold -= COST; towers.push({ x: cx, y: cy, lvl: 1, wait: 0 }); api.sfx('brick');
    };
    g.update = dt => {
      t += dt; repeat -= dt; if (repeat <= 0) for (const b of ['left', 'right', 'up', 'down']) if (api.held[b]) { step(b); repeat = 0.09; }
      if (queue.length) { if ((gap -= dt) <= 0) { const k = KINDS[queue.shift()], hp = k.hp * (16 + wave * 7 + wave * wave * 0.9); foes.push({ k, p: 0, hp, full: hp }); gap = Math.max(0.4, 1.05 - wave * 0.04); } }
      else if (!foes.length) {
        if (rest <= 0) { // wave beaten
          g.score += 100 * wave; gold += 20 + wave * 3; rest = 5;
          if (wave % 6 === 0) { land++; g.lives = Math.min(9, g.lives + 3); g.score += 1000 * land; place(); api.sfx('wave'); return; }
        }
        if ((rest -= dt) <= 0) send();
      }
      for (const f of foes) { f.p += f.k.v * (f.slow > 0 ? 0.6 : 1) * dt; f.slow = (f.slow || 0) - dt; }
      foes = foes.filter(f => { if (f.p < walk.length - 1) return true; g.lives -= f.k.big ? 3 : 1; api.sfx('hit'); return false; });
      if (g.lives <= 0) { g.lives = 0; api.over(); return; }
      for (const o of towers) {
        if ((o.wait -= dt) > 0) continue;
        const range = 2.4 + o.lvl * 0.4, f = foes.filter(f => { const [x, y] = where(f); return Math.hypot(x - o.x, y - o.y) < range && f.p > 0.5; }).sort((a, b) => b.p - a.p)[0];
        if (f) { o.wait = [0, 0.75, 0.6, 0.45][o.lvl]; shots.push({ x: o.x * S + 8, y: o.y * S - 4, f, dmg: [0, 9, 17, 30][o.lvl], lvl: o.lvl }); }
      }
      shots = shots.filter(s => {
        if (s.f.hp <= 0) return false; const [x, y] = where(s.f), dx = x * S + 8 - s.x, dy = y * S + 8 - s.y, d = Math.hypot(dx, dy);
        if (d > 230 * dt + 3) { s.x += dx / d * 230 * dt; s.y += dy / d * 230 * dt; return true; }
        s.f.hp -= s.dmg; if (s.lvl > 1) s.f.slow = 0.6;
        if (s.f.hp <= 0) { foes.splice(foes.indexOf(s.f), 1); gold += s.f.k.pay; g.score += s.f.k.pay * 5; puffs.push({ x: x * S + 8, y: y * S + 8, life: 0.3 }); api.sfx('boom'); }
        return false;
      });
      puffs.forEach(p => { p.life -= dt; }); puffs = puffs.filter(p => p.life > 0);
      g.hud = 'GOLD ' + gold;
    };
    g.draw = ctx => {
      const [a, b, r] = GRASS[land % 3]; ctx.translate(0, TOP);
      for (let y = 0; y < ROWS + 1; y++) for (let x = 0; x < COLS; x++) { const on = road.has(x + ',' + y); box(ctx, x * S, y * S, S, S, on ? r : (x + y) % 2 ? a : b); if (on) box(ctx, x * S + (x * 5 + y * 3) % 11, y * S + (x * 7 + y) % 11, 3, 2, 'rgba(0,0,0,.18)'); }
      const [ex, ey] = walk.at(-1); castle(ctx, ex * S - 10, ey * S - 10);
      const here = towers.find(o => o.x === cx && o.y === cy), range = 2.4 + (here ? here.lvl : 1) * 0.4;
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(cx * S + 8, cy * S + 8, range * S, 0, 7); ctx.fill();
      for (const o of [...towers].sort((p, q) => p.y - q.y)) tower(ctx, o.x * S, o.y * S, o.lvl);
      for (const f of foes) { const [x, y] = where(f), s = f.k.big ? 3 : 2; edged(ctx, f.k.art, x * S + 8 - 4 * s, y * S + 8 - 4 * s, { scale: s }); if (f.hp < f.full) { box(ctx, x * S + 1, y * S - 4, 14, 3, '#000'); box(ctx, x * S + 1, y * S - 4, 14 * f.hp / f.full, 3, C.green); } }
      for (const s of shots) box(ctx, s.x - 2, s.y - 2, 4, 4, s.lvl > 1 ? C.blue : C.gold);
      for (const p of puffs) box(ctx, p.x - 6, p.y - 6, 12, 12, 'rgba(255,255,255,.7)');
      ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.strokeRect(cx * S, cy * S, S, S);
      box(ctx, 0, ROWS * S, W, S, '#14101e');
      const say = here ? (here.lvl > 2 ? 'STRONGEST' : 'A: BETTER ' + price(here)) : road.has(cx + ',' + cy) ? 'THE ROAD' : 'A: BUILD ' + COST;
      text(ctx, say, 4, ROWS * S + 4, C.gold); text(ctx, !queue.length && !foes.length ? 'NEXT ' + Math.ceil(rest) : 'WAVE ' + wave, W - 4, ROWS * S + 4, C.blue, 'right');
    };
    place();
    return g;
  },
};
