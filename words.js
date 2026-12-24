'use strict';
/* Từ vựng và các màn chơi. Dấu | tách từng âm; nhóm nguyên âm + r đi liền nhau thành MỘT khối. */
const SOUNDS = {
  ar: 'c|ar b|ar f|ar p|ar|t h|ar|d s|t|ar|t ar|m j|ar d|ar|k f|ar|m M|ar|k s|t|ar y|ar|d s|p|ar|k y|ar|n',
  or: 'c|or|n f|or or b|or|n n|or|th h|or|se t|or|n sh|or|t s|t|or|y s|or|t s|t|or|m f|or|ce h|or|n f|or|m Y|or|k',
  er: 'h|er v|er|b h|er|d p|er|m f|er|n t|er|m B|er|t p|er|ch g|er|m c|l|er|k j|er|k s|t|er|n p|er s|er|ve n|er|ve',
  ir: 'b|ir|d g|ir|l f|ir|s|t th|ir|d s|ir sh|ir|t d|ir|t b|ir|th f|ir|m s|t|ir s|k|ir|t wh|ir|l th|ir|s|t t|w|ir|l f|l|ir|t',
  ur: 'n|ur|se t|ur|n f|ur h|ur|t ch|ur|ch p|ur|se b|ur|s|t b|ur|n c|ur|ve c|ur|b ur|ge c|ur|l s|ur|f b|l|ur b|ur|n|t',
};
const TEAMS = ['ar', 'or', 'er', 'ir', 'ur'];
const word = (seg) => ({ parts: seg.split('|'), show: seg.replaceAll('|', ''), id: seg.replaceAll('|', '').toLowerCase() });
const LIST = Object.fromEntries(Object.entries(SOUNDS).map(([k, v]) => [k, v.split(' ').map(word)]));
const ALL = Object.values(LIST).flat();

// Tách một từ bất kỳ (phụ huynh tự nhập) thành các âm
const CHUNK = /igh|tch|dge|ar|or|er|ir|ur|sh|ch|th|wh|ph|ck|ng|qu|ee|ea|ai|ay|oa|oo|ow|ou|oi|oy|ll|ss|ff|zz|(?:se|ve|ce|ge)$|[a-z']/gi;
const splitWord = (w) => { const known = ALL.find((x) => x.id === w.toLowerCase()); return known || word((w.match(CHUNK) || [w]).join('|')); };

// Âm gần giống nhau: dùng để không thả hai từ dễ lẫn cùng lúc, và để mức Dễ rộng lượng hơn
const PHON = { ar: 'A', or: 'O', er: 'E', ir: 'E', ur: 'E', sh: 'S', ch: 'C', tch: 'C', th: 'T', wh: 'w', ck: 'k', c: 'k', se: 's', ce: 's', ve: 'v', ge: 'j', dge: 'j', ph: 'f', ll: 'l', ss: 's', ff: 'f', zz: 'z', qu: 'q', ng: 'N' };
const phon = (w) => (w.id === 'germ' ? 'jEm' : w.parts.map((p) => PHON[p.toLowerCase()] || p.toLowerCase()).join(''));
const KIN = ['fvTs', 'bp', 'dtT', 'gk', 'mnN', 'sSCjz', 'lwr', 'yj'];
const kin = (a, b) => KIN.some((g) => g.includes(a) && g.includes(b));
function soundsLike(a, b) {
  const x = phon(a), y = phon(b);
  if (x === y) return true;
  if (x.length === y.length) { const d = [...x].map((c, i) => [c, y[i]]).filter(([p, q]) => p !== q); return d.length === 1 && kin(...d[0]); }
  const [s, l] = x.length < y.length ? [x, y] : [y, x];
  return l.length - s.length === 1 && s.length >= 2 && (l.startsWith(s) || [...l].some((_, i) => l.slice(0, i) + l.slice(i + 1) === s));
}

// Tiếng của từng khối khi đánh vần (tên file audio/uk_snd_*.mp3)
const SOUND = { c: 'k', se: 's', ce: 's', ve: 'v', ge: 'j', wh: 'w', ir: 'er', ur: 'er' };
const soundOf = (w, i) => { const p = w.parts[i].toLowerCase(); return w.id === 'germ' && p === 'g' ? 'j' : SOUND[p] || p; };

const WORLDS = [
  { id: 1, name: 'Block Meadow', vi: 'Đồng cỏ', teams: ['ar'], boss: 'Grumpy Bush', color: '#58b947' },
  { id: 2, name: 'Sandy Beach', vi: 'Bãi biển', teams: ['or'], boss: 'Captain Claw', color: '#f0a63c' },
  { id: 3, name: 'Candy Land', vi: 'Xứ kẹo', teams: ['er'], boss: 'Cupcake King', color: '#ee6fa8' },
  { id: 4, name: 'Dino Jungle', vi: 'Rừng khủng long', teams: ['ir'], boss: 'Sleepy Volcano', color: '#7a9a35' },
  { id: 5, name: 'Ice World', vi: 'Xứ tuyết', teams: ['ur'], boss: 'Icy Yeti', color: '#3fa9c4' },
  { id: 6, name: 'Toy Moon', vi: 'Mặt trăng', teams: TEAMS, boss: 'Octo King', color: '#7a5cd6' },
];
// Càng về sau: nhiều chữ hơn, cùng lúc nhiều chữ hơn, rơi nhanh hơn. fall = số giây rơi từ trên xuống đất
function stageOf(w, s) {
  const world = WORLDS[w - 1], mix = w === 6;
  const pool = mix ? [[...LIST.ar, ...LIST.or], [...LIST.er, ...LIST.ir, ...LIST.ur], ALL, ALL][s - 1] : LIST[world.teams[0]].slice(0, [5, 10, 15, 15][s - 1]);
  const extra = Math.floor(w / 2);
  return { w, s, world, pool, boss: s === 4, drops: [6, 10, 14, 12][s - 1] + extra * 2, most: [1, 2, 3, 3][s - 1] + (s > 1 ? extra : w > 1 ? 1 : 0), fall: [17, 16, 15, 15][s - 1] - extra * 0.8 };
}

const TANKS = [
  { id: 1, name: 'Little Red', vi: 'Xe Đỏ tí hon', price: 0, hearts: 3, bonus: 0, hole: [0.47, 0.12] },
  { id: 2, name: 'Orange Tracks', vi: 'Xe xích Cam', price: 200, hearts: 4, bonus: 0.1, hole: [0.46, 0.305] },
  { id: 3, name: 'Dino Tank', vi: 'Xe Khủng long', price: 500, hearts: 4, bonus: 0.25, hole: [0.484, 0.23] },
  { id: 4, name: 'Robo Tank', vi: 'Xe Rô-bốt', price: 1000, hearts: 5, bonus: 0.4, hole: [0.497, 0.22] },
  { id: 5, name: 'Royal Castle', vi: 'Xe Lâu đài', price: 1800, hearts: 5, bonus: 0.6, hole: [0.489, 0.25] },
  { id: 6, name: 'Rainbow Rocket', vi: 'Xe Tên lửa cầu vồng', price: 3000, hearts: 6, bonus: 1, hole: [0.61, 0.145] },
];

// Câu thoại thu sẵn: tên file -> nội dung
const LINES = { go: "Let's go! Read the words!", great: 'Great shot!', super: 'Super reading!', wow: 'Wow! Amazing!', boss: 'Uh oh! Here comes the boss!', win: 'You did it! Well done!', again: "Good try! Let's play again!", newtank: 'Yay! A new tank!', tank: 'I am your tank. Read a word, and I will shoot!' };

if (typeof module !== 'undefined') module.exports = { ALL, soundOf, LINES, LIST, soundsLike, phon, splitWord, stageOf };
