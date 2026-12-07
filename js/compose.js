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
  PRE: 0.5, TAIL: 1.2, LEAD: 0.2, CPS: 4.4, MIN: 2.5, // 片头停多久、片尾停多久、每一镜开口前等多久；没有声音时按每秒 4.4 个字估，一镜最短 2.5 秒
  FONT: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC",system-ui,sans-serif',
  LIME: '#D8FF3E', INK: '#F5F7FF', DIM: 'rgba(245,247,255,.66)', BG: '#070814',
  VOICE_RMS: 0.1, BED_RMS: 0.034, // 音量统一：解说的平均音量对到 −20 dB，配乐（没压低的时候）对到 −29 dB
  MP4: ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.64001F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'], // 先试最通用的 H.264 + AAC：抖音、红果、B 站都认
  WEBM: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'],
  /** 画面比例：竖屏是本来的一块舞台（720×1280）；方形、横屏是把这块舞台整个缩小放到中间，两边垫上糊开的同一帧画面。叠在上面的标题、字幕一点不用改 */
  RATIOS: { '9:16': { W: 720, H: 1280 }, '1:1': { W: 960, H: 960 }, '16:9': { W: 1280, H: 720 } },

  supported() {
    return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!(window.AudioContext || window.webkitAudioContext);
  },
  /**
   * 浏览器能录哪种格式：先问能不能录 MP4（抖音、红果、B 站都认），不能就退回 WebM。
   * isOk：MediaRecorder.isTypeSupported；mp4 传 false 就只要 WebM。
   * 返回 { mime, kind: mp4 | webm | '', why: ok（录到了 MP4）| off（没要 MP4）| browser（这个浏览器录不了 MP4）| none }
   */
  pickType(isOk, { mp4 = true } = {}) {
    const ask = (list, kind) => {
      const mime = list.find((m) => { try { return !!isOk(m); } catch (e) { return false; } });
      return mime ? { mime, kind } : null;
    };
    const hit = (mp4 ? ask(this.MP4, 'mp4') : null) || ask(this.WEBM, 'webm');
    return hit ? Object.assign(hit, { why: hit.kind === 'mp4' ? 'ok' : mp4 ? 'browser' : 'off' }) : { mime: '', kind: '', why: 'none' };
  },
  /** 浏览器能录哪种：能录 MP4 就 MP4，不能就 WebM（优先 VP9） */
  mime() {
    return typeof MediaRecorder === 'undefined' ? '' : this.pickType((m) => MediaRecorder.isTypeSupported(m)).mime;
  },
  /** 某一种画面比例下，画布多大、竖屏的舞台摆在哪（k：缩放倍数；bar：要不要垫两边） */
  layout(ratio) {
    const R = this.RATIOS[ratio] || this.RATIOS['9:16'], k = Math.min(R.W / this.W, R.H / this.H), w = this.W * k, h = this.H * k;
    return { ratio: R === this.RATIOS[ratio] ? ratio : '9:16', W: R.W, H: R.H, k, w, h, x: (R.W - w) / 2, y: (R.H - h) / 2, bar: k < 1 && R.W / R.H !== this.W / this.H };
  },
  /** 一镜多长：有声音按声音算，没声音按字数估（每秒 4.4 个字），说完停 GAP，最短 MIN 秒 */
  shotDur(say, text) { return Math.max(this.MIN, ((say > 0 ? say : 0) || String(text || '').length / this.CPS) + this.GAP); },
  /**
   * 成片的时间表（字幕文件、封面取哪一帧、出片前的检查都靠它）。shots：[{ sc, audio, dur }]，和 run() 用的同一份。
   * 每一镜记 { t, n 解说, dur 这一镜几秒, say 解说多长, voice 有没有声音 }；有声音的按声音的真实长度，没有的按字数估
   */
  timeline(shots) {
    let at = this.PRE;
    const rows = (shots || []).map((s) => {
      const say = s.audio ? Number(s.audio.duration) || 0 : 0, dur = s.dur || this.shotDur(say, s.sc && s.sc.n);
      at += dur;
      return { t: (s.sc && s.sc.t) || '', n: String((s.sc && s.sc.n) || ''), dur, say, voice: s.audio ? 1 : 0 };
    });
    return { v: 1, total: at + this.TAIL, shots: rows };
  },
  /** 时间表上每一镜的起止：{ i, t, text, start, end, dur, voice: [开口, 说完] | null（这一镜没解说） } */
  rows(tl) {
    let at = tl && tl.pre != null ? tl.pre : this.PRE;
    return ((tl && tl.shots) || []).map((s, i) => {
      const text = String((s && s.n) || ''), dur = (s && s.dur) || this.shotDur(0, text), row = { i, t: (s && s.t) || '', text, dur, start: at, end: at + dur, voice: null };
      if (text) row.voice = [at + this.LEAD, at + this.LEAD + ((s && s.say) || text.length / this.CPS)];
      at = row.end;
      return row;
    });
  },
  /** 成片没留下时间表（老作品、视频 agent 出的）：按字数估一份。知道成片多长的话，整体拉到一样长 */
  estimate(ep, seconds) {
    const base = this.timeline(((ep && ep.scenes) || []).map((sc) => ({ sc, audio: null }))), body = base.total - this.PRE - this.TAIL, room = seconds - this.PRE - this.TAIL;
    const k = seconds > 1 && room > 1 ? room / body : 1; // 片头片尾不跟着拉伸，只把每一镜整体拉到成片那么长
    return Object.assign(k === 1 ? base : { v: 1, total: seconds, est: 1, shots: base.shots.map((s) => Object.assign({}, s, { dur: s.dur * k, say: s.say * k })) }, { est: 1 });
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

  /** 画某一镜的第 t 秒：竖屏直接画；方形、横屏先把竖屏的舞台缩小摆到正中，两边垫上糊开的画面（见 layout） */
  draw(g, shot, t, all) {
    const L = (all && all.layout) || this.layout('9:16');
    if (!L.bar) return this.stage(g, shot, t, all);
    this.backdrop(g, shot, L);
    g.save();
    g.beginPath(); g.rect(L.x, L.y, L.w, L.h); g.clip();
    g.translate(L.x, L.y); g.scale(L.k, L.k);
    this.stage(g, shot, t, all);
    g.restore();
  },

  /** 方形、横屏时舞台两边的底：同一帧画面缩到很小再放大两道（等于糊开了），上面压一层暗，不抢中间的画面。哪里的画布都支持 */
  backdrop(g, shot, L) {
    g.shadowBlur = 0; g.globalAlpha = 1;
    g.fillStyle = this.BG; g.fillRect(0, 0, L.W, L.H);
    const v = shot.video;
    if (!v || !v.videoWidth || typeof document === 'undefined') return;
    if (!this.blur) this.blur = [document.createElement('canvas'), document.createElement('canvas')];
    const [a, b] = this.blur, aw = 32, bw = 192, ah = Math.max(2, Math.round(aw * v.videoHeight / v.videoWidth)), bh = Math.max(2, Math.round(bw * v.videoHeight / v.videoWidth));
    if (a.width !== aw || a.height !== ah) { a.width = aw; a.height = ah; }
    if (b.width !== bw || b.height !== bh) { b.width = bw; b.height = bh; }
    const ga = a.getContext('2d'), gb = b.getContext('2d');
    ga.imageSmoothingEnabled = true; ga.drawImage(v, 0, 0, aw, ah);
    gb.imageSmoothingEnabled = true; gb.drawImage(a, 0, 0, bw, bh);
    const s = Math.max(L.W / bw, L.H / bh);
    g.imageSmoothingEnabled = true;
    g.drawImage(b, (L.W - bw * s) / 2, (L.H - bh * s) / 2, bw * s, bh * s);
    g.fillStyle = 'rgba(7,8,20,.42)'; g.fillRect(0, 0, L.W, L.H);
  },

  /** 竖屏舞台（720×1280）上某一镜的第 t 秒 */
  stage(g, shot, t, all) {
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
   * 把一集录成一条视频，返回 Blob（能录 MP4 就是 MP4，不然是 WebM）。
   * shots：[{ sc, video, audio, dur }]；canvas：画到哪块画布上（录的就是它，放在页面上就是实时预览）；
   * ctx：现成的 AudioContext（没有就新开一个）；monitor：合成的时候要不要外放解说
   * ratio：画面比例（9:16 / 1:1 / 16:9）；bed：{ style, bpm } 配乐（不要就不给）；
   * loud：音量统一（每一镜的解说一样响，合完限一道峰）；mp4：要不要优先录成 MP4
   */
  async run({ shots, title, canvas, ctx, monitor = true, onProgress, signal, ratio, bed, loud = false, duck = true, mp4 = true }) {
    if (!this.supported()) throw new Error('这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试');
    if (!Array.isArray(shots) || !shots.length) throw new Error('没有可合成的镜头');
    const L = this.layout(ratio), g = canvas.getContext('2d');
    canvas.width = L.W; canvas.height = L.H;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    if (ctx.state !== 'running') throw new Error('浏览器没有打开声音（要用来给解说计时）：点一下页面，再试一次');
    await Promise.all(shots.map((s) => this.ready(s.video)));
    const type = this.pickType((m) => MediaRecorder.isTypeSupported(m), { mp4 }).mime;
    // 声音走两条线：一条外放（mon 管着响不响），一条进录音。out 是最后的出口
    const rec = ctx.createMediaStreamDestination();
    const out = ctx.createGain(); out.gain.value = 1;
    const mon = ctx.createGain(); mon.gain.value = monitor ? 1 : 0;
    out.connect(rec); out.connect(mon); mon.connect(ctx.destination);
    const vBus = ctx.createGain(); // 解说都汇到这里
    let mix = out; // 配乐接到这里
    if (loud) { // 音量统一：解说先压一遍（轻的抬、响的收），人声和配乐合完再限一道峰，加在一起也不炸
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .003; lim.release.value = .1;
      vBus.connect(comp); comp.connect(lim); lim.connect(out); mix = lim;
    } else vBus.connect(out);
    const stream = canvas.captureStream(this.FPS);
    rec.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 3000000, audioBitsPerSecond: 128000 } : undefined);
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const recorded = new Promise((res, rej) => { mr.onstop = () => res(new Blob(chunks, { type: (type || 'video/webm').split(';')[0] })); mr.onerror = () => rej(new Error('录制的时候出了错')); });
    // 时间表：片头 PRE 秒，一镜接一镜，片尾停 TAIL 秒
    let at = this.PRE;
    const plan = shots.map((s) => { const row = { start: at }; at += s.dur; return row; });
    const end = at + this.TAIL;
    let bedBuf = null;
    if (bed && bed.style) bedBuf = await this.renderBed(bed.style, bed.bpm, end); // 配乐先离线算好（几秒），录的时候当成一段现成的声音放
    const t0 = ctx.currentTime, sources = [];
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

    this.draw(g, shots[0], 0, { t: 0, end, index: 0, count: shots.length, title, layout: L }); // 先画上第一帧
    mr.start(); // 整段录完再交：这样浏览器会把时长和索引写进文件（边录边交的「直播式」文件没有时长，进度条拖不动）
    const gains = loud ? this.loudGains(shots.map((s) => (s.audio ? this.level(s.audio) : null))) : null;
    shots.forEach((s, i) => { // 解说按时间表排好
      if (!s.audio) return;
      const n = ctx.createBufferSource(); n.buffer = s.audio;
      const gi = ctx.createGain(); gi.gain.value = gains && gains[i] != null ? gains[i] : 1; // 音量统一：这一镜该抬还是该收
      n.connect(gi); gi.connect(vBus);
      n.start(t0 + plan[i].start + this.LEAD); sources.push(n);
    });
    if (bedBuf) { // 配乐：人声说话的时候自动压低，说完再回来（什么时候压、压多少见 duckCurve）
      const lv = this.level(bedBuf), src = ctx.createBufferSource(), dg = ctx.createGain(), bg = ctx.createGain();
      src.buffer = bedBuf;
      const speak = shots.map((s, i) => (s.audio ? { start: plan[i].start + this.LEAD, end: plan[i].start + this.LEAD + s.audio.duration } : null)).filter(Boolean);
      const pts = this.duckCurve(speak, end);
      pts.forEach((p, k) => (k ? dg.gain.linearRampToValueAtTime(p.g, t0 + p.t) : dg.gain.setValueAtTime(p.g, t0 + p.t)));
      bg.gain.value = Math.min(4, this.BED_RMS / (lv.rms || 1e-6)); // 配乐整体多响：没压低的时候比解说低 9 dB 上下
      src.connect(dg); dg.connect(bg); bg.connect(mix);
      src.start(t0); src.stop(t0 + end + .1); sources.push(src);
    }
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
        this.draw(g, shots[k], t - plan[k].start, { t, end, index: k, count: shots.length, title, layout: L });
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

  /** 录出来的文件要是没有时长（有的浏览器始终写「直播式」的 WebM），把时长补进去；补不了就原样交回。MP4 自己带着时长，不动它 */
  async fix(blob, expectMs) {
    if (/mp4|quicktime/.test(blob.type || '')) return blob;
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

  /* ---------- 成片里的配乐：什么时候压低、音量统一 ---------- */
  /**
   * 配乐什么时候压低、压多少（纯计算，给配乐那个音量节点排时间表用）。
   * speak：每一段人声的 [开口, 说完]（秒，从成片开头算）；total：成片多长。
   * 开口前 lead 秒就压到 db 这么低（往下压用 attack 秒），说完用 release 秒回升；两段人声隔得比 gap 还近，就当一段，不用来回抖。
   * 返回 [{ t, g }]：时间从小到大，g 是配乐的音量（1 不压），两点之间走直线
   */
  duckCurve(speak, total, { db = 14, attack = .18, release = .45, lead = .12, gap = .25 } = {}) {
    const duck = Math.pow(10, -db / 20), up = (1 - duck) / release, T = Math.max(0, total);
    const list = (speak || []).map((s) => ({ start: Math.max(0, Math.min(T, s.start)), end: Math.max(0, Math.min(T, s.end)) })).filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
    const merged = [];
    list.forEach((s) => { const last = merged[merged.length - 1]; if (last && s.start - last.end <= gap) last.end = Math.max(last.end, s.end); else merged.push({ start: s.start, end: s.end }); });
    const pts = [{ t: 0, g: 1 }], put = (t, g) => { t = Math.max(0, Math.min(T, t)); const last = pts[pts.length - 1]; if (t > last.t + 1e-6) pts.push({ t, g }); else last.g = g; };
    let cur = 1, at = 0; // 现在的音量、现在到第几秒
    for (const s of merged) {
      const back = s.start - lead - attack, down = Math.max(back, at);
      if (back > at && cur < 1) { // 两段人声之间：先往回升，能回多少回多少，到该往下压的时候为止
        const peak = Math.min(1, cur + up * (back - at));
        if (peak > cur) put(at + (peak - cur) / up, peak);
        put(back, peak); cur = peak;
      }
      put(down, cur); put(s.start - lead, duck); put(s.end, duck); // 往下压（attack 秒压到位），压着直到说完
      cur = duck; at = s.end;
    }
    if (merged.length) put(at + release, Math.min(1, duck + up * Math.max(0, T - at))); // 说完了：回升
    return pts;
  },

  /** 一段声音的平均音量（RMS）和峰值：几个声道都算；太长就隔几个点取一个 */
  level(buf) {
    if (!buf || !buf.length) return { rms: 0, peak: 0 };
    const ch = buf.numberOfChannels || 1, n = buf.length, step = Math.max(1, Math.floor(n * ch / 200000));
    let sum = 0, cnt = 0, peak = 0;
    for (let c = 0; c < ch; c++) {
      const d = buf.getChannelData(c);
      for (let i = c % step; i < n; i += step) { const v = d[i]; sum += v * v; cnt++; if (v > peak) peak = v; else if (-v > peak) peak = -v; }
    }
    return { rms: Math.sqrt(sum / Math.max(1, cnt)), peak };
  },

  /** 音量统一：每一镜的解说按它自己的平均音量算增益，响的收一点、轻的抬一点，每一镜一样响；峰值不许顶到头（不削波）。几乎没声音的那镜不动，免得把底噪放大 */
  loudGains(list, { target = this.VOICE_RMS, limit = .95, floor = 1e-4 } = {}) {
    return (list || []).map((l) => (l && l.rms > floor ? Math.min(target / l.rms, l.peak > 0 ? limit / l.peak : 1) : 1));
  },

  /* ---------- 配乐：Web Audio 离线合成（零素材，不依赖任何文件） ---------- */
  CHORDS: {
    lofi: [{ root: 53, notes: [53, 57, 60, 64] }, { root: 52, notes: [52, 55, 59, 62] }, { root: 50, notes: [50, 53, 57, 60] }, { root: 48, notes: [48, 52, 55, 59] }], // Fmaj7 Em7 Dm7 Cmaj7
    rap: [{ root: 45, notes: [57, 60, 64] }, { root: 45, notes: [57, 60, 64] }, { root: 41, notes: [53, 57, 60] }, { root: 43, notes: [55, 59, 62] }],
    trap: [{ root: 45, notes: [57, 60, 64, 67] }, { root: 43, notes: [55, 59, 62, 67] }, { root: 41, notes: [53, 57, 60, 65] }, { root: 43, notes: [55, 59, 62, 67] }],
    house: [{ root: 45, notes: [57, 60, 64] }, { root: 41, notes: [53, 57, 60, 64] }, { root: 48, notes: [60, 64, 67] }, { root: 43, notes: [55, 59, 62, 66] }],
  },
  ARP: [0, null, 2, null, 1, null, 3, 2, null, 1, null, 2, 3, null, 1, null],
  freq(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  /** 每一格自己的「随机数」：同一个位置每次都一样，录出来的配乐是确定的 */
  rnd(s) { return Math.abs(Math.sin(s * 12.9898 + 4.1) * 43758.5453) % 1; },

  /**
   * 配乐的音符表（纯数据）：16 分音符一格，4 小节一循环。style：lofi（轻柔垫乐）/ rap / trap / house；bpm 快慢；seconds 要多长。
   * 每一条 { t 第几秒, type 哪个乐器, v 多重, midi 音高, d 多长 }。编法和刷刷页的垫乐（js/bgm.js）是一套
   */
  bedNotes(style, bpm, seconds) {
    const b = Number(bpm), step = 60 / (b >= 60 && b <= 140 ? b : 80) / 4, chords = this.CHORDS[style] || this.CHORDS.lofi, barLen = step * 16, out = [], n = Math.max(0, Math.ceil((seconds || 0) / step));
    for (let s = 0; s < n; s++) {
      const i = s % 16, bar = Math.floor(s / 16) % chords.length, ch = chords[bar], t = s * step + (i % 2 ? .018 : 0), r = this.rnd(s);
      const add = (dt, type, v, o) => out.push(Object.assign({ t: t + dt, type, v }, o || {}));
      const kick = (v) => add(0, 'kick', v), hat = (v, d) => add(0, 'hat', v, { d }), rim = (v) => add(0, 'rim', v), snare = (v) => add(0, 'snare', v), clap = (v) => add(0, 'clap', v), bass = (m, v) => add(0, 'bass', v, { midi: m }), b808 = (m, len) => add(0, 'bass808', 1, { midi: m, len }), stab = (v) => ch.notes.forEach((m) => add(0, 'stab', v, { midi: m }));
      if (style === 'house') { // 四拍落地 + 反拍开镲，贝斯让位给人声
        if (i % 4 === 0) kick(.82);
        if (i === 4 || i === 12) clap(.26);
        if (i % 4 === 2) hat(.2, .14); else if (i % 2 === 0) hat(.05, .035);
        if (i % 4 === 2) bass(ch.root - 12, .34);
        if (i === 0 || i === 7 || i === 11) stab(.15);
      } else if (style === 'trap') { // 半速军鼓 + 密集踩镲 + 长 808
        if (i === 0 || i === 7 || i === 10) { kick(.9); b808(ch.root - 12, i === 10 ? .9 : .5); }
        if (i === 8) snare(.5);
        if (i >= 12) hat(i >= 14 ? .15 : .09, .035); else if (i % 2 === 0) hat(i % 4 === 2 ? .16 : .09, .035);
        if (i === 0) stab(.13);
      } else if (style === 'rap') {
        if (i === 0 || i === 7 || i === 10) kick(.9);
        if (i === 4 || i === 12) snare(.42);
        if (i % 2 === 0) hat(i % 4 === 2 ? .16 : .09, .035);
        if (i === 0 || i === 3 || i === 10) b808(ch.root - 12, i === 10 ? .9 : .55);
        if (i === 0 || i === 6 || i === 11) stab(.18);
      } else { // lofi：垫乐
        if (i === 0 || i === 8 || (i === 11 && bar % 2 === 1)) kick(.55);
        if (i === 4 || i === 12) rim(.2);
        if (i % 2 === 0) hat(i % 4 === 2 ? .11 : .055, .035);
        if (i === 0 || i === 8 || (i === 14 && bar === 3)) bass(ch.root - 12, .3);
        if (i === 0) ch.notes.forEach((m) => add(0, 'pad', 1, { midi: m, d: barLen }));
        const a = this.ARP[i];
        if (a !== null && r > .12) add(0, 'pluck', .1 + r * .06, { midi: ch.notes[a] + 12 });
      }
    }
    return out;
  },

  /** 把成片的配乐先离线合成好（OfflineAudioContext）：整段一次算完，不靠定时器，页面卡一下也不会掉拍。算不出来就返回 null（成片照样录，只是没配乐） */
  async renderBed(style, bpm, seconds) {
    const OAC = typeof window !== 'undefined' && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    if (!OAC || !(seconds > 0)) return null;
    try {
      const rate = 44100, ctx = new OAC(2, Math.ceil(rate * (seconds + .6)), rate);
      const out = ctx.createGain(); // 开头淡入、结尾淡出
      out.gain.setValueAtTime(0, 0); out.gain.linearRampToValueAtTime(.34, Math.min(.6, seconds / 4));
      out.gain.setValueAtTime(.34, Math.max(.6, seconds - 1.6)); out.gain.linearRampToValueAtTime(0, seconds + .3);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5600;
      out.connect(lp); lp.connect(ctx.destination);
      const nb = ctx.createBuffer(1, rate * 2, rate), nd = nb.getChannelData(0); // 白噪声：鼓和镲都拿它过滤波器做
      let seed = 7;
      for (let i = 0; i < nd.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; nd[i] = seed / 2147483648 - 1; }
      for (const e of this.bedNotes(style, bpm, seconds)) if (e.t < seconds) this.voice(ctx, out, e, nb);
      return await ctx.startRendering();
    } catch (e) { return null; }
  },

  /** 一个音符：照 js/bgm.js 里的配方（鼓、镲是白噪声过滤波器，其余是振荡器），画到给定的 ctx 里去 */
  voice(ctx, out, e, noise) {
    const t = e.t, v = e.v;
    const env = (at, a, d, peak) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), at + a); g.gain.exponentialRampToValueAtTime(.0001, at + a + d); g.connect(out); return g; };
    const burst = (at, len) => { const n = ctx.createBufferSource(); n.buffer = noise; n.start(at); n.stop(at + len); return n; };
    const filt = (node, type, f, q) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; node.connect(x); return x; };
    const osc = (at, type, f, stop) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(at); o.stop(at + stop); return o; };
    switch (e.type) {
      case 'kick': { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + .13); o.connect(env(t, .004, .3, v)); o.start(t); o.stop(t + .35); break; }
      case 'rim': filt(burst(t, 1.2), 'bandpass', 1900, .8).connect(env(t, .002, .08, v)); break;
      case 'snare': { filt(burst(t, 1.2), 'highpass', 1400).connect(env(t, .002, .14, v)); osc(t, 'triangle', 190, .12).connect(env(t, .002, .09, v * .5)); break; }
      case 'hat': filt(burst(t, 1.2), 'highpass', 7200).connect(env(t, .001, e.d || .035, v)); break;
      case 'clap': [0, .012, .026].forEach((off, i) => filt(burst(t + off, .3), 'bandpass', 1150, .9).connect(env(t + off, .001, i === 2 ? .11 : .02, v))); break;
      case 'bass': { const f = this.freq(e.midi), g = env(t, .012, .5, v), g2 = ctx.createGain(); g2.gain.value = .25; osc(t, 'sine', f, .55).connect(g); osc(t, 'triangle', f, .55).connect(g2); g2.connect(g); break; }
      case 'bass808': {
        const f = this.freq(e.midi), o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + .06);
        const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .01); g.gain.setValueAtTime(.55, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + e.len);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
        o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + e.len + .05); break;
      }
      case 'pad': {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
        const g = ctx.createGain(), d = e.d;
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.09, t + .7); g.gain.setValueAtTime(.09, t + d - .5); g.gain.linearRampToValueAtTime(.0001, t + d + .5);
        lp.connect(g); g.connect(out);
        [[-5, 'triangle', .4], [5, 'sine', .5]].forEach(([cents, type, level]) => { const og = ctx.createGain(); og.gain.value = level; osc(t, type, this.freq(e.midi) * Math.pow(2, cents / 1200), d + .6).connect(og); og.connect(lp); });
        break;
      }
      case 'stab': {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(env(t, .005, .22, v));
        const og = ctx.createGain(); og.gain.value = .2; osc(t, 'square', this.freq(e.midi), .25).connect(og); og.connect(lp); break;
      }
      case 'pluck': {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3600, t); lp.frequency.exponentialRampToValueAtTime(900, t + .4);
        osc(t, 'triangle', this.freq(e.midi) * Math.pow(2, (this.rnd(Math.round(t * 100)) - .5) * 6 / 1200), .6).connect(lp); lp.connect(env(t, .004, .55, v)); break;
      }
    }
  },
};
