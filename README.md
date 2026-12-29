# SHADOW OF SALEM
## WATCH · PLAY · STREAM

A **retro game console for game streaming**. Watch live channels and replays on a CRT television, play the arcade, and publish replays, soundtracks and art. Powered by Firebase Authentication, Cloud Firestore and Cloudflare R2 media storage.

---

## The Omega Console

| Part | What it does |
|---|---|
| **Live TV** | Home page. Channels and replays play on a CRT; on-air channels come first |
| **Library** | Every cartridge, filtered by type, game or genre |
| **Arcade** | *Witch Hunt 1692*, with a shared high-score board |
| **Sound Test / Replays / Gallery** | Audio, video and art shelves |
| **Memory Cards** | Playlists (stored as `collections`) |
| **Insert Cartridge** | Go live with a link, or upload |
| **Player Card** | Profile with level, XP and badges |

### Live streams

Streamers broadcast on Twitch, YouTube or Kick and paste the link. `streams.js` checks it and stores only `{ platform, kind, id }` in the creation's `embed` field; the player address is always rebuilt from that. No streaming server is needed.

- **ON AIR is set by the streamer** ("End broadcast" / "Go on air" on the stream's page) and lapses after 12 hours.
- Streaming sites are contacted only after the visitor starts a channel or opens a stream's page.
- YouTube `@name` links cannot be embedded. Use the link of the live video or a `/channel/UC…` link.
- Twitch only plays on `https://` sites (or `localhost`).

### Scores, XP and levels

The best arcade score is saved on the player's own profile (`users/{uid}.arcade.witchHunt`), or on the device for guests. Scores are sent by the browser, so a determined player could fake one. XP, levels and badges are calculated from published cartridges, likes, plays and that score; nothing extra is stored. The existing Firestore rules cover all of this.

### Controls

| | Move | Select | Back |
|---|---|---|---|
| Keyboard | Arrow keys | Enter | Esc |
| Gamepad | D-pad / left stick | A or Start | B |
| Phone | On-screen D-pad | A | B |

**Options** (top bar) switches scanlines, flicker, sounds and the on-screen pad on or off. Flicker starts off for visitors who ask their device for reduced motion.

---

## Architecture

```
shadow-of-salem/
├── index.html      — App shell, startup screen, navigation, persistent player
├── style.css       — Full design system (dark, electric blue, cosmic)
├── retro.css       — Console skin (CRT, cartridges, HUD, handheld pad)
├── console.js      — Options, sounds, PRESS START, keyboard / gamepad / touch input
├── streams.js      — Twitch, YouTube and Kick links → embeds
├── arcade.js       — Witch Hunt 1692
├── app.js          — All pages, state, player, routing, auth, Firestore
├── firebase.js     — Firebase initialisation (single point, no duplicates)
├── storage.js      — Cloudflare R2 storage adapter (upload, delete, getMediaUrl)
├── r2-worker/      — Cloudflare Worker: secure upload auth + R2 delete endpoint
│   ├── wrangler.jsonc
│   └── src/index.js
├── manifest.json   — PWA manifest (name, icons, shortcuts, screenshots)
├── sw.js           — Service worker: offline app shell and image cache
├── pwa.js          — Service worker registration, install button, offline banner
├── icons/          — App icons (source: icon.svg) and install screenshots
└── firestore.rules — Firestore security rules
```

**Single-page application.** All persistent data lives in Cloud Firestore. Media files (audio, video, images) are stored permanently in Cloudflare R2.

---

## Storage Architecture

```
FIREBASE AUTHENTICATION
        ↓
USER IDENTITY

CLOUD FIRESTORE
        ↓
STRUCTURED DATA / METADATA
(creatorId, title, mediaUrl, mediaKey, mimeType, fileSize, …)

CLOUDFLARE R2
        ↓
PERMANENT MEDIA STORAGE
(audio, video, images, profile pictures, cover images)

WEBRTC + SFU  (separate — not handled by R2)
        ↓
LIVE AUDIO/VIDEO
```

### R2 Object Layout

```
users/{uid}/profile/        ← profile pictures
users/{uid}/covers/         ← cover images
users/{uid}/creations/audio/  ← music / audio
users/{uid}/creations/video/  ← video
users/{uid}/creations/artwork/ ← art / images
```

---

## Upload Flow

```
USER SELECTS MEDIA
        ↓
LOCAL PREVIEW (blob: URL — instant, client-side)
        ↓
VALIDATE FILE (type + size)
        ↓
REQUEST SECURE UPLOAD AUTHORIZATION
  → Worker verifies Firebase ID token
  ← Worker returns presigned PUT URL (valid 5 min)
        ↓
UPLOAD FILE DIRECTLY TO R2  (via presigned URL, no proxy)
  (progress: Preparing… → Uploading 10%…90% → Processing…)
        ↓
R2 PERMANENT DELIVERY URL resolved
        ↓
SAVE METADATA TO FIRESTORE
  (mediaUrl, mediaKey, mimeType, fileSize, creatorId, …)
        ↓
NAVIGATE TO VIEWER
```

### Security

- The **R2 Secret Access Key never reaches the browser**
- The **Worker verifies the Firebase ID token** before issuing any presigned URL
- The **Worker verifies ownership** before deleting any R2 object
- `ALLOWED_ORIGIN` restricts CORS to the production domain only
- Presigned PUT URLs expire after 5 minutes

---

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

---

## Authentication

- Firebase Email/Password Authentication
- Persistent sessions — users stay signed in across browser restarts
- Instant state update after login/logout — **no manual refresh required**
- Single authoritative `onAuthStateChanged` listener
- Signup creates a Firestore profile in `users/{uid}`
- Branded startup screen shown during Firebase Auth initialisation

---

## Navigation

| Route | Description |
|---|---|
| `#/stream` | Live TV and the cartridge shelf |
| `#/explore` | Library — browse by type, game or genre |
| `#/arcade` | Arcade |
| `#/music` | Sound Test — music and audio |
| `#/video` | Replays |
| `#/art` | Art & image gallery |
| `#/collections` | Memory Cards |
| `#/create` | Insert Cartridge — go live or upload |
| `#/search` | Content-first search |
| `#/profile/my` | Your own profile |
| `#/profile/:id` | Any creator's profile |
| `#/viewer/:id` | Full creation viewer |

---

## Progressive Web App

- **Installable** on Android, iOS, Windows, macOS and ChromeOS. The "Install App" button in the navigation appears when the browser supports it; on iOS it shows the Add to Home Screen steps.
- **Works offline** after the first visit. The app opens and shows previously loaded creations, collections and your profile (Firestore persistent cache), plus the 60 most recently seen images. Audio and video still need a connection.
- **Publishing, liking, commenting and editing** need a connection; offline they show a message instead of hanging.
- **Deploying needs no version bump.** App files are network-first, so users get a new deploy on the next launch.

When adding a new app file, add it to `APP_SHELL` in `sw.js`. When upgrading Firebase, change the version in `sw.js`, `firebase.js` and `app.js`. Service workers require HTTPS (or `localhost`).

---

## Omega Player

Persistent audio player at the bottom of the screen. Supports:
- Play / Pause / Previous / Next
- Seekable progress bar
- Volume control
- Mini-player with artwork, title, creator
- Queue (all audio in current session)
- Lock screen, notification and headset controls (Media Session)
- Keyboard shortcuts: `Space` or `K` to play/pause, `Alt+←/→` for prev/next
- Streams audio from R2 permanent URLs — works cross-device after upload

---

## Creator Space

Upload images, audio, video, and art. Text-only posts also supported.
- File preview before publishing (local blob URL — instant)
- Upload progress bar: Preparing → Uploading N% → Processing → Published
- Publish button disabled during upload; never publishes a broken creation
- Title, description, category, tags, creator note
- Published creations persist in Firestore + R2 and appear across all sessions and devices
- Like, comment, and share creations
- Edit and delete own creations
- Deleting a creation also removes its R2 media (via Worker ownership check)

---

## Profile

- Profile picture upload → stored in R2 (`users/{uid}/profile/`)
- Cover image upload → stored in R2 (`users/{uid}/covers/`)
- Permanent URLs saved to `users/{uid}` in Firestore
- Displayed on the profile page and shared across devices

---

## Supported Media

| Type | Formats |
|---|---|
| Images | JPG/JPEG, PNG, WEBP, GIF |
| Audio | MP3, WAV, M4A/AAC, OGG |
| Video | MP4, WEBM |

---

## Design System

| Token | Value |
|---|---|
| Background | `#000008` (deep space black) |
| Electric Blue | `#00c8ff` |
| Neon Green | `#39ff14` |
| Cosmic Purple | `#a855f7` |
| Brand Font | Orbitron |
| Pixel Font | Press Start 2P |
| UI Font | Inter |

---

## Firebase

- **Authentication:** Email/Password (enabled)
- **Firestore:** `creations`, `collections`, `likes`, `users` collections
- **Storage:** Disabled — media lives in Cloudflare R2, not Firebase Storage
- **Analytics:** Optional (gracefully disabled if blocked)

---

> **Shadow of Salem is NOT a social network.**
> It is a place where digital creations live.
