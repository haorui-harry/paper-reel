/* ============================================================
 * 宇宙狗 · 竖屏串烧播放器
 * ------------------------------------------------------------
 * 一页 = 一集（一篇论文），若干分镜逐镜朗读，上滑连刷。
 *   · 舞台里的内容按「高 844 的坐标稿」排版，整体 scale 适配屏幕
 *   · 翻页跟手：当前页向后仰翻走，下一页从下方升起（CSS 3D）
 *   · 顶部进度彗星按字数推进，刻度 = 分镜，点 / 拖可跳转
 *   · 单击暂停，双击点赞
 *   · 翻到下一集：手机上往上划；触控板 / 鼠标滚轮在刷刷页任何地方滚；鼠标按着往上拖；手机右边的圆按钮
 *   · 歌曲版 = 「星球黑胶」播放器：旋转唱片 + 星环进度 + 歌词点唱 + 上下曲
 * ============================================================ */
/** 标题后面的小箭头要跟着最后几个字：切分点不落在空格上（数字中间也不能断），箭头就不会孤零零掉到下一行 */
const titleHtml = (t) => { let i = Math.max(0, t.length - 2); while (i > 0 && (t[i] === ' ' || t[i - 1] === ' ')) i--; return esc(t.slice(0, i)) + `<span class="nb">${esc(t.slice(i))}${icon('right', 14)}</span>`; };
const Player = {
  eps: [], idx: 0, started: false, playing: false, atEnd: false,
  settings: (() => { const d = { rate: 1, captions: true, bgm: true, autoplay: true, quiz: true, dblLike: true, voiceURI: null, mute: false }, s = store.get('settings', d); s.rate = clamp(Number(s.rate) || 1, 0.5, 2); s.voiceURI = typeof s.voiceURI === 'string' ? s.voiceURI : null; return s; })(), // 读的时候核对每一项；语速限定在 0.5～2 倍
  stage: null, slidesEl: null, els: new Map(), rt: new Map(),
  _bus: {}, wheel: { at: 0, sum: 0, done: false, flip: 0, prev: 0, rise: 0 }, lock: 0, tapAt: 0, tapTimer: 0, beginT: 0, drag: null, pendF: -1,
  songPending: false, songRepeat: false,

  on(evt, fn) { (this._bus[evt] = this._bus[evt] || []).push(fn); },
  emit(evt, data) { (this._bus[evt] || []).forEach((fn) => fn(data)); },
  ep() { return this.eps[this.idx]; },
  songOn() { const rt = this.rt.get(this.idx); return !!(rt && rt.song); },

  /* ---------- 初始化 ---------- */
  init() {
    this.stage = $('#stage');
    this.slidesEl = $('#slides');
    Narrator.init();
    Narrator.onWake = () => this.wake();
    const sh = h('button', { class: 'sound-hint', id: 'soundHint', type: 'button', hidden: true, 'aria-label': '开启声音' });
    sh.innerHTML = icon('mute', 16) + '<span>轻触开启声音</span>';
    this.stage.appendChild(sh);
    sh.addEventListener('click', (e) => { e.stopPropagation(); this.wake(); });
    // 宽屏上手机右边挂「上一篇 / 下一篇」两个圆按钮：没有触控板、也不会想到在手机图上按着拖的人，点一下就能翻（录制画面时不要）
    if (!(typeof Render !== 'undefined' && Render.on())) {
      const arrows = h('div', { class: 'stage-arrows', role: 'group', 'aria-label': '翻页' });
      arrows.innerHTML = `<button class="stage-arrow" type="button" data-dir="prev" aria-label="上一篇" title="上一篇（键盘 ↑）">${icon('up', 22)}</button><button class="stage-arrow" type="button" data-dir="next" aria-label="下一篇" title="下一篇（键盘 ↓）">${icon('down', 22)}</button>`;
      arrows.addEventListener('click', (e) => { const b = e.target.closest('[data-dir]'); if (b) b.dataset.dir === 'next' ? this.next() : this.prev(); });
      this.stage.appendChild(arrows);
    }
    Narrator.rate = this.settings.rate;
    Narrator.setMuted(this.settings.mute);
    this.refit();
    if (window.ResizeObserver) new ResizeObserver(() => this.refit()).observe(this.stage);
    window.addEventListener('resize', () => this.refit());

    // 触控板、鼠标滚轮：在刷刷页的任何地方滚都算「上滑 / 下滑」，不只手机上面（视频全屏时手机铺满屏幕，照样接得到）
    ($('#feed') || this.stage).addEventListener('wheel', (e) => { if (this.onWheel(e)) e.preventDefault(); }, { passive: false });
    this.stage.addEventListener('pointerdown', (e) => this.onDown(e));
    this.stage.addEventListener('pointermove', (e) => this.onMove(e));
    this.stage.addEventListener('pointerup', (e) => this.onUp(e));
    this.stage.addEventListener('pointercancel', () => this.cancelDrag());
    // 指针点击统一在 onUp 里处理；这里只接键盘（Enter / 空格）触发的点击
    this.stage.addEventListener('click', (e) => { if (e.detail === 0) { const a = e.target.closest('[data-act]'); if (a && a.dataset.act !== 'song-seek') this.act(a, e); } });
    // 焦点停在不是 <button> 的可点东西上（标题、「上滑看下一篇」）：回车、空格就是「点它一下」——原生按钮自己会响，这些不会，得替它们响
    this.stage.addEventListener('keydown', (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
      const a = e.target.closest('[data-act]');
      if (!a || a.dataset.act === 'seek' || a.dataset.act === 'song-seek' || e.target.closest('button, a[href], input, select, textarea, label')) return;
      e.preventDefault(); this.act(a, e);
    });
    // 歌曲进度条：键盘左右跳到上一句 / 下一句
    this.stage.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const bar = e.target.closest('.sg-prog, .prog');
      if (!bar) return;
      if (bar.classList.contains('prog')) { // 解说进度条（键盘能移到）：左右各挪 5%
        e.preventDefault(); e.stopPropagation();
        const f = clamp((Number(bar.getAttribute('aria-valuenow') || 0) + (e.key === 'ArrowRight' ? 5 : -5)) / 100, 0, 1);
        this.setProgress(this.els.get(this.idx), f); this.seekTo(f);
        return;
      }
      const i = this.idx, rt = this.rt.get(i);
      if (!rt || !rt.song || !rt.song.rows.length) return;
      e.preventDefault(); e.stopPropagation();
      const from = rt.song.line >= 0 ? rt.song.line : -1;
      const to = clamp(from + (e.key === 'ArrowRight' ? 1 : -1), -1, rt.song.rows.length - 1);
      if (to < 0) { rt.song.scrub = 0; this.songSeekCommit(); } else this.songSeekLine(i, to);
    });
    this.on('episode', () => { this.stage.classList.remove('show-hint'); this.syncArrows(); });
    this.on('state', () => this.syncArrows());
    setInterval(() => this.tick(), 120);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); BGM.stop(); } }); // 切到别的标签页：声音全停（解说停了，垫乐也不能接着响）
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
    else if (this.started && this.playing && !BGM.playing) { const rt = this.rt.get(this.idx) || {}; if (rt.song) { const L = this.eps[this.idx].lyrics; BGM.start(L.beat || 'rap', L.bpm); } else BGM.start('lofi'); }
    const so = this.rt.get(this.idx);
    if (so && so.song && so.song.audio) so.song.audio.muted = this.settings.mute;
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

  /** 给某一页定位；不是当前页的设为 inert：不进 Tab 顺序、也点不到 */
  place(el, pos) {
    if (!el) return;
    el.dataset.pos = pos;
    el.inert = pos !== 'active';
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
      this.place(el, j === this.idx ? 'active' : j < this.idx ? 'above' : 'below');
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
    const liked = App.isLiked(ep.id), saved = App.isSaved(ep.id), followed = App.isFollowed(alb.id);
    const slide = h('div', { class: 'slide', 'data-i': i, style: `--c1:${alb.color};--c2:${alb.color2};--ci:${alb.ink || '#fff'}` });
    slide.innerHTML = `
      <div class="bg"></div><i class="blob b1"></i><i class="blob b2"></i><div class="grain"></div>
      <div class="coord">
        <div class="stagearea"></div>
        <div class="scrim"></div>
        <div class="hud">
          <button class="chip" data-act="planet" title="去这颗星球"><span class="chip-in"><i></i>${esc(alb.title)}<em>${epNo(ep, i)}</em></span></button>
          <span class="venue">${esc(ep.venue || '')}</span>
        </div>
        <div class="rail">
          <button class="avatar${followed ? ' on' : ''}" data-act="follow" aria-label="追更星球：${esc(alb.title)}" aria-pressed="${followed}">${orb(alb)}<span class="plus">${icon('plus', 12)}${icon('check', 12)}</span></button>
          <button class="act like${liked ? ' on' : ''}" data-act="like" aria-label="点赞" aria-pressed="${liked}"><span class="ic-wrap">${icon('heart', 34)}</span><b>${fmtCount(ep.likes + (liked ? 1 : 0))}</b></button>
          <button class="act save${saved ? ' on' : ''}" data-act="save" aria-label="稍后看" aria-pressed="${saved}"><span class="ic-wrap">${icon('bone', 32)}</span><span class="lb">${saved ? '已存' : '稍后看'}</span></button>
          <button class="act" data-act="paper" aria-label="读原文"><span class="ic-wrap">${icon('doc', 30)}</span><span class="lb">读原文</span></button>
          <button class="act" data-act="share" aria-label="分享"><span class="ic-wrap">${icon('rocket', 32)}</span><span class="lb">分享</span></button>
          <button class="act" data-act="fs" aria-label="全屏看这一集" aria-pressed="${StageFS.on}"><span class="ic-wrap">${icon('full', 26)}</span><span class="lb lb-fs">全屏</span><span class="lb lb-exit">退出</span></button>
        </div>
        <div class="meta">
          <div class="who">@${esc(whoName(ep))} · ${fmtDur(Data.estSeconds(ep))}${ep.score == null ? '' : `<span class="lv">推荐 ${Number(ep.score).toFixed(1)}</span>`}</div>
          <div class="ttl" data-act="detail" role="button" tabindex="0" aria-label="论文详情：${esc(ep.title_zh)}">${titleHtml(ep.title_zh)}</div>
          <div class="ttl-en">${esc(ep.title_en)}</div>
          <div class="tags">${(ep.tags || []).slice(0, 3).map((t) => `<button data-act="tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}${ep.lyrics ? `<button class="song-chip" data-act="song">${icon('song', 14)}歌曲版</button>` : ''}</div>
        </div>
        <div class="captions"><div class="cap prev"></div><div class="cap cur"></div></div>
        <div class="swipe-hint" data-act="next" role="button" tabindex="0">${icon('up', 16)}<span>上滑看下一篇</span></div>
        <div class="pause-badge"><div class="pb-ic">${icon('play', 40)}</div><div class="pb-tx">点击继续</div></div>
        <div class="quiz" hidden> <!-- 片尾考一题：一集读完、翻走之前（内容在 app.js 的 showQuiz 里填）。外面一层把画面压暗，里面才是题卡 -->
          <div class="qz-box">
            <div class="qz-k">考考你</div>
            <div class="qz-q"></div>
            <div class="qz-opts"></div>
            <div class="qz-fb" hidden></div>
            <div class="qz-acts"><button class="qz-skip" data-act="quiz-skip">跳过</button><button class="qz-next" data-act="quiz-next" hidden></button></div>
          </div>
        </div>
        <div class="sg-host"></div>
        <div class="prog" data-act="seek" role="slider" tabindex="0" aria-label="播放进度（左右键各挪 5%）" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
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
      $$('.save', el).forEach((s) => { s.classList.toggle('on', saved); s.setAttribute('aria-pressed', saved); const lb = $('.lb', s); if (lb) lb.textContent = saved ? '已存' : '稍后看'; });
      const sl = $('.sg-like', el);
      if (sl) { sl.classList.toggle('on', liked); sl.setAttribute('aria-pressed', liked); }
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
    if (document.hidden) { this.playing = false; el.classList.add('paused'); this.emit('state', { playing: false }); return; } // 页面在后台（刷到一半切走了）：不在看不见的地方开讲，回来点一下再放
    rt.active = true;
    this.playing = true;
    el.classList.remove('paused', 'ended');
    this.setPauseBadge(el, false);
    BGM.ensure();
    if (rt.song) { this.songPending = false; this.songResume(i, rt); return; }
    if (this.songPending) {
      this.songPending = false;
      if (this.eps[i].lyrics) { this.startSong(i); return; }
    }
    if (this.settings.bgm) BGM.start('lofi');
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
    if (rt.active && this.started && typeof Reco !== 'undefined') Reco.note(this.eps[i], rt.total ? (rt.starts[rt.scene] + Math.max(0, rt.ci)) / rt.total : 0); // 为你推荐：记下看到了哪里
    rt.nextAt = 0;
    if (rt.song) this.stopSong(i, false, this.songPending);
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
    area.appendChild(buildScene(scene, ep, this.eps[i + 1]).el);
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
      if (i === this.idx) { this.place(this.els.get(i), 'active'); this.afterGo(i); return; }
    } else if (i === this.idx) return;
    if (App.quiz) App.hideQuiz(App.quiz.i); // 翻走了：上一页的题目收起来，计时器也停掉
    const old = this.idx;
    const keepSong = this.songPending || !!(this.rt.get(old) && this.rt.get(old).song);
    this.songPending = keepSong;
    this.hold(old);
    this.idx = i;
    this.slidesEl.classList.add('no-anim');
    this.layout();
    void this.slidesEl.offsetWidth;
    this.slidesEl.classList.remove('no-anim');
    if (Math.abs(i - old) === 1) {
      const oe = this.els.get(old), ne = this.els.get(i);
      this.place(oe, old < i ? 'above' : 'below');
      this.place(ne, 'active');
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

  /** 片尾那道题答完了 / 跳过了：收起题目；往下走，或者（关了自动连播）停在「播完了 · 点击重播」 */
  quizDone(go) {
    const i = this.idx, el = this.els.get(i);
    App.hideQuiz(i);
    if (go || this.settings.autoplay) { this.next(); return; }
    this.playing = false;
    this.setPauseBadge(el, true);
    el.classList.add('paused');
    this.emit('state', { playing: false });
  },
  /** 从第 k 镜重新放（片尾那道题的「再听听讲到它的那一镜」） */
  replayScene(i, k) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i];
    if (!rt || !el || !ep || i !== this.idx) return;
    this.playing = true;
    el.classList.remove('paused', 'ended');
    this.setPauseBadge(el, false);
    this.runScene(i, clamp(k, 0, ep.scenes.length - 1), 0);
    this.emit('state', { playing: true });
  },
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
    this.place(this.els.get(this.idx), 'above');
    this.emit('state', { playing: false });
  },
  leaveEnd() {
    this.atEnd = false;
    $('#endcard').hidden = true;
    this.place(this.els.get(this.idx), 'active');
    this.afterGo(this.idx);
  },
  hideEnd() { this.atEnd = false; $('#endcard').hidden = true; },

  /** 用户第一次点击：把背景音乐放出来；这一集如果一直在无声滚字幕，就从当前这一句接上解说 */
  wake() {
    BGM.ensure();
    const rt = this.rt.get(this.idx), hint = $('#soundHint');
    if (hint) hint.hidden = true;
    this.stage.classList.remove('sound-blocked');
    const was = Narrator.blocked;
    Narrator.blocked = false;
    if (!was || !this.started || !rt || !rt.active || rt.song || !this.playing) return;
    clearTimeout(this.tapTimer); this.wakeTap = performance.now(); // 这一下点击是用来开声音的，不算「暂停」（按得慢一点也不行）
    this.seekTo(clamp((rt.starts[rt.scene] + Math.max(0, rt.ci || 0)) / rt.total, 0, 0.999));
  },
  toggle() {
    if (!this.started) { this.start(); return; }
    if (performance.now() - (this.wakeTap || 0) < 450) return;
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
    if (rt.song) this.setSongPlaying(i, false);
    if (rt.song && rt.song.audio) { rt.song.audio.pause(); return; }
    const ctl = rt.song ? rt.song.ctl : rt.ctl;
    if (!ctl) { rt.frozen = true; return; }
    ctl.pause();
    // 暂停的是整镜画面，不只是声音：等 240ms（看浏览器接不接受「暂停说话」）把这一句停掉、这一镜的动画和计时收住，恢复时从这一句重放。
    // 只停声音的话，画面会自己演完，看着像还在播
    setTimeout(() => {
      if (this.playing || this.rt.get(i) !== rt) return;
      if ((rt.song ? rt.song.ctl : rt.ctl) !== ctl) return;
      ctl.cancel(); rt.frozen = true;
      if (rt.runner && rt.runner.stop) { rt.runner.stop(); rt.runner = null; }
    }, 240);
  },

  resume() {
    if (this.playing) return;
    const i = this.idx, rt = this.rt.get(i), el = this.els.get(i);
    if (!rt || !rt.active || this.atEnd || document.hidden) return;
    this.playing = true;
    el.classList.remove('paused', 'ended');
    this.setPauseBadge(el, false);
    BGM.ensure();
    if (this.settings.bgm && !BGM.playing && !(rt.song && rt.song.audio)) { if (rt.song) { const L = this.eps[i].lyrics; BGM.start(L.beat || 'rap', L.bpm); } else BGM.start('lofi'); } // 真歌自带伴奏，不叠合成节拍
    if (rt.song) { this.songResume(i, rt); return; }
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
    if (Learn.on() && App.showQuiz(i)) { this.playing = false; this.emit('state', { playing: false }); return; } // 片尾考一题：答了或者跳了再往下走
    if (this.settings.autoplay) this.next();
    else {
      this.playing = false;
      this.setPauseBadge(this.els.get(i), true);
      this.els.get(i).classList.add('paused');
      this.emit('state', { playing: false });
    }
  },

  /* ---------- 指针 / 滚轮 ---------- */
  /** 触控板、鼠标滚轮。返回 true = 这一下刷刷页管了（不再让浏览器接着滚） */
  onWheel(e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return false; // 左右划（触控板上的「后退 / 前进」）不拦，留给浏览器
    const t = e.target, box = t instanceof Element ? t.closest('.dock-list, .next-list') : null;
    if (box && box.scrollHeight > box.clientHeight + 1) return false; // 旁边两个列表真有多到要滚的内容时，留给它自己滚
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1; // 有的鼠标按「行」「页」报滚动量，换成像素再比
    const dy = e.deltaY * k || (e.deltaY ? 0 : -(e.wheelDeltaY || 0) / 3); // 极少数内嵌浏览器 deltaY 报 0、只有 wheelDeltaY 里有数
    const w = this.wheel, ts = e.timeStamp; // 用事件自己带的时间：页面卡了一下，连着来的一串事件也还是连着的
    const now = ts > 0 && ts < 1e12 ? ts : performance.now();
    // 触控板一划会连着报几十个事件（一个十几毫秒）：头几个很小、越划越大、手指离开后还有一段惯性。
    // 所以按「这一次手势一共滚了多少」算，够了就翻一页；这一下剩下的（尤其是惯性的尾巴）不再翻，免得一划跳两集。
    const a = Math.abs(dy);
    if (now - w.at >= 80) { w.sum = 0; w.done = false; } // 离上一个滚动事件 80 毫秒以上：新的一次手势
    if (a >= 16) w.rise = a > w.prev * 1.08 ? w.rise + 1 : 0; // 连着三个事件越滚越大。惯性只会越滚越小，所以这是「上一下的惯性还没走完，又划了一下」；小到可以忽略的事件不动这个计数
    w.prev = a; w.at = now;
    // 翻过页之后，这一下手势里只有「惯性里又划了一下」才再翻。一直按着匀速推是不认的：它和拖得很长的惯性分不开，宁可少翻也不能跳集
    if (w.done && !(now - w.flip >= 420 && w.rise >= 3)) return true;
    if (w.done) { w.done = false; w.sum = 0; }
    w.sum += dy;
    if (Math.abs(w.sum) < 40) return true; // 一共才滚了这么点：多半是手碰了一下
    w.done = true; w.sum = 0; w.flip = now; w.rise = 0;
    dy > 0 ? this.next() : this.prev();
    return true;
  },
  onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.stage-tools, .stage-arrows, #soundHint')) { this.drag = null; return; } // 舞台上的小按钮（声音、搜索、开声音）自己接点击：舞台一捕获指针，click 就落不到它们身上
    this.drag = { id: e.pointerId, y0: e.clientY, x0: e.clientX, t0: performance.now(), moved: false, seek: !!e.target.closest('[data-act="seek"], [data-act="song-seek"]'), song: !!e.target.closest('[data-act="song-seek"]'), act: e.target.closest('[data-act]'), btn: e.target.closest('#endcard button') };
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
      if (d.seek) { if (d.song) this.songSeekAt(e.clientX); else this.seekAt(e.clientX); return; }
      this.stage.classList.add('dragging');
    }
    if (d.seek) { if (d.song) this.songSeekAt(e.clientX); else this.seekAt(e.clientX); return; }
    this.applyDrag(dy);
  },
  onUp(e) {
    const d = this.drag;
    this.drag = null;
    if (!d || e.pointerId !== d.id) return;
    if (d.seek) {
      if (d.song) { if (!d.moved) this.songSeekAt(e.clientX); this.songSeekCommit(); }
      else { if (this.pendF < 0) this.seekAt(e.clientX); this.seekTo(this.pendF); }
      return;
    }
    if (!d.moved) { this.handleTap(e, d.act, d.btn); return; }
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
  handleTap(e, act, endBtn) {
    if (act) { this.act(act, e); return; }
    // 舞台在按下时捕获了指针，click 不会再落到按钮上：刷完卡片上的按钮由这里替它点一下
    if (endBtn) { endBtn.click(); return; }
    if (this.settings.dblLike === false) { this.toggle(); return; } // 关了「双击点赞」：点一下立刻暂停或继续，不用先等一下看有没有第二下
    const now = performance.now();
    if (now - this.tapAt < 300) { clearTimeout(this.tapTimer); this.tapAt = 0; this.like(true, e.clientX, e.clientY); return; }
    this.tapAt = now;
    clearTimeout(this.tapTimer);
    this.tapTimer = setTimeout(() => this.toggle(), 300);
  },

  /** 手机右边那两个圆按钮：第一集没有「上一篇」；刷完卡片上没有「下一篇」 */
  syncArrows() {
    const p = $('.stage-arrow[data-dir="prev"]', this.stage);
    if (!p) return;
    p.disabled = !this.atEnd && this.idx === 0;
    $('.stage-arrow[data-dir="next"]', this.stage).disabled = this.atEnd;
  },

  /** 舞台上所有按钮的统一入口 */
  act(el, e) {
    const i = this.idx, ep = this.eps[i];
    switch (el.dataset.act) {
      case 'next': this.next(); break; // 开头那个「上滑看下一篇」：鼠标点它、键盘回车它，也算翻到下一篇
      case 'seek': this.seekAt(e.clientX || this.stage.getBoundingClientRect().left); this.seekTo(this.pendF); break;
      case 'like': this.like(); break;
      case 'save': this.save(); break;
      case 'follow': this.follow(); break;
      case 'share': this.share(); break;
      case 'fs': StageFS.toggle(); break;
      case 'paper': window.open(paperUrl(ep), '_blank', 'noopener'); break;
      case 'tag': App.openTag(el.dataset.tag, ep); break; // 标签：贴着这个标签的其它论文
      case 'detail': App.openSheet(ep); break; // 点标题：论文详情（读原文、四格看懂、不感兴趣、分享）
      case 'quiz-opt': App.quizAnswer(Number(el.dataset.k)); break; // 片尾考一题
      case 'quiz-skip': this.quizDone(this.settings.autoplay); break;
      case 'quiz-next': this.quizDone(true); break;
      case 'quiz-replay': App.quizReplay(); break;
      case 'planet': App.showView('planets'); break;
      case 'song': this.startSong(i); break;
      case 'song-off': this.stopSong(i, true); break;
      case 'song-toggle': this.toggle(); break;
      case 'song-next': this.stepSong(1); break;
      case 'song-prev': this.stepSong(-1); break;
      case 'song-repeat':
        this.songRepeat = !this.songRepeat;
        el.classList.toggle('on', this.songRepeat); el.setAttribute('aria-pressed', String(this.songRepeat));
        toast(this.songRepeat ? '单曲循环' : '单曲循环已关闭');
        break;
      case 'song-seek': this.songSeekAt(e.clientX); this.songSeekCommit(); break;
      case 'song-line': this.songSeekLine(i, Number(el.dataset.line)); break;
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
  /** exact：落在那一镜的哪个字上就从哪个字开始（「接着看」用）；不然从那一镜的开头开始（拖进度条：刻度就是分镜） */
  seekTo(f, exact) {
    const i = this.idx, rt = this.rt.get(i), ep = this.eps[i];
    if (!rt || rt.song || f < 0) return;
    const pos = f * rt.total;
    let k = 0;
    rt.starts.forEach((v, j) => { if (pos >= v) k = j; });
    if (this.playing && rt.active) this.runScene(i, k, (exact || k === rt.scene) ? Math.max(0, Math.floor(pos - rt.starts[k])) : 0);
    else { this.hold(i, true); rt.scene = k; rt.ci = -1; rt.done = false; rt.frozen = true; this.mountStatic(i); } // 暂停中拖进度：原来那一句停掉，画面摆到新的这一镜，恢复时从这里放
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
  /** 右边的「分享」：打开分享面板（复制链接、复制文案、发给朋友），和详情面板里的是同一个 */
  share() { App.openShare(this.ep()); },

  /* ---------- 分镜播放 ---------- */
  runScene(i, k, from = 0) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i];
    if (!rt || !el) return;
    if (App.quiz && App.quiz.i === i) App.hideQuiz(i); // 又开始放了（点了重播、拖回去、从题目跳回那一镜）：题目收起来
    this.hold(i, true);
    rt.scene = k; rt.done = false; rt.frozen = false; rt.ci = -1;
    const scene = ep.scenes[k];
    if (!scene) return;
    const area = $('.stagearea', el);
    area.innerHTML = '';
    const runner = buildScene(scene, ep, this.eps[i + 1]); // 结尾镜要知道时间线里的下一集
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
    rt.ctl = Narrator.speak(rt.text, {
      onStart: () => { if (rt.active) BGM.setDuck(true); },
      onProgress: (ci) => { if (rt.active && rt.scene === k && !rt.frozen) this.onProgress(i, ci); },
      onEnd: (reason) => {
        if (reason === 'cancel' || !rt.active || rt.scene !== k || rt.frozen) return;
        BGM.setDuck(false);
        this.onProgress(i, rt.text.length);
        rt.nextAt = performance.now() + (k + 1 < ep.scenes.length ? 420 : 900);
      },
    }, { from: off });
    if (Narrator.blocked) { const hint = $('#soundHint'); if (hint) hint.hidden = false; this.stage.classList.add('sound-blocked'); }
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
    if (p < 0) { prev.textContent = ''; cur.textContent = ''; rt.pi = -1; rt.cut = -1; if (i === this.idx) this.srSay(''); return; }
    const ph = rt.phrases[p];
    if (p !== rt.pi) {
      rt.pi = p; rt.cut = -1;
      prev.textContent = p > 0 ? rt.phrases[p - 1].t : '';
      if (i === this.idx) this.srSay(ph.t);
      cur.classList.remove('cap-in'); void cur.offsetWidth; cur.classList.add('cap-in');
    }
    const cut = full ? ph.t.length : clamp(ci - ph.s, 0, ph.t.length);
    if (cut === rt.cut) return;
    rt.cut = cut;
    cur.innerHTML = `<span class="done">${esc(ph.t.slice(0, cut))}</span><span>${esc(ph.t.slice(cut))}</span>`;
  },

  /** 读屏软件也「听」得到这一句：画面上的字幕是一个字一个字高亮的，读屏要是跟着它念，会碎成一个个单字；这里只在换了一句的时候，把整句放进一条看不见的「朗读区」 */
  srSay(text) {
    const el = this.srCap || (this.srCap = document.getElementById('srCap'));
    if (el && el.textContent !== (text || '')) el.textContent = this.settings.captions ? (text || '') : '';
  },

  /* ---------- 歌曲版：星球黑胶 ---------- */
  /** 在第 i 页进入歌曲版（已暂停时也照常建好界面，等继续时才走） */
  startSong(i) {
    const rt = this.rt.get(i), el = this.els.get(i), ep = this.eps[i], L = ep.lyrics;
    if (!rt || !el || !L || rt.song) return;
    if (App.quiz && App.quiz.i === i) App.hideQuiz(i);
    this.hold(i, true);
    rt.frozen = false; rt.done = false; rt.ci = -1;
    if (!this.playing) el.classList.remove('paused');
    const alb = Data.album(ep.album), bpm = Math.round(Number(L.bpm) || 88);
    const style = String(L.style || '').split('·')[0].trim();
    const A = ep.audio && ep.audio.url ? ep.audio : null; // 创作舱生成过真歌：直接放音频
    const box = $('.sg-host', el);
    box.innerHTML = `
      <div class="sg" style="--c1:${alb.color};--c2:${alb.color2};--p1:${alb.planet[0]};--p2:${alb.planet[1]};--p3:${alb.planet[2]}">
        <div class="sg-top">
          <button class="sg-btn" data-act="song-off" aria-label="回到讲解">${icon('down', 18)}<span>讲解版</span></button>
          <div class="sg-top-t"><b>歌曲版</b><span>宇宙狗 · 论文串烧</span></div>
          <div class="sg-top-r">
            <button class="sg-btn ic save" data-act="save" aria-label="稍后看">${icon('bone', 19)}</button>
            <button class="sg-btn ic" data-act="share" aria-label="分享">${icon('rocket', 19)}</button>
            <button class="sg-btn ic" data-act="fs" aria-label="全屏">${icon('full', 17)}</button>
          </div>
        </div>
        <div class="sg-wrap">
          <svg class="sg-orbit back" viewBox="0 0 440 300" aria-hidden="true">
            <defs><clipPath id="sgb${i}"><rect x="-220" y="-290" width="880" height="440" transform="rotate(-14 220 150)"/></clipPath></defs>
            <ellipse class="ob-line" cx="220" cy="150" rx="196" ry="62" transform="rotate(-14 220 150)"/>
            <g clip-path="url(#sgb${i})"><path class="ob-fill dim" pathLength="100" stroke-dasharray="0 100" d="M416 150A196 62 0 0 1 24 150A196 62 0 0 1 416 150"/></g>
            <circle class="ob-moon dim" r="6" transform="translate(24 150)"/>
          </svg>
          <div class="sg-disc"><i class="sg-surf"></i><i class="sg-grooves"></i><span class="sg-label">${LOGO}</span></div>
          <svg class="sg-orbit front" viewBox="0 0 440 300" aria-hidden="true">
            <defs><clipPath id="sgc${i}"><rect x="-220" y="150" width="880" height="440" transform="rotate(-14 220 150)"/></clipPath></defs>
            <g clip-path="url(#sgc${i})">
              <ellipse class="ob-line" cx="220" cy="150" rx="196" ry="62" transform="rotate(-14 220 150)"/>
              <path class="ob-fill" pathLength="100" stroke-dasharray="0 100" d="M416 150A196 62 0 0 1 24 150A196 62 0 0 1 416 150"/>
            </g>
            <circle class="ob-moon" r="7" transform="translate(24 150)"/>
          </svg>
        </div>
        <div class="sg-title">${esc(L.title)}</div>
        <div class="sg-artist"><span class="sg-ava">${LOGO}</span><span>${esc(whoName(ep))}</span><i>·</i><span class="sg-album">${esc(alb.title)}</span></div>
        <div class="sg-chips"><span>${esc(style)}</span><span>${bpm} BPM</span>${A ? '<span>AI 歌曲</span>' : ''}</div>
        <div class="sg-lyrics"><div class="sg-lyr-in">${L.lines.map((pair, k) => `<div class="verse">${pair.map((ln, j) => `<button class="lrow" data-act="song-line" data-line="${k * 2 + j}">${esc(ln)}</button>`).join('')}</div>`).join('')}</div></div>
        <div class="sg-prog" data-act="song-seek" role="slider" tabindex="0" aria-label="歌曲进度，左右方向键逐句跳转" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <span class="sg-time cur">0:00</span>
          <div class="sg-bar"><i class="sg-bar-fill"></i><i class="sg-bar-head"></i></div>
          <span class="sg-time tot">${fmtDur(Data.songDuration(ep))}</span>
        </div>
        <div class="sg-ctl">
          <button class="sg-cb${this.songRepeat ? ' on' : ''}" data-act="song-repeat" aria-label="单曲循环" aria-pressed="${this.songRepeat}" title="单曲循环">${icon('loop', 22)}</button>
          <button class="sg-cb" data-act="song-prev" aria-label="上一首">${icon('skipBack', 24)}</button>
          <button class="sg-play" data-act="song-toggle" aria-label="暂停 / 播放"><span class="ic-pause">${icon('pause', 28)}</span><span class="ic-play">${icon('play', 28)}</span></button>
          <button class="sg-cb" data-act="song-next" aria-label="下一首">${icon('skipFwd', 24)}</button>
          <button class="sg-cb sg-like${App.isLiked(ep.id) ? ' on' : ''}" data-act="like" aria-label="点赞" aria-pressed="${App.isLiked(ep.id)}">${icon('heart', 24)}</button>
        </div>
      </div>`;
    $('.sg', box).classList.add('show');
    el.classList.add('song-on');
    // 时间轴：前奏 1.1s，每句 lineSecs / 2，尾奏 0.9s
    const so = rt.song = { t: 0, at: performance.now(), ev: [], k: 0, ctl: null, line: -1, done: false, scrub: null, sec: -1, audio: null };
    so.dur = Math.max(1000, Data.songDuration(ep) * 1000);
    // 歌词时间轴：念白版每句固定时长；真歌优先用服务商给的每句时间戳，没有就按句均分
    const flat = [];
    L.lines.forEach((pair, k) => pair.forEach((ln, j) => { if (String(ln).trim()) flat.push({ n: k * 2 + j, ln }); }));
    const stamps = A && Array.isArray(A.sections) ? A.sections.reduce((a, sec) => a.concat(sec.lines || []), []) : [];
    if (!A) so.ev = flat.map((f) => ({ at: 1100 + f.n * L.lineSecs * 500, n: f.n, ln: f.ln }));
    else if (stamps.length >= flat.length * .8) so.ev = flat.map((f, x) => ({ at: (stamps[Math.min(x, stamps.length - 1)] || {}).start || 0, n: f.n, ln: f.ln })).sort((a, b) => a.at - b.at);
    else { const lead = so.dur * .08, span = (so.dur * .84) / Math.max(1, flat.length); so.ev = flat.map((f, x) => ({ at: Math.round(lead + x * span), n: f.n, ln: f.ln })); }
    so.ev.push({ at: so.dur, end: true });
    if (A) {
      so.audio = new Audio(A.url);
      so.audio.preload = 'auto';
      so.audio.muted = this.settings.mute;
      so.audio.onended = () => { if (rt.song === so) this.songEnd(i); };
      so.audio.onerror = () => { if (rt.song !== so) return; toast('这首歌的音频加载不了，改用念白'); ep.audio = null; this.stopSong(i, false); this.startSong(i); };
    }
    so.rows = $$('.lrow', box); so.verses = $$('.verse', box); so.ly = $('.sg-lyr-in', box);
    so.fill = $('.sg-bar-fill', box); so.head = $('.sg-bar-head', box); so.cur = $('.sg-time.cur', box); so.prog = $('.sg-prog', box);
    so.arc = $$('.ob-fill', box); so.moonF = $('.ob-moon:not(.dim)', box); so.moonB = $('.ob-moon.dim', box);
    so.timer = setInterval(() => this.songTick(i), 50);
    if (A) BGM.stop(); // 真歌自带伴奏，合成节拍让位
    else if (this.settings.bgm && (this.playing || BGM.playing)) BGM.start(L.beat || 'rap', bpm); // 暂停中进来：伴奏已经在响，就先换成这首歌的曲风
    if (A && this.playing) this.songResume(i, rt); // 真歌：进来就出声
    else this.setSongPlaying(i, this.playing);
    this.songUI(i);
    this.emit('song', { ep, on: true });
  },
  /** 人声在歌曲里是连着的：播放期间伴奏一直压低，不在每句之间来回抽动 */
  setSongPlaying(i, on) {
    const el = this.els.get(i), rt = this.rt.get(i);
    if (!el || !rt || !rt.song) return;
    $('.sg', el).classList.toggle('playing', !!on);
    if (rt.song.audio) { if (on) BGM.setDuck(false); } else BGM.setDuck(!!on);
  },
  /** 歌曲版继续：停在哪一句，就从那一句的开头接着唱 */
  songResume(i, rt) {
    const so = rt.song, L = this.eps[i].lyrics;
    if (so.audio) {
      if (so.done) this.songRestart(i);
      if (BGM.playing) BGM.stop();
      so.audio.muted = this.settings.mute;
      const p = so.audio.play();
      if (p && p.catch) p.catch(() => { this.playing = false; this.setSongPlaying(i, false); this.emit('state', { playing: false }); toast('点一下播放键开始'); });
      so.at = performance.now();
      this.setSongPlaying(i, true);
      this.emit('state', { playing: true });
      return;
    }
    if (this.settings.bgm) BGM.start(L.beat || 'rap', L.bpm); // 已在响时 BGM.start 会就地换成这首歌的曲风
    if (so.done) this.songRestart(i);
    else if (rt.frozen) {
      rt.frozen = false;
      const k = so.line >= 0 ? so.ev.findIndex((e) => e.n === so.line) : -1;
      if (k >= 0) { so.k = k + 1; so.t = so.ev[k].at; this.songLine(i, so.ev[k], false); }
    } else if (so.ctl) so.ctl.resume();
    so.at = performance.now();
    this.setSongPlaying(i, true);
    this.emit('state', { playing: true });
  },
  /** 歌曲时钟：只在播放时走 */
  songTick(i) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    const now = performance.now();
    if (!this.playing || rt.frozen || so.done) { so.at = now; return; }
    // 真歌：时钟就是音频自己的播放位置
    so.t = so.audio ? so.audio.currentTime * 1000 : so.t + (now - so.at);
    so.at = now;
    while (so.k < so.ev.length && so.ev[so.k].at <= so.t) {
      const ev = so.ev[so.k++];
      if (ev.end) this.songEnd(i); else this.songLine(i, ev, false);
    }
    this.songUI(i);
  },
  /** 唱到某一句；silent = 只挪歌词不出声（暂停中拖动进度时用） */
  songLine(i, ev, silent) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    so.line = ev.n;
    so.rows.forEach((r, j) => { r.classList.toggle('on', j === ev.n); r.classList.toggle('past', j < ev.n); });
    so.verses.forEach((v, k) => v.classList.toggle('cur', k === Math.floor(ev.n / 2)));
    // 当前句滚到窗口中间
    const row = so.rows[ev.n], win = so.ly.parentElement;
    const mid = (r) => r.offsetTop + r.offsetHeight / 2;
    const shift = clamp(mid(row) - win.clientHeight / 2, 0, Math.max(0, so.ly.offsetHeight - win.clientHeight));
    so.ly.style.transform = `translateY(${-shift}px)`;
    if (so.ctl) so.ctl.cancel();
    so.ctl = silent || so.audio ? null : Narrator.speak(ev.ln, {}, { system: true }); // 真歌只挪歌词，不出念白；念白跟着节拍走，用系统声音
  },
  /** 进度条、时间、星环上的卫星 */
  songUI(i) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    const f = so.scrub != null ? so.scrub : clamp(so.t / so.dur, 0, 1);
    so.fill.style.width = f * 100 + '%';
    so.head.style.left = f * 100 + '%';
    so.prog.setAttribute('aria-valuenow', Math.round(f * 100));
    const sec = Math.floor((f * so.dur) / 1000);
    if (sec !== so.sec) { so.sec = sec; so.cur.textContent = fmtDur(sec); }
    so.arc.forEach((a) => a.setAttribute('stroke-dasharray', (f * 100).toFixed(2) + ' 100'));
    // 卫星沿椭圆走，转 −14°；下半圈在唱片前面
    const th = f * Math.PI * 2, a = (-14 * Math.PI) / 180;
    const dx = 196 * Math.cos(th), dy = 62 * Math.sin(th);
    const x = 220 + dx * Math.cos(a) - dy * Math.sin(a), y = 150 + dx * Math.sin(a) + dy * Math.cos(a);
    const front = Math.sin(th) >= 0;
    (front ? so.moonF : so.moonB).setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    so.moonF.style.display = front ? '' : 'none';
    so.moonB.style.display = front ? 'none' : '';
  },
  songEnd(i) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so || so.done) return;
    so.done = true;
    App.markWatched(this.eps[i]);
    if (this.songRepeat) { this.songRestart(i); return; }
    if (this.settings.autoplay) { this.stepSong(1); return; }
    this.playing = false;
    this.setSongPlaying(i, false);
    this.emit('state', { playing: false });
  },
  songRestart(i) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    if (so.ctl) { so.ctl.cancel(); so.ctl = null; }
    Object.assign(so, { t: 0, k: 0, done: false, line: -1, scrub: null, at: performance.now() });
    if (so.audio) { so.audio.currentTime = 0; if (this.playing) { const p = so.audio.play(); if (p && p.catch) p.catch(() => {}); } }
    so.rows.forEach((r) => r.classList.remove('on', 'past'));
    so.verses.forEach((v) => v.classList.remove('cur'));
    so.ly.style.transform = '';
    this.songUI(i);
  },
  /** 上一首 / 下一首（翻页动画过去，继续歌曲版） */
  stepSong(dir) {
    if (performance.now() < this.lock) return;
    const n = this.eps.length;
    if (!n) return;
    this.lock = performance.now() + 420;
    this.playSongAt((this.idx + dir + n) % n, false);
  },
  /** 跳到第 i 集并放它的歌曲版 */
  playSongAt(i, instant = true) {
    if (i < 0 || i >= this.eps.length || !this.eps[i].lyrics) return;
    const rt = this.rt.get(this.idx);
    if (i === this.idx) {
      if (!this.started) { this.songPending = true; this.start(); }
      else if (rt.song) { if (!this.playing && !this.atEnd) this.resume(); }
      else if (this.atEnd) { this.songPending = true; this.leaveEnd(); }
      else if (!rt.active) { this.songPending = true; this.begin(i); }
      else this.startSong(i);
      return;
    }
    this.songPending = true;
    this.goTo(i, instant);
    if (!this.started) this.start();
  },
  songSeekAt(clientX) {
    const el = this.els.get(this.idx), bar = el && $('.sg-bar', el), rt = this.rt.get(this.idx);
    if (!bar || !rt || !rt.song) return;
    const r = bar.getBoundingClientRect();
    rt.song.scrub = clamp((clientX - r.left) / Math.max(1, r.width), 0, .995);
    this.songUI(this.idx);
  },
  /** 落在哪一句，就从那一句的开头唱 */
  songSeekCommit() {
    const i = this.idx, rt = this.rt.get(i), so = rt && rt.song;
    if (!so || so.scrub == null) return;
    const t = so.scrub * so.dur;
    so.scrub = null;
    if (so.ctl) { so.ctl.cancel(); so.ctl = null; }
    let k = so.ev.findIndex((e) => e.at > t);
    const prev = k < 0 ? so.ev.length - 1 : k - 1;
    if (k < 0) k = so.ev.length;
    const last = prev >= 0 && !so.ev[prev].end ? so.ev[prev] : null;
    so.rows.forEach((r) => r.classList.remove('on', 'past'));
    so.verses.forEach((v) => v.classList.remove('cur'));
    so.done = false; rt.frozen = false; so.at = performance.now();
    so.line = -1;
    // 播放中：下一拍就唱这一句；暂停中：先把这一句摆到中间，按播放时再唱
    if (last) { so.k = this.playing ? prev : prev + 1; so.t = Math.max(0, last.at - (this.playing ? 1 : 0)); if (!this.playing) this.songLine(i, last, true); }
    else so.k = 0, so.t = Math.min(t, so.ev[0].at - 1);
    if (so.audio) so.audio.currentTime = so.t / 1000;
    this.songUI(i);
  },
  songSeekLine(i, n) {
    const rt = this.rt.get(i), ev = rt && rt.song && rt.song.ev.find((e) => e.n === n);
    if (!ev) return;
    rt.song.scrub = clamp((ev.at + 1) / rt.song.dur, 0, 1);
    this.songSeekCommit();
  },
  stopSong(i, resume, quiet) {
    const rt = this.rt.get(i), so = rt && rt.song;
    if (!so) return;
    clearInterval(so.timer);
    if (so.ctl) so.ctl.cancel();
    rt.song = null; rt.frozen = false;
    if (so.audio) { so.audio.onended = so.audio.onerror = null; so.audio.pause(); so.audio.removeAttribute('src'); }
    const el = this.els.get(i), box = el && $('.sg-host', el);
    if (box) box.innerHTML = '';
    if (el) el.classList.remove('song-on');
    BGM.setDuck(false);
    if (this.settings.bgm && BGM.playing && BGM.style !== 'lofi') BGM.start('lofi');
    if (!quiet) this.emit('song', { on: false });
    // 回到讲解版：从头讲这一集；进来前就是暂停的话，停在暂停画面
    if (resume && rt.active && this.idx === i) {
      if (this.playing) this.runScene(i, 0);
      else { rt.frozen = true; this.mountStatic(i); if (el) el.classList.add('paused'); }
    }
  },
};
