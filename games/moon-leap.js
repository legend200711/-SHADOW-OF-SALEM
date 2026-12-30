/* MOON LEAP: Shadow bounces from roof to roof, up to the moon. Never look down. */
import { W, H, TOP, hits, rnd, clamp, sprite, box } from './kit.js';
import { SHADOW, CROW, FISH } from './sprites.js';

const SKY = '#d8d8d8', G = 420, BOUNCE = 250; // one bounce rises about 74

export default {
  id: 'moonLeap', title: 'Moon Leap', era: 'gameboy',
  blurb: 'Bounce Shadow the black cat over the rooftops, all the way to the moon.',
  help: 'Left and right to steer. Shadow bounces without stopping. Land on the crows from above, and grab the fish. Cracked roofs break.',
  art(ctx, t) {
    box(ctx, 0, 0, W, H, '#555'); box(ctx, 172, 62, 44, 44, '#eee'); box(ctx, 166, 70, 56, 28, '#eee');
    for (const [x, y] of [[20, 160], [96, 134], [170, 164]]) { box(ctx, x, y, 60, 8, '#111'); box(ctx, x + 4, y + 8, 52, 40, '#999'); }
    sprite(ctx, SHADOW, 104, 82 - Math.abs(Math.sin(t * 3)) * 14, { scale: 4, tint: '#eee' }); sprite(ctx, SHADOW, 102, 80 - Math.abs(Math.sin(t * 3)) * 14, { scale: 4 });
  },
  create(api) {
    // Heights count upwards; `cam` is the height at the bottom of the screen.
    let cam = 0, top = 0, roofs = [], crows = [], fish = [], t = 0, safe = 0, eaten = 0, best = 0;
    const me = { x: 118, h: 40, vy: BOUNCE, flip: false };
    const g = { score: 0, lives: 3, hud: '' };
    const y = h => H - (h - cam);

    function build() {
      while (top < cam + H + 60) {
        const hard = Math.min(1, top / 5000);
        top += top ? rnd(30, 40 + hard * 16) : 24;
        const w = top < 30 ? W : rnd(46 - hard * 14, 58 - hard * 16), kind = top < 200 ? 0 : Math.random();
        const roof = { x: w === W ? 0 : rnd(4, W - w - 4), h: top, w, v: kind > 0.75 ? rnd(24, 40 + hard * 30) : 0, weak: kind > 0.1 && kind < 0.1 + hard * 0.3 };
        roofs.push(roof);
        if (Math.random() < 0.3 && w < W) fish.push({ x: roof.x + w / 2 - 8, h: top + 20, w: 16, roof });
        if (top > 500 && Math.random() < 0.1 + hard * 0.14) crows.push({ x: rnd(0, W), h: top + 24, v: rnd(30, 60) * (Math.random() < 0.5 ? -1 : 1) });
      }
    }

    function fall() {
      if (--g.lives <= 0) { api.over(); return; }
      api.sfx('hit');
      const r = roofs.filter(r => !r.weak && r.h > cam + 30).sort((a, b) => a.h - b.h)[0];
      Object.assign(me, { x: r.x + r.w / 2 - 12, h: r.h + 2, vy: BOUNCE }); safe = 2;
    }

    g.update = dt => {
      t += dt; safe -= dt;
      const k = api.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), was = me.h;
      if (dx) me.flip = dx < 0;
      me.x += dx * 125 * dt;
      if (me.x < -18) me.x = W - 6; else if (me.x > W - 6) me.x = -18; // round the back
      me.vy -= G * dt; me.h += me.vy * dt;
      for (const r of roofs) { r.x += r.v * dt; if (r.x < 2 || r.x + r.w > W - 2) { r.v *= -1; r.x = clamp(r.x, 2, W - 2 - r.w); } }
      if (me.vy < 0) for (const r of roofs) if (was >= r.h && me.h <= r.h && me.x + 19 > r.x && me.x + 5 < r.x + r.w) {
        me.h = r.h; me.vy = BOUNCE; api.sfx('jump');
        if (r.weak) r.gone = true;
        break;
      }
      const body = { x: me.x + 5, y: -me.h - 18, w: 14, h: 18 };
      for (const c of crows) {
        c.x += c.v * dt; if (c.x < -22) c.x = W; if (c.x > W) c.x = -22;
        if (!hits(body, { x: c.x + 3, y: -c.h - 11, w: 16, h: 10 })) continue;
        if (me.vy < 0 && was > c.h + 4) { c.gone = true; me.vy = BOUNCE; eaten += 100; api.sfx('boom'); }
        else if (safe <= 0) { safe = 2; me.vy = Math.min(me.vy, 0); api.sfx('hit'); if (--g.lives <= 0) { api.over(); return; } }
      }
      for (const f of fish) if (hits(body, { x: f.roof.x + f.roof.w / 2 - 8, y: -f.h - 14, w: 16, h: 14 })) { f.gone = true; eaten += 50; api.sfx('rune'); }
      cam = Math.max(cam, me.h - 100);
      best = Math.max(best, me.h);
      const seen = o => !o.gone && o.h > cam - 20;
      build();
      roofs = roofs.filter(seen); crows = crows.filter(seen); fish = fish.filter(seen);
      g.score = Math.floor(best / 10) * 5 + eaten;
      g.hud = Math.floor(best / 10) + ' M';
      if (me.h < cam - 24) fall();
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, SKY);
      box(ctx, 190, 34, 28, 28, '#fff'); box(ctx, 184, 40, 40, 16, '#fff');
      for (let i = 0; i < 9; i++) { const c = (((i * 57 + cam * 0.3) % 240) + 240) % 240; box(ctx, (i * 83) % 230, c, 26, 5, '#fff'); box(ctx, (i * 83) % 230 + 6, c - 4, 12, 4, '#fff'); }
      for (const r of roofs) {
        box(ctx, r.x, y(r.h), r.w, 5, '#000'); box(ctx, r.x + 3, y(r.h) + 5, r.w - 6, 5, '#777');
        if (r.weak) for (let i = 6; i < r.w - 4; i += 9) box(ctx, r.x + i, y(r.h), 3, 5, SKY);
      }
      for (const f of fish) sprite(ctx, FISH, f.roof.x + f.roof.w / 2 - 8, y(f.h) - 14, { scale: 2, tint: '#555' });
      for (const c of crows) sprite(ctx, CROW, c.x, y(c.h) - 14, { scale: 2, flip: c.v < 0, tint: '#333' });
      if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, SHADOW, me.x, y(me.h) - 20, { scale: 2, flip: me.flip });
    };
    build();
    api.banner('TO THE MOON!');
    return g;
  },
};
