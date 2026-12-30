/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — console.js
   The "Omega Console" layer: settings, sound effects, boot
   screen, and one input system shared by keyboard, gamepad and
   the on-screen pad.
═══════════════════════════════════════════════════════════ */

// ─── Settings (kept on this device) ───────────────────────────

const STORE_KEY = 'sos-console';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const settings = { scanlines: true, flicker: !reducedMotion.matches, sound: true, pad: true };
try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (_) {}

function applySettings() {
  document.body.classList.toggle('fx-scanlines', settings.scanlines);
  document.body.classList.toggle('fx-flicker',   settings.flicker);
  document.body.classList.toggle('pad-hidden',  !settings.pad);
}

export function setSetting(name, value) {
  settings[name] = value;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (_) {}
  applySettings();
}
applySettings();

const SETTING_LABELS = [
  ['scanlines', 'Scanlines',        'CRT lines over the screen'],
  ['flicker',   'Flicker', 'Blinking text and other flashes'],
  ['sound',     'Console sounds',   'Beeps, boot chime and game effects'],
  ['pad',       'Controller',       'Arrows, SELECT, START, B and A on the screen'],
];

window.openConsoleSettings = function () {
  window.Modal?.open(`
    <div class="modal-header">
      <div class="modal-title">Options</div>
      <button type="button" class="modal-close" onclick="Modal.close()" aria-label="Close">✕</button>
    </div>
    <div class="modal-body">
      ${SETTING_LABELS.map(([key, label, hint]) => `
        <button type="button" class="option-row" role="switch" aria-checked="${settings[key]}" data-setting="${key}">
          <span><strong>${label}</strong><small>${hint}</small></span>
          <span class="option-state">${settings[key] ? 'ON' : 'OFF'}</span>
        </button>`).join('')}
      <p class="option-help">Arrow keys or D-pad: move · Enter or A: select · Esc or B: back · START: play or pause · SELECT: next game</p>
      <p class="option-help">All games here are original. Shadow of Salem is not connected to Atari or Nintendo.</p>
    </div>`);
  document.querySelectorAll('[data-setting]').forEach(row => row.addEventListener('click', () => {
    const on = !settings[row.dataset.setting];
    setSetting(row.dataset.setting, on);
    row.setAttribute('aria-checked', on);
    row.querySelector('.option-state').textContent = on ? 'ON' : 'OFF';
    sfx('select');
  }));
};

// ─── Sound effects (synthesised, no files) ────────────────────

let audioCtx = null;

// Each note: [frequency, start, length, wave]
const SOUNDS = {
  move:    [[440, 0, 0.03]],
  select:  [[660, 0, 0.05], [990, 0.05, 0.07]],
  back:    [[330, 0, 0.05], [220, 0.05, 0.07]],
  boot:    [[131, 0, 0.5, 'triangle'], [392, 0.08, 0.1], [523, 0.18, 0.1], [784, 0.28, 0.35]],
  rune:    [[880, 0, 0.05], [1320, 0.05, 0.08]],
  shadow:  [[220, 0, 0.08, 'triangle'], [165, 0.08, 0.12, 'triangle']],
  hit:     [[180, 0, 0.1, 'sawtooth'], [90, 0.1, 0.2, 'sawtooth']],
  wave:    [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.08], [1047, 0.24, 0.16]],
  shoot:   [[1200, 0, 0.03], [700, 0.03, 0.04]],
  boom:    [[160, 0, 0.06, 'sawtooth'], [80, 0.05, 0.1, 'sawtooth']],
  brick:   [[520, 0, 0.03]],
  jump:    [[300, 0, 0.05], [450, 0.04, 0.06]],
  over:    [[392, 0, 0.15], [330, 0.15, 0.15], [262, 0.3, 0.15], [196, 0.45, 0.35]],
};

export function sfx(name) { playNotes(SOUNDS[name] || []); }
/** One note of music: pitch in Hz, length and delay in seconds. */
export function note(freq, len = 0.15, wave = 'square', at = 0) { playNotes([[freq, at, len, wave]]); }

function playNotes(list) {
  if (!settings.sound) return;
  try {
    // Browsers only allow audio after the visitor has pressed something.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    for (const [freq, at, len, wave = 'square'] of list) {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.04, now + at);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now + at);
      osc.stop(now + at + len);
    }
  } catch (_) { /* sound is never essential */ }
}

// ─── Boot screen ──────────────────────────────────────────────

/** Shows PRESS START once per session, then calls done(). Continues by itself. */
export function pressStart(done) {
  const screen = document.getElementById('startup-screen');
  let seen = false;
  try { seen = !!sessionStorage.getItem('sos-booted'); sessionStorage.setItem('sos-booted', '1'); } catch (_) {}
  if (seen || !screen) { done(); return; }

  screen.classList.add('startup-ready');
  document.getElementById('startup-status').textContent = 'PRESS START';
  let finished = false;
  const go = e => {
    if (finished) return;
    finished = true;
    e?.preventDefault?.();
    e?.stopPropagation?.();
    clearTimeout(timer);
    screen.removeEventListener('click', go);
    window.removeEventListener('keydown', go, true);
    bootHandler = null;
    if (e) sfx('boot');
    done();
  };
  const timer = setTimeout(go, 5000);
  screen.addEventListener('click', go);
  window.addEventListener('keydown', go, true);
  bootHandler = () => go({});
}
let bootHandler = null; // lets a gamepad press start

// ─── Input ────────────────────────────────────────────────────
// Buttons: up, down, left, right, a, b, start, select.
// While a game is running it takes over with Input.capture(handler).

export const Input = {
  held: { up: false, down: false, left: false, right: false, a: false, b: false, start: false, select: false },
  // Separate controls for two-player games
  p1: { up: false, down: false }, p2: { up: false, down: false },
  _handler: null,
  menu: null, // the home page's game list: menu(btn) returns true if it used the button
  capture(handler) { this._handler = handler; this.reset(); document.activeElement?.blur?.(); },
  release()        { this._handler = null; this.reset(); },
  reset()          { for (const o of [this.held, this.p1, this.p2]) for (const k in o) o[k] = false; },
};

function press(btn, down) {
  if (Input._handler) {
    const was = Input.held[btn];
    Input.held[btn] = down;
    if (down && !was) Input._handler(btn);
    return;
  }
  if (!down) return;
  if (bootHandler) { bootHandler(); return; }
  document.body.classList.add('pad-nav');
  const elsewhere = isOpen('modal-container') || document.querySelector('.mobile-nav-drawer.open')
    || document.activeElement?.closest?.('.omega-nav, .hud, .mobile-header');
  if (Input.menu && !elsewhere) {
    if (Input.menu(btn)) return;
    if (btn === 'b') { openMenu(); return; }
  }
  if (btn === 'start') btn = 'a';
  if (btn === 'select') btn = 'down';
  if (btn === 'a') {
    const el = document.activeElement;
    if (!el || el === document.body) moveFocus('down');
    else { sfx('select'); el.click(); }
  } else if (btn === 'b') goBack();
  else moveFocus(btn);
}

/** B on the home page goes to the site menu. */
function openMenu() {
  sfx('back');
  if (getComputedStyle(document.querySelector('.omega-nav')).display !== 'none') document.querySelector('.omega-nav .nav-link').focus();
  else { window.toggleMobileNav(); document.querySelector('.mobile-nav-drawer .nav-link').focus(); }
}

const isOpen = id => !document.getElementById(id)?.classList.contains('hidden');

let pagesVisited = 0;
window.addEventListener('hashchange', () => { pagesVisited++; });

function goBack() {
  sfx('back');
  if (isOpen('modal-container')) { window.Modal.close(); return; }
  if (document.querySelector('.mobile-nav-drawer.open')) { window.closeMobileNav(); return; }
  if (/^#\/home|^$/.test(location.hash)) return;
  // Only step back through pages opened inside the app.
  if (pagesVisited > 1) history.back();
  else window.navigate('home');
}

// ─── Spatial focus ────────────────────────────────────────────

function focusables() {
  const scope = isOpen('modal-container') ? document.getElementById('modal-container')
    : document.querySelector('.mobile-nav-drawer.open') || document;
  return [...scope.querySelectorAll('button, a[href], input, select, textarea, [tabindex="0"]')]
    .filter(el => {
      if (el.disabled || el.type === 'file' || el.closest('.touch-pad, .startup-screen')) return false;
      if (scope === document && el.closest('.mobile-nav-drawer')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    });
}

function moveFocus(dir) {
  const all = focusables();
  if (!all.length) return;
  const cur = document.activeElement;
  let target = null;

  if (!cur || !all.includes(cur)) {
    target = all.find(el => el.closest('#page-container')) || all[0];
  } else {
    const c  = cur.getBoundingClientRect();
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = Infinity;
    for (const el of all) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const horizontal = dir === 'left' || dir === 'right';
      const gap = { right: r.left - c.right, left: c.left - r.right, down: r.top - c.bottom, up: c.top - r.bottom }[dir];
      if (gap < -4) continue;
      // Distance off to the side; zero when the two overlap on that axis.
      const side = horizontal
        ? Math.max(0, r.top - c.bottom, c.top - r.bottom)
        : Math.max(0, r.left - c.right, c.left - r.right);
      const centre = horizontal
        ? Math.abs(r.top + r.height / 2 - cy)
        : Math.abs(r.left + r.width / 2 - cx);
      const score = Math.max(0, gap) + side * 3 + centre * 0.2;
      if (score < best) { best = score; target = el; }
    }
  }
  if (!target) return;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  sfx('move');
}

// ─── Keyboard ─────────────────────────────────────────────────

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'b',
};
const GAME_KEYS = {
  ...KEYS, KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Space: 'a', Enter: 'a',
};

function twoPlayer(code, on) {
  if (code === 'KeyW') Input.p1.up = on;
  if (code === 'KeyS') Input.p1.down = on;
  if (code === 'ArrowUp') Input.p2.up = on;
  if (code === 'ArrowDown') Input.p2.down = on;
}

window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (Input._handler && !isOpen('modal-container')) {
    const btn = GAME_KEYS[e.code];
    if (!btn) return;
    // Leave text boxes and focused buttons outside the game alone
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    twoPlayer(e.code, true);
    press(btn, true);
    return;
  }
  const el = e.target;
  if (e.repeat && (e.code === 'Escape' || e.code === 'Enter')) return; // still held from the last screen
  if (e.code === 'Escape') {
    if (window.Modal?._open || e.defaultPrevented) return; // app.js closes modals
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.blur(); return; }
    press('b', true);
    return;
  }
  if (e.code === 'Enter' && Input.menu && el === document.body) {
    e.preventDefault();
    press('a', true);
    return;
  }
  if (!KEYS[e.code] || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test(el.tagName)) return;
  e.preventDefault();
  press(KEYS[e.code], true);
}, true);

window.addEventListener('keyup', e => {
  twoPlayer(e.code, false);
  if (Input._handler && GAME_KEYS[e.code]) press(GAME_KEYS[e.code], false);
}, true);
window.addEventListener('blur', () => Input.reset());
window.addEventListener('pointerdown', e => {
  if (!e.target.closest?.('.touch-pad')) document.body.classList.remove('pad-nav');
});

// ─── On-screen pad ────────────────────────────────────────────

document.querySelectorAll('.touch-pad :is(.ab, .ss) [data-btn]').forEach(el => {
  const btn = el.dataset.btn, waits = btn === 'a' || btn === 'start';
  const up = () => { el.classList.remove('down'); press(btn, false); };
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); // keep focus on the page, not on the pad
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('down');
    if (!waits) press(btn, true);
    else if (Input._handler) press(btn, true);
  });
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  // Selecting waits for the click so playback and links count as a user action.
  el.addEventListener('click', () => { if (waits && !Input._handler && !justCaptured()) press(btn, true); });
  el.addEventListener('mousedown', e => e.preventDefault());
  el.addEventListener('contextmenu', e => e.preventDefault());
});

// The D-pad follows a sliding thumb, and allows diagonals inside games.
const dpad = document.querySelector('.touch-pad .dpad');
if (dpad) {
  let repeat = null, on = new Set();
  const set = next => {
    for (const d of on)   if (!next.has(d)) { press(d, false); dpad.querySelector(`[data-btn="${d}"]`).classList.remove('down'); }
    for (const d of next) if (!on.has(d))   { press(d, true);  dpad.querySelector(`[data-btn="${d}"]`).classList.add('down'); }
    on = next;
  };
  const read = e => {
    const r = dpad.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
    const next = new Set();
    if (Math.hypot(x, y) < 0.2) return next;
    const lean = Input._handler ? 0.45 : 1; // menus take one direction at a time
    if (Math.abs(x) >= Math.abs(y) * lean) next.add(x < 0 ? 'left' : 'right');
    if (Math.abs(y) * lean > Math.abs(x) * lean * lean || !next.size) next.add(y < 0 ? 'up' : 'down');
    if (!Input._handler && next.size > 1) next.delete(y < 0 ? 'up' : 'down');
    return next;
  };
  dpad.addEventListener('pointerdown', e => {
    e.preventDefault();
    dpad.setPointerCapture?.(e.pointerId);
    set(read(e));
    if (!Input._handler) repeat = setInterval(() => { for (const d of on) press(d, true); }, 260);
  });
  dpad.addEventListener('pointermove', e => { if (dpad.hasPointerCapture?.(e.pointerId) && Input._handler) set(read(e)); });
  const end = () => { clearInterval(repeat); set(new Set()); };
  dpad.addEventListener('pointerup', end);
  dpad.addEventListener('pointercancel', end);
  dpad.addEventListener('mousedown', e => e.preventDefault());
  dpad.addEventListener('contextmenu', e => e.preventDefault());
}

// A tap that ended a game must not also press whatever is behind it.
let releasedAt = 0;
const _release = Input.release;
Input.release = function () { if (this._handler) releasedAt = performance.now(); _release.call(this); };
const justCaptured = () => performance.now() - releasedAt < 300;

// ─── Gamepad ──────────────────────────────────────────────────

let padLoop = 0;
const padPrev = {}, padNext = {};

function pollPads(now) {
  const pads = [...navigator.getGamepads()].filter(Boolean);
  if (!pads.length) { padLoop = 0; return; }
  const on = i => pads.some(p => p.buttons[i]?.pressed);
  const ax = (i, s) => pads.some(p => (p.axes[i] || 0) * s > 0.5);
  const state = {
    up: on(12) || ax(1, -1), down: on(13) || ax(1, 1),
    left: on(14) || ax(0, -1), right: on(15) || ax(0, 1),
    a: on(0), b: on(1), start: on(9), select: on(8),
  };
  if (document.hasFocus()) {
    if (Input._handler) pads.slice(0, 2).forEach((p, i) => {
      const o = i ? Input.p2 : Input.p1;
      const up = p.buttons[12]?.pressed || p.axes[1] < -0.5, down = p.buttons[13]?.pressed || p.axes[1] > 0.5;
      if (up || down || o.pad) { o.up = up; o.down = down; o.pad = up || down; }
    });
    for (const btn in state) {
      if (state[btn] !== !!padPrev[btn]) {
        press(btn, state[btn]);
        padNext[btn] = now + 400;
      } else if (state[btn] && !Input._handler && /up|down|left|right/.test(btn) && now > padNext[btn]) {
        press(btn, true);
        padNext[btn] = now + 140;
      }
    }
  }
  Object.assign(padPrev, state);
  padLoop = requestAnimationFrame(pollPads);
}
const startPads = () => { if (!padLoop) padLoop = requestAnimationFrame(pollPads); };
window.addEventListener('gamepadconnected', () => {
  startPads();
  document.getElementById('hud-pad')?.classList.add('on');
});
window.addEventListener('gamepaddisconnected', () => {
  if (![...navigator.getGamepads()].some(Boolean)) document.getElementById('hud-pad')?.classList.remove('on');
});
