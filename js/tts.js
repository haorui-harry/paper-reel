/* ============================================================
 * PaperReel · 解说员（浏览器 TTS）
 * ------------------------------------------------------------
 * 零依赖：优先用系统自带中文语音（macOS 婷婷 / Chrome 普通话 等）。
 * Chrome 会触发 onboundary -> 真正的逐字卡拉 OK；
 * Safari 不触发 -> 按字数估算进度，字幕照样同步。
 * 没有任何中文语音时 -> 纯计时模式（字幕照常滚动）。
 *
 * 生产环境把这里替换成 MiniMax / DeepSeek / CosyVoice 的 TTS API 即可，
 * 返回带时间戳的音频 + 字幕文件。
 * ============================================================ */
const Narrator = {
  supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  voices: [],
  voice: null,
  rate: 1,
  pitch: 1,
  boundaryCapable: null,
  _seq: 0,

  init() {
    if (!this.supported) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices() || [];
      const saved = store.get('voiceURI', null);
      if (saved) this.voice = this.voices.find((v) => v.voiceURI === saved) || null;
      if (!this.voice) this.voice = this.pickDefault();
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
    const prefs = ['Tingting', '婷婷', 'Xiaoxiao', '晓晓', 'Google 普通话', 'Google 粤语', 'Meijia', 'Huihui', 'Yaoyao', 'female', 'Female', '女'];
    for (const p of prefs) { const v = zh.find((x) => x.name.includes(p)); if (v) return v; }
    return zh.find((v) => /CN/i.test(v.lang)) || zh[0];
  },

  setVoiceURI(uri) {
    this.voice = this.voices.find((v) => v.voiceURI === uri) || this.pickDefault();
    store.set('voiceURI', uri);
  },

  /**
   * 朗读一段文字。
   * cb: { onStart, onProgress(charIndex, source), onEnd(reason) }
   * 返回控制器 { cancel() }
   */
  speak(text, cb = {}) {
    const seq = ++this._seq;
    const len = text.length;
    const estMs = Math.max(900, (len * 215) / this.rate);
    let done = false, cancelled = false, started = false, mode = 'tts';
    let timer = null, watchdog = null, startAt = 0;

    const cleanup = () => { clearInterval(timer); clearTimeout(watchdog); };
    const finish = (reason) => {
      if (done || cancelled) return;
      // 语音不可用 / 秒结束 / 被浏览器拦截：退回计时模式，保证节奏与字幕正常
      if (mode === 'tts' && reason !== 'cancel' && (reason === 'error' || !started || performance.now() - startAt < estMs * 0.35)) { startTimer(); return; }
      done = true; cleanup();
      if (cb.onEnd) cb.onEnd(reason);
    };
    const ctl = {
      cancel() {
        cancelled = true;
        cleanup();
        if (seq !== Narrator._seq) return; // 已被新的朗读取代，别误杀新的
        try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
        done = true;
      },
    };
    /** 计时模式：按字数估算进度，用于无语音 / 无逐字事件的兜底 */
    const startTimer = () => {
      if (done || mode === 'timer') return;
      mode = 'timer'; cleanup();
      started = true; startAt = performance.now();
      if (this.supported) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
      cb.onStart && cb.onStart('timer');
      timer = setInterval(() => {
        const p = clamp((performance.now() - startAt) / estMs, 0, 0.97);
        cb.onProgress && cb.onProgress(Math.floor(p * len), 'timer');
      }, 70);
      watchdog = setTimeout(() => finish('end'), estMs + 120);
    };

    if (!this.supported || !this.voices.length) { startTimer(); return ctl; }

    const u = new SpeechSynthesisUtterance(text);
    if (this.voice) u.voice = this.voice;
    u.lang = (this.voice && this.voice.lang) || 'zh-CN';
    u.rate = this.rate; u.pitch = this.pitch;
    u.onstart = () => {
      if (done || mode !== 'tts') return;
      started = true;
      startAt = performance.now();
      cb.onStart && cb.onStart('tts');
      // 兜底计时：即便 boundary 不来，字幕也能动
      timer = setInterval(() => {
        if (this.boundaryCapable === true) return; // 有逐字事件就不估算
        const p = clamp((performance.now() - startAt) / estMs, 0, 0.97);
        cb.onProgress && cb.onProgress(Math.floor(p * len), 'timer');
      }, 70);
      watchdog = setTimeout(() => finish('timeout'), estMs * 2.5 + 4000);
    };
    u.onboundary = (e) => {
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
    if (!this.supported) return;
    try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  },
};
