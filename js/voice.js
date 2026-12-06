/* ============================================================
 * 宇宙狗 · 真人声解说（可选）
 * ------------------------------------------------------------
 * 浏览器自带的语音合成免费用，但听着像机器。填一个语音合成的 Key，
 * 解说就换成真人声：每一段解说按需合成，声音缓存在本机，听过一遍的
 * 集再刷不用重新生成。和创作舱一样——Key 只保存在这台设备的浏览器里，
 * 请求由浏览器直接发给你选的服务商，不经过本站。
 * 拿不到声音（没网、Key 不对、服务商不通）就自动换回系统声音，不会卡住。
 * 接口是 OpenAI 兼容的 /audio/speech：{ model, input, voice } → 音频文件。
 * ============================================================ */
const VOICE_PRESETS = {
  siliconflow: {
    label: '硅基流动', keys: KEY_SITES.siliconflow, base: 'https://api.siliconflow.cn/v1', model: 'FunAudioLLM/CosyVoice2-0.5B', voice: 'FunAudioLLM/CosyVoice2-0.5B:anna',
    models: ['FunAudioLLM/CosyVoice2-0.5B', 'fnlp/MOSS-TTSD-v0.5'],
    voices: ['FunAudioLLM/CosyVoice2-0.5B:anna', 'FunAudioLLM/CosyVoice2-0.5B:bella', 'FunAudioLLM/CosyVoice2-0.5B:claire', 'FunAudioLLM/CosyVoice2-0.5B:diana', 'FunAudioLLM/CosyVoice2-0.5B:alex', 'FunAudioLLM/CosyVoice2-0.5B:benjamin', 'FunAudioLLM/CosyVoice2-0.5B:charles', 'FunAudioLLM/CosyVoice2-0.5B:david'],
    note: '国内可以直连，CosyVoice 的中文很自然',
  },
  openai: {
    label: 'OpenAI', keys: KEY_SITES.openai, base: 'https://api.openai.com/v1', model: 'gpt-4o-mini-tts', voice: 'nova',
    models: ['gpt-4o-mini-tts', 'tts-1'],
    voices: ['nova', 'shimmer', 'alloy', 'echo', 'fable', 'onyx', 'ash', 'coral', 'sage'],
    note: '海外服务，国内网络需要能访问 OpenAI',
  },
  custom: {
    label: '自定义', base: '', model: '', voice: '', models: [], voices: [],
    note: '任何兼容 /audio/speech 的服务（比如你自己的网关），需要支持浏览器跨域',
  },
};

const Voice = {
  MAX: 400, // 本机最多存这么多段声音；超了就清掉一批
  SAMPLE: '刷论文，像刷短视频一样。这里是宇宙狗，一分钟讲明白一篇论文。',
  cfg: Object.assign({ on: false, provider: 'siliconflow', baseUrl: VOICE_PRESETS.siliconflow.base, model: VOICE_PRESETS.siliconflow.model, voice: VOICE_PRESETS.siliconflow.voice, apiKey: '', speed: 1 }, store.get('keys:voice', {}) || {}),
  mem: new Map(), // key → { url, at }
  pending: new Map(), // key → Promise
  warnAt: 0,

  save(patch) { this.cfg = Object.assign(this.cfg, patch); store.set('keys:voice', this.cfg); },
  /** 换服务商：接口地址、模型、声音换成它的默认值 */
  useProvider(id) {
    const p = VOICE_PRESETS[id] || VOICE_PRESETS.custom;
    this.save({ provider: VOICE_PRESETS[id] ? id : 'custom', baseUrl: p.base, model: p.model, voice: p.voice });
  },
  use() { return !!(this.cfg.on && this.cfg.apiKey && this.cfg.baseUrl && this.cfg.model && this.cfg.voice); },
  label() { return (VOICE_PRESETS[this.cfg.provider] || VOICE_PRESETS.custom).label; },
  speed() { return clamp(Number(this.cfg.speed) || 1, .7, 1.3); },

  key(text) {
    let h = 0x811c9dc5; // FNV-1a：同一段文字、同一个声音就是同一个 key
    const s = this.cfg.provider + '|' + this.cfg.baseUrl + '|' + this.cfg.model + '|' + this.cfg.voice + '|' + this.speed().toFixed(2) + '|' + text;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'voice:' + h.toString(36) + '-' + text.length.toString(36);
  },

  /** 向服务商要这一段的声音 */
  async synth(text) {
    const base = String(this.cfg.baseUrl || '').replace(/\/+$/, '');
    const body = { model: this.cfg.model, input: text, voice: this.cfg.voice, response_format: 'mp3', speed: this.speed() };
    if (this.cfg.provider === 'siliconflow') body.stream = false; // 它默认是流式返回，关掉就是一个完整的文件
    let r;
    try { r = await fetch(base + '/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('连不上服务商（网络不通，或者这个接口不允许浏览器跨域访问）'); }
    if (!r.ok) {
      let msg = 'HTTP ' + r.status;
      try { const d = await r.json(); msg = (d.error && d.error.message) || d.message || msg; } catch (e) { /* 不是 JSON 就用状态码 */ }
      if (r.status === 401) msg = 'Key 不对：' + msg;
      else if (r.status === 402) msg = '余额不足：' + msg;
      else if (r.status === 403) msg = '这个 Key 没有权限：' + msg;
      else if (r.status === 429) msg = '请求太频繁（或者额度用完了）：' + msg;
      throw new Error(msg);
    }
    const blob = await r.blob();
    if (!blob.size || /json|text/.test(blob.type)) throw new Error('服务商没有返回声音文件');
    return blob;
  },

  /** 这一段声音的地址：先看内存，再看本机缓存，最后才去合成 */
  audio(text) {
    const key = this.key(text);
    if (this.mem.has(key)) return Promise.resolve(this.mem.get(key).url);
    if (this.pending.has(key)) return this.pending.get(key);
    const job = (async () => {
      try {
        const hit = await IDB.get(key);
        if (hit && hit.blob) { const url = URL.createObjectURL(hit.blob); this.mem.set(key, { url, at: hit.at || Date.now() }); return url; }
      } catch (e) { /* 本机缓存读不了就直接合成 */ }
      const blob = await this.synth(text);
      const url = URL.createObjectURL(blob);
      this.mem.set(key, { url, at: Date.now() });
      try { await IDB.set(key, { blob, at: Date.now() }); } catch (e) { /* 存不下就算了，这次照样能播 */ }
      this.prune();
      return url;
    })().finally(() => this.pending.delete(key));
    this.pending.set(key, job);
    return job;
  },
  /** 提前把后面几句的声音准备好，切到下一镜时不用等 */
  prefetch(list) {
    if (!this.use()) return;
    list.filter(Boolean).slice(0, 2).forEach((t) => { if (typeof t === 'string' && t.trim()) this.audio(t).catch(() => {}); });
  },
  /** 缓存太多了：清掉一批 */
  async prune() {
    if (this.mem.size < this.MAX) return;
    try {
      const all = await IDB.run('readonly', (s) => s.getAllKeys());
      const keys = (all || []).filter((k) => String(k).indexOf('voice:') === 0);
      for (const k of keys.slice(0, Math.max(20, keys.length - this.MAX))) { await IDB.del(k); }
      this.mem.clear();
    } catch (e) { /* ignore */ }
  },
  async clear() {
    try { const all = await IDB.run('readonly', (s) => s.getAllKeys()); for (const k of (all || []).filter((x) => String(x).indexOf('voice:') === 0)) await IDB.del(k); } catch (e) { /* ignore */ }
    this.mem.clear();
  },
  /** 试听一句话；返回「等多久才出声」 */
  async test() {
    const t0 = performance.now();
    const url = await this.audio(this.SAMPLE);
    await new Promise((res, rej) => { const a = new Audio(url); a.onended = res; a.onerror = () => rej(new Error('声音播不出来')); a.play().catch((e) => rej(new Error('浏览器不让我播放声音'))); });
    return '连接成功 · ' + Math.round(performance.now() - t0) + ' ms 出声';
  },

  /**
   * 朗读一段文字，接口和 Narrator.speak 一样：
   * cb: { onStart, onProgress(charIndex), onEnd(reason) }；返回 { cancel, pause, resume, isPaused }
   * from：从第几个字开始念（拖进度条时用，不用重新合成）
   */
  speak(text, cb = {}, { from = 0 } = {}) {
    const ctl = { audio: null, paused: false, dead: false, startT: 0, timer: null };
    const fail = (why) => {
      if (ctl.dead) return;
      ctl.dead = true; clearTimeout(ctl.timer);
      if (Narrator.cur === ctl) Narrator.cur = null;
      // 连不上就换回系统声音念这一句，并提醒一次
      if (Date.now() - this.warnAt > 60000 && why) { this.warnAt = Date.now(); toast('真人声暂时用不了（' + why + '），先用系统声音', 5000); }
      Narrator.speak(text, cb, { from, system: true });
    };
    Narrator.cur = ctl;
    // 太久没出声（没网、服务商很慢）就不再等
    ctl.timer = setTimeout(() => fail('等太久没响应'), 9000);
    this.audio(text).then((url) => {
      if (ctl.dead) return;
      const a = new Audio(url);
      a.muted = !!Narrator.muted; // 设置里关了声音：这句也别出声
      ctl.audio = a;
      if (from) a.addEventListener('loadedmetadata', () => { if (!ctl.dead) a.currentTime = clamp((from / text.length) * (a.duration || 0) - .12, 0, Math.max(0, (a.duration || 0) - .2)); }); // 从中间接着念
      a.onplay = () => {
        if (ctl.dead) return;
        clearTimeout(ctl.timer);
        cb.onStart && cb.onStart('voice');
      };
      a.ontimeupdate = () => { if (!ctl.dead && !ctl.paused && a.duration) cb.onProgress && cb.onProgress(Math.min(text.length, Math.floor((a.currentTime / a.duration) * text.length)), 'voice'); };
      a.onended = () => { if (ctl.dead) return; ctl.dead = true; if (Narrator.cur === ctl) Narrator.cur = null; cb.onEnd && cb.onEnd('end'); };
      a.onerror = () => fail('声音播不出来');
      a.play().catch(() => fail('浏览器不让我播放声音'));
    }).catch((e) => fail(e && e.message ? e.message : '连不上服务商'));
    ctl.cancel = () => { ctl.dead = true; clearTimeout(ctl.timer); if (Narrator.cur === ctl) Narrator.cur = null; if (ctl.audio) { ctl.audio.onended = ctl.audio.onerror = null; try { ctl.audio.pause(); } catch (e) { /* ignore */ } } };
    ctl.pause = () => { ctl.paused = true; if (ctl.audio) ctl.audio.pause(); };
    ctl.resume = () => { ctl.paused = false; if (ctl.audio && !ctl.dead) ctl.audio.play().catch(() => {}); };
    ctl.isPaused = () => ctl.paused;
    ctl.setMuted = (m) => { if (ctl.audio) ctl.audio.muted = !!m; }; // 正在念的这句跟着静音 / 恢复
    return ctl;
  },
};
