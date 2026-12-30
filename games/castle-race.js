/* SHADOW & CHRIS: RACE TO THE CASTLE
   Chris and Shadow, a black cat, run 35 races against a small cat, a crow
   and Chris's sister, then a last one against the dragon. Jump, duck, grab flames, keep your three lives. */
import { W, H, TOP, C, hits, clamp, seeded, sprite, box, glow, text } from './kit.js';

export const LEVELS = 35;           // level 36 is the dragon
const GROUND = 160, TOP_SPEED = 100, FLAMES_PER_LIFE = 30;
const SAVE = 'sos-castle-race';     // the level to continue from, on this device

const CHRIS  = ['..oooo..', '.oooooo.', '.osksks.', '..ssss..', '.bbbbbb.', 'sbbwwbbs', '.bbbbbb.', '.uuuuuu.', '.uu..uu.', '.ww..ww.'];
const SHADOW = ['.......k..k.', 'kk.....k..k.', '.kk....kkkk.', '..k...kknknk', '..k...kkkkmk', '..kk..kkkkk.', '...kkkkkkkk.', '...kkkkkkkk.', '...kkkkkkkk.', '...kk...kk..'];
const SHADOW_LOW = ['kk.....k..k.', '.kk...kkkkkk', '..k...kknknk', '...kkkkkkkmk', '...kkkkkkkk.', '...kk...kk..'];
const SISTER = ['..yyyy..', '.yyyyyy.', 'yysksky.', 'yyssssy.', 'y.mmmm.y', '.smmmms.', '.mmmmmm.', 'mmmmmmmm', '..s..s..', '..r..r..'];
const CAT    = ['......f.f.', 'f.....fff.', 'f....fkfkf', 'ffffffffwf', '.fofofoff.', '.ffffffff.', '.f.f..f.f.'];
const CROW   = ['.gg.......', '..ggg.....', '...gddd...', 'dddddddkd.', '.ddddddwdyy', '..dddddd..', '....y.y...'].map(r => r.padEnd(11, '.'));
const DRAGON = [
  '..rr............', '..rrrr..........', '...rrrrr....r.r.', '....rrrrr..rrrr.', '.....rrrrrrrykrr', 'r.....rrrrrrrrrr',
  'rr...rrrrrrr.ww.', '.rrrrrrrrrr.....', '..rrrrfffrr.....', '.....rffrr......', '.....rr.rr......', '.....y..y.......',
];
const FLAME = ['...r....', '...rr...', '..rfr.r.', '.rfffrr.', '.rfyffr.', 'rffyyfr.', 'rfyywyfr', '.rfyyfr.'];
const LOG   = ['.oooooo.', 'oyyooooo', 'yooyoook', 'yooyoooo', 'oyyokooo', '.oooooo.'];
const THROWN = {
  phone: ['kggggk', 'gbbbbg', 'gbwbbg', 'gbbbbg', 'gbbbbg', 'ggkkgg'],   // Chris's sister
  yarn:  ['.mmmm.', 'mwmmwm', 'mmwwmm', 'mwmmwm', 'mmwwmm', '.mmmm.'],   // the cat
  rock:  ['..gg..', '.gwgg.', 'gwgggg', 'gggggg', 'ggggdg', '.gggd.'],   // the crow
  fire:  ['.rrrr.', 'rffffr', 'rfyyfr', 'rfyyfr', 'rffffr', '.rrrr.'],   // the dragon
};
const PLACE = ['1ST', '2ND', '3RD', '4TH'];

// Village, forest, graveyard, mountains, castle road
const LANDS = [
  { sky: '#120c3a', far: '#1a1450', near: '#0b0826', top: 'n', soil: '#6b3a20' },
  { sky: '#04201c', far: '#07342c', near: '#021411', top: 'n', soil: '#3f2a18' },
  { sky: '#1c0f2e', far: '#2a1a44', near: '#0e0718', top: 'p', soil: '#33294a' },
  { sky: '#0a1c38', far: '#1c3560', near: '#0a1428', top: 'w', soil: '#44547a' },
  { sky: '#2e0c14', far: '#4a1620', near: '#18060a', top: 'f', soil: '#4a2020' },
];
const landOf = n => LANDS[Math.min(LANDS.length - 1, Math.floor((n - 1) / 7))];

/** The track, built only from gaps and hurdles that one jump clears. The same for everyone. */
export function makeTrack(n) {
  const r = seeded(n * 353 + 7), length = n > LEVELS ? 3300 : 1500 + n * 38;
  const logs = [], pits = [], flames = [];
  const arc = x => { for (let i = -2; i <= 2; i++) flames.push({ x: x + i * 14 - 5, y: GROUND - 58 + i * i * 5 }); };
  for (let x = 240; x < length - 130;) {
    const kind = r();
    if (kind < 0.32) { logs.push({ x: x - 8, y: GROUND - 11, w: 16, h: 12 }); arc(x); }
    else if (kind < 0.58 && n > 1) { const w = 24 + Math.floor(r() * Math.min(24, 6 + n)); pits.push({ x: x - w / 2, w }); arc(x); }
    else if (kind < 0.68 && n > 5) { for (const d of [0, 105]) logs.push({ x: x + d - 8, y: GROUND - 11, w: 16, h: 12 }); arc(x + 52); x += 105; }
    else for (let i = 0; i < 4; i++) flames.push({ x: x - 30 + i * 18, y: GROUND - (r() < 0.25 ? 40 : 14) });
    x += 115 + r() * (110 - n);
  }
  return { length, logs, pits, flames: flames.map(f => ({ ...f, w: 10, h: 10 })) };
}

function castle(ctx, x, y, s, color, lit) {
  const b = (a, c, w, h, k = color) => box(ctx, x + a * s, y - (c + h) * s, Math.ceil(w * s), Math.ceil(h * s), k);
  b(0, 0, 40, 16); b(-4, 0, 10, 26); b(34, 0, 10, 26); b(14, 0, 12, 34);
  for (const a of [-4, 0, 4, 34, 38, 42, 14, 19, 24]) b(a, a > 10 && a < 30 ? 34 : 26, 2, 3);
  b(17, 0, 6, 9, lit); b(18, 24, 4, 5, lit); b(-1, 16, 3, 4, lit); b(38, 16, 3, 4, lit);
}

function scenery(ctx, cam, n) {
  const l = landOf(n), wrap = (v, m) => ((v % m) + m) % m;
  box(ctx, 0, 0, W, H, l.sky);
  for (let i = 0; i < 16; i++) box(ctx, (i * 67) % W, 28 + (i * 31) % 60, 1, 1, C.white);
  castle(ctx, 176 - n, GROUND - 6, 0.4 + n / 26, l.far, C.gold); // closer every level
  for (let i = 0; i < 7; i++) {
    const x = wrap(i * 68 - cam * 0.4, 476) - 70, land = LANDS.indexOf(l);
    if (land === 0) { box(ctx, x, 126, 34, 40, l.near); for (let k = 0; k < 6; k++) box(ctx, x - 2 + k * 3, 126 - k * 3, 38 - k * 6, 3, l.near); box(ctx, x + 8, 136, 6, 7, C.gold); }
    if (land === 1) { box(ctx, x + 14, 120, 6, 40, l.near); for (let k = 0; k < 5; k++) box(ctx, x + k * 3, 128 - k * 9, 34 - k * 6, 9, l.near); }
    if (land === 2) { box(ctx, x, 138, 16, 22, l.near); box(ctx, x + 3, 134, 10, 4, l.near); box(ctx, x + 38, 128, 4, 32, l.near); box(ctx, x + 32, 135, 16, 4, l.near); }
    if (land === 3) for (let k = 0; k < 9; k++) box(ctx, x + k * 5, 152 - k * 7, 90 - k * 10, 10, k > 6 ? '#8aa0d0' : l.near);
    if (land === 4) { box(ctx, x, 122, 10, 40, l.near); box(ctx, x - 3, 118, 16, 5, l.near); sprite(ctx, FLAME, x + 1, 109); }
  }
}

/** Shadow is a black cat, so a thin moonlit edge makes them stand out at night. */
function runner(ctx, rows, x, y, scale) {
  if (rows === SHADOW || rows === SHADOW_LOW) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
    sprite(ctx, rows, x + a * scale / 2, y + b * scale / 2, { scale, tint: '#9a86d8' });
  sprite(ctx, rows, x, y, { scale });
}

function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s.level > 1 && s.level <= LEVELS + 1) return { level: Math.floor(s.level), who: s.who ? 1 : 0 }; } catch (_) {}
  return null;
}
function store(level, who) {
  try { level ? localStorage.setItem(SAVE, JSON.stringify({ level, who })) : localStorage.removeItem(SAVE); } catch (_) {}
}

export default {
  id: 'castleRace', title: 'Shadow & Chris Race to the Castle', era: 'nintendo',
  blurb: 'Chris and Shadow the black cat race a small cat, a crow and Chris\'s sister to the castle, then outrun the dragon.',
  help: 'Right to run, left to slow down, A or up to jump, down to duck. Dodge what they throw, grab flames and do not finish last. 30 flames win back a life.',
  get modes() {
    const s = loadSave();
    return ['CHRIS', 'SHADOW', ...(s ? [s.level > LEVELS ? 'GO ON: DRAGON' : 'GO ON: LV ' + s.level] : [])];
  },
  art(ctx, t) {
    scenery(ctx, t * 40, 1);
    castle(ctx, 178, 152, 1.5, '#2c2470', C.gold);
    for (let x = 0; x < W; x += 16) { box(ctx, x, 152, 16, 40, '#6b3a20'); box(ctx, x, 152, 16, 3, C.green); }
    const hop = i => Math.abs(Math.sin(t * 6 + i)) * 5;
    sprite(ctx, CROW, 14, 84 + Math.sin(t * 3) * 4, { scale: 2 });
    sprite(ctx, CAT, 14, 138 - hop(0), { scale: 2 }); sprite(ctx, SISTER, 46, 122 - hop(1), { scale: 3 });
    runner(ctx, SHADOW, 78, 112 - hop(2), 4); sprite(ctx, CHRIS, 128, 112 - hop(3), { scale: 4 });
    sprite(ctx, FLAME, 168, 126, { scale: 2 });
  },

  create(api, mode) {
    const saved = mode === 2 ? loadSave() : null;
    const who = saved ? saved.who : mode % 2;
    let n = saved?.level || 1, track, hero, rivals, dragon, items, rand, cam, path, t = 0;
    let jumpWant = 0, ground = 0, safe = 0, trip = 0, nextThrow = 0, flames = 0;
    const g = { score: 0, lives: 3, hud: '' };

    function load(msg) {
      track = makeTrack(n);
      rand = seeded(n * 71 + 3);
      hero = { x: 60, y: GROUND - 20, w: 10, h: 20, vx: 0, vy: 0, duck: false };
      items = []; path = []; safe = 1.5; trip = jumpWant = 0; nextThrow = 2.5; cam = 0;
      dragon = n > LEVELS;
      rivals = dragon ? [{ name: 'dragon', x: 20, speed: 85, color: C.red }] : [
        { name: 'sister', x: 76, speed: 66 + n * 0.55, color: C.pink },
        { name: 'cat',    x: 48, speed: 70 + n * 0.55, color: '#ff8c32' },
        { name: 'crow',   x: 62, speed: 74 + n * 0.5,  color: C.grey },
      ];
      rivals.forEach(r => { r.phase = rand() * 6; });
      hud();
      api.banner(msg || (dragon ? 'FINAL RACE: THE DRAGON' : 'LEVEL ' + n + ' OF ' + LEVELS), 1.6);
    }
    const place = () => rivals.filter(r => r.x > hero.x).length;
    const hud = () => { g.hud = (dragon ? 'DRAGON ' : 'LV ' + n + ' ') + PLACE[place()]; };
    const overPit = x => track.pits.find(p => x > p.x && x < p.x + p.w);

    /** Runners hop over whatever is in the way. */
    function rivalY(r) {
      if (r.name === 'crow')   return 92 + Math.sin(t * 3 + r.phase) * 8;
      if (r.name === 'dragon') return 52 + Math.sin(t * 2) * 8;
      let up = 0;
      for (const o of [...track.logs, ...track.pits]) {
        const reach = o.w / 2 + 24, d = Math.abs(r.x + 8 - o.x - o.w / 2);
        if (d < reach) up = Math.max(up, 34 * (1 - (d / reach) ** 2));
      }
      return GROUND - (r.name === 'cat' ? 14 : 20) - up;
    }

    function loseLife() {
      g.lives--;
      if (g.lives <= 0) { api.over(false, 'OUT OF LIVES'); return true; }
      api.sfx('hit'); safe = 2;
      return false;
    }

    /** Somebody throws, but never where a log or gap leaves no room to dodge. */
    function throwOne() {
      const meet = hero.x + 105;
      if (meet > track.length - 60 || [...track.logs, ...track.pits].some(o => o.x < meet + 50 && o.x + o.w > meet - 50)) { nextThrow = 0.2; return; }
      const ahead = rivals.filter(r => r.x > hero.x + 60 && r.x < cam + W + 60);
      const by = dragon ? rivals[0] : ahead[Math.floor(rand() * ahead.length)] || rivals[Math.floor(rand() * 3)];
      const kind = { sister: 'phone', cat: 'yarn', crow: 'rock', dragon: 'fire' }[by.name];
      const k = rand(), lob = by.name === 'crow' || (dragon ? k < 0.6 : k < Math.min(0.3, n * 0.02));
      if (lob) { // falls on the marked spot
        const time = 1.15, x = clamp(by.x, cam + 10, cam + W - 20), y = rivalY(by), to = hero.x + 95;
        items.push({ kind, lob: true, to, x, y, w: 10, h: 10, vx: (to - x) / time, vy: (GROUND - 8 - y - 160 * time * time) / time });
      } else {
        const high = n > 2 && rand() < 0.45;
        items.push({ kind, x: cam + W + 6, y: GROUND - (high ? 28 : 12), w: 11, h: 11, vx: -Math.min(95, 72 + n), vy: 0 });
      }
      api.sfx('shoot');
      nextThrow = (dragon ? 1.3 : Math.max(1.5, 3.4 - n * 0.055)) + rand() * 0.8;
    }

    function finish() {
      const at = place();
      if (at === rivals.length) { // last, or beaten by the dragon
        if (!loseLife()) load(dragon ? 'THE DRAGON WON! AGAIN!' : 'LAST PLACE! TRY AGAIN');
        return;
      }
      g.score += [500, 300, 150][at] + n * 20;
      if (dragon) { g.score += 5000 + g.lives * 1000; store(0); api.over(true, 'YOU REACHED THE CASTLE!'); return; }
      n++;
      store(n, who);
      api.sfx('wave');
      load(PLACE[at] + '! ' + (n > LEVELS ? 'NOW THE DRAGON' : 'NOW LEVEL ' + n));
    }

    g.press = btn => { if (btn === 'a' || btn === 'up') jumpWant = 0.12; };

    g.update = dt => {
      t += dt; jumpWant -= dt; ground -= dt; safe -= dt; trip -= dt;
      const k = api.held;

      // Hero
      const want = trip > 0 ? 28 : k.right ? TOP_SPEED : k.left ? -40 : 0;
      hero.vx += clamp(want - hero.vx, -420 * dt, 420 * dt);
      hero.x = Math.max(10, hero.x + hero.vx * dt);
      hero.vy = Math.min(320, hero.vy + (k.down ? 1100 : 640) * dt);
      if (jumpWant > 0 && ground > 0) { hero.vy = -250; jumpWant = ground = 0; api.sfx('jump'); }
      if (hero.vy < -110 && !k.a && !k.up) hero.vy = -110; // short press, short jump
      let feet = hero.y + hero.h + hero.vy * dt;
      const pit = overPit(hero.x + 5);
      if (feet >= GROUND && !(pit && feet > GROUND) && feet - hero.vy * dt <= GROUND + 4) { feet = GROUND; hero.vy = 0; ground = 0.08; }
      hero.duck = !!k.down && ground > 0;
      hero.h = hero.duck ? 11 : 20;
      hero.y = feet - hero.h;
      if (hero.y > H + 10) {
        if (loseLife()) return;
        hero.x = track.pits.reduce((x, p) => p.x < hero.x + 5 ? Math.max(x, p.x - 16) : x, 10);
        hero.y = GROUND - 20; hero.h = 20; hero.vx = hero.vy = 0; path = [];
      }
      const body = { x: hero.x + 1, y: hero.y + 2, w: 8, h: hero.h - 2 };
      if (trip <= 0 && safe <= 0 && track.logs.some(o => hits(body, { x: o.x + 2, y: o.y + 2, w: o.w - 4, h: o.h }))) { trip = 0.5; safe = 1.2; api.sfx('hit'); }

      // The teammate runs in the hero's footsteps and grabs flames just out of reach
      path.push({ t, x: hero.x, y: hero.y, duck: hero.duck });
      while (path.length > 1 && path[1].t < t - 0.22) path.shift();
      const mate = path[0], reach = { x: mate.x - 14, y: mate.y - 8, w: 28, h: 28 };
      track.flames = track.flames.filter(f => {
        if (!hits(hero, f) && !hits(reach, f)) return true;
        flames++; g.score += 50; api.sfx('rune');
        if (flames % FLAMES_PER_LIFE === 0 && g.lives < 3) { g.lives++; api.sfx('wave'); }
        return false;
      });

      // Rivals
      for (const r of rivals) {
        let v = r.speed + Math.sin(t * 0.9 + r.phase) * 9;
        if (dragon && r.x < hero.x - 150) v += 8;
        r.x += v * dt;
      }

      // Thrown things
      if ((nextThrow -= dt) <= 0) throwOne();
      for (const i of items) {
        i.x += i.vx * dt; i.y += i.vy * dt;
        if (i.lob) i.vy += 320 * dt;
        if (i.lob && i.y > GROUND - 8) i.gone = true;
        if (safe <= 0 && hits(body, { x: i.x + 1, y: i.y + 1, w: i.w - 2, h: i.h - 2 })) { i.gone = true; trip = 0.35; if (loseLife()) return; }
      }
      items = items.filter(i => !i.gone && i.x > cam - 20);

      cam = clamp(hero.x - 80, 0, track.length + 60 - W);
      hud();
      if (hero.x >= track.length || rivals.every(r => r.x >= track.length)) finish();
    };

    g.draw = ctx => {
      const l = landOf(n);
      scenery(ctx, cam, n);
      ctx.save();
      ctx.translate(-Math.round(cam), 0);
      const from = Math.floor(cam / 16) * 16;
      box(ctx, from, GROUND, W + 16, H - GROUND, l.soil);
      box(ctx, from, GROUND, W + 16, 3, { n: C.green, p: C.purple, w: C.white, f: '#ff8c32' }[l.top]);
      for (let x = from; x < from + W + 16; x += 16) { box(ctx, x + 4, GROUND + 9, 3, 2, 'rgba(0,0,0,.35)'); box(ctx, x + 11, GROUND + 19, 3, 2, 'rgba(0,0,0,.35)'); }
      for (const p of track.pits) box(ctx, p.x, GROUND, p.w, H - GROUND, '#000');

      if (dragon) castle(ctx, track.length + 4, GROUND, 1.3, '#5a5a7a', C.gold);
      for (let i = 0; i < 24; i++) box(ctx, track.length + (i % 2) * 4, 64 + Math.floor(i / 2) * 8, 4, 4, C.white), box(ctx, track.length + ((i + 1) % 2) * 4, 64 + Math.floor(i / 2) * 8, 4, 4, '#000');
      text(ctx, 'FINISH', track.length + 4, 52, C.gold, 'center');

      for (const o of track.logs) sprite(ctx, LOG, o.x, o.y, { scale: 2 });
      for (const f of track.flames) if (f.x > cam - 10 && f.x < cam + W) sprite(ctx, FLAME, f.x + 1, f.y + 1 + Math.sin(t * 6 + f.x) * 1.5, {});

      const bob = Math.floor(t * 10) % 2;
      for (const r of rivals) {
        const y = rivalY(r);
        if (r.name === 'dragon') { const x = clamp(r.x, cam - 10, cam + W - 52); glow(ctx, x + 24, y + 18, 40, '255,90,40', 0.35); sprite(ctx, DRAGON, x, y, { scale: 3 }); }
        else sprite(ctx, { sister: SISTER, cat: CAT, crow: CROW }[r.name], r.x - 3, y - (r.name === 'crow' ? 0 : bob), { scale: 2 });
      }

      const run = (pic, x, y, duck) => {
        const rows = !duck ? pic : pic === SHADOW ? SHADOW_LOW : pic.slice(0, 4).concat(pic.slice(8));
        runner(ctx, rows, x + 5 - rows[0].length, y - (hero.vx > 5 && ground > 0 ? bob : 0) - (duck ? 1 : 0), 2);
      };
      const mate = path[0] || hero;
      glow(ctx, hero.x + 5, hero.y + 10, 22, '168,85,247', 0.25);
      run(who ? CHRIS : SHADOW, mate.x - 8, mate.y, mate.duck);
      if (!(safe > 0 && Math.floor(t * 8) % 2)) run(who ? SHADOW : CHRIS, hero.x, hero.y, hero.duck);

      for (const i of items) {
        if (i.lob) { box(ctx, i.to - 6, GROUND - 1, 18, 2, C.red); if (bob) text(ctx, '!', i.to + 3, GROUND - 12, C.red, 'center'); }
        sprite(ctx, THROWN[i.kind], i.x, i.y, { scale: 2 });
      }
      ctx.restore();

      // Flames so far, and where everyone is on the track
      sprite(ctx, FLAME, 4, TOP + 3); text(ctx, String(flames), 15, TOP + 4, C.gold);
      const px = x => 60 + clamp(x / track.length, 0, 1) * 184;
      box(ctx, 60, TOP + 7, 184, 1, C.grey); box(ctx, 244, TOP + 3, 2, 9, C.gold);
      for (const r of rivals) box(ctx, px(r.x) - 2, TOP + 5, 4, 5, r.color);
      box(ctx, px(hero.x) - 2, TOP + 4, 5, 7, who ? C.purple : C.blue);
    };
    load();
    return g;
  },
};
