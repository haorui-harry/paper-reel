/* ============================================================
 * 宇宙狗 · 解说员（浏览器语音合成）
 * ------------------------------------------------------------
 * 零依赖：优先用系统自带的中文语音。
 * Chrome 会触发 onboundary -> 逐字卡拉 OK；Safari 不触发 -> 按字数估算。
 * 没有中文语音、或用户关掉声音时 -> 纯计时模式，字幕照常滚动。
 * 支持暂停 / 继续：能真正暂停的浏览器原地暂停，否则由播放器从当前这句重讲。
 * ============================================================ */
const Narrator = {
  supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  voices: [],
  voice: null,
  rate: 1,
  pitch: 1,
  muted: false,
  boundaryCapable: null,
  _seq: 0,
  cur: null,
  gestured: false, // 用户点过页面了没有：Chrome、Safari 规定没点过之前不许出声
  blocked: false, // 这一集是因为还没点过才无声的
  onWake: null, // 第一次点击：交给播放器从当前位置接上解说

  init() {
    const wake = () => { if (this.gestured) return; this.gestured = true; if (this.onWake) this.onWake(); };
    ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, wake, { capture: true, passive: true }));
    if (!this.supported) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices() || [];
      const saved = store.get('voiceURI', null), uri = typeof saved === 'string' ? saved : '';
      this.voice = (uri && this.voices.find((v) => v.voiceURI === uri)) || this.pickDefault();
    };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    // 某些浏览器需要“戳一下”才会加载语音列表
    setTimeout(() => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }, 300);
  },

  zhVoices() { return this.voices.filter((v) => /^zh/i.test(v.lang)); },

  pickDefault() {
    const zh = this.zhVoices();
    if (!zh.length) return this.voices[0] || null;
    const prefs = ['Tingting', '婷婷', 'Xiaoxiao', '晓晓', 'Google 普通话', 'Meijia', 'Huihui', 'Yaoyao', 'female', 'Female'];
    for (const p of prefs) { const v = zh.find((x) => x.name.includes(p)); if (v) return v; }
    return zh.find((v) => /CN/i.test(v.lang)) || zh[0];
  },

  setVoiceURI(uri) {
    this.voice = this.voices.find((v) => v.voiceURI === uri) || this.pickDefault();
    store.set('voiceURI', uri);
  },

  setMuted(m) {
    this.muted = !!m;
    // 正在朗读的那一句也要跟着静音 / 恢复
    if (this.cur && this.cur.u) this.cur.u.volume = this.muted ? 0 : 1;
    if (this.cur && this.cur.setMuted) this.cur.setMuted(this.muted); // 真人声解说走的是另一套：也要跟着静音
  },

  /**
   * 朗读一段文字。
   * cb: { onStart, onProgress(charIndex), onEnd(reason) }
   * opts: { from: 从第几个字开始念（拖进度条时不重新合成）; system: 强制用系统声音 }
   * 返回控制器 { cancel(), pause(), resume(), isPaused() }
   */
  speak(text, cb = {}, { from = 0, system = false } = {}) {
    if (!system && !this.muted && this.gestured && typeof Voice !== 'undefined' && Voice.use()) return Voice.speak(text, cb, { from }); // 开了真人声
    if (from) { // 只念后面的字，进度回调里再把偏移加回去
      const raw = cb.onProgress;
      cb = Object.assign({}, cb, { onProgress: raw ? (ci, how) => raw(ci + from, how) : undefined });
      text = text.slice(from);
    }
    const seq = ++this._seq;
    const len = text.length;
    const estMs = Math.max(900, (len * 215) / this.rate);
    let done = false, cancelled = false, started = false, mode = 'tts';
    let paused = false, pausedAt = 0, pausedTotal = 0;
    let timer = null, watchdog = null, startAt = 0;

    const cleanup = () => { clearInterval(timer); clearTimeout(watchdog); timer = watchdog = null; };
    const finish = (reason) => {
      if (done || cancelled) return;
      // 语音不可用 / 秒结束 / 被浏览器拦截：退回计时模式，保证节奏与字幕正常
      if (mode === 'tts' && reason !== 'cancel' && (reason === 'error' || !started || performance.now() - startAt < estMs * 0.35)) { startTimer(); return; }
      done = true; cleanup();
      if (Narrator.cur === ctl) Narrator.cur = null;
      if (cb.onEnd) cb.onEnd(reason);
    };
    /** 计时模式：按字数估算进度，用于无语音 / 无逐字事件的兜底 */
    const startTimer = () => {
      if (done || mode === 'timer') return;
      mode = 'timer'; cleanup();
      started = true; startAt = performance.now(); pausedTotal = 0;
      if (this.supported) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
      cb.onStart && cb.onStart('timer');
      if (paused) return;
      runTimer();
    };
    /** 计时模式的进度间隔 + 结束闹钟（暂停后按剩余时间重新上弦） */
    const runTimer = (delay = estMs + 120) => {
      timer = setInterval(() => {
        const p = clamp((performance.now() - pausedTotal - startAt) / estMs, 0, 0.97);
        cb.onProgress && cb.onProgress(Math.floor(p * len), 'timer');
      }, 70);
      watchdog = setTimeout(() => finish('end'), Math.max(200, delay));
    };
    const ctl = {
      u: null,
      cancel() {
        cancelled = true;
        cleanup();
        if (Narrator.cur === ctl) Narrator.cur = null;
        if (seq !== Narrator._seq) return; // 已被新的朗读取代，别误杀新的
        try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
        done = true;
      },
      pause() {
        if (done || cancelled || paused) return;
        paused = true;
        if (mode === 'timer') {
          pausedAt = performance.now();
          clearInterval(timer); clearTimeout(watchdog); timer = watchdog = null;
        } else {
          try { window.speechSynthesis && window.speechSynthesis.pause(); } catch (e) { /* ignore */ }
        }
      },
      resume() {
        if (!paused || done || cancelled) return;
        paused = false;
        if (mode === 'timer') {
          pausedTotal += performance.now() - pausedAt;
          runTimer(estMs + 120 - (performance.now() - pausedTotal - startAt));
        } else {
          try { window.speechSynthesis && window.speechSynthesis.resume(); } catch (e) { /* ignore */ }
        }
      },
      /** 浏览器是否真的停住了（Safari 的 pause() 不生效） */
      isPaused() { return paused && (mode === 'timer' || !!(window.speechSynthesis && window.speechSynthesis.paused)); },
    };
    Narrator.cur = ctl;

    // 从分享链接直接进来的访客还没点过页面，浏览器不许出声：先无声滚字幕，提示他点一下，点了再从当前位置接上
    if (!this.gestured && !this.muted) this.blocked = true;
    if (!this.gestured || !this.supported || this.muted || !this.voices.length) { startTimer(); return ctl; }

    const u = new SpeechSynthesisUtterance(text);
    ctl.u = u;
    if (this.voice) u.voice = this.voice;
    u.lang = (this.voice && this.voice.lang) || 'zh-CN';
    u.rate = this.rate; u.pitch = this.pitch; u.volume = this.muted ? 0 : 1;
    u.onstart = () => {
      if (done || mode !== 'tts') return;
      started = true;
      startAt = performance.now();
      cb.onStart && cb.onStart('tts');
      // 兜底计时：即便 boundary 不来，字幕也能动
      timer = setInterval(() => {
        if (this.boundaryCapable === true || paused) return; // 有逐字事件就不估算
        const p = clamp((performance.now() - startAt) / estMs, 0, 0.97);
        cb.onProgress && cb.onProgress(Math.floor(p * len), 'timer');
      }, 70);
      if (!paused) watchdog = setTimeout(() => finish('timeout'), estMs * 2.5 + 4000);
    };
    u.onboundary = (e) => {
      if (paused) return;
      if (typeof e.charIndex === 'number' && e.name !== 'sentence') {
        this.boundaryCapable = true;
        cb.onProgress && cb.onProgress(e.charIndex, 'boundary');
      }
    };
    u.onend = () => finish('end');
    u.onerror = (e) => { if (!cancelled) finish(e && e.error === 'interrupted' ? 'cancel' : 'error'); };

    // 队列里有东西才 cancel（Chrome 里无脑 cancel+speak 偶发吞掉新朗读）
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) { startTimer(); return ctl; }
    // 1.6s 还没开口：视为语音不可用，转计时模式
    setTimeout(() => { if (!started && !done) startTimer(); }, 1600);
    return ctl;
  },

  cancelAll() {
    this._seq++;
    this.cur = null;
    if (!this.supported) return;
    try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  },
};
