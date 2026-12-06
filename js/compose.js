/* ============================================================
 * 宇宙狗 · 成片合成（在浏览器里把一集拼成一条视频）
 * ------------------------------------------------------------
 * 视频生成模型给的是「一镜一段」的短片。这里按解说的时间把它们串成一条：
 *   画面 = AI 生成的短片（比解说短就循环播放），上面叠宇宙狗自己的标题、大数字和字幕；
 *   声音 = 每一镜的解说。
 * 合成是「实时录」的：画面一帧帧画到一块 720×1280 的画布上，和解说一起录成一个文件
 * （webm）。所以一集多长就要录多久，这期间页面得留在前台——浏览器会停掉后台页面的画面。
 * 短片必须允许跨域读取，才画得上画布（canvas.captureStream 不收被污染的画布）。
 *
 *   const blob = await Composer.run({ shots, title, canvas, onProgress, signal })
 *   shots：[{ sc 这一镜, video 画面的 <video>, audio 解说的 AudioBuffer, dur 这一镜几秒 }]
 * ============================================================ */
const Composer = {
  W: 720, H: 1280, FPS: 30, GAP: 0.6, // GAP：每一镜说完停多久
  FONT: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC",system-ui,sans-serif',
  LIME: '#D8FF3E', INK: '#F5F7FF', DIM: 'rgba(245,247,255,.66)', BG: '#070814',

  supported() {
    return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!(window.AudioContext || window.webkitAudioContext);
  },
  /** 浏览器能录哪种：优先 VP9 */
  mime() {
    return ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  },

  /** 把一句话排成几行，每行不超过 maxW 像素；标点不落在行首 */
  wrap(g, text, font, maxW) {
    g.font = font;
    const out = [];
    String(text || '').replace(/\*\*/g, '').split(/\n/).forEach((para) => {
      let line = '';
      for (const ch of para) {
        if (line && g.measureText(line + ch).width > maxW && !/[，。！？、；：」』）)”’]/.test(ch)) { out.push(line); line = ch; } else line += ch;
      }
      out.push(line);
    });
    return out.filter((l, i, a) => l.trim() || !(i === 0 || i === a.length - 1));
  },

  /** 字幕分成几屏（每屏最多 3 行），每屏按字数分到这一镜的时间 */
  caption(g, text) {
    const lines = this.wrap(g, text, '600 42px ' + this.FONT, 620), pages = [];
    for (let i = 0; i < lines.length; i += 3) pages.push(lines.slice(i, i + 3));
    const chars = pages.reduce((a, p) => a + p.join('').length, 0) || 1;
    let at = 0;
    return pages.map((p) => { const row = { lines: p, at, until: at + p.join('').length / chars }; at = row.until; return row; });
  },

  round(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  },

  /** 一行带阴影的字。maxW：太宽就压一压 */
  text(g, str, x, y, font, color, align = 'center', maxW) {
    g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 14;
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
    g.shadowBlur = 0;
  },

  /** 没有画面的镜头：一片会动的星空 */
  stars(g, t, all) {
    const W = this.W, H = this.H;
    const gl = g.createRadialGradient(W * .5, H * .36, 40, W * .5, H * .4, 760);
    gl.addColorStop(0, 'rgba(99,120,255,.38)'); gl.addColorStop(1, 'rgba(7,8,20,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) {
      const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, s = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
      const x = (r * W + all * 6 * (0.3 + s * 0.7)) % W, y = s * H;
      g.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.6 + i));
      g.beginPath(); g.arc(x, y, 0.8 + s * 1.9, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
  },

  /** 开场：大字 */
  hook(g, v) {
    const W = this.W, lines = (v.lines || []).map((l) => String(l)).slice(0, 3), y0 = 330;
    g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 18;
    lines.forEach((raw, i) => {
      const parts = raw.split('**'); // **之间的是强调
      g.font = '800 76px ' + this.FONT;
      const widths = parts.map((p) => g.measureText(p).width), total = widths.reduce((a, b) => a + b, 0), k = total > W - 96 ? (W - 96) / total : 1;
      let x = (W - total * k) / 2;
      parts.forEach((p, j) => { if (!p) return; g.fillStyle = j % 2 ? this.LIME : this.INK; g.save(); g.translate(x, y0 + i * 104); g.scale(k, 1); g.textAlign = 'left'; g.fillText(p, 0, 0); g.restore(); x += widths[j] * k; });
    });
    g.shadowBlur = 0;
    if (v.sub) this.text(g, String(v.sub), W / 2, y0 + lines.length * 104 - 20, '500 30px ' + this.FONT, this.DIM, 'center', W - 120);
  },

  /** 大数字：开头一秒多从 0 滚上来 */
  counter(g, v, t) {
    const W = this.W, cy = 560, full = Number(v.value) || 0, dec = Number(v.decimals) || 0;
    const k = Math.pow(Math.min(1, t / 1.3), 3), num = (full * k).toFixed(dec), unit = String(v.unit || '');
    if (v.pre) this.text(g, String(v.pre), W / 2, cy - 160, '600 34px ' + this.FONT, this.INK, 'center', W - 120);
    g.font = '800 190px ' + this.FONT; const nw = g.measureText(num).width;
    g.font = '700 72px ' + this.FONT; const uw = unit ? g.measureText(unit).width : 0;
    const total = nw + uw + (unit ? 10 : 0), s = total > W - 96 ? (W - 96) / total : 1, x = (W - total * s) / 2;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(216,255,62,.35)'; g.shadowBlur = 40; g.fillStyle = this.LIME;
    g.save(); g.translate(x, cy); g.scale(s, 1); g.font = '800 190px ' + this.FONT; g.fillText(num, 0, 0); g.restore();
    if (unit) { g.save(); g.translate(x + (nw + 10) * s, cy); g.scale(s, 1); g.font = '700 72px ' + this.FONT; g.fillText(unit, 0, 0); g.restore(); }
    g.shadowBlur = 0;
    if (v.label) this.text(g, String(v.label), W / 2, cy + 76, '700 40px ' + this.FONT, this.INK, 'center', W - 120);
    if (v.sub) this.text(g, String(v.sub), W / 2, cy + 138, '500 30px ' + this.FONT, this.DIM, 'center', W - 160);
  },

  /** 金句 */
  takeaway(g, v) {
    const lines = this.wrap(g, v.text, '800 64px ' + this.FONT, 644).slice(0, 4); // 一行放得下十个字，别让最后一个字掉下去
    lines.forEach((l, i) => this.text(g, l, this.W / 2, 520 + i * 90, '800 64px ' + this.FONT, this.INK, 'center', 656));
    if (v.label) this.text(g, String(v.label), this.W / 2, 520 - 90, '700 30px ' + this.FONT, this.LIME, 'center', 300);
  },

  subtitles(g, shot, t) {
    if (!shot.cap) shot.cap = this.caption(g, shot.sc.n);
    const page = shot.cap.find((p) => t / shot.dur < p.until) || shot.cap[shot.cap.length - 1];
    if (!page) return;
    const lh = 62, y0 = this.H - 150 - (page.lines.length - 1) * lh;
    page.lines.forEach((l, i) => this.text(g, l, this.W / 2, y0 + i * lh, '600 42px ' + this.FONT, this.INK, 'center', 640));
  },

  outro(g, title, n) {
    this.text(g, '刷论文，像刷短视频一样', this.W / 2, 540, '800 58px ' + this.FONT, this.INK, 'center', this.W - 100);
    if (title) this.text(g, String(title), this.W / 2, 634, '500 34px ' + this.FONT, this.LIME, 'center', this.W - 140);
    this.text(g, n || '上滑，继续刷下一篇', this.W / 2, 760, '600 36px ' + this.FONT, this.DIM, 'center', this.W - 140);
  },

  /** 画某一镜的第 t 秒 */
  draw(g, shot, t, all) {
    const W = this.W, H = this.H, sc = shot.sc, v = sc.v || {}, vid = shot.video;
    g.shadowBlur = 0; g.globalAlpha = 1;
    g.fillStyle = this.BG; g.fillRect(0, 0, W, H);
    if (vid && vid.readyState >= 2 && vid.videoWidth) { // 铺满 9:16，多的裁掉
      const s = Math.max(W / vid.videoWidth, H / vid.videoHeight);
      g.drawImage(vid, (W - vid.videoWidth * s) / 2, (H - vid.videoHeight * s) / 2, vid.videoWidth * s, vid.videoHeight * s);
    } else this.stars(g, t, all.t);
    // 压暗：下三分之一要放字幕
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(7,8,20,.6)'); gr.addColorStop(.28, 'rgba(7,8,20,.14)'); gr.addColorStop(.6, 'rgba(7,8,20,.22)'); gr.addColorStop(.82, 'rgba(7,8,20,.84)'); gr.addColorStop(1, 'rgba(7,8,20,.96)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 左上角署名，右上角第几镜
    g.fillStyle = 'rgba(7,8,20,.5)'; this.round(g, 36, 44, 236, 50, 25); g.fill();
    this.text(g, '宇宙狗 · COSMODOG', 154, 70, '700 22px ' + this.FONT, this.INK);
    this.text(g, String(all.index + 1).padStart(2, '0') + ' / ' + String(all.count).padStart(2, '0'), W - 44, 70, '600 22px ' + this.FONT, this.DIM, 'right');
    if (sc.t === 'hook') this.hook(g, v);
    else if (sc.t === 'counter') this.counter(g, v, t);
    else if (sc.t === 'takeaway' && v.text) this.takeaway(g, v);
    if (sc.t === 'outro') this.outro(g, all.title, sc.n);
    else if (sc.n) this.subtitles(g, shot, t);
    // 进度条
    g.fillStyle = 'rgba(255,255,255,.18)'; this.round(g, 36, H - 46, W - 72, 6, 3); g.fill();
    g.fillStyle = this.LIME; this.round(g, 36, H - 46, Math.max(8, (W - 72) * Math.min(1, all.t / all.end)), 6, 3); g.fill();
    // 每一镜从黑场淡入
    const a = 1 - Math.min(1, t / .45);
    if (a > 0) { g.fillStyle = 'rgba(7,8,20,' + a.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
  },

  /** 等一个 <video> 能播 */
  ready(v) {
    return new Promise((res) => {
      if (!v || v.readyState >= 3) return res();
      const ok = () => { v.removeEventListener('canplaythrough', ok); v.removeEventListener('canplay', ok); res(); };
      v.addEventListener('canplaythrough', ok); v.addEventListener('canplay', ok);
      setTimeout(ok, 8000);
    });
  },

  /**
   * 把一集录成一条视频，返回 Blob（video/webm）。
   * shots：[{ sc, video, audio, dur }]；canvas：画到哪块画布上（录的就是它，放在页面上就是实时预览）；
   * ctx：现成的 AudioContext（没有就新开一个）；monitor：合成的时候要不要外放解说
   */
  async run({ shots, title, canvas, ctx, monitor = true, onProgress, signal }) {
    if (!this.supported()) throw new Error('这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试');
    if (!Array.isArray(shots) || !shots.length) throw new Error('没有可合成的镜头');
    const W = this.W, H = this.H, g = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    if (ctx.state !== 'running') throw new Error('浏览器没有打开声音（要用来给解说计时）：点一下页面，再试一次');
    await Promise.all(shots.map((s) => this.ready(s.video)));
    const type = this.mime();
    // 声音走两条线：一条外放，一条进录音
    const master = ctx.createGain(); master.gain.value = monitor ? 1 : 0;
    const rec = ctx.createMediaStreamDestination();
    master.connect(ctx.destination); master.connect(rec);
    const stream = canvas.captureStream(this.FPS);
    rec.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 3000000, audioBitsPerSecond: 128000 } : undefined);
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const recorded = new Promise((res, rej) => { mr.onstop = () => res(new Blob(chunks, { type: (type || 'video/webm').split(';')[0] })); mr.onerror = () => rej(new Error('录制的时候出了错')); });
    // 时间表：片头 0.5 秒，片尾停 1.2 秒
    const PRE = 0.5, TAIL = 1.2;
    let at = PRE;
    const plan = shots.map((s) => { const row = { start: at }; at += s.dur; return row; });
    const end = at + TAIL, t0 = ctx.currentTime, sources = [];
    const stopAll = () => { sources.forEach((n) => { try { n.stop(); } catch (e) { /* 已经停了 */ } }); shots.forEach((s) => { if (s.video) { s.video.onended = null; try { s.video.pause(); } catch (e) { /* ignore */ } } }); };
    const BG = '合成的时候页面不在前台（被切走、最小化或者被别的窗口挡住了），浏览器不再给它出画面，录制停了。让这个页面留在前台，再点一次「接着合成视频」（画面和配音都备好了，不用重新生成）';
    let dead = false, fail = null, rejectRun = null, last = performance.now();
    const finish = (err) => {
      if (dead) return;
      dead = true;
      clearInterval(watch);
      document.removeEventListener('visibilitychange', onHide);
      if (signal) signal.removeEventListener('abort', onAbort);
      stopAll();
      if (mr.state !== 'inactive') mr.stop();
      try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* 已经停了 */ } // 画面、声音的轨道放手：不然一直占着摄像头、声卡那边的资源
      if (err) rejectRun(err);
    };
    const backgrounded = () => { if (dead) return; fail = Object.assign(new Error(BG), { name: 'VisibilityError' }); finish(fail); };
    const onHide = () => { if (document.hidden) backgrounded(); };
    // 有的环境页面自称「可见」，其实一帧都不出（嵌在别的软件里的浏览器、被挡住的窗口）：超过 4 秒没画过一帧，同样按「不在前台」处理
    const watch = setInterval(() => { if (!dead && performance.now() - last > 4000) backgrounded(); }, 1000);
    const onAbort = () => { fail = Object.assign(new Error('已取消'), { name: 'AbortError' }); finish(fail); };
    document.addEventListener('visibilitychange', onHide);
    if (signal) { signal.addEventListener('abort', onAbort); if (signal.aborted) onAbort(); }
    if (dead) throw fail;

    this.draw(g, shots[0], 0, { t: 0, end, index: 0, count: shots.length, title }); // 先画上第一帧
    mr.start(); // 整段录完再交：这样浏览器会把时长和索引写进文件（边录边交的「直播式」文件没有时长，进度条拖不动）
    shots.forEach((s, i) => { // 解说按时间表排好
      if (!s.audio) return;
      const n = ctx.createBufferSource(); n.buffer = s.audio; n.connect(master);
      n.start(t0 + plan[i].start + 0.2); sources.push(n);
    });
    const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
    let cur = -1;
    const loop = (async () => {
      for (;;) {
        await frame();
        if (dead) return;
        last = performance.now();
        const t = ctx.currentTime - t0;
        let k = plan.length - 1;
        while (k > 0 && t < plan[k].start) k--;
        if (k !== cur) { // 换了一镜：画面从头放
          cur = k;
          shots.forEach((s, i) => {
            if (!s.video) return;
            if (i === k) { try { s.video.currentTime = 0; } catch (e) { /* ignore */ } s.video.play().catch(() => {}); } else s.video.pause();
          });
        }
        if (t >= end) break;
        this.draw(g, shots[k], t - plan[k].start, { t, end, index: k, count: shots.length, title });
        if (onProgress) onProgress(Math.min(1, t / end));
      }
      finish(null);
    })();
    await Promise.race([loop, new Promise((_, rej) => { rejectRun = rej; })]);
    let blob = await this.fix(await recorded, end * 1000);
    if (!blob || !blob.size) throw new Error('录出来的视频是空的。换个浏览器（Chrome、Edge）再试一次，画面和配音都还在，不用重新生成');
    shots.forEach((s) => { if (s.video) { try { s.video.pause(); s.video.removeAttribute('src'); s.video.load(); } catch (e) { /* ignore */ } } });
    return blob;
  },

  /** 录出来的文件要是没有时长（有的浏览器始终写「直播式」的 WebM），把时长补进去；补不了就原样交回 */
  async fix(blob, expectMs) {
    try {
      const u8 = new Uint8Array(await blob.arrayBuffer());
      return new Blob([this.withDuration(u8, expectMs)], { type: blob.type || 'video/webm' });
    } catch (e) { return blob; }
  },

  /**
   * 给 WebM 补时长，返回新的字节数组（文件本来就有时长、或者补不了，就原样返回）。
   * 直播式的 WebM：Segment 和 Cluster 的长度都「未知」，靠下一个元素的 ID 分界；没有 SeekHead，所以往 Info 里插字节不会挪坏别人的位置。
   * ms 没给的话，就取最后一个数据块的时间戳再加两帧
   */
  withDuration(u8, ms) {
    const N = u8.length;
    const vint = (pos, id) => { // EBML 变长整数：id=true 读的是元素 ID；长度未知时 v 是 -1
      let len = 1, mask = 0x80;
      while (len <= 8 && pos + len <= N && !(u8[pos] & mask)) { mask >>= 1; len++; }
      if (len > 8 || pos + len > N) return null;
      let v = id ? u8[pos] : u8[pos] & (mask - 1);
      for (let k = 1; k < len; k++) v = v * 256 + u8[pos + k];
      return { v: (!id && v === Math.pow(2, 7 * len) - 1) ? -1 : v, n: len };
    };
    const int = (pos, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 256 + u8[pos + k]; return v; };
    const TOP = [0x1F43B675, 0x1C53BB6B, 0x1549A966, 0x1654AE6B, 0x114D9B74];
    let pos = 0, segEnd = N, info = null, lastMs = 0, seekHead = false;
    while (pos < N) {
      const id = vint(pos, true), sz = id && vint(pos + id.n, false);
      if (!id || !sz) break;
      const body = pos + id.n + sz.n, size = sz.v, end = size < 0 ? segEnd : body + size;
      if (id.v === 0x18538067) { segEnd = end; pos = body; continue; } // Segment：往里走一层
      if (id.v === 0x114D9B74) seekHead = true;
      if (id.v === 0x1549A966 && !info) { info = { head: pos, body, size }; pos = end; continue; }
      if (id.v === 0x1F43B675) { // Cluster：里面是 Timecode（毫秒）和一串数据块（相对时间戳，毫秒）
        let p = body, tc = 0;
        const mark = (b) => { const t = vint(b, false); if (t) lastMs = Math.max(lastMs, tc + int(b + t.n, 2)); };
        while (p < end) {
          const cid = vint(p, true), cs = cid && vint(p + cid.n, false);
          if (!cid || !cs || TOP.includes(cid.v)) break; // 上一个 Cluster 到这里结束
          const cb = p + cid.n + cs.n;
          if (cid.v === 0xE7) tc = int(cb, cs.v);
          else if (cid.v === 0xA3) mark(cb); // SimpleBlock：轨号、相对时间戳（2 字节）、标志、数据
          else if (cid.v === 0xA0) { const bid = vint(cb, true), bs = bid && vint(cb + bid.n, false); if (bid && bid.v === 0xA1 && bs) mark(cb + bid.n + bs.n); } // BlockGroup 里的 Block：格式同上
          p = cs.v < 0 ? end : cb + cs.v;
        }
        pos = p;
        continue;
      }
      pos = end;
    }
    if (!info || !(lastMs > 0)) return u8;
    const dur = Math.max(0, Math.round(ms || lastMs + Math.round(2000 / this.FPS)));
    for (let at = info.body, stop = info.body + info.size; at < stop;) { // 已经有时长（整段录完再交的那种）：只改值
      const cid = vint(at, true), cs = cid && vint(at + cid.n, false);
      if (!cid || !cs) break;
      if (cid.v === 0x4489) return u8; // 浏览器自己算过时长了，以它为准
      at += cid.n + cs.n + cs.v;
    }
    if (seekHead) return u8; // 带 SeekHead 的文件记着别的元素的位置，插字节会把它们挪坏：不动它
    const el = new Uint8Array(11); // Duration：ID 0x4489，长度 8，64 位浮点
    el.set([0x44, 0x89, 0x88]);
    new DataView(el.buffer).setFloat64(3, dur, false);
    const grown = info.size + el.length;
    let len = 1; // 新的 Info 长度要用几个字节写（全 1 留给「长度未知」）
    while (grown > Math.pow(2, 7 * len) - 2) len++;
    const sizeField = new Uint8Array(len);
    sizeField[0] = (0x80 >> (len - 1)) | Math.floor(grown / Math.pow(256, len - 1));
    for (let k = 1; k < len; k++) sizeField[k] = Math.floor(grown / Math.pow(256, len - 1 - k)) & 255;
    const out = new Uint8Array(N + len - (info.body - info.head - 4) + el.length);
    out.set(u8.subarray(0, info.head + 4), 0); // EBML 头 + Segment 头 + Info 的 ID
    out.set(sizeField, info.head + 4);
    out.set(u8.subarray(info.body, info.body + info.size), info.head + 4 + len);
    out.set(el, info.head + 4 + len + info.size);
    out.set(u8.subarray(info.body + info.size), info.head + 4 + len + info.size + el.length);
    return out;
  },
};
