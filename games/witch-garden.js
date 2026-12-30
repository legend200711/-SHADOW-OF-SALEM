/* WITCH'S GARDEN: plant, water, pick, and fill the orders before the sun goes down. */
import { W, H, TOP, C, rnd, pick, clamp, edged, box, text } from './kit.js';
import { WITCH8, PUMPKIN, CROW } from './sprites.js';

const MUSH = ['..rrrr..', '.rwrrrr.', 'rrrrwrrr', 'rwrrrrwr', '.kssssk.', '..ssss..', '..ssss..', '..ssss..'];
const ROOT = ['.n.nn.n.', '..nnnn..', '..wwww..', '.wwppww.', '.pppppp.', '.wkppkw.', '..pppp..', '...pp...'];
const CROPS = [{ name: 'PUMPKIN', art: PUMPKIN, grow: 5 }, { name: 'MUSHROOM', art: MUSH, grow: 3.4 }, { name: 'MOON ROOT', art: ROOT, grow: 4.2 }];
const S = 16, PX = 5, PY = 4, PW = 7, PH = 5, BINS = [3, 5, 7];

function ground(ctx, dusk = 0) {
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) box(ctx, x * S, y * S, S, S, (x + y) % 2 ? '#7ac05a' : '#70b650');
  for (let i = 0; i < 18; i++) { box(ctx, (i * 71) % 250, 50 + (i * 43) % 130, 2, 4, '#2f8a3c'); if (i % 3 === 0) box(ctx, (i * 71) % 250 - 1, 48 + (i * 43) % 130, 4, 3, i % 2 ? '#ff8ad0' : '#fff'); }
  if (dusk > 0) box(ctx, 0, 0, W, H, `rgba(70,20,110,${dusk})`);
}
function soil(ctx, x, y, wet) { box(ctx, x, y, 16, 16, '#5a3018'); box(ctx, x + 1, y + 1, 14, 14, wet ? '#6a3c22' : '#a8683a'); for (let i = 0; i < 3; i++) box(ctx, x + 2, y + 4 + i * 4, 12, 1, wet ? '#4a2614' : '#8a5228'); }

export default {
  id: 'witchGarden', title: "Witch's Garden", era: 'gbcolor',
  blurb: 'Grow pumpkins, mushrooms and moon roots for the whole town.',
  help: 'A does the job on your square: plant, water, water again, then pick. A on a basket changes your seeds. Walk at crows to scare them.',
  art(ctx, t) { ground(ctx); for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(24 + i % 9 * 24, 142); ctx.scale(1.5, 1.5); soil(ctx, 0, 0, i % 2); ctx.restore(); } [0, 1, 2].forEach(k => edged(ctx, CROPS[k].art, 26 + k * 72 + (k ? 8 : 0), 122 - Math.abs(Math.sin(t * 2 + k)) * 4, { scale: 4 })); edged(ctx, WITCH8, 104, 62, { scale: 6 }); },
  create(api) {
    let day = 1, left, plots, crows, orders, done, seed = 0, t = 0, next, spark = [], last = -1, me = { x: 72, y: 100, flip: false }, goal;
    const g = { score: 0, lives: 3, hud: '' };
    const order = () => { const n = [0, 0, 0]; for (let i = 0; i < Math.min(5, 2 + Math.floor(rnd(0, 1.6 + day * 0.3))); i++) n[Math.floor(rnd(0, 3))]++; return { need: n }; };
    function start() { left = 85; plots = Array.from({ length: PW * PH }, () => null); crows = []; orders = [order(), order()]; done = 0; goal = Math.min(9, 2 + day); next = 9; me.x = 72; me.y = 100; api.banner('DAY ' + day + ': ' + goal + ' ORDERS', 1.8); }
    /** The square the witch stands on: a plot, a basket, or nothing. */
    function spot() { const x = Math.floor(me.x / S), y = Math.floor((me.y - TOP + 5) / S); if (x >= PX && x < PX + PW && y >= PY && y < PY + PH) return (y - PY) * PW + x - PX; const b = BINS.findIndex(r => x < 4 && x > 0 && Math.abs(y - r) < 1); return b < 0 ? -1 : 100 + b; }
    function work(i) {
      if (i < 0) return; if (i >= 100) { if (seed !== i - 100) { seed = i - 100; api.sfx('select'); } return; }
      const p = plots[i], x = (PX + i % PW) * S + 8, y = TOP + (PY + Math.floor(i / PW)) * S + 8;
      if (!p) { plots[i] = { kind: seed, stage: 0, wet: 0 }; api.sfx('brick'); return; }
      if (p.stage === 2) {
        const o = orders.find(o => o.need[p.kind] > 0); plots[i] = null; api.sfx('rune');
        if (o) { o.need[p.kind]--; g.score += 40; spark.push({ x, y, s: '+40', life: 0.8 }); if (!o.need.some(n => n)) { orders.splice(orders.indexOf(o), 1, order()); done++; g.score += 200; api.sfx('wave'); spark.push({ x: W / 2, y: 60, s: 'ORDER DONE!', life: 1.2 }); } }
        else { g.score += 10; spark.push({ x, y, s: '+10', life: 0.8 }); }
      } else if (p.wet <= 0) { p.wet = CROPS[p.kind].grow; api.sfx('move'); for (let k = 0; k < 4; k++) spark.push({ x: x + rnd(-6, 6), y: y - 6, life: 0.3 }); }
    }
    g.press = btn => { if (btn === 'a') { last = spot(); work(last); } };
    g.update = dt => {
      t += dt; left -= dt;
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0), l = Math.hypot(dx, dy) || 1;
      me.x = clamp(me.x + dx / l * 88 * dt, 10, W - 10); me.y = clamp(me.y + dy / l * 88 * dt, 62, H - 10); if (dx) me.flip = dx < 0; me.walk = dx || dy;
      const at = spot(); if (k.a && at !== last && at < 100) work(at); last = at; // hold A to work along a row
      for (const p of plots) if (p && p.wet > 0 && p.stage < 2 && (p.wet -= dt) <= 0) p.stage++;
      if ((next -= dt) <= 0 && crows.length < 1 + Math.floor(day / 2)) { next = Math.max(4, rnd(8, 12) - day * 0.6); const c = plots.map((p, i) => (p && !crows.some(c => c.i === i) ? i : -1)).filter(i => i >= 0); if (c.length) crows.push({ i: pick(c), x: Math.random() < 0.5 ? -12 : W + 12, y: 40, eat: 4.5 }); }
      crows = crows.filter(c => {
        const x = (PX + c.i % PW) * S + 8, y = TOP + (PY + Math.floor(c.i / PW)) * S + 4;
        if (c.off) { c.x += c.vx * dt; c.y -= 90 * dt; return c.y > 0; }
        const d = Math.hypot(x - c.x, y - c.y); if (d > 3) { c.x += (x - c.x) / d * 78 * dt; c.y += (y - c.y) / d * 78 * dt; } else if (!plots[c.i] || (c.eat -= dt) <= 0) { plots[c.i] = null; c.off = true; c.vx = 60; api.sfx('back'); }
        if (Math.hypot(me.x - c.x, me.y - c.y) < 18) { c.off = true; c.vx = Math.sign(c.x - me.x || 1) * 110; g.score += 30; api.sfx('hit'); }
        return true;
      });
      spark.forEach(s => { s.life -= dt; s.y -= (s.s ? 16 : -30) * dt; }); spark = spark.filter(s => s.life > 0);
      g.hud = `${done}/${goal} TIME ${Math.max(0, Math.ceil(left))}`;
      if (done >= goal) { g.score += 300 + Math.floor(left) * 10; day++; api.sfx('wave'); start(); }
      else if (left <= 0) { if (--g.lives <= 0) { api.over(false, 'THE SUN IS DOWN'); return; } api.sfx('over'); start(); }
    };
    g.draw = ctx => {
      ground(ctx, clamp((26 - left) / 70, 0, 0.36));
      box(ctx, 0, TOP, W, 30, '#14101e'); box(ctx, 2, TOP + 2, W - 4, 26, '#f4f0e0');
      orders.forEach((o, i) => { let x = 8 + i * 124; box(ctx, x - 2, TOP + 5, 116, 20, '#d8c8a0'); o.need.forEach((n, kind) => { if (!n) return; edged(ctx, CROPS[kind].art, x + 2, TOP + 7); text(ctx, 'X' + n, x + 20, TOP + 12, '#14101e'); x += 38; }); });
      BINS.forEach((r, i) => { const y = TOP + r * S - 4; box(ctx, 18, y, 28, 22, seed === i ? C.gold : '#5a3018'); box(ctx, 20, y + 2, 24, 18, '#c89050'); edged(ctx, CROPS[i].art, 24, y + 3); });
      const at = spot();
      plots.forEach((p, i) => {
        const x = (PX + i % PW) * S, y = TOP + (PY + Math.floor(i / PW)) * S; soil(ctx, x, y, p?.wet > 0);
        if (p) { if (p.stage === 2) edged(ctx, CROPS[p.kind].art, x, y - 2 - Math.abs(Math.sin(t * 4 + i)) * 2); else { box(ctx, x + 7, y + 9 - p.stage * 4, 2, 5 + p.stage * 4, '#2f8a3c'); box(ctx, x + 4, y + 7 - p.stage * 3, 4, 3, '#4ae05a'); box(ctx, x + 9, y + 6 - p.stage * 3, 4, 3, '#4ae05a'); if (p.wet <= 0 && Math.floor(t * 3) % 2) { box(ctx, x + 12, y + 1, 3, 4, '#3fa0ff'); box(ctx, x + 13, y, 1, 1, '#3fa0ff'); } } }
        if (at === i) { ctx.strokeStyle = C.white; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 15, 15); }
      });
      edged(ctx, WITCH8, me.x - 8, me.y - 11 - (me.walk && Math.floor(t * 9) % 2), { flip: me.flip });
      for (const c of crows) edged(ctx, CROW, c.x - 11, c.y - 9 + (Math.floor(t * 9) % 2) * 2, { flip: c.x > 128 });
      for (const s of spark) if (s.s) { text(ctx, s.s, s.x + 1, s.y + 1, '#000', 'center'); text(ctx, s.s, s.x, s.y, C.gold, 'center'); } else box(ctx, s.x, s.y, 2, 4, '#3fa0ff');
    };
    start();
    return g;
  },
};
