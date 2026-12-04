/* ============================================================
 * 宇宙狗 · 竖屏串烧播放器
 * ------------------------------------------------------------
 * 一页 = 一集（一篇论文），若干分镜逐镜朗读，上滑连刷。
 *   · 舞台里的内容按「高 844 的坐标稿」排版，整体 scale 适配屏幕
 *   · 翻页跟手：当前页向后仰翻走，下一页从下方升起（CSS 3D）
 *   · 顶部进度彗星按字数推进，刻度 = 分镜，点 / 拖可跳转
 *   · 单击暂停，双击点赞；歌曲版 = 歌词 + 伴奏 + 念白
 * ============================================================ */
const Player = {
  eps: [], idx: 0, started: false, playing: false, atEnd: false,
  settings: Object.assign({ rate: 1, captions: true, bgm: true, autoplay: true, voiceURI: null, mute: false }, store.get('settings', {})),
  stage: null, slidesEl: null, els: new Map(), rt: new Map(),
  _bus: {}, wheelAt: 0, lock: 0, tapAt: 0, tapTimer: 0, beginT: 0, drag: null, pendF: -1,

  on(evt, fn) { (this._bus[evt] = this._bus[evt] || []).push(fn); },
  emit(evt, data) { (this._bus[evt] || []).forEach((fn) => fn(data)); },
  ep() { return this.eps[this.idx]; },

  /* ---------- 初始化 ---------- */
  init() {
    this.stage = $('#stage');
    this.slidesEl = $('#slides');
    Narrator.init();
    Narrator.rate = this.settings.rate;
    Narrator.setMuted(this.settings.mute);
    this.refit();
    if (window.ResizeObserver) new ResizeObserver(() => this.refit()).observe(this.stage);
    window.addEventListener('resize', () => this.refit());

    this.stage.addEventListener('wheel', (e) => { e.preventDefault(); this.onWheel(e); }, { passive: false });
    this.stage.addEventListener('pointerdown', (e) => this.onDown(e));
    this.stage.addEventListener('pointermove', (e) => this.onMove(e));
    this.stage.addEventListener('pointerup', (e) => this.onUp(e));
    this.stage.addEventListener('pointercancel', () => this.cancelDrag());
    // 指针点击统一在 onUp 里处理；这里只接键盘（Enter / 空格）触发的点击
    this.stage.addEventListener('click', (e) => { if (e.detail === 0) { const a = e.target.closest('[data-act]'); if (a) this.act(a, e); } });
    this.on('episode', () => this.stage.classList.remove('show-hint'));
    setInterval(() => this.tick(), 120);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
  },

  /** 舞台高度 -> 坐标稿缩放比 */
  refit() { if (this.stage) this.stage.style.setProperty('--s', this.stage.clientHeight / 844); },

  applySettings(s) {
    Object.assign(this.settings, s);
    store.set('settings', this.settings);
    Narrator.rate = this.settings.rate;
    Narrator.setMuted(this.settings.mute);
    if (this.settings.voiceURI) Narrator.setVoiceURI(this.settings.voiceURI);
    this.els.forEach((el) => el.classList.toggle('no-caps', !this.settings.captions));
    BGM.setMuted(this.settings.mute);
    if (!this.settings.bgm) BGM.stop();
    else if (this.started && this.playing && !BGM.playing) BGM.start(this.settings.mute ? 'lofi' : (this.rt.get(this.idx) || {}).song ? 'rap' : 'lofi');
    if (typeof App !== 'undefined') App.syncTools(); // App 定义在后面的脚本里，但不是 window 属性
  },

  /* ---------- 数据 ---------- */
  setEpisodes(list) {
    this.hold(this.idx);
    this.eps = list;
    this.idx = 0;
    this.atEnd = false;
    this.els.forEach((el) => el.remove());
    this.els.clear(); this.rt.clear();
    this.slidesEl.innerHTML = '';
    $('#endcard').hidden = true;
    this.slidesEl.classList.add('no-anim');
    this.layout();
    void this.slidesEl.offsetWidth;
    this.slidesEl.classList.remove('no-anim');
    this.mountStatic(0);
    this.emit('episode', { ep: list[0], index: 0 });
  },

  /** 只保留当前页及前后各一页；新页面按相对位置直接落位 */
  layout() {
    const keep = new Set([this.idx - 1, this.idx, this.idx + 1]);
    this.els.forEach((el, j) => {
      if (keep.has(j)) return;
      this.hold(j);
      el.remove();
      this.els.delete(j); this.rt.delete(j);
    });
    keep.forEach((j) => {
      if (j < 0 || j >= this.eps.length || this.els.has(j)) return;
      const el = this.buildSlide(this.eps[j], j);
      el.dataset.pos = j === this.idx ? 'active' : j < this.idx ? 'above' : 'below';
      el.classList.toggle('no-caps', !this.settings.captions);
      this.slidesEl.appendChild(el);
      this.els.set(j, el);
      let acc = 0;
      const starts = this.eps[j].scenes.map((s) => { const v = acc; acc += s.n.length; return v; });
      this.rt.set(j, { active: false, scene: 0, done: false, frozen: false, nextAt: 0, runner: null, ctl: null, song: null, phrases: [], text: '', pi: -1, ci: -1, cut: -1, starts, total: acc });
      if (j !== this.idx) this.mountStatic(j);
    });
  },

  /* ---------- 页面骨架 ---------- */
  buildSlide(ep, i) {
    const alb = Data.album(ep.album);
    const no = String(ep.ep || i + 1).padStart(2, '0');
    const liked = App.isLiked(ep.id), saved = App.isSaved(ep.id), followed = App.isFollowed(alb.id);
    const slide = h('div', { class: 'slide', 'data-i': i, style: `--c1:${alb.color};--c2:${alb.color2};--ci:${alb.ink || '#fff'}` });
    slide.innerHTML = `
      <div class="bg"></div><i class="blob b1"></i><i class="blob b2"></i><div class="grain"></div>
      <div class="coord">
        <div class="stagearea"></div>
        <div class="scrim"></div>
        <div class="hud">
          <button class="chip" data-act="planet" title="去这颗星球"><i></i>${esc(alb.title)}<em>EP ${no}</em></button>
          <span class="venue">${esc(ep.venue || '')}</span>
        </div>
        <div class="rail">
          <button class="avatar${followed ? ' on' : ''}" data-act="follow" aria-label="追更星球：${esc(alb.title)}" aria-pressed="${followed}">${orb(alb)}<span class="plus">${icon('plus', 12)}${icon('check', 12)}</span></button>
          <button class="act like${liked ? ' on' : ''}" data-act="like" aria-label="点赞" aria-pressed="${liked}"><span class="ic-wrap">${icon('heart', 34)}</span><b>${fmtCount(ep.likes + (liked ? 1 : 0))}</b></button>
          <button class="act save${saved ? ' on' : ''}" data-act="save" aria-label="稍后看" aria-pressed="${saved}"><span class="ic-wrap">${icon('bone', 32)}</span><span class="lb">${saved ? '已存' : '稍后看'}</span></button>
          <button class="act" data-act="paper" aria-label="读原文"><span class="ic-wrap">${icon('doc', 30)}</span><span class="lb">读原文</span></button>
          <button class="act" data-act="share" aria-label="分享"><span class="ic-wrap">${icon('rocket', 32)}</span><span class="lb">分享</span></button>
        </div>
        <div class="meta">
          <div class="who">@宇宙狗 · ${fmtDur(Data.estSeconds(ep))}<span class="lv">推荐 ${Number(ep.score).toFixed(1)}</span></div>
          <div class="ttl">${esc(ep.title_zh)}</div>
          <div class="ttl-en">${esc(ep.title_en)}</div>
          <div class="tags">${(ep.tags || []).slice(0, 3).map((t) => `<button data-act="tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}${ep.lyrics ? `<button class="song-chip" data-act="song">${icon('song', 14)}歌曲版</button>` : ''}</div>
        </div>
        <div class="captions"><div class="cap prev"></div><div class="cap cur"></div></div>
        <div class="swipe-hint">${icon('up', 16)}<span>上滑看下一篇</span></div>
        <div class="pause-badge"><div class="pb-ic">${icon('play', 40)}</div><div class="pb-tx">点击继续</div></div>
        <div class="song"></div>
        <div class="prog" data-act="seek" role="slider" aria-label="播放进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="prog-track"><div class="prog-fill"></div><div class="prog-head"></div></div>
        </div>
      </div>
      <div class="like-layer"></div>`;
    // 分镜刻度：按字数占比摆放
    const total = ep.scenes.reduce((n, s) => n + s.n.length, 0);
    let run = 0;
    ep.scenes.forEach((s) => { if (run) $('.prog-track', slide).insertAdjacentHTML('beforeend', `<i class="prog-tick" style="left:${(run / total) * 100}%"></i>`); run += s.n.length; });
    return slide;
  },

  /** 同步某一集在所有已挂载页面上的点赞 / 稍后看按钮 */
  syncRail(id) {
    this.els.forEach((el, j) => {
      const ep = this.eps[j];
      if (!ep || ep.id !== id) return;
      const liked = App.isLiked(id), saved = App.isSaved(id);
      const b = $('.like', el);
      b.classList.toggle('on', liked); b.setAttribute('aria-pressed', liked); $('b', b).textContent = fmtCount(ep.likes + (liked ? 1 : 0));
      const s = $('.save', el);
      s.classList.toggle('on', saved); s.setAttribute('aria-pressed', saved); $('.lb', s).textContent = saved ? '已存' : '稍后看';
    });
  },
  syncFollow(albumId) {
    this.els.forEach((el, j) => {
      const ep = this.eps[j];
      if (!ep || ep.album !== albumId) return;
      const a = $('.avatar', el), on = App.isFollowed(albumId);
      a.classList.toggle('on', on); a.setAttribute('aria-pressed', on);
    });
  },
  syncAll() { this.eps.forEach((ep) => { this.syncRail(ep.id); this.syncFollow(ep.album); }); },

  /* ---------- 控制流 ---------- */
  start() {
    if (this.started) return;
    this.started = true;
    App.leaveStart();
    this.stage.classList.add('show-hint');
    this.begin(this.idx);
    this.emit('state', { started: true });
  },

  /** 让第 i 页开始播（翻页动画进行到一半时调用） */
  begin(i) {
    const rt = this.rt.get(i), el = this.els.get(i);
    if (!rt || !el || i !== this.idx) return;
    rt.active = true;
    this.playing = true;
    el.classList.remove('paused', 'ended');
    this.setPauseBadge(el, false);
    BGM.ensure();
    if (this.settings.bgm) BGM.start(rt.song ? 'rap' : 'lofi');
    if (rt.song) {
      if (rt.frozen) { rt.frozen = false; this.songLine(i, rt.song.line); }
      else if (rt.song.ctl) rt.song.ctl.resume();
      return;
    }
    // 回到看到一半的一集：从停下的那一镜 / 那一句接着讲
    let k = rt.done ? 0 : rt.scene, from = 0;
    const n = this.eps[i].scenes.length;
    if (!rt.done && rt.ci > 0) {
      if (rt.ci < rt.text.length) from = rt.ci;
      else k = Math.min(k + 1, n - 1);
    }
    this.runScene(i, k, from);
    this.emit('state', { playing: true });
  },

  /** 停掉第 i 页的语音 / 定时器；soft = 只停声音、不取消激活状态 */
  hold(i, soft) {
    const rt = this.rt.get(i);
    if (!rt) return;
    rt.nextAt = 0;
    if (rt.song) this.stopSong(i, false);
    if (rt.ctl) { const c = rt.ctl; rt.ctl = null; c.cancel(); }
    if (rt.runner && rt.runner.stop) rt.runner.stop();
    rt.runner = null;
    if (!soft) {
      rt.active = false;
      const el = this.els.get(i);
      if (el) el.classList.add('paused');
    }
  },

  mountStatic(i) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i];
    if (!rt || !el) return;
    const area = $('.stagearea', el);
    area.innerHTML = '';
    const scene = ep.scenes[rt.scene] || ep.scenes[0];
    area.appendChild(buildScene(scene, ep).el);
    rt.phrases = splitPhrases(scene.n);
    rt.text = scene.n;
    if (i === this.idx) {
      rt.pi = -1; rt.ci = -1;
      this.renderCaptions(i, -1, true, 0);
      this.setProgress(el, rt.total ? rt.starts[rt.scene] / rt.total : 0);
    }
  },

  goTo(i, instant = false) {
    if (i < 0 || i >= this.eps.length) return;
    clearTimeout(this.beginT);
    if (this.atEnd) {
      this.hideEnd();
      if (i === this.idx) { this.els.get(i).dataset.pos = 'active'; this.afterGo(i); return; }
    } else if (i === this.idx) return;
    const old = this.idx;
    this.hold(old);
    this.idx = i;
    this.slidesEl.classList.add('no-anim');
    this.layout();
    void this.slidesEl.offsetWidth;
    this.slidesEl.classList.remove('no-anim');
    if (Math.abs(i - old) === 1) {
      const oe = this.els.get(old), ne = this.els.get(i);
      if (oe) oe.dataset.pos = old < i ? 'above' : 'below';
      if (ne) ne.dataset.pos = 'active';
    }
    this.afterGo(i, instant);
  },
  afterGo(i, instant) {
    this.emit('episode', { ep: this.eps[i], index: i });
    if (this.started) this.beginT = setTimeout(() => this.begin(i), instant ? 60 : 380);
    else this.mountStatic(i);
  },

  next() {
    if (performance.now() < this.lock) return;
    this.lock = performance.now() + 420;
    if (this.idx + 1 >= this.eps.length) { if (!this.atEnd) this.enterEnd(); return; }
    this.goTo(this.idx + 1);
  },
  prev() {
    if (performance.now() < this.lock) return;
    this.lock = performance.now() + 420;
    if (this.atEnd) { this.leaveEnd(); return; }
    if (this.idx > 0) this.goTo(this.idx - 1);
  },
  replay() { this.goTo(0, true); if (!this.started) this.start(); },

  /** 刷完：最后一页翻走，露出「这一批刷完啦」 */
  enterEnd() {
    this.atEnd = true;
    this.playing = false;
    this.hold(this.idx);
    BGM.setDuck(false);
    const alb = Data.album(this.ep().album);
    const ec = $('#ecOrb');
    ec.className = 'ec-orb orb';
    ec.style.cssText = `--p1:${alb.planet[0]};--p2:${alb.planet[1]};--p3:${alb.planet[2]}`;
    $('#endcard').hidden = false;
    this.els.get(this.idx).dataset.pos = 'above';
    this.emit('state', { playing: false });
  },
  leaveEnd() {
    this.atEnd = false;
    $('#endcard').hidden = true;
    this.els.get(this.idx).dataset.pos = 'active';
    this.afterGo(this.idx);
  },
  hideEnd() { this.atEnd = false; $('#endcard').hidden = true; },

  toggle() {
    if (!this.started) { this.start(); return; }
    if (this.atEnd) return;
    const rt = this.rt.get(this.idx);
    if (!rt) return;
    if (!rt.active) { this.begin(this.idx); return; }
    this.playing ? this.pause() : this.resume();
  },

  pause() {
    if (!this.playing) return;
    this.playing = false;
    clearTimeout(this.tapTimer);
    BGM.setDuck(false);
    const i = this.idx, rt = this.rt.get(i), el = this.els.get(i);
    if (el) el.classList.add('paused');
    this.emit('state', { playing: false });
    if (!rt) return;
    const ctl = rt.song ? rt.song.ctl : rt.ctl;
    if (!ctl) { rt.frozen = true; return; }
    ctl.pause();
    // 240ms 后语音还在走（浏览器不支持真正暂停）：停掉，恢复时从这一句重讲
    setTimeout(() => {
      if (this.playing || this.rt.get(i) !== rt) return;
      if ((rt.song ? rt.song.ctl : rt.ctl) !== ctl) return;
      if (!ctl.isPaused()) { ctl.cancel(); rt.frozen = true; }
    }, 240);
  },

  resume() {
    if (this.playing) return;
    const i = this.idx, rt = this.rt.get(i), el = this.els.get(i);
    if (!rt || !rt.active || this.atEnd) return;
    this.playing = true;
    el.classList.remove('paused', 'ended');
    this.setPauseBadge(el, false);
    BGM.ensure();
    if (this.settings.bgm && !BGM.playing) BGM.start(rt.song ? 'rap' : 'lofi');
    if (rt.song) {
      if (rt.song.done) { this.stopSong(i, false); this.startSong(i); return; }
      if (rt.frozen) { rt.frozen = false; this.songLine(i, rt.song.line); }
      else if (rt.song.ctl) rt.song.ctl.resume();
      return;
    }
    if (rt.done || rt.frozen || !rt.ctl) {
      let k = rt.done ? 0 : rt.scene, from = 0;
      const n = this.eps[i].scenes.length;
      if (!rt.done && rt.ci > 0) { if (rt.ci < rt.text.length) from = rt.ci; else k = Math.min(k + 1, n - 1); }
      this.runScene(i, k, from);
    } else rt.ctl.resume();
    this.emit('state', { playing: true });
  },

  setPauseBadge(el, ended) {
    $('.pb-ic', el).innerHTML = icon(ended ? 'loop' : 'play', 40);
    $('.pb-tx', el).textContent = ended ? '播完了 · 点击重播' : '点击继续';
  },

  tick() {
    if (!this.playing) return;
    const rt = this.rt.get(this.idx);
    if (rt && rt.active && rt.nextAt && !rt.frozen && performance.now() >= rt.nextAt) { rt.nextAt = 0; this.advance(this.idx); }
  },

  advance(i) {
    const rt = this.rt.get(i), ep = this.eps[i];
    if (rt.scene + 1 < ep.scenes.length) { this.runScene(i, rt.scene + 1); return; }
    rt.done = true;
    App.markWatched(ep);
    if (this.settings.autoplay) this.next();
    else {
      this.playing = false;
      this.setPauseBadge(this.els.get(i), true);
      this.els.get(i).classList.add('paused');
      this.emit('state', { playing: false });
    }
  },

  /* ---------- 指针 / 滚轮 ---------- */
  onWheel(e) {
    if (Math.abs(e.deltaY) < 24) return;
    const now = performance.now();
    if (now - this.wheelAt < 760) return;
    this.wheelAt = now;
    e.deltaY > 0 ? this.next() : this.prev();
  },
  onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, y0: e.clientY, x0: e.clientX, t0: performance.now(), moved: false, seek: !!e.target.closest('[data-act="seek"]'), act: e.target.closest('[data-act]') };
    this.pendF = -1;
    try { this.stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  },
  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0, dx = e.clientX - d.x0;
    if (!d.moved) {
      if (d.seek ? Math.abs(dx) < 3 : Math.abs(dy) < 10 && Math.abs(dx) < 16) return;
      d.moved = true;
      clearTimeout(this.tapTimer);
      if (d.seek) { this.seekAt(e.clientX); return; }
      this.stage.classList.add('dragging');
    }
    if (d.seek) { this.seekAt(e.clientX); return; }
    this.applyDrag(dy);
  },
  onUp(e) {
    const d = this.drag;
    this.drag = null;
    if (!d || e.pointerId !== d.id) return;
    if (d.seek) { if (this.pendF < 0) this.seekAt(e.clientX); this.seekTo(this.pendF); return; }
    if (!d.moved) { this.handleTap(e, d.act); return; }
    this.stage.classList.remove('dragging');
    const dy = e.clientY - d.y0, dt = Math.max(1, performance.now() - d.t0);
    const flick = Math.abs(dy) > 24 && Math.abs(dy / dt) > .5, far = Math.abs(dy) > this.stage.clientHeight * .18;
    this.clearDrag();
    if (this.atEnd) { if (dy > 0 && (flick || far)) this.leaveEnd(); return; }
    if (dy < 0 && (flick || far)) this.next();
    else if (dy > 0 && (flick || far)) this.prev();
  },
  cancelDrag() {
    const d = this.drag;
    this.drag = null;
    if (d && d.moved) { this.stage.classList.remove('dragging'); this.clearDrag(); }
  },
  /** 拖拽时三页的跟手位移；松手后清掉内联样式，交给 CSS 过渡回位 / 翻页 */
  applyDrag(dy) {
    const H = this.stage.clientHeight || 1;
    const cur = this.els.get(this.idx), nxt = this.els.get(this.idx + 1), prv = this.els.get(this.idx - 1);
    if (this.atEnd) {
      const p = clamp(dy / (H * .45), 0, 1);
      if (cur) { cur.style.transform = `translate3d(0, ${lerp(-.28 * H, 0, p)}px, 0) scale(${lerp(.86, 1, p)}) rotateX(${lerp(24, 0, p)}deg)`; cur.style.opacity = p; }
      $('#endcard').style.transform = `translateY(${dy * .25}px)`;
      return;
    }
    if (dy <= 0) {
      // 上滑：当前页向后仰，下一页从底部升起
      const q = clamp(-dy / (H * .6), 0, 1);
      if (cur) { cur.style.transform = `translate3d(0, ${dy * .82}px, 0) scale(${1 - q * .14}) rotateX(${q * 24}deg)`; cur.style.opacity = 1 - q * q; cur.style.filter = `blur(${q * 6}px)`; }
      if (this.idx === this.eps.length - 1) $('#endcard').hidden = false;
      if (nxt) nxt.style.transform = `translate3d(0, ${H * 1.02 + dy}px, 0)`;
    } else {
      // 下滑：第一页是橡皮筋；其余页把上一页带回来
      const first = this.idx === 0;
      const y = first ? dy * .3 : dy;
      if (cur) { cur.style.transform = `translate3d(0, ${y}px, 0)`; cur.style.opacity = 1 - clamp(y / (H * .55), 0, 1) * .6; }
      if (prv && !first) {
        const p = clamp(y / (H * .55), 0, 1);
        prv.style.transform = `translate3d(0, ${-.28 * H + y}px, 0) scale(${.86 + .14 * p}) rotateX(${24 * (1 - p)}deg)`;
        prv.style.opacity = p; prv.style.filter = `blur(${(1 - p) * 6}px)`;
      }
    }
  },
  clearDrag() {
    [this.idx - 1, this.idx, this.idx + 1].forEach((j) => { const el = this.els.get(j); if (!el) return; el.style.transform = ''; el.style.opacity = ''; el.style.filter = ''; });
    $('#endcard').style.transform = '';
    if (!this.atEnd && this.idx === this.eps.length - 1) $('#endcard').hidden = true;
  },
  handleTap(e, act) {
    if (act) { this.act(act, e); return; }
    if (e.target.closest('#endcard')) return; // 刷完卡片上的按钮各自处理
    const now = performance.now();
    if (now - this.tapAt < 300) { clearTimeout(this.tapTimer); this.tapAt = 0; this.like(true, e.clientX, e.clientY); return; }
    this.tapAt = now;
    clearTimeout(this.tapTimer);
    this.tapTimer = setTimeout(() => this.toggle(), 300);
  },

  /** 舞台上所有按钮的统一入口 */
  act(el, e) {
    const i = this.idx, ep = this.eps[i];
    switch (el.dataset.act) {
      case 'seek': this.seekAt(e.clientX || this.stage.getBoundingClientRect().left); this.seekTo(this.pendF); break;
      case 'like': this.like(); break;
      case 'save': this.save(); break;
      case 'follow': this.follow(); break;
      case 'share': this.share(); break;
      case 'paper': window.open(arxivAbsUrl(ep.arxiv), '_blank', 'noopener'); break;
      case 'tag': App.openSheet(ep, el.dataset.tag); break;
      case 'planet': App.showView('planets'); break;
      case 'song': this.startSong(i); break;
      case 'song-off': this.stopSong(i, true); break;
    }
  },

  /* ---------- 进度彗星 ---------- */
  setProgress(el, f) {
    const p = $('.prog', el);
    if (!p) return;
    $('.prog-fill', p).style.width = f * 100 + '%';
    $('.prog-head', p).style.left = f * 100 + '%';
    p.setAttribute('aria-valuenow', Math.round(f * 100));
  },
  seekAt(clientX) {
    const bar = this.els.get(this.idx) && $('.prog', this.els.get(this.idx));
    if (!bar) return;
    const r = bar.getBoundingClientRect();
    this.pendF = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    this.setProgress(this.els.get(this.idx), this.pendF);
  },
  seekTo(f) {
    const i = this.idx, rt = this.rt.get(i), ep = this.eps[i];
    if (!rt || rt.song || f < 0) return;
    const pos = f * rt.total;
    let k = 0;
    rt.starts.forEach((v, j) => { if (pos >= v) k = j; });
    if (this.playing && rt.active) this.runScene(i, k, k === rt.scene ? Math.floor(pos - rt.starts[k]) : 0);
    else { rt.scene = k; rt.ci = -1; rt.done = false; this.mountStatic(i); }
  },

  /* ---------- 点赞 / 稍后看 / 追更 / 分享 ---------- */
  like(force, x, y) {
    const i = this.idx, el = this.els.get(i), ep = this.eps[i];
    if (!el || !ep) return;
    const on = force ? true : !App.isLiked(ep.id);
    App.setLike(ep.id, on);
    if (!on) { toast('已取消点赞'); return; }
    const sr = this.stage.getBoundingClientRect();
    const px = x != null ? x - sr.left : sr.width * .5, py = y != null ? y - sr.top : sr.height * .42;
    const th = h('span', { class: 'tap-heart', style: `left:${px}px;top:${py}px`, html: icon('heart', 110) });
    el.appendChild(th);
    setTimeout(() => th.remove(), 1000);
    const layer = $('.like-layer', el), colors = ['#FF4D6D', '#FF8A3D', '#F5E45B', '#D8FF3E', '#C77DFF'];
    for (let k = 0; k < 6; k++) {
      const he = h('i', { class: 'heart', style: `left:${rnd(18, 82)}%;top:${rnd(34, 58)}%;width:${rnd(18, 34)}px;color:${colors[k % 5]};animation-delay:${120 + k * 60}ms;--dx:${rnd(-40, 40)}px`, html: icon('heart', 64) });
      layer.appendChild(he);
      setTimeout(() => he.remove(), 2400);
    }
    Space.like();
  },
  save() {
    const ep = this.ep(), on = !App.isSaved(ep.id);
    App.setSave(ep.id, on);
    toast(on ? '已存起来，稍后慢慢看' : '已从稍后看移除');
  },
  follow() {
    const alb = Data.album(this.ep().album), on = !App.isFollowed(alb.id);
    App.setFollow(alb.id, on);
    toast(on ? `已追更「${alb.title}」` : '已取消追更');
  },
  share() {
    const ep = this.ep();
    const text = `「${ep.title_zh}」${Data.estSeconds(ep)} 秒讲明白 · 宇宙狗论文串烧`;
    const url = arxivAbsUrl(ep.arxiv);
    if (navigator.share) navigator.share({ title: ep.title_zh, text, url }).catch(() => {});
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(`${text} ${url}`).then(() => toast('已复制分享文案'), () => toast(text, 5000));
    else toast(text, 5000);
  },

  /* ---------- 分镜播放 ---------- */
  runScene(i, k, from = 0) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i];
    if (!rt || !el) return;
    this.hold(i, true);
    rt.scene = k; rt.done = false; rt.frozen = false; rt.ci = -1;
    const scene = ep.scenes[k];
    if (!scene) return;
    const area = $('.stagearea', el);
    area.innerHTML = '';
    const runner = buildScene(scene, ep);
    area.appendChild(runner.el);
    if (runner.start) runner.start();
    rt.runner = runner;
    rt.phrases = splitPhrases(scene.n);
    rt.text = scene.n;
    this.renderCaptions(i, -1, true, 0);
    this.setProgress(el, rt.starts[k] / rt.total);
    this.emit('scene', { ep, index: i, scene: k, total: ep.scenes.length });
    // 从暂停的那一句接着讲：只朗读剩余文字，进度回调再补回偏移
    let off = 0;
    if (from > 0) { const ph = rt.phrases.find((p) => from < p.e); off = ph ? ph.s : 0; }
    rt.ctl = Narrator.speak(off ? rt.text.slice(off) : rt.text, {
      onStart: () => { if (rt.active) BGM.setDuck(true); },
      onProgress: (ci) => { if (rt.active && rt.scene === k && !rt.frozen) this.onProgress(i, ci + off); },
      onEnd: (reason) => {
        if (reason === 'cancel' || !rt.active || rt.scene !== k || rt.frozen) return;
        BGM.setDuck(false);
        this.onProgress(i, rt.text.length);
        rt.nextAt = performance.now() + (k + 1 < ep.scenes.length ? 420 : 900);
      },
    });
  },
  onProgress(i, ci) {
    const rt = this.rt.get(i);
    if (!rt || !rt.phrases.length) return;
    rt.ci = ci;
    this.setProgress(this.els.get(i), (rt.starts[rt.scene] + clamp(ci, 0, rt.text.length)) / rt.total);
    let p = rt.phrases.findIndex((x) => ci < x.e);
    if (p < 0) p = rt.phrases.length - 1;
    this.renderCaptions(i, p, false, ci);
  },
  renderCaptions(i, p, full, ci) {
    const rt = this.rt.get(i), el = this.els.get(i);
    if (!rt || !el) return;
    const prev = $('.cap.prev', el), cur = $('.cap.cur', el);
    if (p < 0) { prev.textContent = ''; cur.textContent = ''; rt.pi = -1; rt.cut = -1; return; }
    const ph = rt.phrases[p];
    if (p !== rt.pi) {
      rt.pi = p; rt.cut = -1;
      prev.textContent = p > 0 ? rt.phrases[p - 1].t : '';
      cur.classList.remove('cap-in'); void cur.offsetWidth; cur.classList.add('cap-in');
    }
    const cut = full ? ph.t.length : clamp(ci - ph.s, 0, ph.t.length);
    if (cut === rt.cut) return;
    rt.cut = cut;
    cur.innerHTML = `<span class="done">${esc(ph.t.slice(0, cut))}</span><span>${esc(ph.t.slice(cut))}</span>`;
  },

  /* ---------- 歌曲版 ---------- */
  startSong(i) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i], L = ep.lyrics;
    if (!rt || !el || !L || rt.song) return;
    this.hold(i, true);
    rt.frozen = false; rt.done = false;
    const alb = Data.album(ep.album);
    const box = $('.song', el);
    box.innerHTML = `
      <div class="cover">${orb(alb)}</div>
      <div class="s-title">${esc(L.title)}</div>
      <div class="s-style">${esc(L.style)}</div>
      <div class="lyrics"><div class="lyr-in">${L.lines.map((pair) => `<div class="verse">${pair.map((ln) => `<div class="lrow">${esc(ln)}</div>`).join('')}</div>`).join('')}</div></div>
      <div class="s-note"></div>
      <button class="s-back" data-act="song-off">${icon('left', 16)}回到讲解</button>`;
    box.classList.add('show');
    const so = rt.song = { t: 0, at: performance.now(), ev: [], k: 0, ctl: null, line: null, frozen: false, done: false };
    so.rows = $$('.lrow', box); so.verses = $$('.verse', box); so.ly = $('.lyr-in', box); so.win = $('.lyrics', box); so.note = $('.s-note', box);
    let t = 1100;
    L.lines.forEach((pair, k) => { pair.forEach((ln, j) => so.ev.push({ at: t + j * L.lineSecs * 500, k, j, ln })); t += L.lineSecs * 1000; });
    so.ev.push({ at: t + 600, end: true });
    so.timer = setInterval(() => this.songTick(i), 50);
    if (this.playing) BGM.start('rap');
    this.emit('song', { ep, on: true });
  },
  /** 歌曲时钟：只在播放时走，暂停就停 */
  songTick(i) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    const now = performance.now();
    if (!this.playing || rt.frozen || so.done) { so.at = now; return; }
    so.t += now - so.at;
    so.at = now;
    while (so.k < so.ev.length && so.ev[so.k].at <= so.t) this.songLine(i, so.ev[so.k++]);
  },
  songLine(i, ev) {
    const rt = this.rt.get(i), so = rt.song, el = this.els.get(i);
    if (!so) return;
    if (ev.end) {
      so.done = true;
      so.note.textContent = '这一遍唱完了';
      so.rows.forEach((r) => r.classList.remove('on'));
      App.markWatched(this.eps[i]);
      so.endT = setTimeout(() => { if (this.idx === i && this.playing) this.next(); }, 2400);
      if (!this.settings.autoplay) { this.playing = false; el.classList.add('paused'); }
      return;
    }
    so.line = ev;
    const n = ev.k * 2 + ev.j;
    so.rows.forEach((r, j) => { r.classList.toggle('on', j === n); r.classList.toggle('past', j < n); });
    so.verses.forEach((v, k) => v.classList.toggle('cur', k === ev.k));
    const shift = so.verses[ev.k].offsetTop - so.verses[0].offsetTop - (ev.k ? so.verses[1].offsetTop - so.verses[0].offsetTop : 0);
    so.ly.style.transform = `translateY(${-clamp(shift, 0, Math.max(0, so.ly.offsetHeight - so.win.clientHeight))}px)`;
    if (so.ctl) so.ctl.cancel();
    so.ctl = Narrator.speak(ev.ln, { onStart: () => BGM.setDuck(true), onEnd: () => BGM.setDuck(false) });
  },
  stopSong(i, resume) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    clearInterval(so.timer); clearTimeout(so.endT);
    if (so.ctl) so.ctl.cancel();
    rt.song = null; rt.frozen = false;
    const box = this.els.get(i) && $('.song', this.els.get(i));
    if (box) { box.classList.remove('show'); box.innerHTML = ''; }
    if (this.settings.bgm && BGM.playing) BGM.start('lofi');
    this.emit('song', { on: false });
    if (resume && rt.active && this.idx === i) this.runScene(i, 0);
  },
};
