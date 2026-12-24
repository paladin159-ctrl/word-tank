'use strict';
/* Phần riêng của bản web: chơi khi mất mạng, tự lấy bản mới, toàn màn hình, nhắc xoay ngang. Nạp trước game.js */
(() => {
  const touch = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent), root = document.documentElement;
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* Safari cũ */ }
  if ('serviceWorker' in navigator) {
    const sw = navigator.serviceWorker, had = !!sw.controller; let fresh = false;
    // Bản mới đã tải xong thì dùng ở lần về trang đầu kế tiếp, không cắt ngang trận đấu
    sw.addEventListener('controllerchange', () => { if (had) fresh = true; });
    setInterval(() => { if (fresh && document.querySelector('.screen.home')) location.reload(); }, 1500);
    addEventListener('load', () => sw.register('sw.js', { updateViaCache: 'none' }).then((r) => sw.ready.then(() => r.active && r.active.postMessage('fill'))).catch(() => {}));
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const full = root.requestFullscreen || root.webkitRequestFullscreen, isFull = () => document.fullscreenElement || document.webkitFullscreenElement; let went = false;
  document.addEventListener('click', () => {
    if (!touch || !full || standalone || isFull() || went) return;
    setTimeout(async () => { try { await full.call(root, { navigationUI: 'hide' }); went = true; await screen.orientation.lock('landscape'); } catch { /* máy không cho */ } }, 0);
  }, true);

  const css = document.createElement('style');
  css.textContent = '#turn{display:none;position:fixed;inset:0;z-index:99;background:#8fd6fb;place-content:center;justify-items:center;gap:20px;padding:24px;text-align:center;font-size:22px}#turn img{width:150px}#turn button{background:#fff;border-radius:16px;padding:12px 22px;font-size:16px}@media(orientation:portrait) and (max-width:700px){#turn:not(.no){display:grid}}';
  document.head.append(css);
  const t = document.createElement('div'); t.id = 'turn'; t.innerHTML = '<img src="img/tank1.webp" alt=""><div>Xoay ngang máy để chơi nhé!</div><button>Cứ chơi thế này</button>';
  t.querySelector('button').onclick = () => t.classList.add('no'); document.body.append(t);
})();
