/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — app.js
   Pages, accounts and scores. Firebase starts in firebase.js,
   games live in games/, controls and sound in console.js.
═══════════════════════════════════════════════════════════ */

import { auth, db } from './firebase.js';
import { uploadMedia, deleteMedia, validateMediaFile } from './storage.js';
import { sfx, pressStart } from './console.js';
import { mountGame, drawCover } from './games/kit.js';
import { GAMES, ERAS } from './games/index.js';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  FieldPath,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

// ─── State ────────────────────────────────────────────────────

const State = {
  page: 'home',
  params: {},
  currentUser: null,    // Firebase user, or null
  myProfile: null,
};

const getDef = id => GAMES.find(g => g.id === id);

// ─── Firestore helpers ────────────────────────────────────────

/** Strip undefined fields so Firestore doesn't reject them */
function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

// ─── Account data ─────────────────────────────────────────────

// Set to true while submitSignup owns the Firestore profile write.
// loadMyProfile skips its own repair attempt to avoid racing submitSignup.
let _signupInProgress = false;

async function loadMyProfile(uid) {
  let ref, snap;
  try {
    ref  = doc(db, 'users', uid);
    snap = await getDoc(ref);
  } catch (e) {
    throw e; // propagate so onAuthStateChanged catch sees it
  }
  if (snap.exists()) {
    State.myProfile = { id: uid, ...snap.data() };
    return;
  }

  // If submitSignup is handling the profile creation, don't race it.
  if (_signupInProgress) {
    // Leave State.myProfile null — submitSignup will set it after its write.
    return;
  }

  // Existing Firebase Auth account with no Firestore profile yet — repair it.
  const displayName = State.currentUser?.displayName || 'Player';
  const username    = displayName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') || 'player';
  const profileData = {
    uid,
    username,
    usernameLower: username.toLowerCase(),
    displayName,
    bio: '',
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, profileData);
  } catch (e) {
    console.warn('loadMyProfile: could not repair profile (code:', e.code, '):', e.message);
  }
  State.myProfile = { id: uid, ...profileData, createdAt: Date.now() };
}

window.shareGame = function(id) {
  const { title } = getDef(id);
  const url = location.origin + location.pathname + pageToHash('play', { id });
  if (navigator.share) navigator.share({ title, text: `Play ${title} on Shadow of Salem`, url }).catch(() => {});
  else navigator.clipboard?.writeText(url).then(() => Toast.success('Link copied!')).catch(() => Toast.info(url));
};

// ─── Scores ───────────────────────────────────────────────────
// Best scores live on the player's own profile: users/{uid}.arcade.{gameId}
// Guests keep theirs on the device.

const LOCAL_SCORES = 'sos-best';

const pad6 = n => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(6, '0');

function myScores() {
  if (State.currentUser) return State.myProfile?.arcade || {};
  try { return JSON.parse(localStorage.getItem(LOCAL_SCORES)) || {}; } catch (_) { return {}; }
}
const bestOf = id => Number(myScores()[id]) || 0;

async function saveScore(id, score) {
  const note = msg => { const el = document.getElementById('score-note'); if (el) el.textContent = msg; };
  if (score <= bestOf(id)) return;
  const uid = State.currentUser?.uid;
  if (!uid) {
    try { localStorage.setItem(LOCAL_SCORES, JSON.stringify({ ...myScores(), [id]: score })); } catch (_) {}
    note('New best on this device! Sign in to get on the board.');
    updateHud();
    return;
  }
  if (!navigator.onLine) { note("You're offline, so this score was not saved."); return; }
  try {
    await setDoc(doc(db, 'users', uid), { arcade: { [id]: score } }, { merge: true });
    State.myProfile = { ...State.myProfile, arcade: { ...State.myProfile?.arcade, [id]: score } };
    note('New personal best saved!');
    updateHud();
    showBoard(id);
  } catch (e) { console.error(e); note('Your score could not be saved.'); }
}

/** Fill #score-board with the top ten for a game. */
async function showBoard(id) {
  const el = document.getElementById('score-board');
  if (!el) return;
  el.dataset.game = id;
  const show = html => { if (el.isConnected && el.dataset.game === id) el.innerHTML = html; };
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy(new FieldPath('arcade', id), 'desc'), limit(10)));
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    show(rows.length ? `<ol class="score-list">${rows.map((p, i) => `
      <li class="${p.id === State.currentUser?.uid ? 'me' : ''}">
        <span>${i + 1}</span>
        <button onclick="navigate('profile',{id:'${esc(p.id)}'})">${esc(p.displayName || p.username || 'Player')}</button>
        <span>${pad6(p.arcade?.[id])}</span>
      </li>`).join('')}</ol>` : '<p class="text-muted">No scores yet. Be the first!</p>');
  } catch (e) {
    console.error(e);
    show('<p class="text-muted">Scores are not available right now.</p>');
  }
}

// ─── Player level, XP and badges ──────────────────────────────

/** Everything is worked out from the player's best scores. */
function playerStats(scores = {}) {
  const played = GAMES.filter(g => Number(scores[g.id]) > 0);
  const total  = played.reduce((a, g) => a + Number(scores[g.id]), 0);
  const xp     = played.reduce((a, g) => a + 100 + Math.min(1000, Math.floor(scores[g.id] / 10)), 0);
  const level  = Math.floor(Math.sqrt(xp / 100)) + 1;
  const from   = (level - 1) ** 2 * 100, nextAt = level ** 2 * 100;
  const allOf  = era => GAMES.filter(g => g.era === era).every(g => played.includes(g));
  return {
    xp, level, nextAt, played, total,
    percent: Math.round((xp - from) / (nextAt - from) * 100),
    badges: [
      { name: 'Player One',   how: 'Score in any game',             won: played.length >= 1 },
      { name: 'Joystick',     how: 'Score in every Atari style game',    won: allOf('atari') },
      { name: 'Control Pad',  how: 'Score in every Nintendo style game', won: allOf('nintendo') },
      { name: 'Rune Keeper',  how: 'Score 5000 in Witch Hunt 1692', won: Number(scores.witchHunt) >= 5000 },
      { name: 'High Roller',  how: '50,000 points in total',        won: total >= 50000 },
    ],
  };
}

function updateHud() {
  const { xp } = playerStats(myScores());
  const hi  = State.page === 'play' ? bestOf(State.params.id) : Math.max(0, ...GAMES.map(g => bestOf(g.id)));
  document.getElementById('hud-score').textContent = pad6(xp);
  document.getElementById('hud-hi').textContent    = pad6(hi);
}

// ─── App boot state ───────────────────────────────────────────
// Tracks which phase the app is in:
//   'booting'       — Firebase Auth hasn't resolved yet (startup screen showing)
//   'guest'         — Auth resolved, no signed-in user
//   'authenticated' — Auth resolved, user confirmed + profile loaded
let _bootState = 'booting';

// ─── Startup Screen controller ────────────────────────────────
const Startup = {
  _el:       null,
  _statusEl: null,

  // The element is already in the DOM from HTML — grab it once DOM is ready.
  _init() {
    if (this._el) return;
    this._el       = document.getElementById('startup-screen');
    this._statusEl = document.getElementById('startup-status');
  },

  setStatus(msg) {
    this._init();
    if (this._statusEl) this._statusEl.textContent = msg;
  },

  /** Fade out and remove the startup screen. */
  dismiss() {
    this._init();
    if (!this._el || this._el.classList.contains('startup-hiding')) return;
    this._el.classList.add('startup-hiding');
    this._el.addEventListener('transitionend', () => {
      this._el.classList.add('startup-gone');
    }, { once: true });
    // Safety: ensure it's gone even if transitionend never fires.
    setTimeout(() => {
      if (this._el) this._el.classList.add('startup-gone');
    }, 600);
  },

  /** Show a non-blocking error message inside the startup screen. */
  showError(msg) {
    this._init();
    if (this._statusEl) {
      this._statusEl.textContent = msg;
      this._statusEl.style.color = 'var(--danger)';
    }
    // Hide the dots when showing an error
    const dots = this._el?.querySelector('.startup-dots');
    if (dots) dots.style.display = 'none';
  },
};

// ─── Auth state change ────────────────────────────────────────

let _authReadyResolve;
const authReady = new Promise(resolve => { _authReadyResolve = resolve; });
let _authResolved = false; // true after the first onAuthStateChanged call

onAuthStateChanged(auth, async user => {
  try {
    State.currentUser = user;
    State.myProfile = null;
    if (user) await loadMyProfile(user.uid);
    _bootState = user ? 'authenticated' : 'guest';
  } catch (err) {
    console.error('[Auth] could not load account data:', err?.code, err?.message);
    _bootState = 'guest';
  }
  updateAuthNav();
  updateHud();
  if (_authResolved) { if (!_signupInProgress) refreshPage(); }
  else { _authResolved = true; _authReadyResolve(); }
});

// ─── Auth UI ──────────────────────────────────────────────────

function updateAuthNav() {
  const user = State.currentUser;
  // Update both desktop and mobile profile nav buttons
  document.querySelectorAll('[data-auth-label]').forEach(el => {
    el.textContent = user
      ? (State.myProfile?.displayName || user.displayName || user.email || 'Profile')
      : 'Sign In';
  });
  document.querySelectorAll('[data-auth-avatar]').forEach(el => {
    el.src = avatarUrl(
      user ? (State.myProfile?.displayName || user.displayName || user.email || 'U') : 'U'
    );
    el.style.display = user ? 'block' : 'none';
  });
}

// ─── Auth modals ──────────────────────────────────────────────

window.openAuthModal = function(tab = 'login') {
  Modal.open(`
    <div class="modal-header">
      <div class="modal-title" id="auth-modal-title">${tab === 'signup' ? 'Create Account' : 'Sign In'}</div>
      <button type="button" class="modal-close" onclick="Modal.close()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
    <div class="modal-body">
      <div style="display:flex;gap:8px;margin-bottom:var(--space-md)">
        <button id="tab-login"  class="btn btn-sm ${tab==='login'  ?'btn-primary':'btn-ghost'}" onclick="switchAuthTab('login')" >Sign In</button>
        <button id="tab-signup" class="btn btn-sm ${tab==='signup' ?'btn-primary':'btn-ghost'}" onclick="switchAuthTab('signup')">Create Account</button>
      </div>

      <div id="auth-login-form"  style="display:${tab==='login' ?'block':'none'}">
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-input" id="auth-login-email" type="email" placeholder="your@email.com" autocomplete="email">
        </div>
        <div class="form-group">
          <label class="form-label">Password</label>
          <input class="form-input" id="auth-login-pw" type="password" placeholder="Password" autocomplete="current-password"
                 onkeydown="if(event.key==='Enter')submitLogin()">
        </div>
        <div style="text-align:right;margin-bottom:var(--space-md)">
          <button class="btn btn-ghost btn-sm" onclick="openResetModal()">Forgot password?</button>
        </div>
        <div id="auth-login-error" style="color:var(--danger);font-size:0.82rem;margin-bottom:8px;display:none"></div>
      </div>

      <div id="auth-signup-form" style="display:${tab==='signup'?'block':'none'}">
        <div class="form-group">
          <label class="form-label">Display Name</label>
          <input class="form-input" id="auth-signup-name" type="text" placeholder="Your name" maxlength="50" autocomplete="name">
        </div>
        <div class="form-group">
          <label class="form-label">Username</label>
          <input class="form-input" id="auth-signup-username" type="text" placeholder="username (no spaces)" maxlength="30" autocomplete="username">
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-input" id="auth-signup-email" type="email" placeholder="your@email.com" autocomplete="email">
        </div>
        <div class="form-group">
          <label class="form-label">Password</label>
          <input class="form-input" id="auth-signup-pw" type="password" placeholder="At least 6 characters" autocomplete="new-password"
                 onkeydown="if(event.key==='Enter')submitSignup()">
        </div>
        <div id="auth-signup-error" style="color:var(--danger);font-size:0.82rem;margin-bottom:8px;display:none"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" onclick="Modal.close()">Cancel</button>
      <button type="button" id="auth-submit-btn" class="btn btn-create"
              onclick="${tab==='login'?'submitLogin()':'submitSignup()'}">
        ${tab==='login'?'Sign In':'Create Account'}
      </button>
    </div>
  `);
};

window.switchAuthTab = function(tab) {
  document.getElementById('auth-login-form').style.display  = tab === 'login'  ? 'block' : 'none';
  document.getElementById('auth-signup-form').style.display = tab === 'signup' ? 'block' : 'none';
  document.getElementById('auth-modal-title').textContent   = tab === 'signup' ? 'Create Account' : 'Sign In';
  document.getElementById('tab-login').className  = `btn btn-sm ${tab==='login'  ?'btn-primary':'btn-ghost'}`;
  document.getElementById('tab-signup').className = `btn btn-sm ${tab==='signup' ?'btn-primary':'btn-ghost'}`;
  const btn = document.getElementById('auth-submit-btn');
  btn.textContent = tab === 'signup' ? 'Create Account' : 'Sign In';
  btn.setAttribute('onclick', tab === 'signup' ? 'submitSignup()' : 'submitLogin()');
};

window.submitLogin = async function() {
  const email = document.getElementById('auth-login-email')?.value?.trim();
  const pw    = document.getElementById('auth-login-pw')?.value;
  const errEl = document.getElementById('auth-login-error');
  errEl.style.display = 'none';
  if (!email || !pw) { errEl.textContent = 'Enter your email and password.'; errEl.style.display = 'block'; return; }

  // Disable the submit button while the request is in flight.
  const btn = document.getElementById('auth-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }

  try {
    await signInWithEmailAndPassword(auth, email, pw);
    // onAuthStateChanged loads the profile and refreshes the page.
    Modal.close();
    Toast.success('Welcome back!');
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
    errEl.textContent = friendlyAuthError(e.code);
    errEl.style.display = 'block';
  }
};

window.submitSignup = async function() {
  const name     = document.getElementById('auth-signup-name')?.value?.trim();
  const rawUser  = document.getElementById('auth-signup-username')?.value?.trim();
  const username = rawUser?.toLowerCase().replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'');
  const email    = document.getElementById('auth-signup-email')?.value?.trim();
  const pw       = document.getElementById('auth-signup-pw')?.value;
  const errEl    = document.getElementById('auth-signup-error');
  if (!errEl) { console.error('submitSignup: auth-signup-error element not found'); return; }

  const showErr = (msg) => { errEl.textContent = msg; errEl.style.display = 'block'; };
  errEl.style.display = 'none';

  if (!name)     { showErr('Display name is required.'); return; }
  if (!username) { showErr('Username is required.'); return; }
  if (!email)    { showErr('Email is required.'); return; }
  if (!pw)       { showErr('Password is required.'); return; }

  // ── Stage A: check username availability ─────────────────────
  // Query before creating the Auth account so we don't leave an
  // orphaned Auth user if the username is already taken.
  try {
    const uSnap = await getDocs(
      query(collection(db, 'users'), where('usernameLower', '==', username.toLowerCase()), limit(1))
    );
    if (!uSnap.empty) {
      showErr(`The username "@${username}" is already taken.`);
      return;
    }
  } catch (e) {
    // Username check failing (e.g. Firestore not provisioned, no index) should
    // not block signup — log the real error and continue.
    console.warn('submitSignup: username uniqueness check failed:', e.code, e.message, e);
  }

  // ── Stage B: create Firebase Auth account ────────────────────
  // Set flag BEFORE calling createUserWithEmailAndPassword so that
  // onAuthStateChanged (which fires immediately on success) knows
  // submitSignup owns the Firestore profile write and must not race it.
  _signupInProgress = true;
  let uid;
  let authUser;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    authUser = cred.user;
    uid      = cred.user.uid;
    console.info('submitSignup: Auth account created, uid =', uid);
  } catch (e) {
    _signupInProgress = false;
    // Log the real Firebase error — never log the password.
    console.error('submitSignup Auth error:', e.code, e.message, e.name, e);
    showErr(friendlyAuthError(e.code, e));
    return; // Stop here — do NOT attempt Firestore.
  }

  // ── Stage C: set display name on Auth profile ─────────────────
  try {
    await updateProfile(authUser, { displayName: name });
  } catch (e) {
    // Non-fatal — display name update failed but account exists.
    console.warn('submitSignup: updateProfile failed (non-fatal):', e.code, e.message);
  }

  // ── Stage D: create Firestore profile ────────────────────────
  // Auth succeeded. If Firestore fails, the account still exists — we must
  // NOT re-run createUserWithEmailAndPassword (would get email-already-in-use).
  // We retry up to 3 times with a brief delay because the Firestore auth token
  // can take a moment to propagate after a brand-new account is created.
  const profileData = clean({
    uid,
    username,
    usernameLower: username.toLowerCase(),
    displayName:  name,
    bio:          '',
    createdAt:    serverTimestamp(),
  });

  let fsError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await setDoc(doc(db, 'users', uid), profileData);
      fsError = null;
      console.info(`submitSignup: Firestore profile written for uid = ${uid} (attempt ${attempt})`);
      break;
    } catch (e) {
      fsError = e;
      console.warn(`submitSignup: Firestore write attempt ${attempt} failed:`, e.code, e.message);
      if (attempt < 3) {
        // Brief pause before retry — gives the auth token time to propagate.
        await new Promise(r => setTimeout(r, 600 * attempt));
      }
    }
  }

  _signupInProgress = false;

  if (fsError) {
    // Log the actual Firestore error — this is separate from Auth.
    console.error('submitSignup Firestore error (Auth succeeded, uid =', uid, '):', fsError.code, fsError.message, fsError);
    // Auth succeeded — let the user in even if profile write ultimately failed.
    // loadMyProfile will attempt repair on the next sign-in cycle.
    const fsErrMsg = fsError.code === 'permission-denied'
      ? 'Account created! Profile setup hit a permissions issue — it will repair on next sign-in.'
      : `Account created! Profile setup failed (${fsError.code || 'unknown error'}) — sign in to continue.`;
    State.myProfile = { id: uid, uid, username, displayName: name, bio: '' };
    Modal.close();
    Toast.info(fsErrMsg);
    updateAuthNav();
    refreshPage();
    return;
  }

  // ── Stage E: success ─────────────────────────────────────────
  State.myProfile = { id: uid, uid, username, displayName: name, bio: '' };
  Modal.close();
  Toast.success(`Welcome to Shadow of Salem, ${name}!`);
  updateAuthNav();
  refreshPage();
};

window.openResetModal = function() {
  Modal.open(`
    <div class="modal-header">
      <div class="modal-title">Reset Password</div>
      <button type="button" class="modal-close" onclick="Modal.close()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
    <div class="modal-body">
      <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:var(--space-md)">
        Enter your email address and we'll send you a password reset link.
      </p>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input class="form-input" id="reset-email" type="email" placeholder="your@email.com"
               onkeydown="if(event.key==='Enter')submitReset()">
      </div>
      <div id="reset-error" style="color:var(--danger);font-size:0.82rem;display:none"></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" onclick="Modal.close()">Cancel</button>
      <button type="button" class="btn btn-create" onclick="submitReset()">Send Reset Link</button>
    </div>
  `);
};

window.submitReset = async function() {
  const email = document.getElementById('reset-email')?.value?.trim();
  const errEl = document.getElementById('reset-error');
  errEl.style.display = 'none';
  if (!email) { errEl.textContent = 'Enter your email.'; errEl.style.display = 'block'; return; }
  try {
    await sendPasswordResetEmail(auth, email);
    Modal.close();
    Toast.success('Password reset email sent!');
  } catch (e) {
    errEl.textContent = friendlyAuthError(e.code);
    errEl.style.display = 'block';
  }
};

window.handleSignOut = async function() {
  await signOut(auth);
  // onAuthStateChanged fires immediately after signOut resolves and handles
  // clearing state and refreshing the page. Toast here as confirmation.
  Toast.info('Signed out.');
};

function friendlyAuthError(code, raw) {
  const map = {
    'auth/user-not-found':           'No account found with that email.',
    'auth/wrong-password':           'Incorrect password.',
    'auth/invalid-email':            'Please enter a valid email address.',
    'auth/email-already-in-use':     'An account already exists with this email.',
    'auth/weak-password':            raw?.message?.replace('Firebase: ', '') || 'Password is too weak.',
    'auth/too-many-requests':        'Too many attempts. Try again later.',
    'auth/invalid-credential':       'Invalid email or password.',
    'auth/network-request-failed':   'Unable to connect to Firebase. Check your connection.',
    'auth/operation-not-allowed':    'Email/password signup is not enabled. Contact the site admin.',
    'auth/user-disabled':            'This account has been disabled.',
    'auth/missing-password':         'Please enter a password.',
  };
  return map[code] || `Something went wrong (${code || 'unknown'}). See console for details.`;
}

/**
 * Call at the start of any action that writes. Offline, Firestore writes stay
 * pending until reconnect, so awaiting one would leave the UI hanging.
 */
function requireOnline() {
  if (navigator.onLine) return true;
  Toast.error("You're offline. Reconnect and try again.");
  return false;
}

// ─── Router ───────────────────────────────────────────────────
// #/home  #/games  #/play/{id}  #/scores[/{id}]  #/profile/{id}

const PAGES = ['home', 'games', 'play', 'scores', 'profile'];

function pageToHash(page, { id } = {}) {
  if (page === 'play' && !id) page = 'games';
  if (page === 'profile') id ||= 'my';
  return `#/${page}${id ? '/' + encodeURIComponent(id) : ''}`;
}

function hashToRoute(hash) {
  const [page, seg] = hash.replace(/^#\//, '').split('/');
  let id;
  try { id = seg ? decodeURIComponent(seg) : undefined; } catch (_) {}
  // Links from the old site, and unknown games, land on the home page
  if (!PAGES.includes(page) || (page === 'play' && !getDef(id))) return { page: 'home', params: {} };
  return { page, params: id ? { id } : {} };
}

// The hash already on screen, so navigate() and hashchange never both render it.
let _renderedHash = null;
let _leavePage = null; // stops the running game

function navigate(page, params = {}) {
  location.hash = pageToHash(page, params);
  _renderedHash = location.hash;
  showPage(page, params);
}

function showPage(page, params) {
  State.page = page;
  State.params = params;
  document.querySelectorAll('.nav-link').forEach(el => {
    const on = el.dataset.page === page || (page === 'play' && el.dataset.page === 'games');
    el.classList.toggle('active', on);
  });
  refreshPage();
  updateHud();
  window.scrollTo(0, 0);
}

function refreshPage() {
  _leavePage?.();
  _leavePage = null;
  const el = document.getElementById('page-container');
  el.innerHTML = '';
  Pages[State.page](el, State.params);
}

window.addEventListener('hashchange', async () => {
  if (location.hash === _renderedHash) return;
  _renderedHash = location.hash;
  await authReady;
  const { page, params } = hashToRoute(location.hash);
  showPage(page, params);
});

// ─── Toast ────────────────────────────────────────────────────

const Toast = {
  show(msg, type = '') {
    const el = document.createElement('div');
    el.className   = `toast ${type ? 'toast-' + type : ''}`;
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => {
      el.style.opacity    = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(() => el.remove(), 300);
    }, 2800);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg)   { this.show(msg, 'error'); },
  info(msg)    { this.show(msg); },
};

// ─── Modal ────────────────────────────────────────────────────

const Modal = {
  _open: false,

  open(html) {
    const overlay   = document.getElementById('modal-overlay');
    const container = document.getElementById('modal-container');
    container.innerHTML = html;
    overlay.classList.remove('hidden');
    container.classList.remove('hidden');

    // Push a history entry so Android/browser Back closes the modal
    // instead of navigating away from the page.
    if (!this._open) {
      history.pushState({ modal: true }, '');
      this._open = true;
    }
  },

  close() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-container').classList.add('hidden');
    document.getElementById('modal-container').innerHTML = '';

    // If we pushed a history entry for this modal, remove it.
    if (this._open) {
      this._open = false;
      // Only go back if the current state is our modal sentinel —
      // this avoids double-popping when the browser already fired popstate.
      if (history.state && history.state.modal) {
        history.back();
      }
    }
  },
};

// Close modal on browser/Android Back
window.addEventListener('popstate', (e) => {
  if (Modal._open) {
    // The browser already popped the modal history entry.
    // Just close the UI without calling history.back() again.
    Modal._open = false;
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-container').classList.add('hidden');
    document.getElementById('modal-container').innerHTML = '';
  }
});

// ─── Mobile nav ───────────────────────────────────────────────

window.toggleMobileNav = function() {
  const drawer  = document.getElementById('mobile-nav-drawer');
  const overlay = document.getElementById('mobile-nav-overlay');
  drawer.classList.toggle('open');
  overlay.classList.toggle('hidden');
};

window.closeMobileNav = function() {
  document.getElementById('mobile-nav-drawer').classList.remove('open');
  document.getElementById('mobile-nav-overlay').classList.add('hidden');
};

// ─── Helpers ──────────────────────────────────────────────────

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function avatarUrl(name) {
  const colors = ['1a1a2e,00c8ff', '0d0d1a,a855f7', '000a15,39ff14', '100010,f0b429'];
  const idx    = (name || '').charCodeAt(0) % colors.length;
  const [bg, fg] = colors[idx].split(',');
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name||'U')}&background=${bg}&color=${fg}&bold=true`;
}

// ─── Cartridges ───────────────────────────────────────────────

function cartridge(id) {
  const def = getDef(id), best = bestOf(id);
  return `
    <div class="cartridge cartridge--${def.era}" data-cid="${esc(id)}" role="link" tabindex="0"
         aria-label="Play ${esc(def.title)}" onclick="insertCartridge('${esc(id)}',this)">
      <canvas class="cover" data-cover="${esc(id)}" width="256" height="192"></canvas>
      <div class="cart-body">
        <div class="cart-title">${esc(def.title)}</div>
        <div class="cart-desc">${esc(def.blurb)}</div>
        <div class="cart-foot">
          <span>${ERAS[def.era]}</span>
          <span>${best ? 'HI ' + pad6(best) : ''}</span>
        </div>
      </div>
    </div>`;
}

function paintCovers(root = document) {
  root.querySelectorAll('canvas[data-cover]').forEach(c => {
    const def = getDef(c.dataset.cover);
    if (!def) return;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    drawCover(x, def);
  });
}
// Covers use the pixel font, so repaint once it has arrived.
document.fonts?.load('8px "Press Start 2P"').then(() => paintCovers()).catch(() => {});

const shelf = ids => ids.map(cartridge).join('');

/** Slide the cartridge into the slot, then open the game. */
window.insertCartridge = function(id, el) {
  if (el.classList.contains('inserting')) return;
  sfx('select');
  el.classList.add('inserting');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => navigate('play', { id }), still ? 0 : 260);
};

// ─── Pages ────────────────────────────────────────────────────

const Pages = {

  home(el) {
    el.innerHTML = `
      <section class="tv-deck" aria-label="Game console">
        <div class="crt">
          <button class="crt-screen" id="tv-screen" aria-label="Start this game"><canvas id="tv-canvas" width="256" height="192"></canvas></button>
          <div class="crt-panel">
            <span class="crt-brand">Ω OMEGA CONSOLE</span>
            <span class="crt-now" id="tv-now"></span>
            <button class="crt-knob" onclick="stepTv(-1)" aria-label="Previous game">◀</button>
            <button class="crt-knob" onclick="stepTv(1)" aria-label="Next game">▶</button>
          </div>
        </div>
        <div class="game-select">
          <h2 class="pixel-title">SELECT GAME</h2>
          <div id="tv-list" class="select-list"></div>
          <button class="btn btn-create" id="tv-start">START</button>
        </div>
      </section>
      <div id="shelves"></div>`;
    for (const id of ['tv-screen', 'tv-start'])
      document.getElementById(id).addEventListener('click', () => { sfx('select'); navigate('play', { id: tvGame }); });
    fillHome();

    // The TV shows the chosen game's moving title picture
    const canvas = document.getElementById('tv-canvas'), ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const loop = now => {
      const def = getDef(tvGame);
      drawCover(ctx, def, still ? 0 : now / 1000);
      ctx.fillStyle = '#39ff14'; ctx.textAlign = 'center'; ctx.font = '8px "Press Start 2P", monospace';
      if (still || !document.body.classList.contains('fx-flicker') || Math.floor(now / 600) % 2) ctx.fillText('PRESS START', 128, 176);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    _leavePage = () => cancelAnimationFrame(raf);
  },

  games(el) {
    el.innerHTML = `
      <div class="hero-banner">
        <h1 class="page-title glow-blue">GAMES</h1>
        <p class="page-subtitle">Pick a cartridge and play</p>
      </div>
      <input class="form-input game-search" id="game-search" type="search" placeholder="Search games" aria-label="Search games">
      <div class="filter-tabs" id="game-filters">
        ${[['all', 'ALL'], ...Object.entries(ERAS)].map(([k, l]) => `<button class="filter-tab ${k === gameFilter ? 'active' : ''}" data-filter="${k}">${l}</button>`).join('')}
      </div>
      <div class="cart-grid" id="game-grid"></div>`;
    document.getElementById('game-search').addEventListener('input', fillGames);
    document.getElementById('game-filters').addEventListener('click', e => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      gameFilter = b.dataset.filter;
      document.querySelectorAll('#game-filters .filter-tab').forEach(x => x.classList.toggle('active', x === b));
      fillGames();
    });
    fillGames();
  },

  play(el, { id }) {
    const def = getDef(id);
    el.innerHTML = `
      <div class="arcade-layout">
        <div>
          <h1 class="play-title">${esc(def.title.toUpperCase())}</h1>
          <div class="play-tv" id="play-tv">
            <div class="crt">
              <div class="crt-screen"><canvas id="game-canvas" aria-label="${esc(def.title)} game screen"></canvas></div>
              <div class="crt-panel">
                <span class="crt-brand">Ω OMEGA CONSOLE</span>
                <span class="crt-speaker" aria-hidden="true"></span>
                <button class="crt-knob tv-exit" id="tv-exit">EXIT</button>
                <span class="crt-dials" aria-hidden="true"><i></i><i></i></span>
              </div>
            </div>
          </div>
          <div class="play-deck">
            <button class="btn btn-create" id="game-start">START</button>
            <p>${esc(def.help)} B or Esc pauses.</p>
          </div>
        </div>
        <aside>
          <div class="scoreboard">
            <h2 class="pixel-title">HIGH SCORES</h2>
            <div id="score-board"><p class="text-muted">Loading…</p></div>
            <p class="score-note" id="score-note">${State.currentUser ? '' : 'Sign in to get on the board.'}</p>
          </div>
          <div class="game-info">
            <p>${esc(def.blurb)}</p>
            <div class="game-actions">
              <button class="btn btn-ghost btn-sm" onclick="shareGame('${esc(id)}')">SHARE</button>
            </div>
          </div>
        </aside>
      </div>`;
    // Playing fills the screen with the TV and the controller (body.tv-on).
    // Real full screen is added where the browser has it; iPhones do not.
    const start = document.getElementById('game-start');
    const isOn = () => document.body.classList.contains('tv-on');
    const openTv = () => {
      if (isOn()) return;
      document.body.classList.add('tv-on');
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
        .then(() => { if (!isOn()) document.exitFullscreen(); }).catch(() => {});
    };
    const closeTv = () => {
      if (!isOn()) return;
      document.body.classList.remove('tv-on');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      start.textContent = game.screen === 'pause' ? 'CONTINUE' : 'START';
      start.focus({ preventScroll: true });
    };
    const game = mountGame(document.getElementById('game-canvas'), def, {
      best: bestOf(id), onGameOver: score => saveScore(id, score), onStart: openTv, onQuit: closeTv,
    });
    const exit = () => { game.leave(); closeTv(); };
    // Esc or the phone's back button ends full screen without telling the game
    const onFull = () => { if (!document.fullscreenElement && isOn()) exit(); };
    document.addEventListener('fullscreenchange', onFull);
    document.getElementById('tv-exit').addEventListener('click', exit);
    start.addEventListener('click', () => game.start());
    start.focus({ preventScroll: true }); // Enter starts straight away
    _leavePage = () => {
      document.removeEventListener('fullscreenchange', onFull);
      game.stop();
      closeTv();
    };
    showBoard(id);
    try { localStorage.setItem('sos-last', id); } catch (_) {}
  },

  scores(el, { id }) {
    const def = getDef(id) || GAMES[0];
    el.innerHTML = `
      <div class="hero-banner">
        <h1 class="page-title glow-purple">HIGH SCORES</h1>
        <p class="page-subtitle">Top ten for every game</p>
      </div>
      <div class="scores-layout">
        <div class="select-list" id="score-games">
          ${GAMES.map(d => `<button class="select-row ${d.id === def.id ? 'active' : ''}" data-id="${esc(d.id)}"><span>${esc(d.title)}</span><b>${bestOf(d.id) ? pad6(bestOf(d.id)) : ''}</b></button>`).join('')}
        </div>
        <div class="scoreboard">
          <h2 class="pixel-title" id="score-title"></h2>
          <div id="score-board"></div>
          <button class="btn btn-create" id="score-play">PLAY</button>
        </div>
      </div>`;
    let current;
    const choose = d => {
      current = d.id;
      document.getElementById('score-title').textContent = d.title.toUpperCase();
      document.getElementById('score-board').innerHTML = '<p class="text-muted">Loading…</p>';
      el.querySelectorAll('.select-row').forEach(b => b.classList.toggle('active', b.dataset.id === d.id));
      showBoard(d.id);
    };
    document.getElementById('score-games').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) choose(getDef(b.dataset.id)); });
    document.getElementById('score-play').addEventListener('click', () => navigate('play', { id: current }));
    choose(def);
  },

  async profile(el, { id = 'my' }) {
    const uid = id === 'my' ? State.currentUser?.uid : id;
    if (!uid) {
      el.innerHTML = `
        <div class="empty-state"><h3>SIGN IN TO GET YOUR PLAYER CARD</h3>
          <button class="btn btn-create" onclick="openAuthModal('login')">SIGN IN</button>
          <button class="btn btn-ghost" onclick="openAuthModal('signup')">CREATE ACCOUNT</button></div>`;
      return;
    }
    const own = uid === State.currentUser?.uid;
    let profile = own ? State.myProfile : null;
    if (!profile) {
      el.innerHTML = '<div class="empty-state"><h3>LOADING…</h3></div>';
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) profile = snap.data();
      } catch (e) { console.error(e); }
      // The visitor may have moved on while this loaded
      if (State.page !== 'profile' || (State.params.id || 'my') !== id) return;
    }
    if (!profile && own) profile = { displayName: State.currentUser.displayName || 'Player' };
    if (!profile) { el.innerHTML = '<div class="empty-state"><h3>PLAYER NOT FOUND</h3></div>'; return; }
    renderProfile(el, profile, own);
  },
};

// ─── Home and Games contents ──────────────────────────────────

let tvGame = GAMES[0].id;
try { tvGame = getDef(localStorage.getItem('sos-last'))?.id || tvGame; } catch (_) {}

function fillHome() {
  const list = document.getElementById('tv-list');
  if (!list) return;
  list.innerHTML = GAMES.map(({ id, title }) => `<button class="select-row ${id === tvGame ? 'active' : ''}" data-cid="tv-${esc(id)}" onclick="setTv('${esc(id)}')"><span>${esc(title)}</span><b>${bestOf(id) ? pad6(bestOf(id)) : ''}</b></button>`).join('');
  document.getElementById('tv-now').textContent = getDef(tvGame)?.title || '';
  const row = (title, html) => `<h2 class="pixel-title shelf-title">${title}</h2><div class="cart-grid">${html}</div>`;
  const shelves = document.getElementById('shelves');
  shelves.innerHTML =
    row('NINTENDO STYLE', shelf(GAMES.filter(g => g.era === 'nintendo').map(g => g.id))) +
    row('ATARI STYLE', shelf(GAMES.filter(g => g.era === 'atari').map(g => g.id)));
  paintCovers(shelves);
}

window.setTv = function(id) {
  tvGame = id;
  sfx('brick');
  document.querySelectorAll('#tv-list .select-row').forEach(b => b.classList.toggle('active', b.dataset.cid === 'tv-' + id));
  document.getElementById('tv-now').textContent = getDef(id)?.title || '';
};
window.stepTv = function(d) {
  setTv(GAMES[(GAMES.findIndex(g => g.id === tvGame) + d + GAMES.length) % GAMES.length].id);
};

let gameFilter = 'all';

function fillGames() {
  const grid = document.getElementById('game-grid');
  if (!grid) return;
  const q = document.getElementById('game-search').value.trim().toLowerCase();
  const found = GAMES.filter(d => (gameFilter === 'all' || d.era === gameFilter)
    && (!q || `${d.title} ${d.blurb}`.toLowerCase().includes(q)));
  grid.innerHTML = found.length ? shelf(found.map(d => d.id))
    : '<div class="empty-state"><h3>No games found</h3></div>';
  paintCovers(grid);
}

// ─── Player Card ──────────────────────────────────────────────

function renderProfile(el, p, own) {
  const s = playerStats(p.arcade);
  const name = p.displayName || p.username || 'Player';
  // Only accept plain https images for the picture and cover
  const safeUrl = u => /^https:\/\/[^\s"'()\\]+$/.test(u || '') ? u : '';
  el.innerHTML = `
    <div class="profile-cover" ${safeUrl(p.coverUrl) ? `style="background-image:url('${esc(p.coverUrl)}')"` : ''}></div>
    <div class="profile-top">
      <img class="avatar avatar-xl" src="${esc(safeUrl(p.profilePicUrl) || avatarUrl(name))}" alt="">
      <div class="profile-id">
        <h1 class="profile-name">${esc(name)}</h1>
        ${p.username ? `<div class="profile-username">@${esc(p.username)}</div>` : ''}
        ${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
      </div>
      ${own ? `<div class="game-actions">
        <button class="btn btn-ghost btn-sm" onclick="openEditProfileModal()">EDIT</button>
        <button class="btn btn-ghost btn-sm" onclick="handleSignOut()">SIGN OUT</button></div>` : ''}
    </div>
    <div class="player-card">
      <div class="player-card-level"><small>LEVEL</small>${s.level}</div>
      <div class="player-card-xp">
        <div class="xp-bar" role="img" aria-label="${s.xp} XP, next level at ${s.nextAt} XP"><span style="width:${s.percent}%"></span></div>
        <small>${s.xp} / ${s.nextAt} XP</small>
      </div>
      <div class="badge-row">
        ${s.badges.map(b => `<span class="trophy ${b.won ? 'won' : ''}">${b.won ? '★' : '☆'} ${esc(b.name)}<small>${esc(b.how)}</small></span>`).join('')}
      </div>
    </div>
    <h2 class="pixel-title shelf-title">BEST SCORES</h2>
    ${s.played.length ? `<div class="best-grid">${s.played.map(g => `<button class="select-row" onclick="navigate('scores',{id:'${g.id}'})"><span>${esc(g.title)}</span><b>${pad6(p.arcade[g.id])}</b></button>`).join('')}</div>`
      : '<p class="text-muted">No scores yet.</p>'}`;
}

// ─── Profile edit modal ───────────────────────────────────────

window.openEditProfileModal = function() {
  const p         = State.myProfile || {};
  const avatarSrc = p.profilePicUrl || avatarUrl(p.displayName || p.username || '');
  const coverBg   = p.coverUrl
    ? `url('${esc(p.coverUrl)}') center/cover`
    : 'var(--omega-surface)';

  Modal.open(`
    <div class="modal-header">
      <div class="modal-title">Edit Profile</div>
      <button type="button" class="modal-close" onclick="Modal.close()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Display Name</label>
        <input class="form-input" id="ep-name" value="${esc(p.displayName||'')}" maxlength="50">
      </div>
      <div class="form-group">
        <label class="form-label">Username</label>
        <input class="form-input" id="ep-username" value="${esc(p.username||'')}" maxlength="30">
      </div>
      <div class="form-group">
        <label class="form-label">Bio</label>
        <textarea class="form-input" id="ep-bio" maxlength="200" placeholder="What do you like to play?">${esc(p.bio||'')}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label">Profile Picture</label>
        <div style="display:flex;align-items:center;gap:12px">
          <img id="ep-pic-preview" src="${esc(avatarSrc)}" class="avatar avatar-lg" style="width:56px;height:56px;object-fit:cover" alt="Profile picture">
          <div>
            <input type="file" id="ep-pic-input" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none"
                   onchange="previewProfileFile(this.files[0],'pic')">
            <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('ep-pic-input').click()">Change Photo</button>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:3px">JPG, PNG, WEBP — max 20 MB</div>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Cover Image</label>
        <div id="ep-cover-preview" style="width:100%;height:80px;border-radius:var(--r-md);border:1px solid var(--omega-border);background:${coverBg};margin-bottom:6px"></div>
        <input type="file" id="ep-cover-input" accept="image/jpeg,image/png,image/webp" style="display:none"
               onchange="previewProfileFile(this.files[0],'cover')">
        <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('ep-cover-input').click()">Change Cover</button>
        <span style="font-size:0.72rem;color:var(--text-muted);margin-left:8px">JPG, PNG, WEBP — max 20 MB</span>
      </div>

      <div id="ep-upload-progress-wrap" style="display:none;margin-top:8px">
        <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:4px" id="ep-progress-msg"></div>
        <div style="background:var(--omega-border);border-radius:4px;overflow:hidden;height:6px">
          <div id="ep-progress-bar" style="height:100%;background:var(--electric);width:0%;transition:width 0.2s ease"></div>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" onclick="Modal.close()">Cancel</button>
      <button type="button" class="btn btn-primary" id="ep-save-btn" onclick="saveProfile()">Save</button>
    </div>
  `);
};

// Preview a new profile picture or cover before upload
window.previewProfileFile = function(file, kind) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  if (kind === 'pic') {
    const img = document.getElementById('ep-pic-preview');
    if (img) { img.src = url; img._newFile = file; }
  } else if (kind === 'cover') {
    const div = document.getElementById('ep-cover-preview');
    if (div) {
      div.style.background = `url('${url}') center/cover`;
      div._newFile = file;
    }
  }
};

window.saveProfile = async function() {
  if (!requireOnline()) return;
  const name        = document.getElementById('ep-name')?.value?.trim();
  const rawUsername = document.getElementById('ep-username')?.value?.trim();
  const username    = rawUsername
    ? rawUsername.toLowerCase().replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'')
    : (State.myProfile?.username || '');
  const bio = document.getElementById('ep-bio')?.value?.trim() || '';
  if (!name) { Toast.error('Display name is required.'); return; }

  const uid = State.currentUser?.uid;
  if (!uid) return;

  // ── Check for new profile pic / cover uploads ────────────────
  const picImg   = document.getElementById('ep-pic-preview');
  const coverDiv = document.getElementById('ep-cover-preview');
  const newPicFile   = picImg?._newFile   || null;
  const newCoverFile = coverDiv?._newFile || null;

  // Show progress if we need to upload
  const progressWrap = document.getElementById('ep-upload-progress-wrap');
  const progressMsg  = document.getElementById('ep-progress-msg');
  const progressBar  = document.getElementById('ep-progress-bar');
  const saveBtn      = document.getElementById('ep-save-btn');

  const setProgress = (msg, pct) => {
    if (!progressWrap) return;
    progressWrap.style.display = pct > 0 ? '' : 'none';
    if (progressMsg) progressMsg.textContent = msg;
    if (progressBar) { progressBar.style.width = pct + '%'; progressBar.parentElement.style.display = ''; }
  };

  if (saveBtn) saveBtn.disabled = true;

  let profilePicUrl = State.myProfile?.profilePicUrl || null;
  let coverUrl      = State.myProfile?.coverUrl      || null;

  try {
    // Upload new profile picture
    if (newPicFile) {
      const validErr = validateMediaFile(newPicFile, 'profile');
      if (validErr) { Toast.error(validErr); if (saveBtn) saveBtn.disabled = false; return; }
      setProgress('Uploading profile picture…', 10);
      // Delete old pic from R2 if it was a custom upload
      if (State.myProfile?.profilePicKey) {
        try { await deleteMedia(State.myProfile.profilePicKey, auth); } catch (_) {}
      }
      const r2 = await uploadMedia({
        file: newPicFile, mediaKind: 'profile', auth,
        onProgress: ({ stage, percent }) => setProgress(stage, 10 + Math.round(percent * 0.45)),
      });
      profilePicUrl = r2.mediaUrl;
      // Store key for future deletion
      State._newProfilePicKey = r2.mediaKey;
    }

    // Upload new cover image
    if (newCoverFile) {
      const validErr = validateMediaFile(newCoverFile, 'cover');
      if (validErr) { Toast.error(validErr); if (saveBtn) saveBtn.disabled = false; return; }
      setProgress('Uploading cover image…', newPicFile ? 55 : 10);
      // Delete old cover from R2
      if (State.myProfile?.coverKey) {
        try { await deleteMedia(State.myProfile.coverKey, auth); } catch (_) {}
      }
      const r2 = await uploadMedia({
        file: newCoverFile, mediaKind: 'cover', auth,
        onProgress: ({ stage, percent }) => {
          const base = newPicFile ? 55 : 10;
          setProgress(stage, base + Math.round(percent * 0.45));
        },
      });
      coverUrl = r2.mediaUrl;
      State._newCoverKey = r2.mediaKey;
    }

    setProgress('Saving…', 98);

    const updates = clean({
      uid,
      displayName:    name,
      username:       username || undefined,
      usernameLower:  username ? username.toLowerCase() : undefined,
      bio,
      profilePicUrl:  profilePicUrl  || undefined,
      profilePicKey:  State._newProfilePicKey || State.myProfile?.profilePicKey || undefined,
      coverUrl:       coverUrl       || undefined,
      coverKey:       State._newCoverKey      || State.myProfile?.coverKey      || undefined,
    });

    // Use setDoc with merge so this works even if the Firestore doc doesn't exist yet
    await setDoc(doc(db, 'users', uid), updates, { merge: true });
    await updateProfile(auth.currentUser, { displayName: name });

    State.myProfile = {
      ...State.myProfile,
      ...updates,
      displayName: name,
      username: username || State.myProfile?.username,
      usernameLower: username ? username.toLowerCase() : State.myProfile?.usernameLower,
      bio,
      profilePicUrl,
      coverUrl,
    };
    delete State._newProfilePicKey;
    delete State._newCoverKey;

    updateAuthNav();
    Modal.close();
    Toast.success('Profile updated!');
    navigate('profile');

  } catch (e) {
    Toast.error('Could not save profile. Please try again.');
    console.error(e);
    setProgress('', 0);
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
};

// ─── Keyboard ─────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  if (e.code === 'Escape' && Modal._open) { e.preventDefault(); Modal.close(); return; }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); navigate('games'); document.getElementById('game-search').focus(); }
});

// ─── Start ────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  // If Firebase cannot be reached, carry on as a guest: the built-in games
  // do not need it.
  const timeout = setTimeout(() => {
    if (_bootState !== 'booting') return;
    _bootState = 'guest';
    _authResolved = true;
    _authReadyResolve();
  }, 8000);
  await authReady;
  clearTimeout(timeout);
  const { page, params } = hashToRoute(location.hash);
  navigate(page, params);
  pressStart(() => Startup.dismiss());
});

// Used by onclick handlers
window.navigate = navigate;
window.Modal    = Modal;
