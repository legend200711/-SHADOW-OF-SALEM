# SHADOW OF SALEM

A **retro gaming website**. Original games in the style of Atari, Nintendo, Super Nintendo, Nintendo 64, Sega, Sega Saturn, Game Boy and Game Boy Color games, played in the browser on the Omega Console. Every game is written for this site: no emulators, no ROMs, no links to other platforms. Not connected to Atari, Nintendo or Sega.

## Games

Six for each console:

| Console | Games |
|---|---|
| SALEM (Nintendo style) | Shadow & Chris Race to the Castle, Salem Run, Crypt of Ash, Rune Fall, Haunted Ladders, Broom Rally |
| POCKET SALEM (Game Boy style) | Moon Leap, Midnight Crossing, Crate Keeper, Pumpkin Catch, Salem Serpent, Bat Cave |
| SALEM COLOR (Game Boy Color style) | Lantern Quest, Spirit Tamer, Witch's Garden, Moon Fishing, Grave Golf, Cauldron Pinball |
| SUPER SALEM (Super Nintendo style) | Salem Kart, Sky Castles, Potion Swap, Moon Duel, Ghost Bomber, Tower Guard |
| SALEM 3D (Nintendo 64 style) | Star Islands, Broom Squadron, Ghost Halls, Moon Marble, Bumper Island, Pumpkin Bowling |
| BLAZE 16 (Sega style) | Shadow Dash, Grave Brawl, Night Wing, Cart Chase, Pumpkin Patrol, Frost Run |
| ECLIPSE 32 (Sega Saturn style) | Phantom Patrol, Dream Flyer, Monster Dance, Pumpkin Tanks, Haunted Hoops, Storm Riders |
| OMEGA (Atari style) | Witch Hunt 1692, Raven Raid, Bell & Candle, Glass Breaker, Broom Duel (1 or 2 players), Comet Storm |

Consoles are listed in `CONSOLES` in `games/index.js`; a game's `era` is its console's id. A console with `handheld: true` swaps the TV and controller for the handheld (`body.handheld`) while its game runs. Pocket games are drawn in greys and `kit.js` turns them into four greens.

### Adding a game

1. Write `games/<name>.js`. It exports `{ id, title, era, blurb, help, art, create }`; copy a short one such as `glass-breaker.js` as a start. `kit.js` has the drawing, collision and maze helpers, and runs the title, pause and game-over screens. `poly.js` is a small 3D engine for the Nintendo 64 and Sega Saturn style games.
2. Import it in `games/index.js` and add it to `GAMES`.
3. Add the file to `APP_SHELL` in `sw.js`.

The game list, high scores, badges and Player Cards pick it up by themselves. A game's `id` is also its high-score key, so never rename one.

## Pages

| Route | Page |
|---|---|
| `#/home` | The TV: choose a game with its arrows or the list, then START. This is the only place to choose a game |
| `#/play/:id` | Play, with the game's high scores |
| `#/scores/:id` | High scores for every game |
| `#/profile` | Player Card: level, XP, badges, best scores |

Anything else opens Home.

## Controls

| | Move | Select / action | Back / pause |
|---|---|---|---|
| Keyboard | Arrow keys or WASD | Enter, Space | Esc |
| Gamepad | D-pad / left stick | A | B |
| Phone | On-screen D-pad | A | B |

In two-player Broom Duel, player one uses W/S and player two the arrow keys, or one gamepad each. Starting a game fills the screen with a CRT TV and a controller (arrows, SELECT, START, B, A). START plays the chosen game and pauses or resumes it; SELECT moves to the next game; on wide screens the controller splits to either side. EXIT, or B while paused, goes back to the TV to choose another game. The shelf under the TV shows the chosen game's console, all of our own design. In the menu, left and right jump from console to console. **Options** (top bar) switches scanlines, flicker, sounds and the controller on or off.

## Scores

No log in and no accounts. After a good game the player puts in three initials, like on an arcade machine. Each game has a top ten, kept in the browser (`localStorage`, key `sos-scores`), so scores belong to one device and are not shared between players' devices. Levels and badges are worked out from them. Clearing the browser's data clears the scores.

## Files

```
index.html      Page shell, startup screen, navigation
style.css       All styling
app.js          Pages, routing, high scores
console.js      Options, sounds, keyboard / gamepad / touch input
games/          kit.js (shared engine), sprites.js, platformer.js, index.js (the list), one file per game
sw.js, pwa.js, manifest.json   Installing and playing offline
```

There is no build step. The built-in games also work offline after the first visit. App files are network-first, so a deploy needs no version bump.

`firestore.rules` and `r2-worker/` belong to the previous site's database and uploads. The site no longer uses them.
