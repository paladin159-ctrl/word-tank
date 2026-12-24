'use strict';
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const btn = (cls, html, fn) => { const b = el('button', cls, html); b.onclick = () => { sfx.tap(); fn(b); }; return b; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const native = window.Android || null;

// ---------- Lưu ----------
const KEY = 'wordtank';
const save = Object.assign({ coins: 0, tank: 1, owned: [1], stars: {}, best: 0, level: 'normal', speed: 1, voice: 'uk', mode: 'mic', open: false, custom: '' }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ẩn danh */ } };
const myTank = () => TANKS[save.tank - 1];

// ---------- Tiếng ----------
let ac = null;
const audio = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); Ears.context = audio; } if (ac.state !== 'running') ac.resume().catch(() => {}); return ac; };
Ears.context = audio;
function tone(f, t, { type = 'sine', to = f, v = 0.12, at = 0 } = {}) {
  const c = audio(), o = c.createOscillator(), g = c.createGain(), s = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t);
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(g).connect(c.destination); o.start(s); o.stop(s + t);
}
let hiss = null;
function noise(t, f, v) {
  const c = audio(); if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; l.type = 'lowpass'; l.frequency.setValueAtTime(f, c.currentTime); l.frequency.exponentialRampToValueAtTime(80, c.currentTime + t);
  g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t); s.connect(l).connect(g).connect(c.destination); s.start(); s.stop(c.currentTime + t);
}
const sfx = {
  tap: () => tone(520, 0.08, { to: 760, v: 0.07 }), shoot: () => { tone(320, 0.16, { to: 90, type: 'triangle', v: 0.16 }); noise(0.12, 1800, 0.08); },
  boom: () => { noise(0.32, 1500, 0.2); [660, 880, 1175].forEach((f, i) => tone(f, 0.12, { at: 0.05 + i * 0.05, v: 0.08 })); },
  miss: () => tone(300, 0.35, { to: 140, type: 'triangle', v: 0.13 }), coin: () => { tone(988, 0.07, { v: 0.07 }); tone(1319, 0.16, { at: 0.07, v: 0.07 }); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.18, { at: i * 0.11, type: 'triangle', v: 0.13 })), no: () => tone(220, 0.18, { to: 170, type: 'triangle', v: 0.1 }),
};
const clips = {}; let playing = null, talk = 0;
const clip = (name) => clips[name] = clips[name] || fetch(`audio/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => audio().decodeAudioData(b, ok, no))).catch((e) => { delete clips[name]; throw e; });
const hush = () => { talk++; if (playing) { try { playing.stop(); } catch { /* đã xong */ } } if (window.speechSynthesis) speechSynthesis.cancel(); };
async function play(name) {
  const id = talk, b = await clip(name).catch(() => null); if (!b || id !== talk) return;
  await new Promise((ok) => { const s = playing = audio().createBufferSource(), end = setTimeout(ok, b.duration * 1000 + 400); s.buffer = b; s.connect(audio().destination); s.onended = () => { clearTimeout(end); ok(); }; s.start(); });
}
// Từ phụ huynh tự nhập không có bản thu: dùng giọng đọc của máy
const machine = (text, slow) => new Promise((ok) => {
  setTimeout(ok, 3500);
  if (native && native.speak) { window.onSpoken = ok; return native.speak(text, save.voice === 'uk' ? 'en-GB' : 'en-US', slow ? 0.55 : 0.85); }
  if (!window.speechSynthesis) return ok();
  const u = new SpeechSynthesisUtterance(text); u.lang = save.voice === 'uk' ? 'en-GB' : 'en-US'; u.rate = slow ? 0.55 : 0.85; u.onend = u.onerror = ok; speechSynthesis.speak(u);
});
const known = (w) => ALL.some((x) => x.id === w.id), sounds = (w) => (known(w) ? w.parts.map((_, i) => `${save.voice}_snd_${soundOf(w, i)}`) : []);
const sayWord = (w, slow = false) => (known(w) ? play(`${save.voice}_${w.id}`) : machine(w.show, slow));
const preload = (w) => { if (known(w)) for (const n of [...sounds(w), `${save.voice}_${w.id}`]) clip(n).catch(() => {}); };
const line = (k) => { hush(); return Ears.during(() => play(`${save.voice}_line_${k}`)); };
// Đọc mẫu kiểu đánh vần: từng âm (c – ar), rồi cả từ hai lần (car, car). at(i) báo khối đang đọc: số thứ tự, 'all' = cả từ, null = xong.
// Từ ba mẹ tự nhập không có âm lẻ thu sẵn: đọc chậm rồi đọc thường. Trong lúc đọc, micro bị bịt
const teach = (w, at = () => {}) => {
  hush(); const id = talk, live = () => id === talk;
  return Ears.during(async () => {
    try {
      const parts = sounds(w); preload(w);
      for (let i = 0; i < parts.length; i++) { at(i); await play(parts[i]); if (!live()) return; await wait(170); if (!live()) return; }
      at('all'); if (parts.length) await wait(130); else await sayWord(w, true);
      if (!live()) return; if (parts.length) await sayWord(w); if (!live()) return; await wait(350); if (live()) await sayWord(w);
    } finally { at(null); }
  });
};
// ---------- Hình ----------
const IMG = {}; const names = ['tank', 'barrel', 'shell', 'chute', 'boss', 'world'].flatMap((n) => [1, 2, 3, 4, 5, 6].map((i) => n + i));
const ready = Promise.all(names.map((n) => new Promise((ok) => { const i = IMG[n] = new Image(); i.onload = i.onerror = ok; i.src = `img/${n}.webp`; })));
const I = {
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="10" fill="#c47a00"/><circle cx="12" cy="11.500" r="10" fill="#ffc62e"/><path d="M12 5.500l1.800 3.800 4.200.5-3.100 2.900.8 4.100L12 14.800l-3.700 2 .8-4.100L6 9.800l4.200-.5z" fill="#fff3c2"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21S2.500 15 2.500 8.500A5 5 0 0112 6a5 5 0 019.500 2.500C21.500 15 12 21 12 21z" fill="#ff4d5e"/><ellipse cx="7.500" cy="8" rx="2" ry="1.500" fill="#ffb3ba"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.500 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21l1.400-7L2 9.300l7-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"><rect x="8.500" y="3" width="7" height="11" rx="3.500" fill="currentColor"/><path d="M5 11.500a7 7 0 0014 0M12 18.500V21"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M14.500 5l-7 7 7 7"/></svg>',
  pause: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M8.500 6v12M15.500 6v12"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200"><circle cx="12" cy="12" r="3.200"/><path stroke-linecap="round" stroke-width="3" d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M18.500 5.500l-1.700 1.700M7.200 16.800l-1.700 1.700"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M7.500 11V8a4.500 4.500 0 019 0v3" fill="none" stroke="currentColor" stroke-width="2.500"/><rect x="4.500" y="10.500" width="15" height="10.500" rx="3" fill="currentColor"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/></svg>',
};
const tankPic = (n) => { const t = TANKS[n - 1], b = el('div', 'tankpic'), im = IMG['tank' + n], ba = IMG['barrel' + n]; b.style.setProperty('--ar', im.width / im.height); b.append(Object.assign(el('img', 't'), { src: im.src, alt: t.name })); const k = Object.assign(el('img', 'b'), { src: ba.src, alt: '' }); k.style.left = t.hole[0] * 100 + '%'; k.style.top = t.hole[1] * 100 + '%'; k.style.width = (ba.width / im.width) * 92 + '%'; b.append(k); return b; };

// ---------- Màn hình ----------
const app = $('#app'); let screenId = '';
function show(id, ...kids) { screenId = id; hush(); const s = el('div', 'screen ' + id); s.append(...kids.filter(Boolean)); app.replaceChildren(s); return s; }
const coins = () => el('div', 'coins', `${I.coin}<b>${save.coins}</b>`);
const bg = (n) => { const d = el('div', 'bg'); d.style.backgroundImage = `url(img/world${n}.webp)`; return d; };
const isOpen = (w, s) => save.open || s === 1 && w === 1 || save.stars[s > 1 ? `${w}-${s - 1}` : `${w - 1}-4`] > 0;

let news = null; // bản cập nhật đang chờ
function home() {
  Ears.close();
  const title = el('div', 'title'); for (const w of ['w|or|d', 't|a|n|k']) title.append(wordImage(word(w)));
  const t = btn('hometank', '', () => { line('tank'); t.classList.remove('hop'); void t.offsetWidth; t.classList.add('hop'); }); t.append(tankPic(save.tank)); t.setAttribute('aria-label', 'My tank');
  const row = el('div', 'homebtns');
  row.append(btn('big garage', 'Garage<small>Nâng cấp xe</small>', garage), btn('big go', `${I.play}<span>Play<small>Chơi</small></span>`, () => map()));
  show('home', bg(1), title, t, row, coins(), hold(btn('round parent', I.gear, () => {}), settings), el('div', 'holdtip', 'Phụ huynh: giữ nút'), news && btn('news', 'Có bản mới. Cập nhật', () => native.installUpdate()));
}
// Nút dành cho phụ huynh: giữ một giây
function hold(b, fn) { let t = 0; b.setAttribute('aria-label', 'Phụ huynh: giữ để mở'); b.onclick = null; b.onpointerdown = () => { b.classList.add('on'); t = setTimeout(() => { b.classList.remove('on'); fn(); }, 900); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { clearTimeout(t); b.classList.remove('on'); }; return b; }

const nextStage = () => { for (const w of WORLDS) for (let s = 1; s <= 4; s++) if (!save.stars[`${w.id}-${s}`]) return [w.id, s]; return [6, 4]; };
function map() {
  const grid = el('div', 'worlds'), [nw, ns] = nextStage();
  for (const w of WORLDS) {
    const c = el('div', 'world'); c.style.setProperty('--c', w.color);
    const pic = el('div', 'pic'); pic.style.backgroundImage = `url(img/world${w.id}.webp)`;
    pic.append(Object.assign(el('img', 'bossmini'), { src: `img/boss${w.id}.webp`, alt: '' }));
    if (w.id < 6) pic.append(wordImage(word(w.teams[0]))); else { const all = el('div', 'mixed'); w.teams.forEach((t) => all.append(wordImage(word(t)))); pic.append(all); }
    const st = el('div', 'stages');
    for (let s = 1; s <= 4; s++) {
      const n = save.stars[`${w.id}-${s}`] || 0, open = isOpen(w.id, s);
      const b = btn('stage' + (open ? '' : ' shut') + (w.id === nw && s === ns ? ' next' : '') + (s === 4 ? ' bosslv' : ''), open ? `<b>${s === 4 ? 'Boss' : s}</b><i>${[1, 2, 3].map((k) => `<u class="${k <= n ? 'on' : ''}">${I.star}</u>`).join('')}</i>` : I.lock, () => { if (open) battle(stageOf(w.id, s)); else { sfx.no(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } });
      b.setAttribute('aria-label', `${w.name} ${s === 4 ? 'boss' : s}${open ? '' : ' locked'}`); st.append(b);
    }
    c.append(pic, el('div', 'wname', `${w.name}<small>${w.vi}</small>`), st); grid.append(c);
  }
  const bar = el('div', 'bar'), own = customPool();
  bar.append(btn('round', I.back, home), el('h1', '', 'Choose a world<small>Chọn màn chơi</small>'), coins(), own.length >= 2 && btn('pill', 'My words<small>Bài của con</small>', () => battle(customStage())) || '', btn('pill', `Endless<small>Kỷ lục ${save.best}</small>`, () => battle(endlessStage())));
  show('map', bar, grid);
}
const customPool = () => [...new Map(save.custom.split(/[\s,;]+/).filter((w) => /^[a-z']+$/i.test(w)).map((w) => [w.toLowerCase(), splitWord(w)])).values()];
function customStage() { const pool = customPool(), w = 1 + Math.floor(Math.random() * 6); return { w, s: 0, custom: true, world: WORLDS[w - 1], pool, drops: clamp(pool.length + 4, 8, 20), most: 2, fall: 16 }; }
function endlessStage() { const w = 1 + Math.floor(Math.random() * 6), known = WORLDS.filter((x) => x.id < 6 && isOpen(x.id, 1)).flatMap((x) => LIST[x.teams[0]]); return { w, s: 0, endless: true, world: WORLDS[w - 1], pool: known, drops: Infinity, most: 2, fall: 16 }; }

function garage(at = save.tank) {
  if (typeof at !== 'number') at = save.tank;
  const t = TANKS[at - 1], own = save.owned.includes(at), can = save.coins >= t.price, stage = el('div', 'podium'), pic = tankPic(at); stage.append(pic); if (!own) stage.classList.add('dim');
  const info = el('div', 'tinfo', `<h2>${t.name}<small>${t.vi}</small></h2><div class="perk">${I.heart.repeat(t.hearts)}</div><div class="perk">${I.coin}<b>+${Math.round(t.bonus * 100)}%</b></div>`);
  const act = own ? btn('big go' + (save.tank === at ? ' used' : ''), save.tank === at ? 'My tank<small>Đang dùng</small>' : 'Use it<small>Dùng xe này</small>', () => { save.tank = at; store(); garage(at); })
    : btn('big buy' + (can ? '' : ' poor'), `<span class="cost">${I.coin}${t.price}</span><small>${can ? 'Mua xe này' : `Cần thêm ${t.price - save.coins} xu`}</small>`, (b) => {
      if (!can) { sfx.no(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      save.coins -= t.price; save.owned.push(at); save.tank = at; store(); sfx.win(); garage(at); line('newtank'); $('.podium').classList.add('new'); confetti();
    });
  info.append(act);
  const row = el('div', 'tanks');
  for (const x of TANKS) { const b = btn('tcard' + (x.id === at ? ' at' : '') + (save.owned.includes(x.id) ? '' : ' shut'), '', () => garage(x.id)); b.setAttribute('aria-label', x.name); b.append(tankPic(x.id)); if (!save.owned.includes(x.id)) b.append(el('span', 'price', I.coin + x.price)); row.append(b); }
  const bar = el('div', 'bar'); bar.append(btn('round', I.back, home), el('h1', '', 'Garage<small>Kiếm xu để đổi xe đẹp hơn</small>'), coins());
  const mid = el('div', 'gmid'); mid.append(stage, info);
  show('garage', bg(save.tank), bar, mid, row);
}
function confetti() { const s = $('.screen'); for (let i = 0; i < 36; i++) { const c = el('i', 'conf'); c.style.cssText = `left:${rand(5, 95)}%;background:${Object.values(HUES)[i % 26]};animation-delay:${rand(0, 0.5)}s;--x:${rand(-80, 80)}px;--r:${rand(-500, 500)}deg`; s.append(c); setTimeout(() => c.remove(), 3200); } }

// ---------- Góc phụ huynh ----------
let vocab = null;
const loadVocab = () => vocab = vocab || fetch('vocab.txt').then((r) => r.text()).then((t) => new Set(t.split('\n'))).catch(() => { vocab = null; return null; });
function settings() {
  const box = el('div', 'panel');
  const pick = (title, note, key, opts) => { const d = el('div', 'opt', `<h3>${title}</h3>`), r = el('div', 'seg'); for (const [v, n, hint] of opts) { const b = btn(save[key] === v ? 'on' : '', n, () => { save[key] = v; store(); settings(); }); if (hint) b.title = hint; r.append(b); } d.append(r, el('p', '', typeof note === 'function' ? note(save[key]) : note)); return d; };
  const words = el('div', 'opt wide', '<h3>Bài của con (tự nhập từ)</h3>'), area = el('textarea'), msg = el('p', '', 'Gõ các từ cách nhau bằng dấu cách, từ 2 từ trở lên. Chúng hiện ở nút My words trong màn chọn.');
  area.value = save.custom; area.spellcheck = false; area.placeholder = 'ship shop fish chip…';
  area.oninput = async () => {
    save.custom = area.value.slice(0, 2000); store();
    const list = customPool(), v = await loadVocab(), bad = v ? list.filter((w) => !v.has(w.id)).map((w) => w.show) : [];
    msg.textContent = bad.length ? `Máy không biết từ: ${bad.join(', ')}. Các từ này sẽ không bắn được, hãy bỏ đi.` : `${list.length} từ.`; msg.className = bad.length ? 'warn' : '';
  };
  words.append(area, msg);
  const up = el('div', 'opt', '<h3>Phiên bản</h3>'), st = el('p', 'upd', (native && native.version ? native.version() : 'web')); if (native && native.checkUpdate) up.append(btn('pill', news ? 'Cập nhật ngay' : 'Kiểm tra bản mới', () => (news ? native.installUpdate() : native.checkUpdate()))); up.append(st);
  const reset = el('div', 'opt', '<h3>Chơi lại từ đầu</h3>'); let sure = false;
  reset.append(btn('pill', 'Xoá điểm, sao và xe', (b) => { if (!sure) { sure = true; b.textContent = 'Bấm lần nữa để xoá hết'; return; } Object.assign(save, { coins: 0, tank: 1, owned: [1], stars: {}, best: 0 }); store(); home(); }));
  box.append(
    pick('Độ kỹ khi nghe', (v) => ({ easy: 'Phát âm gần đúng là bắn. Hợp lúc bé mới học bài.', normal: 'Phải đọc đúng từ; đọc nhầm sang từ khác trong màn thì không bắn.', strict: 'So với mọi từ trong cả năm bài, phải đọc thật rõ. Khó, máy hay bỏ sót.' }[v]), 'level', [['easy', 'Dễ'], ['normal', 'Vừa'], ['strict', 'Kỹ']]),
    pick('Tốc độ chữ rơi', 'Chọn Chậm nếu bé còn đang đánh vần.', 'speed', [[0.7, 'Chậm'], [1, 'Vừa'], [1.35, 'Nhanh']]),
    pick('Giọng đọc mẫu', 'Alphablocks dùng giọng Anh. Phiếu bài tập r-controlled vowels thường dạy theo giọng Mỹ (đọc rõ âm r).', 'voice', [['uk', 'Anh'], ['us', 'Mỹ']]),
    pick('Cách bắn', (v) => (v === 'mic' ? 'Máy nghe bé đọc rồi bắn. Tiếng của bé chỉ xử lý trong máy.' : 'Không dùng micro: bé đọc to, ba mẹ nghe đúng thì chạm vào chữ để bắn.'), 'mode', [['mic', 'Đọc vào micro'], ['tap', 'Chạm vào chữ']]),
    pick('Các màn chơi', 'Mở hết để chọn đúng âm bé đang học ở lớp.', 'open', [[false, 'Mở dần'], [true, 'Mở hết']]), up, words, reset);
  const bar = el('div', 'bar'); bar.append(btn('round', I.back, home), el('h1', '', 'Góc phụ huynh'));
  const top = screenId === 'settings' ? $('.panel').scrollTop : 0; show('settings', bar, box); box.scrollTop = top;
}
window.onNativeUpdate = (r) => {
  const st = $('.upd'), say = { checking: 'Đang kiểm tra…', latest: 'Đang là bản mới nhất.', available: `Có bản mới ${r.name || ''}. ${r.notes || ''}`, downloading: `Đang tải ${r.progress || 0}%`, installing: 'Đang cài…', handoff: 'Bấm Cài đặt ở bảng vừa hiện.', failed: r.message, error: r.message || 'Chưa được, hãy thử lại.' }[r.state];
  if (r.state === 'available') { news = r; if (screenId === 'home') home(); }
  if (st && say) st.textContent = say; const n = $('.news'); if (n && say && r.state !== 'available') n.textContent = say;
};

// ---------- Trận đấu ----------
let fight = null;
async function battle(st) {
  audio(); const f = new Fight(st); if (fight) fight.quit(); fight = f; await f.begin();
}
const H = 720;
class Fight {
  constructor(st) {
    if (st.pool.length > 18) st = { ...st, pool: shuffle(st.pool).slice(0, 18) }; // danh sách ngắn thì máy nghe chắc hơn; mỗi lần chơi một nhóm từ khác
    this.st = st; this.t = 0; this.words = []; this.shells = []; this.bits = []; this.pops = []; this.frozen = 0; this.score = 0; this.combo = 0; this.misses = 0; this.hitCount = 0;
    this.tank = myTank(); this.hearts = this.tank.hearts; this.queue = []; this.recent = []; this.missed = new Map(); this.aim = -0.5; this.kick = 0; this.shake = 0; this.on = false; this.over = false; this.gap = 0; this.bossHp = st.drops; this.bossHurt = 0; this.level = 0;
    this.left = st.drops; this.fill();
  }
  fill() { let guard = 0; while (this.queue.length < Math.min(this.left, 20) && guard++ < 50) this.queue.push(...shuffle(this.st.pool)); if (this.queue.length > this.left) this.queue.length = this.left; }
  ui() {
    this.cv = el('canvas', 'cv'); this.g = this.cv.getContext('2d');
    this.hud = el('div', 'hud'); this.hh = el('div', 'hearts'); this.hc = el('div', 'coins', `${I.coin}<b>0</b>`); this.prog = el('div', 'prog', '<i></i>'); this.hud.append(this.hh, this.hc, this.prog, btn('round', I.pause, () => this.pause()));
    this.mic = el('div', 'micbar', `<span class="mi">${I.mic}</span><span class="heard">Read a word!</span>`); if (save.mode !== 'mic') this.mic.hidden = true;
    this.s = show('fight', this.cv, this.hud, this.mic); this.size(); this.paint();
    this.cv.onpointerdown = (e) => { const r = this.cv.getBoundingClientRect(); this.touch((e.clientX - r.left) / r.width * this.W, (e.clientY - r.top) / r.height * H); };
  }
  size() { const r = this.cv.getBoundingClientRect(), asp = clamp((r.width || 1) / (r.height || 1), 1.2, 2.4); this.W = H * asp; const d = Math.min(2, devicePixelRatio || 1) * (r.height || H) / H; this.cv.width = this.W * d; this.cv.height = H * d; this.k = d; const im = IMG['world' + this.st.w]; const s = Math.max(this.W / im.width, H / im.height); this.bgs = [im, (this.W - im.width * s) / 2, H - im.height * s, im.width * s, im.height * s]; this.ground = H - im.height * s * 0.115; }
  paint() { this.hh.innerHTML = I.heart.repeat(Math.max(0, this.hearts)) + `<span class="gone">${I.heart.repeat(Math.max(0, this.tank.hearts - this.hearts))}</span>`; $('b', this.hc).textContent = this.score; const t = this.st.drops; this.prog.hidden = this.st.endless; $('i', this.prog).style.width = 100 * this.hitCount / t + '%'; this.prog.classList.toggle('boss', !!this.st.boss); }
  over_(cls, ...kids) { this.cover && this.cover.remove(); const c = this.cover = el('div', 'cover ' + cls); const b = el('div', 'card'); b.append(...kids.filter(Boolean)); c.append(b); this.s.append(c); return b; }
  uncover() { if (this.cover) this.cover.remove(); this.cover = null; }

  async begin() {
    this.ui(); this.loop();
    const intro = el('div', 'intro'); (this.st.boss ? [] : this.st.custom || this.st.endless ? [] : this.st.world.teams).forEach((t) => intro.append(wordImage(word(t))));
    if (this.st.boss) intro.append(Object.assign(el('img', 'bossbig'), { src: `img/boss${this.st.w}.webp`, alt: '' }));
    const bar = el('div', 'load', '<i></i>'), note = el('p', 'vi', 'Con đọc to chữ đang rơi, xe tăng sẽ bắn!'); bar.hidden = true;
    const head = el('h2', '', this.st.boss ? this.st.world.boss : this.st.custom ? 'My words' : this.st.endless ? 'Endless' : this.st.world.name);
    this.over_('start', head, intro, note, bar);
    const hello = line(this.st.boss ? 'boss' : 'go');
    const ok = await this.listen((p) => { bar.hidden = false; $('i', bar).style.width = (p === null ? 100 : p * 100) + '%'; bar.classList.toggle('busy', p === null); note.textContent = p === null ? 'Đang chuẩn bị tai nghe cho xe tăng…' : `Lần đầu chơi: đang tải phần nghe giọng (${Math.round(p * 100)}%)`; });
    if (!ok || this.over) return;
    bar.hidden = true; await hello; await wait(200); if (this.over) return;
    this.uncover(); this.on = true;
  }
  // Mở tai. Trả về false nếu không dùng được micro (đã hiện bảng chọn)
  async listen(load) {
    if (save.mode !== 'mic') return true;
    const ring = $('.mi', this.mic), heard = $('.heard', this.mic); let ht = 0;
    const s = await Ears.open({ pool: this.st.pool, level: save.level, load, targets: () => (this.on ? this.words.filter((w) => w.state === 'fall').map((w) => w.w) : []),
      fire: (w) => { this.hit(w); heard.textContent = w.show; this.mic.classList.add('ok'); clearTimeout(ht); ht = setTimeout(() => { this.mic.classList.remove('ok'); }, 900); },
      heard: (t) => { heard.textContent = `${t}?`; }, level01: (v) => { ring.style.setProperty('--v', v.toFixed(2)); } });
    if (this.over || s === 'closed') return false;
    if (s === 'ready') { Ears.onLost = () => { if (fight === this && !this.over) this.noMic('lost'); }; return true; }
    this.noMic(s); return false;
  }
  noMic(s) {
    this.on = false;
    const why = { denied: 'Máy chưa cho game dùng micro. Hãy bấm Cho phép khi máy hỏi, hoặc mở quyền Micro trong cài đặt.', lost: 'Micro vừa bị ngắt.', error: 'Chưa tải được phần nghe giọng. Lần đầu chơi cần có mạng.' }[s] || 'Máy này chưa dùng được micro.';
    const go = btn('big go', 'Try again<small>Thử lại</small>', async () => { this.uncover(); if (await this.listen(() => {})) this.on = true; });
    const tap = btn('big', 'Tap to shoot<small>Đọc to rồi chạm vào chữ</small>', () => { save.mode = 'tap'; store(); this.mic.hidden = true; this.uncover(); this.on = true; });
    this.over_('', el('h2', '', 'No microphone'), el('p', 'vi', why), go, tap, btn('link', 'Về bản đồ', () => { this.quit(); map(); }));
  }
  pause() {
    if (this.over || (this.cover && !this.on)) return;
    this.on = false; Ears.close(); hush();
    this.over_('', el('h2', '', 'Paused'), btn('big go', `${I.play}<span>Go on<small>Chơi tiếp</small></span>`, async () => { this.uncover(); if (await this.listen(() => {})) { this.frozen = 0; this.on = true; } }), btn('big', 'Map<small>Về bản đồ</small>', () => { this.quit(); map(); }));
  }
  quit() { this.over = true; this.on = false; cancelAnimationFrame(this.raf); Ears.onLost = () => {}; Ears.close(); if (fight === this) fight = null; }

  loop() { let last = performance.now(); const step = (now) => { this.raf = requestAnimationFrame(step); const dt = Math.min(0.05, (now - last) / 1000); last = now; this.t += dt; this.tick(dt); this.draw(); }; this.raf = requestAnimationFrame(step); }
  most() { return this.st.endless ? Math.min(7, 2 + Math.floor(this.hitCount / 8)) : this.st.most; }
  spawn() {
    const live = this.words.filter((w) => w.state !== 'gone'), max = this.st.boss ? this.W - 330 : this.W - 110, min = this.W * (this.st.boss ? 0.36 : 0.42);
    // Chọn từ không dễ lẫn với từ đang rơi
    const k = this.queue.findIndex((q) => !live.some((o) => o.w.id === q.id || o.w.id.startsWith(q.id) || q.id.startsWith(o.w.id) || soundsLike(o.w, q)));
    if (k < 0) { this.gap = 0.5; return; }
    const q = this.queue[k], half = Math.max(wordWidth(q), 130) / 2;
    const lo = min + half, hi = Math.max(lo + 1, max - half); let best = null, room = -1;
    for (let i = 0; i < 14; i++) { const x = rand(lo, hi), d = Math.min(900, ...live.filter((o) => o.y < 190).map((o) => Math.abs(o.x - x) - half - Math.max(wordWidth(o.w), 130) / 2)); if (d > room) { room = d; best = x; } }
    if (room < 8) { this.gap = 0.3; return; }
    this.queue.splice(k, 1); this.left--; this.fill();
    preload(q); this.words.push({ w: q, x: best, y: -BLOCK - 10, state: 'fall', ph: rand(0, 6), chute: IMG['chute' + (this.st.endless || this.st.custom ? 1 + Math.floor(rand(0, 6)) : this.st.w)] });
    this.gap = Math.max(2.6, this.st.fall / this.most() * 0.7) / save.speed; // bé cần ít nhất chừng này giây cho mỗi chữ
  }
  tick(dt) {
    this.kick = Math.max(0, this.kick - dt * 5); this.shake = Math.max(0, this.shake - dt * 3); this.bossHurt = Math.max(0, this.bossHurt - dt * 2);
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt; b.r += b.vr * dt; } this.bits = this.bits.filter((b) => b.t < b.life);
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter((p) => p.t < 1.1);
    for (const s of this.shells) { s.t += dt / 0.34; if (s.t >= 1) s.land(); } this.shells = this.shells.filter((s) => s.t < 1);
    if (!this.on) return;
    if (this.frozen > 0) return; // cô đang đọc mẫu: chữ đứng yên
    const live = this.words.filter((w) => w.state === 'fall');
    this.gap -= dt; if (this.queue.length && (live.length === 0 || this.gap <= 0) && live.length < this.most()) this.spawn();
    const v = (this.ground - 20) / this.st.fall * save.speed * (this.st.endless ? 1 + Math.min(0.6, this.hitCount / 100) : 1);
    for (const w of live) { w.y += v * dt; if (w.y + BLOCK > this.ground) { this.miss(w); break; } }
    this.words = this.words.filter((w) => w.state !== 'gone');
    if (!this.words.length && !this.queue.length && !this.shells.length) this.end(true);
  }
  muzzle() { const t = this.tank, im = IMG['tank' + t.id], h = t.id === 1 ? 168 : 205, w = h * im.width / im.height, x = this.W * 0.155 - w / 2, y = this.ground + 26 - h; return { x, y, w, h, px: x + w * t.hole[0], py: y + h * t.hole[1], s: h / im.height }; }
  hit(target) {
    const w = this.words.find((o) => o.w.id === target.id && o.state === 'fall'); if (!w || !this.on) return;
    w.state = 'shot'; const m = this.muzzle(), tx = w.x, ty = w.y + BLOCK / 2; this.aim = clamp(Math.atan2(ty - m.py, tx - m.px), -1.2, -0.16); this.kick = 1; sfx.shoot();
    const len = IMG['barrel' + this.tank.id].width * m.s * 0.85, x0 = m.px + Math.cos(this.aim) * len, y0 = m.py + Math.sin(this.aim) * len;
    this.burst(x0, y0, ['#fff', '#ffd75e'], 6, 160);
    this.shells.push({ t: 0, x0, y0, x1: tx, y1: ty, cx: (x0 + tx) / 2, cy: Math.min(y0, ty) - 60, land: () => this.boom(w) });
  }
  boom(w) {
    w.state = 'gone'; this.combo++; this.hitCount++; this.shake = 0.6; sfx.boom();
    const pts = Math.round((w.hint ? 5 : 10) * (1 + this.tank.bonus) + (w.hint ? 0 : Math.min(5, this.combo - 1) * 2)); this.score += pts;
    this.burst(w.x, w.y + BLOCK / 2, w.w.parts.map(blockColor), 26, 420);
    this.pops.push({ t: 0, x: w.x, y: w.y, text: '+' + pts });
    if (this.combo === 5 || this.combo % 10 === 0) { this.pops.push({ t: 0, x: this.W * 0.5, y: H * 0.36, text: this.combo === 5 ? 'Great!' : 'Wow!', big: true }); }
    if (this.st.boss) { const b = this.bossAt(); this.shells.push({ t: 0, star: true, x0: w.x, y0: w.y + 30, x1: b.x, y1: b.y, cx: (w.x + b.x) / 2, cy: Math.min(w.y, b.y) - 90, land: () => { this.bossHurt = 1; this.shake = 0.4; noise(0.15, 700, 0.12); this.burst(b.x, b.y, ['#ffd75e', '#fff'], 10, 260); } }); }
    this.paint();
  }
  async miss(w) {
    w.state = 'down'; w.y = this.ground - BLOCK; this.hearts--; this.misses++; this.combo = 0; this.missed.set(w.w.id, w.w); sfx.miss(); this.paint(); this.shake = 0.5;
    this.frozen++; await wait(350); await teach(w.w, (i) => { w.at = i; }); this.frozen = Math.max(0, this.frozen - 1); if (this.over) return;
    w.state = 'gone'; this.burst(w.x, w.y + 40, ['#ffffff', '#cfd8e6'], 10, 150);
    if (this.hearts <= 0) return this.end(false);
    this.left++; this.queue.push(w.w); // chữ này sẽ rơi lại để bé đọc lần nữa
  }
  async touch(x, y) {
    if (!this.on || this.frozen) return;
    const w = this.words.filter((o) => o.state === 'fall').find((o) => Math.abs(o.x - x) < Math.max(wordWidth(o.w), 130) / 2 + 14 && y > o.y - 125 && y < o.y + BLOCK + 22); if (!w) return;
    if (save.mode === 'tap') return this.hit(w.w);
    w.hint = true; w.glow = true; this.frozen++; await teach(w.w, (i) => { w.at = i; }); w.glow = false; this.frozen = Math.max(0, this.frozen - 1);
  }
  burst(x, y, colors, n, v) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(0.3, 1) * v; this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.4, r: rand(0, 6), vr: rand(-9, 9), s: rand(9, 22), c: colors[i % colors.length], t: 0, life: rand(0.5, 1) }); } }
  bossAt() { const im = IMG['boss' + this.st.w], h = 270, w = h * im.width / im.height; return { w, h, x: this.W - w / 2 - 14, y: this.ground - h / 2 + 22 + Math.sin(this.t * 2) * 6 }; }

  draw() {
    const g = this.g, W = this.W; if (!g) return; g.setTransform(this.k, 0, 0, this.k, 0, 0);
    if (this.shake > 0) g.translate(rand(-1, 1) * this.shake * 5, rand(-1, 1) * this.shake * 5);
    g.drawImage(...this.bgs);
    if (this.st.boss) this.drawBoss(g);
    // Vùng đất phía dưới: vạch báo chữ sắp chạm đất
    const m = this.muzzle(), t = this.tank, im = IMG['tank' + t.id], ba = IMG['barrel' + t.id], bob = Math.sin(this.t * 3) * 2;
    if (!this.shells.some((s) => !s.star)) { const low = this.words.filter((o) => o.state === 'fall').sort((a, b) => b.y - a.y)[0]; const want = low ? clamp(Math.atan2(low.y - m.py, low.x - m.px), -1.2, -0.16) : -0.5; this.aim += (want - this.aim) * 0.05; }
    g.fillStyle = 'rgba(20,30,50,.22)'; g.beginPath(); g.ellipse(m.x + m.w / 2, this.ground + 24, m.w * 0.5, 11, 0, 0, 7); g.fill();
    g.save(); g.translate(-this.kick * 14, bob); g.drawImage(im, m.x, m.y, m.w, m.h);
    g.translate(m.px, m.py); g.rotate(this.aim); const bw = ba.width * m.s * 0.92, bh = ba.height * m.s * 0.92; g.drawImage(ba, -bw * 0.12 - this.kick * 16, -bh / 2, bw, bh); g.restore();
    for (const w of [...this.words].sort((a, b) => a.y - b.y)) this.drawFaller(g, w);
    for (const s of this.shells) { const u = 1 - s.t, x = u * u * s.x0 + 2 * u * s.t * s.cx + s.t * s.t * s.x1, y = u * u * s.y0 + 2 * u * s.t * s.cy + s.t * s.t * s.y1, i = IMG['shell' + (s.star ? 6 : t.id)], z = s.star ? 44 : 62; g.save(); g.translate(x, y); g.rotate(s.t * 7); g.drawImage(i, -z / 2, -z / 2, z, z); g.restore(); if (Math.random() < 0.7) this.bits.push({ x, y, vx: rand(-40, 40), vy: rand(-40, 40), r: 0, vr: 3, s: rand(6, 13), c: '#ffe08a', t: 0, life: 0.35 }); }
    for (const b of this.bits) { g.save(); g.globalAlpha = clamp((b.life - b.t) * 4, 0, 1); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.beginPath(); g.roundRect(-b.s / 2, -b.s / 2, b.s, b.s, b.s * 0.25); g.fill(); g.restore(); }
    g.textAlign = 'center'; for (const p of this.pops) { g.save(); g.globalAlpha = clamp((1.1 - p.t) * 3, 0, 1); const z = p.big ? 84 : 40, k = 1 + Math.max(0, 0.25 - p.t) * 2; g.translate(p.x, p.y - p.t * 60); g.scale(k, k); g.font = `800 ${z}px "Be Vietnam Pro", sans-serif`; g.lineJoin = 'round'; g.lineWidth = z * 0.2; g.strokeStyle = '#26334d'; g.fillStyle = '#ffd13b'; g.strokeText(p.text, 0, 0); g.fillText(p.text, 0, 0); g.restore(); }
  }
  drawFaller(g, w) {
    if (w.state === 'gone') return; const falling = w.state !== 'down', sway = falling && !this.frozen ? Math.sin(this.t * 1.4 + w.ph) : 0, c = w.chute;
    g.save(); g.translate(w.x + sway * 5, w.y);
    if (falling) { const h = 128, cw = h * c.width / c.height; g.rotate(sway * 0.025); g.drawImage(c, -cw / 2, -h + 9, cw, h); }
    if (w.glow || w.state === 'down') { const ww = wordWidth(w.w); g.fillStyle = w.glow ? 'rgba(255,255,255,.75)' : 'rgba(255,90,90,.55)'; g.beginPath(); g.roundRect(-ww / 2 - 11, -26, ww + 22, BLOCK + 45, 24); g.fill(); }
    drawWord(g, w.w, 0, 0, falling ? -2 : 0, false, w.at); g.restore();
  }
  drawBoss(g) {
    const b = this.bossAt(), im = IMG['boss' + this.st.w], hp = 1 - this.hitCount / this.st.drops, gone = hp <= 0;
    g.save(); g.translate(b.x + (this.bossHurt ? Math.sin(this.t * 50) * 9 * this.bossHurt : 0), b.y); if (gone) g.rotate(0.35); const q = 1 - this.bossHurt * 0.08; g.scale(q, 2 - q > 1.04 ? 1.04 : 2 - q); g.drawImage(im, -b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    const x = b.x - 90, y = b.y - b.h / 2 - 32; g.fillStyle = '#26334d'; g.beginPath(); g.roundRect(x, y, 180, 22, 11); g.fill(); if (hp > 0) { g.fillStyle = hp > 0.35 ? '#ff5a63' : '#ffb02e'; g.beginPath(); g.roundRect(x + 4, y + 4, Math.max(14, 172 * hp), 14, 7); g.fill(); }
  }

  async end(won) {
    if (this.over || !this.on) return; this.on = false; Ears.onLost = () => {}; Ears.close();
    const stars = won ? (this.misses === 0 ? 3 : this.misses <= 2 ? 2 : 1) : 0, extra = won && !this.st.endless ? stars * 10 + (this.st.boss ? 50 : 0) : 0;
    save.coins += this.score + extra; if (this.st.s) { const k = `${this.st.w}-${this.st.s}`; if (stars) save.stars[k] = Math.max(save.stars[k] || 0, stars); } const record = this.st.endless && this.hitCount > save.best; if (record) save.best = this.hitCount; store();
    await wait(won ? 700 : 300); if (this.over) return;
    const row = el('div', 'stars', [1, 2, 3].map((k) => `<u class="${k <= stars ? 'on' : ''}" style="animation-delay:${k * 0.18}s">${I.star}</u>`).join('')), list = el('div', 'again');
    for (const w of this.missed.values()) { const pic = wordImage(w), b = btn('listen', '', () => teach(w, pic.light)); b.append(pic); b.insertAdjacentHTML('beforeend', I.speaker); b.setAttribute('aria-label', 'Listen: ' + w.show); list.append(b); }
    const cheap = TANKS.find((t) => !save.owned.includes(t.id) && t.price <= save.coins), acts = el('div', 'acts'), { w, s } = this.st, nx = won && s ? (s < 4 ? [w, s + 1] : w < 6 ? [w + 1, 1] : null) : null;
    acts.append(btn('big', 'Map<small>Bản đồ</small>', () => { this.quit(); map(); }), btn('big', 'Again<small>Chơi lại</small>', () => battle(this.st.custom ? customStage() : this.st.endless ? endlessStage() : stageOf(w, s))));
    if (cheap) acts.append(btn('big buy', 'New tank!<small>Đủ xu đổi xe</small>', () => { this.quit(); garage(cheap.id); })); if (nx) acts.append(btn('big go', `${I.play}<span>Next<small>Màn tiếp</small></span>`, () => battle(stageOf(...nx))));
    const head = this.st.endless ? `${this.hitCount} words!${record ? '<small>Kỷ lục mới</small>' : ''}` : won ? (stars === 3 ? 'Amazing!' : 'Well done!') : 'Good try!';
    this.over_('end', el('h2', '', head), !this.st.endless && row, el('div', 'coins', `${I.coin}<b>+${this.score + extra}</b>`), this.missed.size ? el('p', 'vi', 'Nghe lại các từ này nhé:') : null, this.missed.size ? list : null, acts);
    if (won || record) { sfx.win(); confetti(); line(stars === 3 ? 'wow' : 'win'); } else line('again');
  }
}

// ---------- Khởi động ----------
document.addEventListener('visibilitychange', () => { if (document.hidden && fight && fight.on) fight.pause(); });
addEventListener('resize', () => { if (fight && fight.cv) fight.size(); });
window.onBack = () => { if (fight) { if (fight.on) fight.pause(); else { fight.quit(); map(); } return true; } if (screenId === 'home') return false; home(); return true; };
document.addEventListener('contextmenu', (e) => e.preventDefault());
ready.then(home);
