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

// Consoles of our own design; ids are the games' `era`.
export const CONSOLES = [
  { id: 'nintendo', name: 'SALEM',        style: 'Nintendo style' },
  { id: 'gameboy',  name: 'POCKET SALEM', style: 'Game Boy style' },
  { id: 'atari',    name: 'OMEGA',        style: 'Atari style' },
];

export const GAMES = [
  castleRace, salemRun, cryptOfAsh, runeFall, hauntedLadders, broomRally,
  moonLeap, midnightCrossing, crateKeeper, pumpkinCatch, salemSerpent, batCave,
  witchHunt, ravenRaid, bellCandle, glassBreaker, broomDuel, cometStorm,
];
