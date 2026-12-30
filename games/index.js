/* Every console and game on the site.
   To add a game: write games/<name>.js (see kit.js for its shape), import it
   here, add it to GAMES next to its console's other games, and list the file
   in sw.js. The game list, high scores and Player Cards pick it up.
   Ids are also the high-score keys: never rename one. */
import castleRace       from './castle-race.js';
import salemRun         from './salem-run.js';
import cryptOfAsh       from './crypt-of-ash.js';
import runeFall         from './rune-fall.js';
import hauntedLadders   from './haunted-ladders.js';
import broomRally       from './broom-rally.js';
import moonLeap         from './moon-leap.js';
import midnightCrossing from './midnight-crossing.js';
import crateKeeper      from './crate-keeper.js';
import pumpkinCatch     from './pumpkin-catch.js';
import salemSerpent     from './salem-serpent.js';
import batCave          from './bat-cave.js';
import witchHunt        from './witch-hunt.js';
import ravenRaid        from './raven-raid.js';
import bellCandle       from './bell-candle.js';
import glassBreaker     from './glass-breaker.js';
import broomDuel        from './broom-duel.js';
import cometStorm       from './comet-storm.js';
import shadowDash       from './shadow-dash.js';
import graveBrawl       from './grave-brawl.js';
import nightWing        from './night-wing.js';
import mineCart         from './mine-cart.js';
import pumpkinPatrol    from './pumpkin-patrol.js';
import frostRun         from './frost-run.js';
import salemKart        from './salem-kart.js';
import skyCastle        from './sky-castle.js';
import potionSwap       from './potion-swap.js';
import moonDuel         from './moon-duel.js';
import ghostBomber      from './ghost-bomber.js';
import towerGuard       from './tower-guard.js';
import lanternQuest     from './lantern-quest.js';
import spiritTamer      from './spirit-tamer.js';
import witchGarden      from './witch-garden.js';
import moonFishing      from './moon-fishing.js';
import graveGolf        from './grave-golf.js';
import cauldronPinball  from './cauldron-pinball.js';
import starIslands      from './star-islands.js';
import broomSquadron    from './broom-squadron.js';
import ghostHalls       from './ghost-halls.js';
import moonMarble       from './moon-marble.js';
import bumperIsland     from './bumper-island.js';
import pumpkinBowling   from './pumpkin-bowling.js';
import phantomPatrol    from './phantom-patrol.js';
import dreamFlyer       from './dream-flyer.js';
import monsterDance     from './monster-dance.js';
import pumpkinTanks     from './pumpkin-tanks.js';
import hauntedHoops     from './haunted-hoops.js';
import stormRiders      from './storm-riders.js';

// Consoles of our own design; ids are the games' `era`.
export const CONSOLES = [
  { id: 'nintendo', name: 'SALEM',        style: 'Nintendo style' },
  { id: 'gameboy',  name: 'POCKET SALEM', style: 'Game Boy style', handheld: true },
  { id: 'gbcolor',  name: 'SALEM COLOR',  style: 'Game Boy Color style', handheld: true },
  { id: 'snes',     name: 'SUPER SALEM',  style: 'Super Nintendo style' },
  { id: 'n64',      name: 'SALEM 3D',     style: 'Nintendo 64 style' },
  { id: 'sega',     name: 'BLAZE 16',     style: 'Sega style' },
  { id: 'saturn',   name: 'ECLIPSE 32',   style: 'Sega Saturn style' },
  { id: 'atari',    name: 'OMEGA',        style: 'Atari style' },
];

export const GAMES = [
  castleRace, salemRun, cryptOfAsh, runeFall, hauntedLadders, broomRally,
  moonLeap, midnightCrossing, crateKeeper, pumpkinCatch, salemSerpent, batCave,
  lanternQuest, spiritTamer, witchGarden, moonFishing, graveGolf, cauldronPinball,
  salemKart, skyCastle, potionSwap, moonDuel, ghostBomber, towerGuard,
  starIslands, broomSquadron, ghostHalls, moonMarble, bumperIsland, pumpkinBowling,
  shadowDash, graveBrawl, nightWing, mineCart, pumpkinPatrol, frostRun,
  phantomPatrol, dreamFlyer, monsterDance, pumpkinTanks, hauntedHoops, stormRiders,
  witchHunt, ravenRaid, bellCandle, glassBreaker, broomDuel, cometStorm,
];
