'use strict';
/* Nghe bé đọc liên tục và báo ngay khi nhận ra một từ đang có trên màn hình.
   Máy nhận giọng (Vosk) chạy ngay trong máy: bản Android dùng phần gốc trong app, bản web dùng vosk.js. Tiếng của bé không gửi đi đâu.
   Máy chỉ được chọn trong một danh sách từ ngắn (grammar), nhờ vậy nhận từ đơn nhanh và chắc hơn nghe tự do.

   Ba mức:
     easy   danh sách = các từ của màn. Phát âm gần đúng là được.
     normal cùng danh sách, nhưng phải khớp đúng từ.
     strict so với toàn bộ từ của năm bài, chờ đọc xong hẳn và phải rõ tiếng. */

// ---------- Quyết định bắn ----------
class Matcher {
  // targets(): các từ đang rơi; fire(w): bắn; heard(text): hiện chữ máy vừa nghe
  constructor({ targets, fire, heard, level = 'normal', names = [] }) { Object.assign(this, { targets, fire, heard, level, names }); this.reset(); }
  reset() { this.done = 0; this.last = []; this.since = []; }
  // Từ khác trong danh sách dài hơn mà bắt đầu giống hệt (star -> start): phải chờ bé đọc hết
  mayGrow(id) { return this.names.some((n) => n !== id && n.startsWith(id)); }
  pick(id) {
    const now = this.targets(), hit = now.find((t) => t.id === id);
    if (hit || this.level === 'strict') return hit;
    const w = this.names.includes(id) && splitWord(id); if (!w) return null;
    // Từ mở rất ngắn (her, per, far) máy hay nghe thừa một âm cuối (herd, perm, farm)
    const open = now.filter((t) => phon(t).length <= 2 && phon(w).length === phon(t).length + 1 && phon(w).startsWith(phon(t))); if (open.length === 1) return open[0];
    if (this.level !== 'easy') return null;
    const near = now.filter((t) => soundsLike(w, t));
    return near.length === 1 ? near[0] : null;
  }
  partial(text, t = performance.now()) {
    const ws = text.split(' ').filter(Boolean);
    this.since = ws.map((w, i) => (this.last[i] === w ? this.since[i] : t)); this.last = ws;
    if (this.level === 'strict') return; // chờ kết quả chốt, có độ chắc chắn
    while (this.done < ws.length) {
      const i = this.done, w = ws[i], closed = i < ws.length - 1;
      if (w !== '[unk]' && !closed && (t - this.since[i] < 160 || this.mayGrow(w))) return;
      const hit = w === '[unk]' ? null : this.targets().find((x) => x.id === w); // giữa chừng chỉ nhận từ khớp hẳn
      if (!hit && !closed) return;
      if (!hit && w !== '[unk]' && this.level === 'easy') return; // để kết quả chốt xét "gần đúng"
      this.done++; if (hit) this.fire(hit);
    }
  }
  final(text, words = []) {
    const ws = text.split(' ').filter(Boolean), need = { easy: 0, normal: 0.3, strict: 0.6 }[this.level];
    for (let i = this.done; i < ws.length; i++) {
      if (ws[i] === '[unk]') continue;
      const hit = (words[i] ? words[i].conf : 1) >= need && this.pick(ws[i]);
      if (hit) this.fire(hit); else this.heard(ws[i]);
    }
    this.reset();
  }
}

const Ears = (() => {
  const app = window.Android && window.Android.earsStart ? window.Android : null;
  let matcher = null, deaf = 0, jobs = 0, deafTimer = 0, onLevel = () => {}, words = '[]';
  const live = () => matcher && !deaf;
  const partial = (t) => { if (live()) matcher.partial(t); };
  const final = (t, r) => { if (live()) matcher.final(t, r); };

  // ---------- Android ----------
  let waiting = null, progress = () => {};
  window.onEar = (m) => {
    if (m.state === 'partial') return partial(m.text);
    if (m.state === 'final') return final(m.text, m.words);
    if (m.state === 'level') return onLevel(m.level);
    if (m.state === 'loading') return progress(null);
    if (waiting) { const w = waiting; waiting = null; w(m.state); } else if (m.state !== 'ready') Ears.onLost(m.state);
  };
  const native = {
    open: (g) => new Promise((ok) => { waiting = ok; app.earsStart(g); }),
    close: () => { waiting = null; app.earsStop(); },
    mute: (on) => app.earsMute(on),
  };

  // ---------- Web ----------
  const MODEL = new URL('model/model.tar.gz', document.baseURI).href, // đủ địa chỉ: vosk.js chạy trong worker, đường dẫn ngắn sẽ tính từ gốc trang
     FLAG = 'wordtank-model';
  let model = null, loading = null, rec = null, ctx = null, stream = null, nodes = [];
  // Tải trước để có thanh tiến độ; sau đó vosk.js lấy lại từ bộ nhớ đệm và tự cất vào máy cho lần sau
  async function prefetch() {
    if (localStorage.getItem(FLAG)) return;
    const r = await fetch(MODEL); if (!r.ok) throw new Error('model ' + r.status);
    const all = +r.headers.get('Content-Length') || 41e6, rd = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; progress(Math.min(0.99, n / all)); }
  }
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  function load() {
    return loading = loading || (async () => {
      if (!window.Vosk) await script('vosk.js');
      await prefetch(); progress(null);
      // Worker hỏng thì vosk.js im lặng mãi: quá 3 phút coi như lỗi để hiện nút thử lại
      model = await Promise.race([window.Vosk.createModel(MODEL, -1), new Promise((_, no) => setTimeout(() => no(new Error('model: quá lâu')), 180000))]);
      try { localStorage.setItem(FLAG, '1'); } catch { /* chế độ ẩn danh */ }
      return model;
    })().catch((e) => { loading = null; throw e; });
  }
  const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(2048); this.n = 0; }
    process(i) { const x = i[0][0]; if (x) for (let k = 0; k < x.length; k++) { this.b[this.n++] = x[k]; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } })`;
  function feed(x, rate) {
    let e = 0; for (let i = 0; i < x.length; i += 4) e += x[i] * x[i];
    onLevel(Math.min(1, Math.sqrt(e / (x.length / 4)) * 7));
    if (rec && !deaf) rec.acceptWaveformFloat(x, rate);
  }
  function makeRec(rate) {
    if (rec) rec.remove();
    const r = rec = new model.KaldiRecognizer(rate, words); r.setWords(true);
    r.on('partialresult', (m) => { if (r === rec) partial(m.result.partial || ''); });
    r.on('result', (m) => { if (r === rec) final(m.result.text || '', m.result.result); });
  }
  const web = {
    async open() {
      if (!navigator.mediaDevices || !window.WebAssembly) return 'unavailable';
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
      catch (e) { return e.name === 'NotAllowedError' ? 'denied' : 'unavailable'; }
      const mine = stream;
      try {
        await load(); if (stream !== mine) { mine.getTracks().forEach((t) => t.stop()); return 'closed'; }
        ctx = Ears.context(); await ctx.resume();
        makeRec(ctx.sampleRate);
        const src = ctx.createMediaStreamSource(stream); let tap;
        if (ctx.audioWorklet) {
          if (!ctx.tapReady) { ctx.tapReady = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }))); }
          await ctx.tapReady; tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 1 });
          tap.port.onmessage = (e) => feed(e.data, ctx.sampleRate);
        } else { tap = ctx.createScriptProcessor(2048, 1, 1); tap.onaudioprocess = (e) => feed(e.inputBuffer.getChannelData(0).slice(), ctx.sampleRate); }
        const mute = ctx.createGain(); mute.gain.value = 0; src.connect(tap); tap.connect(mute); mute.connect(ctx.destination);
        nodes = [src, tap, mute];
        stream.getAudioTracks()[0].onended = () => Ears.onLost('lost');
        return 'ready';
      } catch (e) { console.error(e); web.close(); return 'error'; }
    },
    close() { nodes.forEach((n) => n.disconnect()); nodes = []; if (stream) stream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); stream = null; if (rec) rec.remove(); rec = null; },
    mute(on) { if (on && rec) rec.retrieveFinalResult(); },
  };

  const engine = app ? native : web;
  return {
    onLost() {}, context: () => null,
    grammar(level, pool, extra = []) {
      const ids = new Set(pool.map((w) => w.id));
      if (level === 'strict') for (const w of [...ALL, ...extra]) ids.add(w.id); // chỉ mức Kỹ
      return [...ids];
    },
    // Mở micro. Trả về 'ready' | 'denied' | 'unavailable' | 'error' | 'closed'
    async open({ pool, level, targets, fire, heard, level01, load: onLoad }) {
      Ears.close();
      const names = Ears.grammar(level, pool); words = JSON.stringify([...names, '[unk]']);
      onLevel = level01 || onLevel; progress = onLoad || progress;
      const m = matcher = new Matcher({ targets, fire, heard, level, names });
      const s = await engine.open(words); if (deaf && s === 'ready') engine.mute(true); // cô còn đang nói câu mở màn
      return matcher === m ? s : 'closed';
    },
    close() { if (matcher) engine.close(); matcher = null; },
    // Bịt tai khi game đang đọc mẫu, để không tự nghe tiếng loa
    async during(job) {
      clearTimeout(deafTimer); jobs++; if (!deaf) { deaf = 1; engine.mute(true); }
      try { return await job(); } finally {
        if (!--jobs) deafTimer = setTimeout(() => { deaf = 0; if (matcher) matcher.reset(); engine.mute(false); }, 220);
      }
    },
    preload: () => (app ? null : load()),
    // Cho bài kiểm tra: đưa thẳng âm thanh vào, không qua micro
    async bench(names, rate) { await load(); words = JSON.stringify([...names, '[unk]']); makeRec(rate);
      let left = 0, done = () => {}; const tick = () => { if (!--left) done(); }; rec.on('partialresult', tick); rec.on('result', tick); // mỗi đoạn tiếng trả về đúng một tin
      return { use: (m) => { matcher = m; }, run: (x) => new Promise((ok) => { done = ok; const n = 2048; left = Math.ceil(x.length / n) + 1; for (let i = 0; i < x.length; i += n) rec.acceptWaveformFloat(x.slice(i, i + n), rate); rec.retrieveFinalResult(); }) };
    },
  };
})();
