/* ============================================================
 * 宇宙狗 · 无头渲染（网址带 ?render=1）
 * ------------------------------------------------------------
 * 给「视频 agent」用的入口：页面不开屏、不放 3D 小狗、不注册离线缓存，只有一个舞台。
 * 它能把任何一集的任何一镜画成「画完的样子」，画面和 App 里一模一样（同一套渲染器）。
 * 用 Playwright / Puppeteer 打开页面、截图或录屏就行。
 *
 *   网址带参数（最简单）：index.html?render=1&ep=transformer&scene=2&h=1920&caption=1&chrome=0
 *       ep      集的 id；scene  第几镜（从 0 起）；h  画面高度（像素），宽度自动按 9:16；不写就是设计稿大小（844）
 *       caption 1 / 0   带不带字幕（默认带）；chrome 1 / 0  带不带界面上的按钮和信息（默认不带，只有画面）
 *   或者在页面里调用（说明见 tools/SCHEMA.md 第 6 节）：
 *       await Render.ready                    // 更新包、自己的作品都读进来了
 *       Render.list()                         // 有哪些集
 *       Render.info(id)                       // 这一集每一镜多长、歌词每句在第几秒
 *       Render.show(id, 第几镜, { caption, chrome, progress, still })
 *       Render.show(剧集JSON, 第几镜)          // 一份还没进网站的剧集 JSON 也能直接画
 *   画好一镜后：Render.done 变成 true，document 上触发 cosmodog:render 事件。
 * ============================================================ */
const Render = {
  el: null, runner: null, timer: 0, done: false, current: null, ready: Promise.resolve(),

  on() { return new URLSearchParams(location.search).get('render') === '1'; },

  init() {
    const q = new URLSearchParams(location.search);
    document.documentElement.classList.add('render');
    document.body.classList.remove('pre-start');
    hydrateIcons();
    App.load(); // 点赞、稍后看这些状态：buildSlide 会读
    Player.init();
    Reco.load();
    ALBUMS.mine = MINE_ALBUM;
    const s = Number(q.get('h')) > 0 ? Number(q.get('h')) / 844 : 1; // 舞台高度 -> 坐标稿缩放比
    const el = this.el = h('div', { class: 'pv-phone stage render-stage', id: 'renderStage' });
    el.style.setProperty('--s', s.toFixed(5));
    el.style.width = (844 * 9 / 16 * s).toFixed(2) + 'px';
    el.style.height = (844 * s).toFixed(2) + 'px';
    document.body.appendChild(el);
    this.ready = Works.init().then(() => Packs.load()).then((list) => { if (list.length) Packs.apply(list); }).catch(() => {}) // 更新包也读进来
      .then(() => {
        if (q.get('ep')) this.show(q.get('ep'), Number(q.get('scene') || 0), { caption: q.get('caption') !== '0', chrome: q.get('chrome') === '1' });
        document.documentElement.dataset.cosmodog = 'ready';
      });
    return this.ready;
  },

  /** 有哪些集能画：[{ id, title_zh, album, source, scenes }] */
  list() {
    return Data.list.map((ep) => ({ id: ep.id, title_zh: ep.title_zh, album: ep.album, source: ep.source, arxiv: ep.arxiv || '', url: ep.url || '', scenes: ep.scenes.length, song: !!ep.lyrics }));
  },

  /** 一集的时间表：每一镜讲多久、歌词每句在第几秒（给排镜头、配音用） */
  info(id) {
    const ep = this.find(id);
    if (!ep) return null;
    const cps = 4.4;
    let at = 0;
    const scenes = ep.scenes.map((sc, i) => { const sec = Math.round((sc.n.length / cps + 0.7) * 10) / 10; const row = { i, t: sc.t, n: sc.n || '', seconds: sec, at: Math.round(at * 10) / 10 }; at += sec; return row; });
    const L = ep.lyrics, out = { id: ep.id, title_zh: ep.title_zh, title_en: ep.title_en, arxiv: ep.arxiv || '', url: ep.url || '', album: ep.album, scenes, seconds: Math.round(at), song: null };
    if (L) {
      let t = 1.1;
      const lines = [].concat(...L.lines).map((text) => { const row = { text, at: Math.round(t * 10) / 10 }; t += L.lineSecs / 2; return row; }); // 和播放器一样：前奏 1.1 秒，每句 lineSecs / 2
      out.song = { title: L.title, style: L.style, bpm: L.bpm, beat: L.beat, lineSecs: L.lineSecs, lines, seconds: Math.round(t + 0.9) };
    }
    return out;
  },

  find(id) {
    if (id && typeof id === 'object') { // 一份剧集 JSON：不在网站数据里也能画
      const ep = Object.assign({ album: 'today' }, id);
      if (!ALBUMS[ep.album]) ep.album = 'today';
      return ep;
    }
    return Data.byId(id) || null;
  },

  /** 画某一镜。opts：caption 带不带字幕（默认带）；chrome 带不带界面上的按钮和信息（默认不带）；
   *  progress 进度条走到哪（0~1，默认走完这一镜）；settle 等几秒再定帧（默认 2.6 秒：等大数字滚完）；
   *  still: false 不定帧，让动画一直放（录视频用） */
  show(id, scene, opts = {}) {
    const ep = this.find(id);
    if (!ep || !Array.isArray(ep.scenes) || !ep.scenes.length) throw new Error('没有这一集：' + id);
    const k = clamp(Number(scene) || 0, 0, ep.scenes.length - 1), sc = ep.scenes[k];
    clearTimeout(this.timer);
    this.stopRunner();
    const el = this.el, caption = opts.caption !== false;
    el.classList.remove('pv-still');
    const slide = Player.buildSlide(ep, 0);
    slide.dataset.pos = 'active';
    slide.classList.toggle('render-bare', !opts.chrome);
    const area = $('.stagearea', slide);
    area.innerHTML = '';
    const next = ep.album === 'mine' ? null : Data.episodesOf(ep.album).find((e) => e.ep === ep.ep + 1 && (ep.album !== 'today' || e.submitted === ep.submitted)) || null;
    const runner = this.runner = buildScene(sc, ep, next);
    area.appendChild(runner.el);
    // 字幕和进度照播放器的样子摆好
    let acc = 0;
    const starts = ep.scenes.map((x) => { const v = acc; acc += (x.n || '').length; return v; });
    $('.cap.cur', slide).textContent = caption && sc.t !== 'hook' ? (sc.n || '') : ''; // 开场大字本身就是字幕，不重复
    $('.cap.prev', slide).textContent = caption && k > 0 && sc.t !== 'hook' ? '…' + String(ep.scenes[k - 1].n || '').trim().slice(-16) : '';
    Player.setProgress(slide, acc ? (starts[k] + (sc.n || '').length * clamp(opts.progress == null ? 1 : opts.progress, 0, 1)) / acc : 0);
    el.innerHTML = '';
    el.appendChild(slide);
    if (runner.start) runner.start();
    if (opts.still === false) { clearTimeout(this.timer); this.timer = setTimeout(() => { this.done = true; document.dispatchEvent(new CustomEvent('cosmodog:render', { detail: this.current })); }, opts.settle == null ? 600 : opts.settle); return this.current; } // 录视频：动画照放
    this.done = false;
    this.current = { id: ep.id, title_zh: ep.title_zh, album: ep.album, scene: k, type: sc.t, n: sc.n || '' };
    this.timer = setTimeout(() => this.settle(slide), opts.settle == null ? 2600 : opts.settle);
    return this.current;
  },

  stopRunner() {
    if (this.runner && this.runner.stop) { try { this.runner.stop(); } catch (e) { /* ignore */ } }
    this.runner = null;
  },

  /** 定帧：定时器和 canvas 停下，画面直接落到画完的样子（后台页面里浏览器会暂停定时器和 rAF，所以不能等它们自己跑完） */
  settle(slide) {
    if (this.runner && this.runner.finish) { try { this.runner.finish(); } catch (e) { /* ignore */ } }
    else this.stopRunner();
    Studio.settle(slide);
    this.el.classList.add('pv-still');
    this.done = true;
    document.documentElement.dataset.cosmodog = 'rendered:' + this.current.id + ':' + this.current.scene;
    document.dispatchEvent(new CustomEvent('cosmodog:render', { detail: this.current }));
  },
};
