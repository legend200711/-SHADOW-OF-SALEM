# SHADOW OF SALEM

A **retro gaming website**. Original games in the style of the Atari and Nintendo era, played in the browser on the Omega Console. Every game is written for this site: no emulators, no ROMs, no links to other platforms. Not connected to Atari or Nintendo.

## Games

| Atari style | Nintendo style |
|---|---|
| Witch Hunt 1692, Raven Raid, Bell & Candle, Glass Breaker, Broom Duel (1 or 2 players) | Shadow & Chris Race to the Castle, Salem Run, Crypt of Ash, Rune Fall |

### Adding a game

1. Write `games/<name>.js`. It exports `{ id, title, era, blurb, help, art, create }`; copy a short one such as `glass-breaker.js` as a start. `kit.js` has the drawing, collision and maze helpers, and runs the title, pause and game-over screens.
2. Import it in `games/index.js` and add it to `GAMES`.
3. Add the file to `APP_SHELL` in `sw.js`.

The shelves, high scores, badges and Player Cards pick it up by themselves. A game's `id` is also its high-score key, so never rename one.

## Pages

| Route | Page |
|---|---|
| `#/home` | The console: pick a game on the TV or from the shelf |
| `#/games` | All games, with search and filters |
| `#/play/:id` | Play, with the game's high scores |
| `#/scores/:id` | High scores for every game |
| `#/profile/:id` | Player Card: level, XP, badges, best scores |

Anything else opens Home.

## Controls

| | Move | Select / action | Back / pause |
|---|---|---|---|
| Keyboard | Arrow keys or WASD | Enter, Space | Esc |
| Gamepad | D-pad / left stick | A or Start | B |
| Phone | On-screen D-pad | A | B |

In two-player Broom Duel, player one uses W/S and player two the arrow keys, or one gamepad each. Starting a game fills the screen with a CRT TV and a controller (arrows, B, A); on wide screens the controller splits to either side. EXIT returns to the page with the game paused. **Options** (top bar) switches scanlines, flicker, sounds and the controller on or off.

## Scores

A signed-in player's best scores are saved on their own profile, `users/{uid}.arcade.{gameId}`; guests keep theirs on the device. Levels and badges are worked out from those scores. Scores are sent by the browser, so a determined player could fake one.

## Files

```
index.html      Page shell, startup screen, navigation
style.css       All styling
app.js          Pages, routing, accounts, scores
console.js      Options, sounds, keyboard / gamepad / touch input
games/          kit.js (shared engine), sprites.js, platformer.js, index.js (the list), one file per game
firebase.js     Firebase start-up
storage.js      Profile picture and cover uploads (Cloudflare R2)
r2-worker/      Cloudflare Worker that authorises those uploads
sw.js, pwa.js, manifest.json   Installing and playing offline
firestore.rules Firestore security rules
```

There is no build step. The built-in games also work offline after the first visit. App files are network-first, so a deploy needs no version bump. When upgrading Firebase, change the version in `sw.js`, `firebase.js` and `app.js`.

Firestore still holds the previous site's `creations`, `collections` and `likes`. The site no longer reads them.

## Deploying the R2 Worker

```bash
cd r2-worker
npm install -g wrangler          # if not already installed

# Set secrets (one-time, stored in Cloudflare)
npx wrangler secret put FIREBASE_PROJECT_ID    # e.g. legend-4af26
npx wrangler secret put R2_ACCOUNT_ID          # Cloudflare account ID
npx wrangler secret put R2_ACCESS_KEY_ID       # R2 API token key ID
npx wrangler secret put R2_SECRET_ACCESS_KEY   # R2 API token secret
npx wrangler secret put ALLOWED_ORIGIN         # e.g. https://shadowofsalem.pages.dev
npx wrangler secret put MEDIA_BUCKET_NAME      # e.g. shadow-of-salem-media

npx wrangler deploy
```

After deploy, copy the Worker URL and set it in [`storage.js`](storage.js):

```js
export const WORKER_URL        = 'https://shadow-of-salem-r2.<account>.workers.dev';
export const MEDIA_PUBLIC_BASE = 'https://pub-<hash>.r2.dev'; // or custom domain
```

### R2 Bucket Setup

1. Go to **Cloudflare Dashboard → R2 → Create bucket** — name it `shadow-of-salem-media`
2. Enable **Public Access** on the bucket (or add a custom domain)
3. Copy the public bucket URL → paste into `MEDIA_PUBLIC_BASE` in `storage.js`
4. Create an **R2 API token** with Object Read & Write on this bucket
5. Use those credentials as `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` secrets

### CORS on the R2 Bucket

Presigned PUT URLs bypass bucket-level CORS, so no additional CORS configuration on the bucket is required. Worker-level CORS is handled in `r2-worker/src/index.js` and restricted to `ALLOWED_ORIGIN`.
