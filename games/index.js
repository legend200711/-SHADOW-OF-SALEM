/* Every game on the site, in list order.
   To add one: write games/<name>.js (see kit.js for its shape), import it
   here, add it to GAMES, and list the file in sw.js. The game list, high
   scores and Player Cards pick it up by themselves.
   Ids are also the high-score keys: never rename one. */
import castleRace   from './castle-race.js';
import witchHunt    from './witch-hunt.js';
import ravenRaid    from './raven-raid.js';
import glassBreaker from './glass-breaker.js';
import bellCandle   from './bell-candle.js';
import broomDuel    from './broom-duel.js';
import salemRun     from './salem-run.js';
import cryptOfAsh   from './crypt-of-ash.js';
import runeFall     from './rune-fall.js';

export const GAMES = [castleRace, salemRun, witchHunt, cryptOfAsh, ravenRaid, runeFall, bellCandle, glassBreaker, broomDuel];
