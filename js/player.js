/* ============================================================
 * PaperReel · 竖屏串烧播放器
 * ------------------------------------------------------------
 * 抖音 / 红果式的「上滑连刷」：
 *   · 每一页 = 一篇论文的一集（若干分镜，逐镜朗读）
 *   · 顶部进度条按分镜分段；字幕逐字卡拉 OK
 *   · 播完自动连播下一集；双击点赞；滚轮 / 触摸 / 键盘 翻页
 *   · 歌曲版：同一集切换为「歌词 + 生成伴奏 + 念白」
 * ============================================================ */
const Player = {
  eps: [], idx: 0, started: false, playing: false,
  settings: Object.assign({ rate: 1, captions: true, bgm: true, autoplay: true, voiceURI: null }, store.get('settings', {})),
  slidesEl: null, slideEls: new Map(), rt: new Map(),
  _bus: {}, wheelAt: 0, transitioning: false,

  /* ---------- 事件总线 ---------- */
  on(evt, fn) { (this._bus[evt] = this._bus[evt] || []).push(fn); },
  emit(evt, data) { (this._bus[evt] || []).forEach((fn) => fn(data)); },

  /* ---------- 初始化 ---------- */
  init() {
    this.slidesEl = $('#slides');
    Narrator.init();
    Narrator.rate = this.settings.rate;
    const screen = $('#screen');
    const startLayer = $('#startLayer');

    startLayer.addEventListener('click', () => this.start());
    startLayer.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.start(); } });
    // 滚轮翻页
    this.slidesEl.addEventListener('wheel', (e) => { e.preventDefault(); this.onWheel(e); }, { passive: false });
    // 触摸滑动
    const isCtl = (t) => !!(t.closest && t.closest('button, a, .rail, .progress, .song-view'));
    let ty = 0, tx = 0, tt = 0;
    this._lastTouch = 0;
    this.slidesEl.addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; tx = e.touches[0].clientX; tt = performance.now(); this._lastTouch = performance.now(); }, { passive: true });
    this.slidesEl.addEventListener('touchend', (e) => {
      this._lastTouch = performance.now();
      if (isCtl(e.target)) return; // 按钮交给 click
      const dy = ty - e.changedTouches[0].clientY, dx = tx - e.changedTouches[0].clientX, dt = performance.now() - tt;
      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.2) { dy > 0 ? this.next() : this.prev(); }
      else if (dt < 260 && Math.abs(dy) < 12 && Math.abs(dx) < 12) this.tap();
    });
    // 点击 / 双击（触摸后紧跟的合成 click 忽略，避免双重触发）
    let lastTap = 0, tapTimer = 0;
    this.slidesEl.addEventListener('click', (e) => {
      if (isCtl(e.target)) return;
      if (performance.now() - this._lastTouch < 600) return;
      const now = performance.now();
      if (now - lastTap < 300) { clearTimeout(tapTimer); this.like(); return; }
      lastTap = now;
      tapTimer = setTimeout(() => this.tap(), 300);
    });
    this.on('episode', () => { screen.classList.remove('show-hint'); });
    this.applySettings(this.settings, true);
  },

  applySettings(s, silent) {
    this.settings = Object.assign(this.settings, s);
    store.set('settings', this.settings);
    Narrator.rate = this.settings.rate;
    if (s.voiceURI !== undefined && s.voiceURI) Narrator.setVoiceURI(s.voiceURI);
    this.slideEls.forEach((el) => el.classList.toggle('no-caps', !this.settings.captions));
    if (!silent) {
      if (this.settings.bgm && this.started) { if (!BGM.playing) BGM.start('lofi'); else if (BGM.style !== 'rap') BGM.setMuted(false); }
      if (!this.settings.bgm) BGM.stop();
      if (this.settings.captions === false) this.slideEls.forEach((el) => el.classList.add('no-caps'));
    }
  },

  /* ---------- 数据 ---------- */
  setEpisodes(list) {
    this.stopSlide(this.idx);
    this.eps = list;
    this.idx = 0;
    this.slidesEl.innerHTML = '';
    this.slideEls.clear(); this.rt.clear();
    this.layout();
    this.slidesEl.style.transition = 'none';
    this.slidesEl.style.transform = 'translateY(0)';
    void this.slidesEl.offsetHeight;
    this.slidesEl.style.transition = '';
    this.mountStatic(0);
    this.emit('episode', { ep: list[0], index: 0 });
    this.emit('list', { list });
  },

  insertEpisodes(list, at = this.eps.length) {
    const wasEmpty = !this.eps.length;
    this.stopSlide(this.idx);
    this.eps.splice(at, 0, ...list);
    if (wasEmpty) { this.setEpisodes(this.eps); return; }
    // 页面是按序号缓存的，插入后序号整体偏移：全部重建，避免「旧画面 + 新解说」
    this.clearSlide(this.idx);
    Narrator.cancelAll();
    this.slideEls.forEach((el) => el.remove());
    this.slideEls.clear(); this.rt.clear();
    this.slidesEl.innerHTML = '';
    this.layout();
    this.emit('list', { list: this.eps });
    if (this.started) this.startSlide(this.idx); else this.mountStatic(this.idx);
  },

  /** 保证相邻三页存在，其余移除 */
  layout() {
    const keep = new Set([this.idx - 1, this.idx, this.idx + 1]);
    this.slideEls.forEach((el, i) => { if (!keep.has(i)) { el.remove(); this.slideEls.delete(i); this.rt.delete(i); } });
    keep.forEach((i) => {
      if (i < 0 || i >= this.eps.length) return;
      if (!this.slideEls.has(i)) {
        const el = this.buildSlide(this.eps[i], i);
        el.style.top = i * 844 + 'px';
        el.classList.toggle('no-caps', !this.settings.captions);
        this.slidesEl.appendChild(el);
        this.slideEls.set(i, el);
        this.rt.set(i, { active: false, scene: 0, timers: [], runner: null, ctl: null, phrases: [], text: '', pi: -1, ci: -1, liked: false, song: null });
      } else { this.slideEls.get(i).style.top = i * 844 + 'px'; }
    });
  },

  /* ---------- 页面骨架 ---------- */
  buildSlide(ep, i) {
    const alb = Data.album(ep.album);
    const epNo = (Player.eps.filter((e) => e.album === ep.album).findIndex((e) => e.id === ep.id) + 1) || ep.ep || 1;
    const slide = h('div', { class: 'slide', 'data-i': i, style: `--c1:${alb.color};--c2:${alb.color2};--ci:${alb.ink || '#fff'}` });
    slide.innerHTML = `
      <div class="bg"><i class="blob b1"></i><i class="blob b2"></i><div class="grain"></div></div>
      <div class="stage"></div>
      <div class="scrim"></div>
      <div class="hud">
        <div class="chip album-chip"><i></i>${ep.album === 'today' ? '今日新鲜论文' : 'EP' + String(epNo).padStart(2, '0') + ' · ' + esc(alb.title)}</div>
        <div class="chip venue-chip">${esc(ep.venue || '')}</div>
      </div>
      <div class="rail">
        <button class="avatar" title="关注专辑：${esc(alb.title)}">${alb.glyph || alb.emoji}<b class="plus">${icon('plus', 12)}</b></button>
        <button class="act like" title="点赞" aria-label="点赞"><span class="ic">${icon('heart', 27)}</span><b>${Data.formatCount(ep.likes)}</b></button>
        <button class="act cmt" title="查看脚本" aria-label="脚本"><span class="ic">${icon('comment', 25)}</span><b>${Data.formatCount(ep.comments)}</b></button>
        <button class="act star" title="收藏" aria-label="收藏"><span class="ic">${icon('bookmark', 25)}</span><b>收藏</b></button>
        <button class="act share" title="分享" aria-label="分享"><span class="ic">${icon('share', 25)}</span><b>分享</b></button>
      </div>
      <div class="meta">
        <div class="who">@论文串烧 · ${ep.album === 'today' ? '今天' : '1 小时前'}</div>
        <div class="ttl">${esc(ep.title_zh)}</div>
        <div class="tags">${(ep.tags || []).slice(0, 3).map((t) => `<a href="https://arxiv.org/abs/${esc(ep.arxiv)}" target="_blank" rel="noopener">#${esc(t)}</a>`).join(' ')}</div>
      </div>
      <div class="captions"><div class="cap prev"></div><div class="cap cur"></div></div>
      <div class="swipe-hint"><span>上滑看下一篇</span>${icon('chevronUp', 16)}</div>
      <div class="progress">${ep.scenes.map((s, k) => `<span class="seg" data-k="${k}"><i></i></span>`).join('')}</div>
      <div class="pause-badge"><div class="pb-ic">${icon('play', 40, true)}</div><div class="pb-tx">点击继续</div></div>
      <div class="song"></div>
      <div class="like-layer"></div>`;
    // 进度条点击跳转分镜
    $$('.seg', slide).forEach((seg) => seg.addEventListener('click', (ev) => { ev.stopPropagation(); if (this.started) this.seek(parseInt(seg.dataset.k, 10)); }));
    $('.like', slide).addEventListener('click', (ev) => { ev.stopPropagation(); this.like(); });
    $('.star', slide).addEventListener('click', (ev) => { ev.stopPropagation(); const b = $('b', ev.currentTarget); const on = ev.currentTarget.classList.toggle('on'); b.textContent = on ? '已收藏' : '收藏'; toast(on ? '已收藏到「我的论文」' : '已取消收藏'); });
    $('.share', slide).addEventListener('click', (ev) => { ev.stopPropagation(); this.share(); });
    $('.cmt', slide).addEventListener('click', (ev) => { ev.stopPropagation(); this.emit('openStudio', { tab: 'script' }); toast('在创作台「脚本」里查看解说词和分镜'); });
    $('.avatar', slide).addEventListener('click', (ev) => { ev.stopPropagation(); const a = ev.currentTarget; const on = a.classList.toggle('followed'); $('.plus', a).innerHTML = icon(on ? 'check' : 'plus', 12); toast(on ? '已关注专辑，追更每一集' : '已取消关注'); });
    return slide;
  },

  /* ---------- 控制流 ---------- */
  start() {
    if (this.started) return;
    this.started = true;
    $('#startLayer').classList.add('hide');
    $('#screen').classList.add('started', 'show-hint');
    BGM.ensure();
    if (this.settings.bgm) BGM.start('lofi');
    this.startSlide(this.idx);
    this.emit('state', { started: true });
  },

  mountStatic(i) {
    const slide = this.slideEls.get(i);
    if (!slide) return;
    const ep = this.eps[i];
    const stage = $('.stage', slide);
    stage.innerHTML = '';
    const r = buildScene(ep.scenes[0], ep);
    stage.appendChild(r.el);
    this.rt.get(i).runner = r;
    this.renderCaptions(slide, this.rt.get(i), -1);
    slide.classList.add('paused');
  },

  startSlide(i) {
    const rt = this.rt.get(i), slide = this.slideEls.get(i);
    if (!rt) return;
    rt.active = true;
    this.playing = true;
    slide.classList.add('active');
    slide.classList.remove('paused', 'ended');
    this.runScene(i, rt.scene || 0);
  },

  stopSlide(i) {
    const rt = this.rt.get(i);
    if (!rt) return;
    this.clearSlide(i);
    this.stopSong(i, false);
    rt.active = false;
    const slide = this.slideEls.get(i);
    if (slide) { slide.classList.remove('active'); slide.classList.add('paused'); }
  },

  clearSlide(i) {
    const rt = this.rt.get(i);
    if (!rt) return;
    rt.timers.forEach(clearTimeout); rt.timers = [];
    if (rt.runner && rt.runner.stop) rt.runner.stop();
    rt.runner = null;
    if (rt.ctl) { const c = rt.ctl; rt.ctl = null; c.cancel(); }
  },

  goTo(i, instant = false) {
    if (i < 0 || i >= this.eps.length) return;
    if (i === this.idx && !instant) return;
    this.stopSlide(this.idx);
    this.idx = i;
    this.layout();
    this.slidesEl.style.transition = instant ? 'none' : '';
    this.slidesEl.style.transform = `translateY(${-i * 844}px)`;
    if (instant) { void this.slidesEl.offsetHeight; this.slidesEl.style.transition = ''; }
    this.emit('episode', { ep: this.eps[i], index: i });
    if (this.started) setTimeout(() => this.startSlide(i), instant ? 0 : 430);
    else this.mountStatic(i);
  },
  next() {
    if (this.idx + 1 >= this.eps.length) { this.finishFeed(); return; }
    this.goTo(this.idx + 1);
  },
  prev() { if (this.idx > 0) this.goTo(this.idx - 1); },
  finishFeed() {
    const slide = this.slideEls.get(this.idx);
    if (slide) { slide.classList.add('ended'); }
    this.playing = false;
    this.emit('feedEnd', { index: this.idx });
    toast('已经刷完啦 · 去创作台导入你自己的 daily-paper-reader 站点，生成更多剧集');
  },

  tap() {
    if (!this.started) return;
    if (this.rt.get(this.idx) && this.rt.get(this.idx).song) return;
    this.playing ? this.pause() : this.resume();
  },
  pause() {
    if (!this.playing) return;
    this.playing = false;
    const rt = this.rt.get(this.idx);
    this.clearSlide(this.idx);
    Narrator.cancelAll();
    BGM.setDuck(false);
    const slide = this.slideEls.get(this.idx);
    if (slide) slide.classList.add('paused');
    this.emit('state', { playing: false });
  },
  resume() {
    if (this.playing) return;
    const slide = this.slideEls.get(this.idx);
    if (slide && slide.classList.contains('ended')) { slide.classList.remove('ended'); }
    this.startSlide(this.idx);
    this.emit('state', { playing: true });
  },
  toggle() { this.started && (this.playing ? this.pause() : this.resume()); },
  seek(k) {
    const rt = this.rt.get(this.idx);
    if (!rt || rt.song) return;
    this.playing = true;
    this.slideEls.get(this.idx).classList.remove('paused');
    this.runScene(this.idx, k);
  },

  onWheel(e) {
    if (Math.abs(e.deltaY) < 24) return;
    const now = performance.now();
    if (now - this.wheelAt < 700) return;
    this.wheelAt = now;
    e.deltaY > 0 ? this.next() : this.prev();
  },

  like() {
    const slide = this.slideEls.get(this.idx);
    const rt = this.rt.get(this.idx);
    if (!slide || !rt) return;
    const btn = $('.like', slide), b = $('b', btn);
    rt.liked = !rt.liked;
    btn.classList.toggle('on', rt.liked);
    this.eps[this.idx].likes += rt.liked ? 1 : -1;
    b.textContent = Data.formatCount(this.eps[this.idx].likes);
    const layer = $('.like-layer', slide);
    const n = rt.liked ? 7 : 0;
    const HEART_COLORS = ['#FF4D3A', '#FF8A3A', '#F5E45B', '#C77DFF', '#5BB8FF'];
    for (let k = 0; k < n; k++) {
      const he = h('i', { class: 'heart', style: `left:${rnd(110, 250)}px;top:${rnd(260, 420)}px;animation-delay:${k * 70}ms;width:${rnd(22, 42)}px;color:${HEART_COLORS[k % HEART_COLORS.length]};--dx:${rnd(-30, 30)}px`, html: icon('heart', 64, true) });
      layer.appendChild(he);
      setTimeout(() => he.remove(), 1500);
    }
    if (rt.liked) btn.classList.remove('pop'), void btn.offsetWidth, btn.classList.add('pop');
  },

  share() {
    const ep = this.eps[this.idx];
    const text = `「${ep.title_zh}」${Data.estSeconds(ep)} 秒讲明白 · 来自 PaperReel 论文串烧 ${arxivAbsUrl(ep.arxiv)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('已复制分享文案'), () => toast(text));
    else toast(text, 5000);
  },

  /* ---------- 分镜播放 ---------- */
  runScene(i, k) {
    const rt = this.rt.get(i), slide = this.slideEls.get(i), ep = this.eps[i];
    this.clearSlide(i);
    rt.scene = k;
    const scene = ep.scenes[k];
    if (!scene) return;
    const stage = $('.stage', slide);
    stage.innerHTML = '';
    const runner = buildScene(scene, ep);
    stage.appendChild(runner.el);
    if (runner.start) runner.start();
    rt.runner = runner;
    $$('.seg', slide).forEach((seg, j) => { seg.classList.toggle('done', j < k); seg.classList.toggle('active', j === k); $('i', seg).style.width = j < k ? '100%' : '0%'; });
    rt.phrases = splitPhrases(scene.n); rt.text = scene.n; rt.pi = -1; rt.ci = -1;
    this.renderCaptions(slide, rt, -1);
    slide.classList.add('speaking');
    this.emit('scene', { ep, index: i, scene: k, total: ep.scenes.length });

    rt.ctl = Narrator.speak(scene.n, {
      onStart: () => { if (rt.active) BGM.setDuck(true); },
      onProgress: (ci) => { if (rt.active && rt.scene === k) this.onProgress(i, ci); },
      onEnd: () => {
        if (!rt.active || rt.scene !== k) return;
        BGM.setDuck(false);
        this.renderCaptions(slide, rt, rt.phrases.length - 1, true);
        const seg = $(`.seg[data-k="${k}"]`, slide); if (seg) { $('i', seg).style.width = '100%'; seg.classList.add('done'); }
        slide.classList.remove('speaking');
        rt.timers.push(setTimeout(() => {
          if (!rt.active || !this.playing) return;
          if (k + 1 < ep.scenes.length) this.runScene(i, k + 1);
          else if (this.settings.autoplay) this.next();
          else { slide.classList.add('ended'); this.playing = false; this.emit('state', { playing: false }); }
        }, k + 1 < ep.scenes.length ? 420 : 900));
      },
    });
  },

  onProgress(i, ci) {
    const rt = this.rt.get(i), slide = this.slideEls.get(i);
    if (!rt || !rt.phrases.length) return;
    const seg = $(`.seg[data-k="${rt.scene}"]`, slide);
    if (seg) $('i', seg).style.width = clamp(ci / Math.max(1, rt.text.length), 0, 1) * 100 + '%';
    if (ci === rt.ci) return;
    rt.ci = ci;
    let p = rt.phrases.findIndex((x) => ci < x.e);
    if (p < 0) p = rt.phrases.length - 1;
    this.renderCaptions(slide, rt, p, false, ci);
  },

  renderCaptions(slide, rt, p, full, ci) {
    const prev = $('.cap.prev', slide), cur = $('.cap.cur', slide);
    if (p < 0) { prev.textContent = ''; cur.textContent = ''; return; }
    rt.pi = p;
    const ph = rt.phrases[p];
    prev.textContent = p > 0 ? rt.phrases[p - 1].t : '';
    const cut = full ? ph.t.length : clamp(ci - ph.s, 0, ph.t.length);
    cur.innerHTML = `<span class="done">${esc(ph.t.slice(0, cut))}</span><span>${esc(ph.t.slice(cut))}</span>`;
    cur.classList.remove('cap-in'); void cur.offsetWidth; cur.classList.add('cap-in');
  },

  /* ---------- 歌曲版 ---------- */
  playSong(i) {
    const rt = this.rt.get(i), slide = this.slideEls.get(i), ep = this.eps[i];
    if (!ep.lyrics) { toast('这一集还没有歌词，去创作台用 AI 写一版'); return; }
    this.clearSlide(i);
    Narrator.cancelAll();
    rt.song = { timers: [], rows: [], k: 0 };
    slide.classList.remove('paused', 'ended');
    const alb = Data.album(ep.album);
    const box = $('.song', slide);
    box.innerHTML = `
      <div class="cover"><span>${alb.glyph || alb.emoji}</span><i class="tone"></i></div>
      <div class="s-title">${esc(ep.lyrics.title)}</div>
      <div class="s-style">${esc(ep.lyrics.style)} · 歌曲版</div>
      <div class="lyrics">${ep.lyrics.lines.map((pair) => `<div class="verse">${pair.map((ln) => `<div class="lrow">${esc(ln)}</div>`).join('')}</div>`).join('')}</div>
      <div class="s-note">演示：系统语音念白 + 生成式伴奏 · 生产环境替换为 Suno / MiniMax Music 人声</div>
      <button class="s-back">${icon('arrowLeft', 16)} 返回讲解</button>`;
    box.classList.add('show');
    $('.s-back', box).addEventListener('click', (ev) => { ev.stopPropagation(); this.stopSong(i, true); });
    BGM.ensure();
    BGM.start('rap');
    rt.song.rows = $$('.lrow', box);
    const L = ep.lyrics;
    let t = 1400;
    L.lines.forEach((pair, k) => {
      const verse = $$('.verse', box)[k];
      pair.forEach((ln, j) => {
        const at = t + j * (L.lineSecs * 500);
        rt.song.timers.push(setTimeout(() => {
          rt.song.rows.forEach((r) => r.classList.remove('on', 'past'));
          rt.song.rows.forEach((r, idx) => { if (idx < k * 2 + j) r.classList.add('past'); });
          rt.song.rows[k * 2 + j].classList.add('on');
          verse.classList.add('cur');
          const ly = $('.lyrics', box); if (ly) ly.style.transform = `translateY(${Math.max(0, k - 1) * -78}px)`;
          box.classList.add('singing');
          Narrator.speak(ln, { onStart: () => BGM.setDuck(true), onEnd: () => BGM.setDuck(false) });
        }, at));
      });
      t += L.lineSecs * 1000;
    });
    rt.song.timers.push(setTimeout(() => { box.classList.remove('singing'); rt.song.timers.push(setTimeout(() => this.stopSong(i, true), 2600)); }, t));
    this.emit('song', { ep, on: true });
  },

  stopSong(i, resume) {
    const rt = this.rt.get(i), slide = this.slideEls.get(i);
    if (!rt || !rt.song) return;
    rt.song.timers.forEach(clearTimeout);
    rt.song = null;
    Narrator.cancelAll();
    BGM.setDuck(false);
    const box = $('.song', slide);
    if (box) { box.classList.remove('show', 'singing'); box.innerHTML = ''; }
    if (this.settings.bgm && BGM.playing) { BGM.stop(); BGM.start('lofi'); }
    this.emit('song', { on: false });
    if (resume && rt.active) this.runScene(i, 0);
  },

  /** 用新脚本替换当前集并从头播放（创作台编辑 / AI 生成后调用） */
  replaceEpisode(ep, { replay = true } = {}) {
    const i = this.eps.findIndex((e) => e.id === ep.id);
    if (i < 0) { this.insertEpisodes([ep], this.idx + 1); this.goTo(this.idx + 1); return; }
    this.eps[i] = ep;
    const slide = this.slideEls.get(i);
    if (slide) {
      slide.remove(); this.slideEls.delete(i); this.rt.delete(i);
      const wasActive = i === this.idx && this.started;
      this.layout();
      if (wasActive) { this.startSlide(i); }
      else if (i === this.idx) { this.mountStatic(i); }
    }
    this.emit('episode', { ep, index: i });
    this.emit('list', { list: this.eps });
  },
};
