/* SHADOW OF SALEM — games/sprites.js: pictures used by more than one game. */

export const WITCH = [
  '....pp....', '...ppp....', '...pppp...', '..bbbbbb..', '...ssss...',
  '...sksk...', '..pppppp..', '.pppppppp.', '.pppppppp.', '..pp..pp..',
];
export const HUNTER = [
  '...oo.....', '..oooo..y.', '..ssss.yry', '..sksk.yry', '.oooooo.o.',
  '.ooooooso.', '.oooooo.o.', '..oooo..o.', '..o..o....', '..o..o....',
];
export const RUNE = ['.nnnn.', 'nn..nn', 'n....n', 'nn..nn', '.n..n.', 'nn..nn'];

// 8×8, drawn at double size.
export const WITCH8   = ['...pp...', '..pppp..', '.bbbbbb.', '..sksk..', '..ssss..', '.pppppp.', '.pppppp.', '..k..k..'];
export const GHOST8   = ['..wwww..', '.wwwwww.', '.wkwwkw.', '.wwwwww.', '.wwkkww.', '.wwwwww.', '.wwwwww.', '.w.ww.w.'];
export const BAT8     = ['p......p', 'pp....pp', 'pppkkppp', 'pprpprpp', '.pppppp.', '..pppp..', '...pp...', '........'];
export const SKULL8   = ['.wwwwww.', 'wwwwwwww', 'wkkwwkkw', 'wkkwwkkw', 'wwwkkwww', '.wwwwww.', '.wkwkww.', '..wwww..'];
export const BRICK8   = ['gggggggd', 'gggggggd', 'gggggggd', 'dddddddd', 'gggdgggg', 'gggdgggg', 'gggdgggg', 'dddddddd'];
export const COIN8    = ['..yyyy..', '.yyyyyy.', 'yywwyyyy', 'ywyyyyyf', 'ywyyyyyf', 'yyyyyyff', '.yyyyff.', '..ffff..'];
export const DOOR8    = ['..oooo..', '.oyyyyo.', 'oyffffyo', 'oyffffyo', 'oyffffyo', 'oyfffkyo', 'oyffffyo', 'oyffffyo'];
export const SPIKE8   = ['........', '........', '...g....', '...g...g', '..www..g', '..www.ww', '.wwwwwww', 'wwwwwwww'];
export const RAVEN8   = ['u......u', 'uu....uu', '.uukkuu.', '.ukrrku.', '..uuuu..', '...yy...', '........', '........'];
export const SLIME8   = ['........', '........', '..nnnn..', '.nnnnnn.', '.nknnkn.', 'nnnnnnnn', 'nnnnnnnn', 'n.nn.nn.'];
export const HEART8   = ['.rr..rr.', 'rwrrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'];
export const KEY8     = ['.yyy....', 'y...y...', 'y...yyyy', 'y...y.y.', '.yyy..y.', '........', '........', '........'];

// Shadow, Chris and friends
export const CHRIS  = ['..oooo..', '.oooooo.', '.osksks.', '..ssss..', '.bbbbbb.', 'sbbwwbbs', '.bbbbbb.', '.uuuuuu.', '.uu..uu.', '.ww..ww.'];
export const SHADOW = ['.......k..k.', 'kk.....k..k.', '.kk....kkkk.', '..k...kknknk', '..k...kkkkmk', '..kk..kkkkk.', '...kkkkkkkk.', '...kkkkkkkk.', '...kkkkkkkk.', '...kk...kk..'];
export const SHADOW_LOW = ['kk.....k..k.', '.kk...kkkkkk', '..k...kknknk', '...kkkkkkkmk', '...kkkkkkkk.', '...kk...kk..'];
export const SISTER = ['..yyyy..', '.yyyyyy.', 'yysksky.', 'yyssssy.', 'y.mmmm.y', '.smmmms.', '.mmmmmm.', 'mmmmmmmm', '..s..s..', '..r..r..'];
export const CAT    = ['......f.f.', 'f.....fff.', 'f....fkfkf', 'ffffffffwf', '.fofofoff.', '.ffffffff.', '.f.f..f.f.'];
export const CROW   = ['.gg.......', '..ggg.....', '...gddd...', 'dddddddkd.', '.ddddddwdyy', '..dddddd..', '....y.y...'].map(r => r.padEnd(11, '.'));
export const FLAME = ['...r....', '...rr...', '..rfr.r.', '.rfffrr.', '.rfyffr.', 'rffyyfr.', 'rfyywyfr', '.rfyyfr.'];
export const LOG   = ['.oooooo.', 'oyyooooo', 'yooyoook', 'yooyoooo', 'oyyokooo', '.oooooo.'];
export const PUMPKIN = ['....n...', '.ff.nff.', 'ffffffff', 'fkfffkff', 'ffffffff', 'fkkkkkff', 'ffkfkfff', '.ffffff.'];
export const FISH = ['........', '..www..w', '.wwwwwww', 'wkwwwww.', '.wwwwwww', '..www..w', '........', '........'];
