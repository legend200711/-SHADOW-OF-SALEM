/* SPIRIT TAMER: walk the haunted fields, tame spirits, and beat the tamer at every gate. */
import { W, H, TOP, C, seeded, rnd, pick, edged, box, sky, text, Walker, steer, wantedDir } from './kit.js';
import { CHRIS, WITCH8, SISTER } from './sprites.js';

const both = rows => rows.map(r => r + [...r].reverse().join(''));
const KINDS = [
  { name: 'CINDER',  type: 0, art: both(['.r...', '.rr.f', '.ffff', 'ffkff', 'ffkff', '.ffwk', '..fyy', '.ffyy', '.fffy', '.k.k.']) },
  { name: 'WICKET',  type: 0, art: both(['....y', '...yr', '...ry', '..www', '.wwww', '.wkww', '.wwwk', 'fwwww', '.wwww', '..ooo']) },
  { name: 'MOSSLE',  type: 1, art: both(['..n..', '...nt', '..ttt', '.tttt', 'ttwkt', 'ttttt', 'tttkk', '.tttt', '.nttt', '.oo..']) },
  { name: 'THORNUT', type: 1, art: both(['n....', '.n.nn', '..ooo', '.oooo', 'nokoo', '.oooo', '.oowk', 'n.ooo', '..ooo', '..n..']) },
  { name: 'DRIBB',   type: 2, art: both(['....b', '....b', '...bb', '..bbb', '.bbbb', '.bkbb', 'bbbbb', 'bbbkk', '.bbbb', '..uuu']) },
  { name: 'BOGGLE',  type: 2, art: both(['.ww..', 'wkw..', 'wwwuu', '.uuuu', 'uuuuu', 'ukkkk', 'uuuuu', '.uubb', 'uuubb', 'uu.uu']) },
];
const TYPES = [{ name: 'FIRE', move: 'FLAME', color: '#ff8c32' }, { name: 'LEAF', move: 'VINE', color: '#2fc060' }, { name: 'WATER', move: 'SPLASH', color: '#3fa0ff' }];
/** Fire beats leaf, leaf beats water, water beats fire. */
export const power = (a, b) => (a === b ? 1 : (a + 1) % 3 === b ? 1.7 : 0.6);
export const maxHp = lvl => 16 + lvl * 6;
const spirit = (kind, lvl) => ({ kind, lvl, xp: 0, hp: maxHp(lvl) });
const FIELDS = [['#7ac05a', '#6ab24c', '#2f8a3c'], ['#d8b070', '#cca462', '#b8602c'], ['#a8c8e8', '#98bade', '#4a7ab8'], ['#a088c8', '#9079ba', '#5a3a98']];

function tuft(ctx, x, y, c) { for (let i = 0; i < 4; i++) { box(ctx, x + 1 + i * 4, y + 4 + (i % 2) * 3, 2, 9 - (i % 2) * 2, c); box(ctx, x + i * 4, y + 8, 4, 5, c); } }

export default {
  id: 'spiritTamer', title: 'Spirit Tamer', era: 'gbcolor',
  blurb: 'Meet wild spirits in the tall grass, tame them and win every gate.',
  help: 'Walk in tall grass to meet spirits. Fire beats leaf, leaf beats water, water beats fire. The fountain heals. Beat the tamer to open the gate.',
  art(ctx, t) { sky(ctx, '#7ac8f0', '#d8f0c0', 0, 120); box(ctx, 0, 118, W, 80, '#7ac05a'); for (let i = 0; i < 16; i++) tuft(ctx, i * 16, 134 + (i % 3) * 10, '#2f8a3c'); [0, 2, 4].forEach((k, i) => edged(ctx, KINDS[k].art, 24 + i * 76, 72 + Math.abs(Math.sin(t * 3 + i)) * -8, { scale: 6 })); },
  create(api) {
    let route = 1, field, me, face = false, team = [], potions = 3, fight = null, t = 0, beaten = false, note = '', noteFor = 0, start = true, choice = 0;
    const g = { score: 0, hud: 'PICK A FRIEND' };
    const say = (m, s = 1.6) => { note = m; noteFor = s; };
    function load() {
      const r = seeded(route * 613 + 7), grass = new Set(), rocks = new Set(), gate = 2 + Math.floor(r() * 6);
      for (let k = 0; k < 4 + Math.min(3, route); k++) { const x = 3 + Math.floor(r() * 9), y = Math.floor(r() * 9); for (let a = 0; a < 3 + r() * 2; a++) for (let b = 0; b < 2 + r() * 2; b++) if (x + a < 13) grass.add((x + a) + ',' + (y + b)); }
      for (let k = 0; k < 9; k++) { const x = 2 + 2 * Math.floor(r() * 5), y = 1 + 2 * Math.floor(r() * 5); if (y !== 5) { rocks.add(x + ',' + y); grass.delete(x + ',' + y); } }
      field = { grass, rocks, gate, well: { x: 1, y: 2 } }; me = new Walker(1, 5, 5.2); beaten = false;
      api.banner('FIELD ' + route); g.hud = 'FIELD ' + route;
    }
    const open = (x, y) => x >= 0 && y >= 0 && y < 11 && (x < 14 ? !field.rocks.has(x + ',' + y) : x < 16 && y === field.gate && beaten) && !(x === field.well.x && y === field.well.y) && !(!beaten && x === 13 && y === field.gate);
    const front = () => team[0];
    function meet(list, tamer) { fight = { foes: list, foe: list[0], tamer, menu: 0, log: [], wait: 0, shake: 0, shakeMe: 0 }; const F = KINDS[list[0].kind]; tell(tamer ? 'THE TAMER SENDS ' + F.name + '!' : 'A WILD ' + F.name + '!'); api.sfx('wave'); }
    const tell = (msg, act) => fight.log.push({ msg, act });
    function blow(a, b, magic, mine) {
      const A = KINDS[a.kind], B = KINDS[b.kind], p = magic ? power(A.type, B.type) : 1;
      tell(A.name + ' USED ' + (magic ? TYPES[A.type].move : 'BUMP') + '!', () => { b.hp = Math.max(0, b.hp - Math.max(1, Math.round((3.5 + a.lvl * 1.7) * p * rnd(0.85, 1.15) * (mine ? 1 : 0.8)))); if (mine) fight.shake = 0.3; else fight.shakeMe = 0.3; api.sfx(mine ? 'brick' : 'hit'); });
      if (p > 1) tell('IT IS SUPER STRONG!'); if (p < 1) tell('IT IS NOT STRONG...');
    }
    function foeTurn() { fight.next = () => { const f = fight.foe, m = front(); if (f.hp <= 0) return won(); blow(f, m, Math.random() < (power(KINDS[f.kind].type, KINDS[m.kind].type) > 1 ? 0.65 : 0.25), false); fight.next = check; }; }
    function won() {
      const f = fight.foe, m = front(); g.score += f.lvl * 30 * (fight.tamer ? 2 : 1); m.xp += f.lvl * (fight.tamer ? 2 : 1);
      tell(KINDS[f.kind].name + ' FADES AWAY.');
      while (m.xp >= m.lvl * 2) { m.xp -= m.lvl * 2; m.lvl++; m.hp = Math.min(maxHp(m.lvl), m.hp + 6 + Math.round(maxHp(m.lvl) * 0.25)); tell(KINDS[m.kind].name + ' IS NOW LEVEL ' + m.lvl + '!', () => api.sfx('rune')); }
      fight.foes.shift();
      if (fight.foes.length) { fight.foe = fight.foes[0]; tell('NEXT IS ' + KINDS[fight.foe.kind].name + '!'); fight.next = null; }
      else fight.next = () => { if (fight.tamer) { beaten = true; g.score += 300 * route; potions = Math.min(6, potions + 1); say('THE GATE IS OPEN!', 2.5); api.sfx('wave'); } fight = null; };
    }
    function check() {
      fight.next = null; if (front().hp > 0) return;
      const i = team.findIndex(s => s.hp > 0); tell(KINDS[front().kind].name + ' IS WORN OUT.');
      if (i < 0) { fight.next = () => api.over(false, 'NO SPIRITS LEFT'); return; }
      tell('GO, ' + KINDS[team[i].kind].name + '!', () => { [team[0], team[i]] = [team[i], team[0]]; });
    }
    const MENU = () => ['BUMP', TYPES[KINDS[front().kind].type].move, fight.tamer ? '-' : 'TAME', 'POTION ' + potions, 'SWAP', fight.tamer ? '-' : 'RUN'];
    function act() {
      const m = front(), f = fight.foe;
      if (fight.menu < 2) { blow(m, f, fight.menu === 1, true); foeTurn(); }
      else if (fight.menu === 2 && !fight.tamer) {
        const ok = Math.random() < 0.25 + 0.7 * (1 - f.hp / maxHp(f.lvl));
        tell('YOU HOLD UP THE LANTERN...', () => api.sfx('move'));
        if (!ok) { tell('IT SLIPS AWAY!'); foeTurn(); return; }
        tell(KINDS[f.kind].name + ' IS YOUR FRIEND!', () => { api.sfx('wave'); g.score += 200; f.xp = 0; if (team.length < 4) team.push(f); else { const w = team.slice(1).sort((a, b) => a.lvl - b.lvl)[0]; if (w.lvl <= f.lvl) team[team.indexOf(w)] = f; } }); fight.next = () => { fight = null; };
      } else if (fight.menu === 3) { if (!potions || m.hp === maxHp(m.lvl)) { api.sfx('back'); return; } potions--; tell('A SIP OF POTION!', () => { m.hp = Math.min(maxHp(m.lvl), m.hp + Math.round(maxHp(m.lvl) * 0.6)); api.sfx('rune'); }); foeTurn(); }
      else if (fight.menu === 4) { const i = team.findIndex((s, k) => k && s.hp > 0); if (i < 0) { api.sfx('back'); return; } tell('GO, ' + KINDS[team[i].kind].name + '!', () => { team.push(team.shift()); while (team[0].hp <= 0) team.push(team.shift()); }); foeTurn(); }
      else if (fight.menu === 5 && !fight.tamer) { tell('YOU GOT AWAY!'); fight.next = () => { fight = null; }; }
      else api.sfx('back');
    }
    g.press = btn => {
      if (start) { if (btn === 'left') choice = (choice + 2) % 3; if (btn === 'right') choice = (choice + 1) % 3; if (btn === 'a') { team = [spirit(choice * 2, 3)]; start = false; api.sfx('wave'); load(); } else api.sfx('move'); return; }
      if (!fight) return;
      if (fight.now) { if (btn === 'a' && fight.wait < 1) fight.wait = 0; return; }
      if (fight.log.length || fight.next) return;
      const m = fight.menu; if (btn === 'left' || btn === 'right') fight.menu = m % 2 ? m - 1 : m + 1; if (btn === 'up') fight.menu = (m + 4) % 6; if (btn === 'down') fight.menu = (m + 2) % 6;
      if (btn === 'a') act(); else api.sfx('move');
    };
    g.update = dt => {
      t += dt; noteFor -= dt; if (start) return;
      if (fight) {
        fight.shake -= dt; fight.shakeMe -= dt;
        if (fight.now) { if ((fight.wait -= dt) > 0) return; fight.now = null; }
        if (fight.log.length) { const l = fight.log.shift(); fight.now = l.msg; fight.wait = 1.25; l.act?.(); return; }
        if (fight.next) { const n = fight.next; fight.next = null; n(); }
        return;
      }
      const want = wantedDir(api.held); if (want?.[0]) face = want[0] < 0;
      const was = me.cx + ',' + me.cy, x = me.cx, y = me.cy;
      if (want && !me.k) { const a = x + want[0], b = y + want[1]; if (!beaten && a === 13 && b === field.gate) { const n = 1 + Math.min(2, Math.floor((route + 1) / 2)); meet(Array.from({ length: n }, () => spirit(Math.floor(rnd(0, 6)), 2 + route)), true); return; } if (a === field.well.x && b === field.well.y && noteFor <= 0) { team.forEach(s => { s.hp = maxHp(s.lvl); }); say('EVERYONE IS HEALED!'); api.sfx('rune'); } }
      if (want || me.k) me.move(dt, open, w => (want ? steer(me, want, open)(w) : null));
      const now = me.cx + ',' + me.cy;
      if (now !== was) { if (me.cx >= 15) { route++; g.score += 200; load(); return; } if (field.grass.has(now) && Math.random() < 0.15) { me.k = me.dx = me.dy = 0; meet([spirit(Math.floor(rnd(0, 6)), Math.max(2, 1 + route + pick([-1, 0, 0, 1])))], false); } }
    };
    const bar = (ctx, s, x, y) => { const K = KINDS[s.kind]; box(ctx, x, y, 104, 30, '#14101e'); box(ctx, x + 1, y + 1, 102, 28, '#f4f0e0'); text(ctx, K.name, x + 5, y + 5, '#14101e'); text(ctx, 'L' + s.lvl, x + 99, y + 5, TYPES[K.type].color, 'right'); const p = s.hp / maxHp(s.lvl); box(ctx, x + 5, y + 18, 94, 7, '#14101e'); box(ctx, x + 6, y + 19, Math.round(92 * p), 5, p > 0.5 ? '#2fc060' : p > 0.22 ? C.gold : C.red); };
    g.draw = ctx => {
      if (start) {
        sky(ctx, '#7ac8f0', '#d8f0c0'); text(ctx, 'WHO COMES WITH YOU?', W / 2, 34, '#14101e', 'center');
        for (let i = 0; i < 3; i++) { const x = 20 + i * 78, on = choice === i; box(ctx, x - 6, 62, 72, 84, on ? C.gold : '#14101e'); box(ctx, x - 3, 65, 66, 78, '#f4f0e0'); edged(ctx, KINDS[i * 2].art, x + 5, 72 - (on ? Math.abs(Math.sin(t * 5)) * 4 : 0), { scale: 5 }); text(ctx, TYPES[i].name, x + 30, 130, TYPES[i].color, 'center'); }
        text(ctx, KINDS[choice * 2].name, W / 2, 158, '#14101e', 'center'); return;
      }
      const [a, b, tall] = FIELDS[(route - 1) % 4];
      if (fight) {
        sky(ctx, '#bfe8f8', a, 0, 140, 8); box(ctx, 150, 82, 92, 12, tall); box(ctx, 14, 128, 100, 12, tall);
        const shake = s => (s > 0 ? Math.sin(t * 70) * 4 : 0), m = front();
        if (fight.foe.hp > 0) edged(ctx, KINDS[fight.foe.kind].art, 166 + shake(fight.shake), 34 + Math.sin(t * 3) * 1.5, { scale: 6 });
        if (m.hp > 0) edged(ctx, KINDS[m.kind].art, 28 + shake(fight.shakeMe), 68 - Math.sin(t * 3) * 1.5, { scale: 7, flip: true });
        bar(ctx, fight.foe, 12, 24); bar(ctx, m, 142, 100);
        box(ctx, 0, 140, W, 52, '#14101e'); box(ctx, 3, 143, 250, 46, '#f4f0e0');
        if (fight.now) { const words = fight.now.split(' '), lines = ['']; for (const w of words) { if ((lines.at(-1) + ' ' + w).length > 28) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim(); } lines.forEach((l, i) => text(ctx, l, 12, 152 + i * 14, '#14101e')); }
        else if (!fight.log.length && !fight.next) MENU().forEach((l, i) => text(ctx, (fight.menu === i ? '>' : ' ') + l, 14 + (i % 2) * 118, 149 + Math.floor(i / 2) * 13, fight.menu === i ? '#c01e5a' : '#14101e'));
        return;
      }
      box(ctx, 0, 0, W, H, '#000'); ctx.translate(0, TOP);
      for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) { const k = x + ',' + y; box(ctx, x * 16, y * 16, 16, 16, (x + y) % 2 ? a : b); if (x > 13 && y !== field.gate) { box(ctx, x * 16, y * 16, 16, 16, '#5a5270'); box(ctx, x * 16 + 1, y * 16 + 1, 14, 9, '#8a84b0'); } if (field.grass.has(k)) tuft(ctx, x * 16, y * 16, tall); if (field.rocks.has(k)) { box(ctx, x * 16 + 2, y * 16 + 2, 12, 13, '#5a5270'); box(ctx, x * 16 + 3, y * 16 + 1, 10, 11, '#a8a4bc'); box(ctx, x * 16 + 7, y * 16 + 3, 2, 7, '#5a5270'); box(ctx, x * 16 + 5, y * 16 + 5, 6, 2, '#5a5270'); } }
      if (!beaten) for (let i = 0; i < 4; i++) box(ctx, 225 + i * 4, field.gate * 16, 2, 16, '#14101e'); else text(ctx, '>', 236, field.gate * 16 + 4, C.gold);
      const w = field.well; box(ctx, w.x * 16, w.y * 16 + 3, 16, 12, '#5a5270'); box(ctx, w.x * 16 + 2, w.y * 16 + 4, 12, 7, '#3fa0ff'); box(ctx, w.x * 16 + 6 + Math.sin(t * 6) * 2, w.y * 16 - 1, 3, 7, C.white);
      if (!beaten) edged(ctx, route % 2 ? WITCH8 : SISTER, 208, field.gate * 16 - (route % 2 ? 0 : 4), { flip: true });
      edged(ctx, CHRIS, me.x * 16, me.y * 16 - 5 - (me.k && Math.floor(t * 10) % 2), { flip: face });
      if (field.grass.has(me.cx + ',' + me.cy)) box(ctx, me.x * 16 + 1, me.y * 16 + 11, 14, 4, tall);
      team.forEach((s, i) => { box(ctx, 3 + i * 25, 163, 23, 9, '#14101e'); box(ctx, 4 + i * 25, 164, Math.round(21 * s.hp / maxHp(s.lvl)), 7, TYPES[KINDS[s.kind].type].color); });
      if (noteFor > 0) { box(ctx, 28, 72, 200, 20, '#000'); text(ctx, note, W / 2, 78, C.gold, 'center'); }
    };
    return g;
  },
};
