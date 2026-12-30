/* A small 3D engine: flat-shaded shapes, fog, and a painter's sort.
   x is right, y is up, z is ahead. Yaw 0 looks along z; positive pitch looks down. */
import { W, H, PALETTE, C, box, sky } from './kit.js';

const F = 190, NEAR = 0.2, CY = 100;
const rgb = new Map(), mixes = new Map();
const parts = c => { let v = rgb.get(c); if (!v) rgb.set(c, v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); return v; };
/** A colour, darker or lighter, and part of the way into the fog. */
function tone(color, light, fog, amount) {
  const l = Math.round(light * 20), a = Math.round(clamp01(amount) * 12), key = color + l + '/' + fog + a;
  let s = mixes.get(key);
  if (!s) { if (mixes.size > 4000) mixes.clear(); const f = parts(fog); mixes.set(key, s = `rgb(${parts(color).map((v, i) => Math.round(Math.min(255, v * l / 20) * (1 - a / 12) + f[i] * a / 12))})`); }
  return s;
}
const clamp01 = v => Math.max(0, Math.min(1, v));

const pics = new Map();
function picture(rows, tint = '') {
  const key = rows.join('/') + tint; let c = pics.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PALETTE[ch]) { x.fillStyle = tint || PALETTE[ch]; x.fillRect(i, j, 1, 1); } })); pics.set(key, c); }
  return c;
}

export class Scene {
  constructor(ctx, cam, { fog = '#8ab0e0', from = 18, to = 46 } = {}) {
    Object.assign(this, { ctx, cam, fog, from, to, items: [], key: null });
    this.cy = Math.cos(cam.yaw || 0); this.sy = Math.sin(cam.yaw || 0); this.cp = Math.cos(cam.pitch || 0); this.sp = Math.sin(cam.pitch || 0);
  }
  /** World to camera: [right, up, ahead]. */
  see(x, y, z) {
    const c = this.cam, dx = x - c.x, dy = y - c.y, dz = z - c.z, r = dx * this.cy - dz * this.sy, a = dx * this.sy + dz * this.cy;
    return [r, dy * this.cp + a * this.sp, a * this.cp - dy * this.sp];
  }
  /** World to game pixels: [x, y, size of 1 unit], or null when it is behind you. */
  screen(x, y, z) { const [r, u, d] = this.see(x, y, z); return d < NEAR ? null : [W / 2 + r * F / d, CY - u * F / d, F / d]; }
  get horizon() { return CY - F * this.sp / this.cp; }
  add(depth, draw) { this.items.push({ key: this.key ?? depth, depth, draw }); }
  /** Everything added inside stays together, sorted as one thing standing at this point. */
  group(x, y, z, fn) { const old = this.key; this.key = this.see(x, y, z)[2] - 0.05; fn(); this.key = old; }

  face(points, color, light = 1, depth) {
    const seen = points.map(p => this.see(...p)); let out = [], far = 0;
    seen.forEach((a, i) => { const b = seen[(i + 1) % seen.length]; far = Math.max(far, a[2]); if (a[2] >= NEAR) out.push(a); if ((a[2] < NEAR) !== (b[2] < NEAR)) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); } });
    if (out.length < 3 || far > this.to * 1.4) return;
    out = out.map(([r, u, d]) => [W / 2 + r * F / d, CY - u * F / d]);
    if (out.every(p => p[0] < 0) || out.every(p => p[0] > W) || out.every(p => p[1] < 0) || out.every(p => p[1] > H)) return;
    const mid = seen.reduce((s, p) => s + p[2], 0) / seen.length, style = tone(color, light, this.fog, (mid - this.from) / (this.to - this.from));
    this.add(depth ?? far, ctx => { ctx.fillStyle = ctx.strokeStyle = style; ctx.lineWidth = 0.7; ctx.beginPath(); for (const p of out) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  }
  /** A box standing on y, turned by yaw. top: another colour for its top. */
  block(x, y, z, w, h, d, color, { yaw = 0, top = color } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], P = [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)], cam = this.cam;
    if (cam.y > y + h) this.face(P.map(p => [p[0], y + h, p[1]]), top, 1);
    if (cam.y < y) this.face(P.map(p => [p[0], y, p[1]]), color, 0.45);
    for (let i = 0; i < 4; i++) {
      const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], nz = a[0] - b[0];
      if ((cam.x - a[0]) * nx + (cam.z - a[1]) * nz <= 0) continue;
      const l = Math.hypot(nx, nz) || 1; this.face([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], color, 0.72 + 0.16 * (nx / l) - 0.1 * (nz / l));
    }
  }
  /** Draw flat at a point: fn(ctx, size of 1 unit in pixels), with the point as the origin. */
  paint(x, y, z, fn, bias = 0) {
    const [r, u, d] = this.see(x, y, z); if (d < NEAR * 2 || d > this.to * 1.2) return;
    const k = F / d, sx = W / 2 + r * k, sy = CY - u * k; if (sx < -90 || sx > W + 90 || sy < -120 || sy > H + 120) return;
    this.add(d - bias, ctx => { ctx.save(); ctx.translate(sx, sy); fn(ctx, k, clamp01((d - this.from) / (this.to - this.from))); ctx.restore(); });
  }
  ball(x, y, z, r, color, bias = 0) {
    this.paint(x, y, z, (ctx, k, fog) => { const q = r * k; for (const [m, l, a] of [[1, 0.62, 0], [0.86, 0.86, 0.1], [0.55, 1.1, 0.26], [0.2, 1.6, 0.4]]) { ctx.fillStyle = tone(color, l, this.fog, fog); ctx.beginPath(); ctx.arc(-q * a, -q * a, q * m, 0, 7); ctx.fill(); } }, bias);
  }
  pic(rows, x, y, z, h, tint) { this.paint(x, y, z, (ctx, k) => { const i = picture(rows, tint), q = h * k, w = q * i.width / i.height; ctx.imageSmoothingEnabled = false; ctx.drawImage(i, -w / 2, -q, w, q); }); }
  shadow(x, y, z, r) { this.group(x, y, z + r, () => this.paint(x, y + 0.02, z, (ctx, k) => { ctx.fillStyle = 'rgba(0,0,20,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, r * k, r * k * Math.max(0.15, Math.abs(this.sp)), 0, 0, 7); ctx.fill(); })); }
  /** A round, glossy ghost: always looks at you. */
  ghost(x, y, z, h, t = 0, color = '#eef0ff') {
    this.paint(x, y, z, (ctx, k, fog) => {
      const r = h * k * 0.4, y0 = -h * k * 0.6;
      for (const [m, l] of [[1, 0.72], [0.82, 1]]) { ctx.fillStyle = tone(color, l, this.fog, fog); ctx.beginPath(); ctx.arc(m < 1 ? -r * 0.12 : 0, y0, r * m, Math.PI, 0); const b = y0 + r * 1.35 * m; ctx.lineTo(r * m, b); for (let i = 1; i <= 6; i++) ctx.lineTo(r * m - i * r * m / 3, b + (i % 2 ? -0.22 : 0.06) * r + Math.sin(t * 6 + i) * r * 0.07); ctx.fill(); }
      ctx.fillStyle = '#14101e'; for (const s of [-0.36, 0.3]) { ctx.beginPath(); ctx.ellipse(s * r, y0 - r * 0.05, r * 0.15, r * 0.24, 0, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.ellipse(-0.03 * r, y0 + r * 0.45, r * 0.16, r * 0.12, 0, 0, 7); ctx.fill();
    });
  }
  /** A blocky person, about 1.3 high. */
  person(x, y, z, yaw, t, { hair = '#8a4b2a', shirt = '#00b0e8', legs = '#2744c8', skin = '#e8c8a8', long = false } = {}, walk = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], q = Math.sin(t * 13) * 0.17 * walk;
    this.group(x, y, z, () => {
      for (const [a, b] of [[-0.14, q], [0.14, -q]]) { const p = at(a, b); this.block(p[0], y, p[1], 0.2, 0.4, 0.24, legs, { yaw }); const m = at(a * 2.6, -b); this.block(m[0], y + 0.42, m[1], 0.14, 0.32, 0.16, skin, { yaw }); }
      this.block(x, y + 0.38, z, 0.54, 0.42, 0.34, shirt, { yaw }); this.block(x, y + 0.8, z, 0.46, 0.36, 0.42, skin, { yaw });
      const back = at(0, -0.09); this.block(back[0], y + 0.88 - (long ? 0.24 : 0), back[1], 0.54, 0.36 + (long ? 0.24 : 0), 0.34, hair, { yaw }); this.block(x, y + 1.14, z, 0.54, 0.16, 0.5, hair, { yaw });
      for (const a of [-0.11, 0.11]) { const e = at(a, 0.215); if ((this.cam.x - e[0]) * s + (this.cam.z - e[1]) * c > 0) this.paint(e[0], y + 0.99, e[1], (ctx, k) => box(ctx, -0.035 * k, -0.06 * k, Math.max(1, 0.07 * k), Math.max(1, 0.12 * k), '#14101e'), 0.3); }
    });
  }
  /** Shadow, the black cat. */
  cat(x, y, z, yaw, t, walk = 0, color = '#2a2438') {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    this.group(x, y, z, () => {
      for (const [a, b, m] of [[-0.14, 0.24, 1], [0.14, 0.24, -1], [-0.14, -0.24, -1], [0.14, -0.24, 1]]) { const p = at(a, b + Math.sin(t * 14) * 0.1 * m * walk); this.block(p[0], y, p[1], 0.13, 0.28, 0.13, color, { yaw }); }
      this.block(x, y + 0.24, z, 0.4, 0.34, 0.74, color, { yaw }); const h = at(0, 0.44); this.block(h[0], y + 0.44, h[1], 0.46, 0.4, 0.38, color, { yaw });
      for (const a of [-0.15, 0.15]) { const p = at(a, 0.42); this.block(p[0], y + 0.84, p[1], 0.12, 0.17, 0.1, color, { yaw }); }
      const q = at(Math.sin(t * 4) * 0.08, -0.42); this.block(q[0], y + 0.46, q[1], 0.09, 0.5, 0.09, color, { yaw });
      for (const a of [-0.11, 0.11]) { const e = at(a, 0.64); if ((this.cam.x - e[0]) * s + (this.cam.z - e[1]) * c > 0) this.paint(e[0], y + 0.66, e[1], (ctx, k) => box(ctx, -0.05 * k, -0.05 * k, Math.max(1, 0.1 * k), Math.max(1, 0.1 * k), C.green), 0.3); }
    });
  }
  star(x, y, z, r, t, color = '#ffd23f') {
    this.paint(x, y, z, (ctx, k) => { const w = Math.cos(t * 3), q = r * k; for (const [m, col] of [[1, '#a06a08'], [0.82, color]]) { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, l = q * m * (i % 2 ? 0.46 : 1); ctx.lineTo(Math.cos(a) * l * (0.25 + 0.75 * Math.abs(w)), Math.sin(a) * l); } ctx.fill(); } ctx.fillStyle = '#14101e'; if (Math.abs(w) > 0.5) for (const s of [-0.2, 0.12]) ctx.fillRect(s * q, -q * 0.2, Math.max(1, q * 0.1), Math.max(1, q * 0.28)); });
  }
  /** Sky, and stripes of ground that move with you. */
  world(top, low, a, b, size = 4) {
    const hz = Math.max(0, Math.min(H, this.horizon)), z0 = Math.floor((this.cam.z - 2) / size); sky(this.ctx, top, low, 0, hz + 1, 10); box(this.ctx, 0, hz, W, H - hz + 1, low);
    this.key = 1e6; for (let i = Math.ceil(this.to * 1.3 / size); i >= 0; i--) { const z = (z0 + i) * size; this.face([[this.cam.x - 70, 0, z], [this.cam.x + 70, 0, z], [this.cam.x + 70, 0, z + size], [this.cam.x - 70, 0, z + size]], (z0 + i) & 1 ? a : b, 1, i); } this.key = null;
  }
  /** Sky and a chequered floor all round you, whichever way you look. */
  floor(top, low, a, b, size = 4) {
    const hz = Math.max(0, Math.min(H, this.horizon)), n = Math.ceil(this.to / size), x0 = Math.floor(this.cam.x / size), z0 = Math.floor(this.cam.z / size); sky(this.ctx, top, low, 0, hz + 1, 10); box(this.ctx, 0, hz, W, H - hz + 1, low);
    this.key = 1e6; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = (x0 + i) * size, z = (z0 + j) * size, d = (x + size / 2 - this.cam.x) * this.sy + (z + size / 2 - this.cam.z) * this.cy; if (d < -size || Math.abs((x + size / 2 - this.cam.x) * this.cy - (z + size / 2 - this.cam.z) * this.sy) > d * 0.75 + size * 1.5) continue; this.face([[x, 0, z], [x + size, 0, z], [x + size, 0, z + size], [x, 0, z + size]], (x0 + i + z0 + j) & 1 ? a : b, 1); } this.key = null;
  }
  flush() { this.items.sort((a, b) => b.key - a.key || b.depth - a.depth); for (const i of this.items) i.draw(this.ctx); this.items = []; }
}

/** A sky with clouds far below, for games that float in the air. */
export function heights(ctx, top, low, t = 0, dx = 0) {
  sky(ctx, top, low); for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const x = (((i * 88 + k * 37 - dx * (3 + k * 4) + t * (2 + k)) % 440) + 440) % 440 - 110, y = 96 + k * 34 + (i * 17) % 18, r = 13 + k * 6; ctx.fillStyle = `rgba(255,255,255,${0.16 + k * 0.1})`; for (const [a, b, m] of [[0, 0, 1], [1.1, 0.25, 0.8], [-1.1, 0.3, 0.75], [2, 0.5, 0.5]]) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, r * m, 0, 7); ctx.fill(); } }
}
