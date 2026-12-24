'use strict';
/* Chữ viết kiểu tập đọc (chữ a một nét như trong phiếu bài tập của bé), vẽ bằng nét nên giống nhau trên mọi máy.
   Toạ độ: đường kẻ dưới y = 100, đỉnh chữ thường y = 40, nét cao y = 5, nét thòng y = 130. [bề rộng, đường nét] */
const GLYPH = {
  a: [64, 'M62 70a30 30 0 1 0-60 0a30 30 0 1 0 60 0M62 40V100'], b: [64, 'M2 5V100M2 70a30 30 0 1 1 60 0a30 30 0 1 1-60 0'],
  c: [54, 'M54 50A30 30 0 1 0 54 90'], d: [64, 'M62 70a30 30 0 1 0-60 0a30 30 0 1 0 60 0M62 5V100'], e: [64, 'M3 70H62A30 30 0 1 0 54 90'],
  f: [38, 'M38 8Q18 0 18 28V100M3 42H35'], g: [64, 'M62 70a30 30 0 1 0-60 0a30 30 0 1 0 60 0M62 40V104Q62 130 32 130Q14 130 6 120'],
  h: [54, 'M2 5V100M2 66Q2 40 27 40Q52 40 52 66V100'], i: [8, 'M4 40V100M4 16V16.5'], j: [22, 'M18 40V108Q18 130 1 128M18 16V16.5'],
  k: [46, 'M2 5V100M42 40L4 74M18 62L46 100'], l: [8, 'M4 5V100'], m: [84, 'M2 40V100M2 64Q2 40 22 40Q42 40 42 64V100M42 64Q42 40 62 40Q82 40 82 64V100'],
  n: [54, 'M2 40V100M2 66Q2 40 27 40Q52 40 52 66V100'], o: [64, 'M62 70a30 30 0 1 0-60 0a30 30 0 1 0 60 0'], p: [64, 'M2 40V130M2 70a30 30 0 1 1 60 0a30 30 0 1 1-60 0'],
  q: [64, 'M62 70a30 30 0 1 0-60 0a30 30 0 1 0 60 0M62 40V130'], r: [34, 'M2 40V100M2 66Q4 40 32 41'],
  s: [46, 'M42 50Q36 40 23 40Q4 40 4 54Q4 67 23 70Q44 73 44 86Q44 100 23 100Q8 100 2 89'], t: [36, 'M16 14V84Q16 101 34 98M1 42H33'],
  u: [54, 'M2 40V74Q2 100 27 100Q52 100 52 74M52 40V100'], v: [50, 'M2 40L26 100L50 40'], w: [78, 'M2 40L20 100L39 44L58 100L76 40'],
  x: [46, 'M2 40L46 100M46 40L2 100'], y: [52, 'M2 40L27 98M50 40L24 108Q17 131 2 128'], z: [46, 'M2 40H44L2 100H46'],
  A: [72, 'M2 100L36 5L70 100M14 68H58'], B: [54, 'M2 5V100M2 5H26Q48 5 48 27Q48 50 26 50H2M26 50Q54 50 54 75Q54 100 26 100H2'], M: [80, 'M2 100V5L40 70L78 5V100'], Y: [64, 'M2 5L32 52L62 5M32 52V100'], "'": [8, 'M4 5V22'],
};
for (const g of Object.values(GLYPH)) g.push(new Path2D(g[1]));
const glyphOf = (c) => GLYPH[c] || GLYPH[c.toLowerCase()];
const GAP = 17;
const textWidth = (s) => [...s].reduce((n, c) => n + (glyphOf(c) || [40])[0], 0) + GAP * (s.length - 1);
// Vẽ chữ, (x, y) là đầu đường kẻ dưới; k = tỉ lệ
function drawText(g, s, x, y, k, color, width = 16) {
  g.save(); g.translate(x, y - 100 * k); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = width;
  for (const c of s) { const d = glyphOf(c); if (d) { g.stroke(d[2]); g.translate(d[0] + GAP, 0); } else g.translate(40 + GAP, 0); }
  g.restore();
}

// ---------- Khối chữ ----------
const HUES = { b: '#e8493f', c: '#f0803c', d: '#3d8fe0', f: '#9a5fd6', g: '#35a565', h: '#e0589c', j: '#1fa3a3', k: '#4c6fe0', l: '#5aa832', m: '#d2514f', n: '#3aa0c8', p: '#c257c9', q: '#7d7be0', r: '#d96a34', s: '#2fa88a', t: '#5b7ce6', v: '#a8559f', w: '#3b98b5', x: '#7f8a99', y: '#6aa32f', z: '#8067d8', a: '#e4503f', e: '#e27a24', i: '#d24f8e', o: '#d8662c', u: '#8d5ad0', S: '#2f9db0', C: '#d95f4a', T: '#4f86d9' };
const TEAM_COLOR = '#f59a00', BLOCK = 74, K = 0.44;
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };
const isTeam = (p) => ['ar', 'or', 'er', 'ir', 'ur'].includes(p.toLowerCase());
const blockColor = (p) => (isTeam(p) ? TEAM_COLOR : HUES[p[0].toLowerCase()] || '#5b7ce6');
const blockWidth = (p) => Math.max(isTeam(p) ? 88 : 58, textWidth(p) * K + 28);
const wordWidth = (w) => w.parts.reduce((n, p) => n + blockWidth(p) + 3, -3);

function drawBlock(g, p, x, y, look = 0, happy = false) {
  const w = blockWidth(p), h = BLOCK, c = blockColor(p), r = 15;
  const box = (a, b, ww, hh, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(a, b, ww, hh, r); g.fill(); };
  box(x, y + 7, w, h, shade(c, -0.38)); box(x, y, w, h, c);
  g.fillStyle = shade(c, 0.28); g.beginPath(); g.roundRect(x + 6, y + 5, w - 12, 11, 6); g.fill();
  const tx = x + (w - textWidth(p) * K) / 2, base = y + 58;
  drawText(g, p, tx, base + 2, K, shade(c, -0.5), 21); drawText(g, p, tx, base, K, '#fff', 17);
  if (isTeam(p)) { // khối nguyên âm + r có mặt để bé để ý
    for (const s of [-1, 1]) {
      const ex = x + w / 2 + s * 15, ey = y - 7;
      g.fillStyle = shade(c, -0.38); g.beginPath(); g.arc(ex, ey, 14.5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 12, 0, 7); g.fill();
      g.fillStyle = '#26334d';
      if (happy) { g.strokeStyle = '#26334d'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey + 3, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else { g.beginPath(); g.arc(ex - 3.5 + look, ey + 2, 5.5, 0, 7); g.fill(); }
    }
  }
}
// at: khối đang được đọc (số thứ tự, hoặc 'all') thì nhảy lên và sáng viền; các khối khác mờ đi
function drawWord(g, w, cx, y, look, happy, at = null) {
  let x = cx - wordWidth(w) / 2;
  w.parts.forEach((p, i) => {
    const bw = blockWidth(p), on = at === i || at === 'all', up = at === i ? 12 : 0;
    g.save(); if (at !== null && !on) g.globalAlpha = 0.4;
    drawBlock(g, p, x, y - up, look, happy || on);
    if (at === i) { g.strokeStyle = '#ffe14d'; g.lineWidth = 6; g.beginPath(); g.roundRect(x - 1, y - up - 1, bw + 2, BLOCK + 9, 16); g.stroke(); }
    g.restore(); x += bw + 3;
  });
}

// Từ dưới dạng hình cho các màn hình ngoài trận đấu
function wordImage(w) {
  const c = document.createElement('canvas'), d = 2, W = wordWidth(w) + 8; c.width = W * d; c.height = 106 * d; c.className = 'wordimg'; c.setAttribute('aria-label', w.show);
  const g = c.getContext('2d'); g.scale(d, d); c.light = (at) => { g.clearRect(0, 0, W, 106); drawWord(g, w, W / 2, 23, 0, true, at); }; c.light(null); return c;
}
