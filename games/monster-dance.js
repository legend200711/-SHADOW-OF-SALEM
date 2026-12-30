/* MONSTER DANCE: press the arrows in time. You play the tune: miss, and it goes quiet. */
import { W, H, C, seeded, clamp, box, text } from './kit.js';
import { Scene } from './poly.js';

const LANES = ['left', 'down', 'up', 'right', 'a'], COL = ['#ff5aa8', '#4ab0ff', '#5ae07a', '#ffb03a', '#c07aff'], TURN = [Math.PI, Math.PI / 2, -Math.PI / 2, 0], GOAL = 34, FLY = 1.7, LX = 18, GAP = 23;
const NAMES = ['GRAVE GROOVE', 'CAT WALK', 'BONE BOOGIE', 'WITCH TWIST', 'PUMPKIN POP', 'GHOST GLIDE'], SCALE = [0, 3, 5, 7, 10, 12, 15, 17], ROOTS = [[0, -4, -2, -5], [0, 3, -2, -4], [0, 0, 5, -2]];
const hz = s => 220 * 2 ** (s / 12);

/** A tune and the arrows for it. Every song number always gives the same song. */
export function makeSong(n) {
  const r = seeded(n * 613 + 9), step = 60 / Math.min(168, 92 + n * 9) / 2, roots = ROOTS[(n - 1) % 3], notes = [], bass = []; let p = 2, last = -1; const riff = Array.from({ length: 16 }, () => [r(), r(), r()]);
  for (let i = 0; i < 128; i++) {
    const root = roots[Math.floor(i / 8) % 4]; if (i % 2 === 0) bass.push({ at: i * step, f: hz(root - 12), drum: i % 4 === 2 }); if (i >= 122 && i < 127) continue;
    const [a, b, c] = i % 32 < 16 ? riff[i % 16] : [r(), r(), r()], want = i % 8 === 0 ? 1 : i % 2 === 0 ? 0.52 + Math.min(0.4, n * 0.06) : Math.min(0.5, n * 0.07 - 0.04); if (i === 127 || a > want) continue;
    p = clamp(p + Math.floor(b * 5) - 2, 0, 7); let lane = i % 8 === 0 ? 4 : Math.floor((p + c * 2) % 4); if (lane === last && lane < 4 && c > 0.4) lane = (lane + 1) % 4; last = lane; notes.push({ at: i * step, lane, f: hz(SCALE[p] + root + 12) });
  }
  return { notes, bass, step, long: 128 * step };
}
function arrow(ctx, x, y, lane, color, size = 8) {
  ctx.save(); ctx.translate(x, y); if (lane === 4) { for (const [c, m] of [['#000', 1.25], [color, 1]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, size * m, 0, 7); ctx.fill(); } text(ctx, 'A', 1, -4, '#fff', 'center'); ctx.restore(); return; }
  ctx.rotate(TURN[lane]); for (const [c, m] of [['#000', 1.3], [color, 1]]) { ctx.fillStyle = c; const q = size * m; ctx.beginPath(); for (const [a, b] of [[1, 0], [0, -1], [0, -0.42], [-1, -0.42], [-1, 0.42], [0, 0.42], [0, 1]]) ctx.lineTo(a * q, b * q); ctx.fill(); } ctx.restore();
}
function party(ctx, beat, mood, x0 = 0, move = -1) {
  const S = new Scene(ctx, { x: -1.5 + x0, y: 2.5, z: -6.2, pitch: 0.2 }, { fog: '#2a0a4a', from: 8, to: 30 }); box(ctx, 0, 0, W, H, '#1a0830'); const b = Math.floor(beat), hop = Math.abs(Math.sin(beat * Math.PI)) * 0.32 * mood;
  S.key = 1e5; for (let i = -7; i < 7; i++) for (let j = -2; j < 7; j++) S.face([[i * 1.3, 0, j * 1.3], [i * 1.3 + 1.3, 0, j * 1.3], [i * 1.3 + 1.3, 0, j * 1.3 + 1.3], [i * 1.3, 0, j * 1.3 + 1.3]], COL[(i * 3 + j * 5 + b + 70) % 5], (i + j + b) % 2 ? 0.85 : 0.4); S.key = null;
  for (let i = -3; i < 5; i++) S.block(i * 2, 0, 8.6, 0.7, 1 + ((b * 7 + i * 5 + 50) % 5) * 0.7, 0.5, COL[(i + 5) % 5]); S.paint(0.4, 5.2, 5, (c, k) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (Math.hypot(i - 2, j - 2) < 2.6) { c.fillStyle = (i + j + b) % 2 ? '#fff' : '#8a90c8'; c.fillRect((i - 2.5) * 0.36 * k, (j - 2.5) * 0.36 * k, 0.33 * k, 0.33 * k); } });
  const yaw = Math.PI + (move >= 0 && move < 4 ? [1.1, 0, Math.PI, -1.1][move] : move === 4 ? beat * 6 : Math.sin(beat * Math.PI) * 0.35);
  S.shadow(0, 0, 0, 0.5); S.person(0, hop, 0, yaw, beat * 0.5, {}, mood); S.shadow(1.9, 0, 1.6, 0.5); S.person(1.9, hop, 1.6, Math.PI + Math.sin(beat * Math.PI) * 0.5, beat * 0.5 + 0.2, { hair: '#f0c030', shirt: '#f0249a', legs: '#c01e7a', long: true }, mood); S.shadow(-1.7, 0, 1.4, 0.5); S.cat(-1.7, hop * 0.7, 1.4, Math.PI + Math.sin(beat * Math.PI) * 0.7, beat * 0.5, mood); S.ghost(0.4, 0.5 + hop, 3.4, 1.7, beat * 0.4); S.flush();
}

export default {
  id: 'monsterDance', title: 'Monster Dance', era: 'saturn',
  blurb: 'Dance with Chris, a cat and a ghost. Hit the arrows on the beat to play the tune.',
  help: 'When an arrow reaches the top, press the same arrow. Press A for the purple A. The closer to the beat, the more points. Keep the party bar up!',
  art(ctx, t) { party(ctx, t * 1.9, 1, 1.4, Math.floor(t * 1.9) % 5); for (let i = 0; i < 5; i++) arrow(ctx, 36 + i * 46, 146 - ((t * 20 + i * 9) % 18), i, COL[i], 9); },
  create(api) {
    let n = 1, song, t, bi, mood, combo, best = 0, word = null, move = -1, moveFor = 0, glow = [0, 0, 0, 0, 0], miss = 0, clock = 0; const g = { score: 0, hud: '' };
    function load() { song = makeSong(n); t = -2.2; bi = 0; mood = 0.6; combo = 0; miss = 0; api.banner(NAMES[(n - 1) % 6], 1.6); }
    const fail = () => { miss++; combo = 0; mood -= 0.05 + Math.min(0.03, n * 0.004); word = { s: 'MISS', c: C.red, life: 0.5 }; };
    g.press = b => {
      const lane = LANES.indexOf(b); if (lane < 0) return; glow[lane] = 0.15; move = lane; moveFor = song.step * 2;
      const o = song.notes.filter(q => !q.done && q.lane === lane && Math.abs(q.at - t) < 0.17).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0]; if (!o) { mood -= 0.012; api.note(98, 0.06, 'sawtooth'); return; }
      const d = Math.abs(o.at - t), q = d < 0.055 ? 2 : d < 0.11 ? 1 : 0; o.done = true; combo++; best = Math.max(best, combo); g.score += [20, 50, 100][q] * (1 + Math.min(3, Math.floor(combo / 15))); mood = Math.min(1, mood + [0.006, 0.014, 0.022][q]); word = { s: ['OK', 'GOOD', 'PERFECT!'][q], c: [C.blue, C.gold, C.green][q], life: 0.5 }; api.note(o.f, 0.22);
    };
    g.update = dt => {
      t += dt; clock += dt; moveFor -= dt; if (moveFor <= 0) move = -1; glow = glow.map(v => v - dt); if (word) word.life -= dt;
      while (song.bass[bi] && song.bass[bi].at <= t + 0.03) { const b = song.bass[bi++], w = Math.max(0, b.at - t); api.note(b.f, 0.2, 'triangle', w); api.note(b.drum ? 190 : 65, 0.05, 'sawtooth', w); }
      for (const o of song.notes) if (!o.done && o.at < t - 0.17) { o.done = true; fail(); }
      if (mood <= 0) { api.over(false, 'PARTY OVER!'); return; } if (t > song.long + 1) { g.score += Math.round(mood * 1000) + (miss ? 0 : 2000); api.sfx('wave'); n++; load(); return; } g.hud = 'SONG ' + n;
    };
    g.draw = ctx => {
      const beat = t / song.step / 2; party(ctx, beat + 40, clamp(mood * 1.6, 0.15, 1), 0, move); box(ctx, 4, 16, GAP * 5 + 4, H - 16, 'rgba(0,0,10,.66)');
      LANES.forEach((_, i) => { const x = LX + i * GAP; box(ctx, x - 10, 20, 20, H - 20, glow[i] > 0 ? 'rgba(255,255,255,.16)' : i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.07)'); arrow(ctx, x, GOAL, i, glow[i] > 0 ? '#fff' : '#5a5a7a', 9); });
      for (const o of song.notes) if (!o.done) { const y = GOAL + (o.at - t) / FLY * (H - GOAL); if (y < H + 10 && y > 18) arrow(ctx, LX + o.lane * GAP, y, o.lane, COL[o.lane]); }
      box(ctx, 134, 21, 116, 9, '#000'); box(ctx, 135, 22, 114 * clamp(mood, 0, 1), 7, mood < 0.25 ? (Math.floor(clock * 6) % 2 ? C.red : '#800') : mood > 0.7 ? C.green : C.gold); text(ctx, 'PARTY', 192, 33, C.white, 'center');
      if (word?.life > 0) text(ctx, word.s, 192, 160, word.c, 'center'); if (combo > 4) text(ctx, combo + ' IN A ROW', 192, 174, C.white, 'center'); box(ctx, 0, H - 2, W * clamp(t / song.long, 0, 1), 2, C.gold);
    };
    load();
    return g;
  },
};
