/* WITCH HUNT 1692: collect every rune, stay out of the torchlight. */
import { W, H, TOP, C, hits, rnd, sprite, box, glow } from './kit.js';
import { WITCH, HUNTER, RUNE } from './sprites.js';

export default {
  id: 'witchHunt', title: 'Witch Hunt 1692', era: 'atari',
  blurb: 'Grab the runes and dodge the torches.',
  help: 'Move with the D-pad. A slips into the shadows for a moment.',
  art(ctx, t) {
    glow(ctx, 128, 110, 90, '168,85,247', 0.25);
    sprite(ctx, WITCH, 108, 88, { scale: 4 });
    glow(ctx, 60, 110, 50, '255,110,40', 0.35);
    sprite(ctx, HUNTER, 34 + Math.sin(t) * 5, 98, { scale: 3 });
    sprite(ctx, RUNE, 196, 104, { scale: 4 });
  },
  create(api) {
    let player, stones, hunters, runes, shadow, cooldown, safe, wave = 1, t = 0;
    const g = { score: 0, lives: 3, hud: '' };

    function place(w, h, farFrom, minDist) {
      for (let i = 0; i < 300; i++) {
        const r = { x: rnd(4, W - w - 4), y: rnd(TOP + 4, H - h - 4), w, h };
        if (stones.some(s => hits({ x: r.x - 3, y: r.y - 3, w: w + 6, h: h + 6 }, s))) continue;
        if (farFrom && Math.hypot(r.x - farFrom.x, r.y - farFrom.y) < minDist) continue;
        return r;
      }
      return { x: 6, y: TOP + 6, w, h };
    }

    function startWave() {
      player = { x: W / 2 - 4, y: H / 2, w: 8, h: 9 };
      stones = [];
      for (let i = 0; i < 9; i++) stones.push(place(10, 12, player, 26));
      runes   = Array.from({ length: Math.min(12, 4 + wave) }, () => place(6, 6, player, 20));
      hunters = Array.from({ length: Math.min(9, 2 + wave) }, (_, i) => {
        const a = rnd(0, Math.PI * 2);
        // Every other hunter tracks the player; the rest patrol in lines.
        return { ...place(10, 10, player, 80), chase: i % 2 === 0, speed: Math.min(48, 20 + wave * 3 + (i % 3) * 3), dx: Math.cos(a), dy: Math.sin(a) };
      });
      shadow = cooldown = safe = 0;
      api.banner('WAVE ' + wave);
    }

    function step(o, dx, dy) {
      const ox = o.x, oy = o.y, blocked = { x: false, y: false };
      o.x += dx;
      if (o.x < 0 || o.x + o.w > W || stones.some(s => hits(o, s))) { o.x = ox; blocked.x = true; }
      o.y += dy;
      if (o.y < TOP || o.y + o.h > H || stones.some(s => hits(o, s))) { o.y = oy; blocked.y = true; }
      return blocked;
    }

    g.press = btn => { if (btn === 'a' && cooldown <= 0) { shadow = 0.9; cooldown = 4; api.sfx('shadow'); } };

    g.update = dt => {
      t += dt;
      shadow = Math.max(0, shadow - dt); cooldown = Math.max(0, cooldown - dt); safe = Math.max(0, safe - dt);
      const k = api.held;
      let dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      if (dx && dy) { dx *= 0.707; dy *= 0.707; }
      const sp = shadow > 0 ? 105 : 72;
      step(player, dx * sp * dt, dy * sp * dt);

      for (const h of hunters) {
        if (h.chase && shadow <= 0) {
          const d = Math.hypot(player.x - h.x, player.y - h.y) || 1;
          h.dx = (player.x - h.x) / d; h.dy = (player.y - h.y) / d;
        }
        const b = step(h, h.dx * h.speed * dt, h.dy * h.speed * dt);
        if (!h.chase || shadow > 0) {
          if (b.x) h.dx *= -1;
          if (b.y) h.dy *= -1;
        } else if (b.x || b.y) {
          // Slide around a gravestone instead of pushing into it.
          step(h, b.x ? 0 : Math.sign(h.dx || 1) * h.speed * dt * 0.6, b.y ? 0 : Math.sign(h.dy || 1) * h.speed * dt * 0.6);
        }
        if (shadow <= 0 && safe <= 0 && hits(player, { x: h.x + 1, y: h.y + 1, w: h.w - 2, h: h.h - 2 })) {
          if (--g.lives <= 0) { api.over(false, 'CAUGHT!'); return; }
          api.sfx('hit');
          safe = 2;
          for (const o of hunters) Object.assign(o, place(10, 10, player, 70));
          return;
        }
      }
      runes = runes.filter(r => {
        if (!hits(player, r)) return true;
        g.score += 100 + (wave - 1) * 10;
        api.sfx('rune');
        return false;
      });
      g.hud = cooldown > 0 ? 'WAIT ' + Math.ceil(cooldown) : 'SHADOW';
      if (!runes.length) { g.score += 500; wave++; api.sfx('wave'); startWave(); }
    };

    g.draw = ctx => {
      box(ctx, 0, 0, W, H, C.bg);
      for (let i = 0; i < 90; i++) box(ctx, (i * 83) % W, TOP + (i * 47) % (H - TOP), 2, 1, '#0a1024');
      for (const s of stones) {
        box(ctx, s.x, s.y + 2, s.w, s.h - 2, '#3a3f66'); box(ctx, s.x + 2, s.y, s.w - 4, 2, '#3a3f66');
        box(ctx, s.x + 4, s.y + 3, 2, 6, '#5a62a0');     box(ctx, s.x + 2, s.y + 5, 6, 2, '#5a62a0');
      }
      for (const r of runes) { glow(ctx, r.x + 3, r.y + 3, 10, '57,255,20', 0.22); sprite(ctx, RUNE, r.x, r.y); }
      for (const h of hunters) { glow(ctx, h.x + 8, h.y + 2, 24, h.chase ? '255,110,40' : '240,180,41', 0.34); sprite(ctx, HUNTER, h.x, h.y); }
      if (shadow > 0) ctx.globalAlpha = 0.4;
      if (!(safe > 0 && Math.floor(t * 8) % 2)) sprite(ctx, WITCH, player.x - 1, player.y - 1, { tint: shadow > 0 ? C.blue : '' });
      ctx.globalAlpha = 1;
    };
    startWave();
    return g;
  },
};
