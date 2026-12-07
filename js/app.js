/* ============================================================
 * 宇宙狗 · 页面逻辑
 * ------------------------------------------------------------
 * 视图切换（刷刷 / 星球 / 歌单 / 创作 / 我的）、开屏、星球导航、「接下来」、论文歌单、DJ 小狗、
 * 论文详情面板、搜索、设置，以及只保存在本机浏览器里的观看记录。
 * ============================================================ */
const RANKS = [
  [0, '见习宇航员', '刚登上飞船，先刷三集热热身'],
  [3, '星际学徒', '有点上头了，继续保持'],
  [6, '星球领航员', '半支舰队的话题都接得住'],
  [9, '深空船长', '再刷几集就能带新人了'],
  [12, '宇宙狗同行者', '这一批全部刷完，和宇宙狗并肩飞行'],
];
/** 歌单页的分类：每颗星球一个，名字用短一点的 */
const ALBUM_SHORT = { llm: '大模型', paint: 'AI 绘画', today: '今日新鲜', mine: '我的星球', align: '对齐', reason: '推理', agent: '智能体', rag: '检索', multimodal: '多模态', efficient: '高效', aiscience: 'AI4Science', coding: '编程' };
const songTabs = (songs) => [{ id: 'all', t: '全部' }].concat(Object.values(ALBUMS).filter((a) => songs.some((e) => e.album === a.id)).map((a) => ({ id: a.id, t: ALBUM_SHORT[a.id] || a.title })));
const VIEWS = ['feed', 'planets', 'songs', 'studio', 'me'];

/* ---------- 刷刷页的视频全屏：让舞台自己铺满整个屏幕（顶栏那个按钮是让整个网页全屏，不是这个） ----------
   浏览器允许就走真全屏；不允许（有的内嵌浏览器会拒绝；iPhone 上只有视频自己能全屏）就退回「页面内全屏」：
   舞台固定铺满窗口，顶栏、导航、底栏都盖住。按钮在视频界面里：右侧那一栏的最下面，歌曲版在右上角。 */
const StageFS = {
  on: false, native: false, hintTimer: 0,
  toggle() { return this.on ? this.exit() : this.enter(); },
  async enter() {
    const shell = document.getElementById('stageShell');
    if (!shell || this.on) return;
    if (App.view !== 'feed') App.showView('feed');
    this.on = true; this.native = false;
    document.body.classList.add('stage-fs');
    document.querySelectorAll('.act[data-act="fs"]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
    const hint = document.getElementById('btnFsExit');
    if (hint) { hint.hidden = false; clearTimeout(this.hintTimer); this.hintTimer = setTimeout(() => { hint.hidden = true; }, 3200); } // 进来时提示一下怎么退出，过一会儿收起
    const native = shell.requestFullscreen || shell.webkitRequestFullscreen;
    if (document.fullscreenEnabled && native) {
      try {
        await native.call(shell); this.native = true;
        try { const l = screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait'); if (l && l.catch) l.catch(() => {}); } catch (e) { /* 这个系统不让锁方向，算了 */ }
      } catch (e) { /* 被拒了：页面内全屏照样用 */ }
    }
    Player.refit();
  },
  exit() {
    if (!this.on) return;
    this.on = false; this.native = false;
    const el = document.fullscreenElement || document.webkitFullscreenElement, exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (el && exit) { const p = exit.call(document); if (p && p.catch) p.catch(() => {}); }
    document.body.classList.remove('stage-fs');
    document.querySelectorAll('.act[data-act="fs"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    const hint = document.getElementById('btnFsExit');
    if (hint) hint.hidden = true;
    setTimeout(() => Player.refit(), 80); // 舞台回到原来的大小之后再量一次
  },
  /** 浏览器自己退出了真全屏（按 Esc、手机上往里一滑）：界面也恢复回去 */
  sync() { if (this.on && this.native && !(document.fullscreenElement || document.webkitFullscreenElement)) this.exit(); },
};

/** 两个词差几个字（编辑距离）：没搜到的时候拿来找相近的词 */
const lev = (a, b) => {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
};
const NOPE_ICON = { one: 'close', album: 'planet', hard: 'up', easy: 'down' };

const App = {
  view: 'feed', query: '', songTab: 'all', lastFocus: null, resumeAfter: false, resetArm: 0, sheetEp: null, routeReady: false, studioInited: false, dockOrder: null, openAlbums: null,
  likes: {}, saved: [], follows: {}, watched: {}, streak: { days: 0, last: '' }, installEvt: null, restoreArm: 0,
  quiz: null, quizT: 0, quizTick: 0, reviewTitle: '', reviewQ: null, reviewPicked: null, // 片尾考一题、一轮复习

  init() {
    if (typeof Render !== 'undefined' && Render.on()) return Render.init(); // 网址带 ?render=1：只出画面，不开屏（给视频 agent 用的）
    hydrateIcons();
    this.load();
    Learn.load();
    Player.init();
    Player.on('episode', ({ ep }) => this.onEpisode(ep));
    Player.on('song', () => this.syncDJ());
    Player.on('scene', () => this.syncScript()); // 文稿面板开着：把正在读的那一镜亮出来
    Player.on('scene', ({ ep, index, scene }) => { // 开了真人声：提前把后面两镜的声音准备好
      if (typeof Voice === 'undefined' || !Voice.use()) return;
      Voice.prefetch([(ep.scenes[scene + 1] || {}).n, (ep.scenes[scene + 2] || {}).n, scene >= ep.scenes.length - 2 ? (((Player.eps[index + 1] || {}).scenes || [{}])[0] || {}).n : '']);
    });
    Player.on('state', () => this.syncDJ());
    Reco.load();
    ALBUMS.mine = MINE_ALBUM;
    Works.init(); // 自己做的集排在官方剧集后面
    this.renderResume(); // 上次看了一半的：开屏页上给一个「接着看」
    Player.setEpisodes(this.firstFeed());
    this.renderDock();
    Space.init().then((ok) => { if (ok) { Space.flyTo(this.view === 'feed' ? $('#dogAnchorBig') : this.dogAnchor(this.view), .01); Space.setFocus(this.view !== 'feed'); } this.syncDJ(); });
    this.wire();
    this.studioWake(); this.studioWarm(); // 上次做到一半、页面就关了的，现在就把创作舱那一块加载进来；别的情况等页面闲下来再悄悄备好
    this.syncTools();
    this.applyRoute(location.hash, true); // 地址栏可能带着单集 / 星球 / 分享来的作品
    this.routeReady = true;
    this.syncHash();
    this.initSW();
    Packs.load().then((list) => { if (Packs.skipped || Packs.broken) toast('今天的更新' + (Packs.skipped ? '里有 ' + Packs.skipped + ' 集数据不完整' : '') + (Packs.skipped && Packs.broken ? '、' : '') + (Packs.broken ? '有 ' + Packs.broken + ' 天的包打不开' : '') + '，先跳过了', 6000); if (list.length) this.packArrived(list); }).catch(() => {}); // 每日更新包取回来再合进「今日新鲜论文」
    if (Works.ready) Works.ready.then(() => { if (!Player.started && this.retryRoute() && this.view !== 'feed') this.showView('feed', true); }).catch(() => {}); // 自己的作品从本机读出来了：地址栏要是指着其中一集，现在打开它
    this.offline = !navigator.onLine;
    if (this.offline) this.syncOffline();
    this.syncInert(); // 开屏页盖着的时候，底下的界面先隔开（键盘走不进去）
    setTimeout(() => this.tellBad(), 1500); // 有本机数据读不出来的：开屏页出来以后说一声
    if (/(?:^|[?&])selftest=1(?:&|$)/.test(location.search)) setTimeout(() => Lazy.load('selftest', ['js/selftest.js']).then(() => Selftest.run()).catch((e) => { window.__selftest = { ok: false, n: 0, fails: [{ name: '自检的程序没加载出来', detail: String(e && e.message || e) }] }; }), 1200); // 网址带 ?selftest=1：页面都准备好了以后自己检查一遍
  },
  /** 打开页面时地址栏指着的一集，那会儿还没到（更新包、本机的作品晚一步才读出来）：现在到了就打开 */
  retryRoute() {
    const p = this.pendingEp;
    if (!p || !Data.byId(p.id)) return false;
    this.pendingEp = null;
    return this.applyRoute('#/ep/' + encodeURIComponent(p.id) + (p.song ? '/song' : '') + (p.at ? '/at/' + p.at : ''), true);
  },
  /** 每日更新包取回来了：还没开始刷就直接重排时间线；已经在刷的就接在末尾，不打扰 */
  packArrived(list) {
    const n = Packs.apply(list);
    if (!n) return;
    if (!Player.started && this.retryRoute()) return;
    this.dockOrder = null;
    if (Player.started) {
      Player.eps.push(...Data.list.filter((e) => e.source === 'pack' && !Player.eps.some((x) => x.id === e.id)));
      toast(`今日更新到了：${n} 集新论文`, 4000);
      this.renderDock(); this.renderNext();
    } else this.refreshEpisodes();
    if (this.view === 'planets') this.renderPlanets();
    if (this.view === 'songs') this.renderSongs();
  },
  /** 离线缓存（sw.js 由 tools/release.mjs 生成）：装到桌面、没网也能刷；有新版本时提醒刷新 */
  initSW() {
    if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) return;
    let first = !navigator.serviceWorker.controller; // 页面一打开就被接管的（第一次装上离线缓存）不算；之后接管方又换了一次，就是有新版本了
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (first) { first = false; return; }
      if (this.updateReady) return;
      this.updateReady = true;
      toast('宇宙狗有新版本啦，刷新一下就能用上', 7000);
    });
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI), { updateViaCache: 'none' }).then((reg) => { // sw.js 自己不走缓存：有新版本能马上发现
      // 回到这个页面时顺手问一句有没有新版本（浏览器默认 24 小时才查一次）
      document.addEventListener('visibilitychange', () => { if (!document.hidden && reg.update) reg.update().catch(() => {}); });
    }).catch(() => {});
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvt = e; if (this.view === 'me') this.renderMe(); });
    window.addEventListener('appinstalled', () => { this.installEvt = null; toast('装好啦，桌面上见'); if (this.view === 'me') this.renderMe(); });
  },

  load() {
    // 读出来先挑一遍：值不对的条目直接丢（看过的记录里混进一段文字、稍后看里混进一个数字），不让它们到后面才出事
    this.likes = mapOf(store.get('likes', {}), (x) => x === true); // 只认真正的「是」
    this.saved = (Array.isArray(store.get('saved', [])) ? store.get('saved', []) : []).filter((x) => typeof x === 'string');
    this.follows = mapOf(store.get('follows', {}), (x) => x === true);
    this.watched = mapOf(store.get('watched', {}), (x) => typeof x === 'number' && isFinite(x) && x > 0);
    this.qHist = (Array.isArray(store.get('qhist', [])) ? store.get('qhist', []) : []).filter((x) => typeof x === 'string' && x).slice(0, 8); // 搜过的词
    this.streak = store.get('streak', { days: 0, last: '', mend: 0, clean: 0 }); // mend：补签卡；clean：连续几天没用补签卡（每三天得一张）
  },

  /* ---------- 事件绑定 ---------- */
  wire() {
    $$('[data-view]').forEach((b) => b.addEventListener('click', () => this.showView(b.dataset.view)));
    $('#studioBody').addEventListener('click', (e) => { if (e.target.closest('[data-x="studio-retry"]')) this.openStudio(); }); // 创作舱没加载出来的时候，页面里只有一个「再试一次」
    $('#btnStart').addEventListener('click', () => Player.start());
    $('#dogAnchor').addEventListener('click', () => Space.poke());
    $('#dogAnchorBig').addEventListener('click', () => Space.poke());
    $('#btnReplay').addEventListener('click', () => this.replay());
    $('#btnGoPlanets').addEventListener('click', () => this.showView('planets'));
    $('#btnSaved').addEventListener('click', () => this.showView('me'));
    $('#dockPlanets').addEventListener('click', (e) => {
      const f = e.target.closest('[data-foryou]'), b = e.target.closest('[data-album]'), v = e.target.closest('[data-view]');
      if (f) this.startFeed({}); else if (b) this.goAlbum(b.dataset.album); else if (v) this.showView(v.dataset.view);
    });
    $('#nextList').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) this.openEpisode(b.dataset.id); });

    const listClick = (e) => {
      const qf = e.target.closest('[data-qfill]'); if (qf) { this.setQuery(qf.dataset.qfill); return; } // 搜过的词、相近的词：点一下填进搜索框
      if (e.target.closest('[data-qclear]')) { this.qHist = []; store.set('qhist', this.qHist); this.renderPlanets(); return; }
      const tm = e.target.closest('[data-term]'); if (tm) { this.rememberQuery(); this.openTerm(tm.dataset.term, 'search'); return; } // 搜索结果里的术语卡
      const b = e.target.closest('[data-id]'); if (b) { this.rememberQuery(); this.openEpisode(b.dataset.id); return; }
      const g = e.target.closest('[data-go]'); if (g) { this.goAlbum(g.dataset.go); return; }
      const m = e.target.closest('[data-more]'); // 展开这颗星球的全部集数
      if (m) { this.openAlbums = this.openAlbums || new Set(); this.openAlbums.has(m.dataset.more) ? this.openAlbums.delete(m.dataset.more) : this.openAlbums.add(m.dataset.more); this.renderPlanets(); return; }
      const f = e.target.closest('[data-album]'); if (f) this.setFollow(f.dataset.album, !this.isFollowed(f.dataset.album));
    };
    $('#planetGrid').addEventListener('click', listClick);
    $('#searchRes').addEventListener('click', listClick);
    $('#meBody').addEventListener('click', (e) => this.onMeClick(e));
    // 歌单页：分类、卡片、列表都走同一个入口
    const songClick = (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { this.songTab = t.dataset.tab; this.renderSongs(); return; }
      const b = e.target.closest('[data-id]');
      if (b) this.openSong(b.dataset.id);
    };
    ['#songTabs', '#songRow', '#songList'].forEach((id) => $(id).addEventListener('click', songClick));
    $('#carPrev').addEventListener('click', () => this.slideSongs(-1));
    $('#carNext').addEventListener('click', () => this.slideSongs(1));
    $('#songRow').addEventListener('scroll', () => this.syncArrows(), { passive: true });
    $('#songDog').addEventListener('click', () => Space.poke());
    $('#meBody').addEventListener('input', (e) => {
      const el = e.target.closest('[data-set="rate"]');
      if (el) { Player.applySettings({ rate: Number(el.value) }); const lb = $('#rateV'); if (lb) lb.textContent = Number(el.value).toFixed(1) + '×'; }
    });
    $('#meBody').addEventListener('change', (e) => {
      const el = e.target.closest('select[data-set="voiceURI"]');
      if (el) Player.applySettings({ voiceURI: el.value || null });
    });
    const q = $('#q');
    q.addEventListener('input', () => { this.query = q.value.trim(); this.renderPlanets(); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Escape') { q.value = ''; this.query = ''; this.renderPlanets(); } else if (e.key === 'Enter') this.rememberQuery(); });
    $('#btnUnseen').addEventListener('click', () => { Player.applySettings({ hideSeen: !Player.settings.hideSeen }); this.renderPlanets(); });

    const search = () => this.focusSearch();
    $('#btnSearch').addEventListener('click', search);
    $('#btnSearchM').addEventListener('click', search);
    const snd = () => this.setMute(!Player.settings.mute);
    $('#btnSound').addEventListener('click', snd);
    $('#btnSoundM').addEventListener('click', snd);
    $('#btnAutoplay').addEventListener('click', () => { Player.applySettings({ autoplay: !Player.settings.autoplay }); toast(Player.settings.autoplay ? '自动连播已打开' : '自动连播已关闭'); });
    $('#btnFull').addEventListener('click', () => this.fullscreen());
    $('#btnFsExit').addEventListener('click', () => StageFS.exit());
    const fsChange = () => StageFS.sync(); // 真全屏退出了：界面也恢复
    document.addEventListener('fullscreenchange', fsChange);
    document.addEventListener('webkitfullscreenchange', fsChange);
    if (!document.documentElement.requestFullscreen) $('#btnFull').hidden = true;

    $('#sheetX').addEventListener('click', () => this.closeSheet());
    $('#sheetBg').addEventListener('click', () => this.closeSheet());
    $('#btnGlossary').addEventListener('click', () => this.openTerms());
    $('#sheetBody').addEventListener('click', (e) => this.onSheetClick(e));
    document.addEventListener('click', (e) => { this.lastClick = e.target instanceof Element ? e.target.closest('button, a[href], summary, [data-act]') : null; }, true); // 刚点的是哪个按钮：有的浏览器（Safari）用鼠标点按钮不给焦点，面板关掉以后焦点要回到它身上
    $('#sheetBody').addEventListener('input', (e) => this.onSheetInput(e));
    ['#sheet', '#keySheet'].forEach((id) => $(id).addEventListener('keydown', (e) => this.trapTab(e, $(id)))); // 面板开着：Tab 只在面板里转
    $('#sheetBody').addEventListener('change', (e) => this.onSheetInput(e));

    let rz = null;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (this.view === 'feed') this.renderDock(); }, 150); }); // 窗口变矮了：左栏可能要少放几颗星球
    window.addEventListener('hashchange', () => {
      const r = this.parseRoute(location.hash);
      if (r.view) { if (r.view !== this.view) this.showView(r.view, true); return; }
      if (r.ep === Player.ep().id && !r.song) { if (this.view !== 'feed') this.showView('feed', true); if (r.at) this.seekLater(Player.ep(), r.at); return; } // 回到刷刷页时地址栏指回当前这一集，不用重新排队；人还在别的页面的话带回刷刷页（返回键要能一路退回去）
      if (r.ep || r.album || r.work) { this.applyRoute(location.hash); return; }
      if (this.view !== 'feed') this.showView('feed', true);
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    // 哪块界面该「隔开」是跟着这几处变的：面板开没开、开屏页走没走
    new MutationObserver(() => this.syncInert()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    ['#sheet', '#keySheet'].forEach((id) => new MutationObserver(() => this.syncInert()).observe($(id), { attributes: true, attributeFilter: ['hidden'] }));
    window.addEventListener('online', () => { this.offline = false; this.syncOffline(); });
    window.addEventListener('offline', () => { this.offline = true; this.syncOffline(); });
    if (Narrator.supported) window.speechSynthesis.addEventListener('voiceschanged', () => { if (this.view === 'me' && document.activeElement.tagName !== 'SELECT') this.renderMe(); });
  },

  /** 上次做到一半、页面就关了：创作舱那一块现在就加载，好在「创作」上亮灯、标题上写着「接着做」 */
  studioWake() {
    const d = store.get('studio-draft', null);
    if (d && d.autoRun && d.autoRun.on) Lazy.studio().then(() => this.studioInit()).catch(() => {});
  },
  /** 第一屏稳下来以后，趁页面闲着悄悄把创作舱那一块备好：下次点「创作」就不用等那一下。
   *  省流量模式、或者页面在后台时不备；没备上也不要紧，进创作舱的时候会再加载 */
  studioWarm() {
    setTimeout(() => {
      if (document.hidden || Lazy.has('studio') || (navigator.connection && navigator.connection.saveData)) return;
      (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => { if (!Lazy.has('studio')) Lazy.studio().catch(() => {}); }, { timeout: 8000 });
    }, 5000);
  },
  /** 创作舱只初始化一次 */
  studioInit() {
    if (this.studioInited || !Lazy.has('studio')) return;
    this.studioInited = true;
    Studio.init();
    this.tellBad();
  },
  /** 进创作舱。那一块程序（合成、出片、导出、页面，250 多 KB）是用到才加载的：第一次进来先写一行「正在打开」，加载好了再画整个页面。
   *  after：加载完要做的事（比如直接去改某一集） */
  openStudio(after) {
    const body = $('#studioBody');
    // 「正在打开」那一行晚一点才写出来：多半一下子就加载好了，不用让人眼前闪一下
    const slow = setTimeout(() => { if (!Lazy.has('studio') && body && this.view === 'studio') body.innerHTML = `<p class="st-wait">${icon('spark', 14)}正在打开创作舱…</p>`; }, 150);
    Lazy.studio().then(() => { clearTimeout(slow); this.studioInit(); if (typeof after === 'function') after(); if (this.view === 'studio') Studio.renderAll(); })
      .catch(() => {
        clearTimeout(slow);
        if (this.view !== 'studio') return;
        if (body) body.innerHTML = '<p class="st-wait st-wait-err">创作舱这一块没加载出来。看看网络，然后<button type="button" data-x="studio-retry">再试一次</button></p>';
      });
  },
  /* ---------- 视图 ---------- */
  /** after：进了创作舱、那一块加载完以后要做的事 */
  showView(v, skipHash, after) {
    if (v !== 'feed') { this.resumeAfter = false; Player.pause(); this.closeSheet(); this.leaveStart(); StageFS.exit(); } // 离开刷刷页：面板关了也不要再接着播
    if (v !== 'studio' && Lazy.has('studio')) Studio.stopPreview();
    this.view = v;
    $$('.view').forEach((el) => el.classList.toggle('on', el.id === v));
    this.syncInert();
    $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    if (!skipHash) { // 回到刷刷页时，地址栏直接写当前这一集的链接
      const want = v === 'feed' ? (Player.ep() && this.routeReady ? '#/ep/' + encodeURIComponent(Player.ep().id) : '/') : '/' + v;
      if (location.hash !== want) location.hash = want;
    }
    if (v === 'planets') this.renderPlanets();
    if (v === 'me') this.renderMe();
    if (v === 'studio') this.openStudio(after);
    if (v === 'feed') Player.refit();
    if (Space.ok) { Space.flyTo(v === 'feed' ? $('#dogAnchor') : this.dogAnchor(v), .9); Space.setFocus(v !== 'feed'); }
    this.syncDJ();
  },
  /** 各页面里小狗的落脚点 */
  dogAnchor(v) { return v === 'me' ? $('#meDog') : v === 'songs' ? $('#songDog') : v === 'studio' ? $('#studioDog') : null; },

  leaveStart() {
    const s = $('#start');
    if (!s.classList.contains('hide')) {
      s.classList.add('hide');
      document.body.classList.remove('pre-start');
      this.syncInert();
      if (Space.ok && this.view === 'feed') Space.flyTo($('#dogAnchor')); // 小狗飞到舞台旁边
    }
  },

  focusSearch() {
    this.showView('planets');
    setTimeout(() => $('#q').focus(), 80);
  },

  /** 哪些界面现在该「隔开」：不在眼前的页面、开屏页盖着的部分、面板后面的部分——键盘走不进去、点不到，读屏软件也读不到 */
  syncInert() {
    const pre = document.body.classList.contains('pre-start'), modal = !$('#sheet').hidden || !$('#keySheet').hidden;
    $$('.view').forEach((el) => { el.inert = modal || el.id !== this.view || (pre && el.id === 'feed'); });
    ['#topbar', '.tabbar'].forEach((sel) => { const el = $(sel); if (el) el.inert = modal || pre; });
    const st = $('#start');
    if (st) st.inert = !pre || modal; // 面板开在开屏页上面的时候，开屏页也要隔开
  },
  /** 没网了：顶上挂一条提示（刷过的、做过的都还能看；要联网的那几步会说明） */
  syncOffline() {
    let el = $('#offlineBar');
    if (this.offline) {
      if (!el) { el = document.createElement('div'); el.id = 'offlineBar'; el.className = 'offline-bar'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
      el.textContent = '现在没联网：刷过的论文、自己做的东西都还能看；更新、生成要等网络回来';
    } else if (el) { el.textContent = '网络回来了'; el.classList.add('gone'); setTimeout(() => el.remove(), 1800); }
  },

  fullscreen() {
    if (this.view === 'feed') { StageFS.toggle(); return; } // 刷刷页上的「全屏」= 这一集全屏看，和手机里那个按钮是同一件事
    if (!document.fullscreenElement) {
      const p = document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => toast('这台设备暂不支持全屏'));
    } else document.exitFullscreen();
  },

  /** iPhone / iPad 上的 Safari：没有「安装」弹窗，只能教用户自己「添加到主屏幕」 */
  canInstallIOS() {
    const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    return ios && !standalone;
  },

  setMute(m) {
    Player.applySettings({ mute: !!m });
    toast(m ? '声音已关，字幕照常滚动' : '声音已开');
  },

  syncTools() {
    const s = Player.settings;
    const au = $('#btnAutoplay');
    au.classList.toggle('on', !!s.autoplay); au.setAttribute('aria-pressed', String(!!s.autoplay));
    ['#btnSound', '#btnSoundM'].forEach((id) => {
      const b = $(id), l = '声音：' + (s.mute ? '关' : '开');
      b.classList.toggle('muted', !!s.mute); b.setAttribute('aria-pressed', String(!s.mute)); b.setAttribute('aria-label', l); b.title = l;
    });
  },

  /** 有本机数据读不出来、已经从头开始了：页面打开完说一声（原来那份留了底，做备份时会带上）。只说还没说过的 */
  tellBad() {
    const fresh = store.bad.slice(store.told);
    store.told = store.bad.length;
    if (!fresh.length) return;
    const gone = fresh.filter((b) => !b.part), part = fresh.filter((b) => b.part);
    const names = (arr) => { const n = arr.map((b) => store.name(b.key)); return '「' + n.slice(0, 2).join('」「') + '」' + (n.length > 2 ? '等 ' + n.length + ' 项' : ''); };
    const said = [];
    if (gone.length) said.push('本机的' + names(gone) + '读不出来了，已经从头开始');
    if (part.length) said.push(names(part) + '里有 ' + part.reduce((t, b) => t + b.part, 0) + ' 条数据不完整，先不放了');
    toast(said.join('；') + '。原来那份留着，做备份时会带上', 8000);
  },
  /** 「本机空间」：这台设备上存了什么、各占多大。早就用不着的可以直接清；出好片那几集的中间文件，说清楚了再清 */
  async openRoom() {
    this.sheetMode = 'room'; this.openSheetBase(null);
    $('#sheetBody').innerHTML = `<div class="sh-ep"><span class="sh-no">正在算…</span></div>`;
    const u = typeof Room === 'undefined' ? { junk: 0, prepDone: 0, prepLive: 0, video: 0, song: 0, videos: 0, songs: 0, doneIds: [] } : await Room.usage();
    const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
    if (this.sheetMode !== 'room' || $('#sheet').hidden) return; // 算的这一会儿面板已经关了
    const none = !u.videos && !u.songs && !u.prepDone && !u.prepLive && !u.junk;
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('paw', 15)}</span><span>宇宙狗 · 论文串烧</span><span class="sh-no">本机空间</span></div>
      <h2 class="sh-t">这台设备上存了什么</h2>
      <p class="sh-p">点赞、稍后看、看过的记录、设置都只有一点点。占地方的是作品：成片、歌曲，还有出片时用的每一镜画面和配音（下面叫「中间文件」）。${none ? '这台设备上现在没存什么。' : ''}</p>
      ${none ? '' : `<dl class="sh-kv">
        <dt>成片</dt><dd>${u.videos} 条 · ${Room.mb(u.video)}</dd>
        ${u.songs ? `<dt>歌曲</dt><dd>${u.songs} 首 · ${Room.mb(u.song)}</dd>` : ''}
        ${u.prepDone || u.prepLive ? `<dt>中间文件</dt><dd>${u.prepDone ? '出好片的 ' + u.doneIds.length + ' 集 · ' + Room.mb(u.prepDone) : ''}${u.prepDone && u.prepLive ? '；' : ''}${u.prepLive ? '还在做的 · ' + Room.mb(u.prepLive) : ''}</dd>` : ''}
      </dl>`}
      ${e && e.usage != null ? `<p class="sh-p">浏览器说这个站点一共用了 ${Room.mb(e.usage)}${e.quota ? '，最多大约能用到 ' + Room.gb(e.quota) : ''}。</p>` : ''}
      <div class="sh-sec">可以清的</div>
      <button class="sh-btn" data-room="junk"${u.junk ? '' : ' disabled'}>${icon('trash', 16)}早就用不着的文件 · ${u.junk ? Room.mb(u.junk) : '没有'}</button>
      <p class="sh-p">删掉的作品、不要了的稿子留下来的。清了没有任何影响。</p>
      <button class="sh-btn" data-room="prep"${u.prepDone ? '' : ' disabled'}>${icon('film', 16)}出好片那几集的中间文件 · ${u.prepDone ? Room.mb(u.prepDone) : '没有'}</button>
      <p class="sh-p">清掉不丢成片，歌曲照常。只是以后想「只换比例、不重新生成」地重录这几集时，画面和配音要重新生成。</p>`;
  },
  async roomAct(kind) {
    const b = $('#sheetBody [data-room="' + kind + '"]');
    if (!b || b.disabled) return;
    b.disabled = true;
    let freed = 0, n = 0;
    if (kind === 'junk') { const r = await Room.sweep(); freed = r.bytes; n = r.n; }
    else { const u = await Room.usage(); n = u.doneIds.length; freed = await Room.dropPrep(u.doneIds); }
    toast(freed ? '清掉了 ' + Room.mb(freed) : '没有能清的', 3500);
    if (this.sheetMode === 'room' && !$('#sheet').hidden) this.openRoom();
  },
  /** 一个按钮的「门牌」：重画之前记下来，画完按它把焦点接回去 */
  focusKey(el) {
    if (!el || el === document.body || !el.getAttribute) return null;
    if (el.id) return '#' + CSS.escape(el.id);
    for (const k of ['data-set', 'data-keyhelp', 'data-about', 'data-voice', 'data-backup', 'data-restore', 'data-reset', 'data-install', 'data-review', 'data-unnope', 'data-id']) { if (el.hasAttribute(k)) return '[' + k + '="' + CSS.escape(el.getAttribute(k)) + '"]'; }
    return null;
  },
  /** 打开面板之前，焦点停在哪儿：关面板的时候送回去 */
  rememberFocus() {
    let el = document.activeElement;
    if ((!el || el === document.body) && this.lastClick && this.lastClick.isConnected && canFocus(this.lastClick)) el = this.lastClick; // 鼠标点的、可是焦点没落上去：就当是从这个按钮点进来的
    this.lastFocus = el;
    const view = this.lastFocus && this.lastFocus.closest ? this.lastFocus.closest('.view') : null;
    this.lastFocusKey = { root: view ? view.id : '', sel: this.focusKey(this.lastFocus) };
  },
  /** 面板开着的时候，Tab 只在面板里转：到最后一个再按 Tab 回到第一个，在第一个上按 Shift+Tab 到最后一个。
      面板外面的界面已经「隔开」了，不拦的话，焦点会从最后一个直接跑到浏览器自己的地址栏上 */
  trapTab(e, box) {
    if (e.key !== 'Tab' || box.hidden) return;
    const items = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(canFocus);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1], a = document.activeElement;
    if (!box.contains(a)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; } // 焦点不知怎么跑到面板外面去了：领回来
    if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  },
  /** 面板开的是哪一种，要念给读屏软件听。以前不管开的是什么，都念「详情」 */
  labelSheet() {
    const names = { detail: '论文详情', script: '文稿', term: '术语', terms: '术语表', about: '关于宇宙狗', share: '分享', voice: '真人声解说', tag: '标签', review: '复习', nope: '为什么不感兴趣', card: '带走一张卡', help: '键盘快捷键', room: '本机空间' };
    const ep = this.sheetEp, name = (names[this.sheetMode] || '面板') + (this.sheetMode === 'detail' && ep ? '：' + ep.title_zh : '');
    $('.sheet-panel', $('#sheet')).setAttribute('aria-label', name);
  },
  /** 键盘能做的事，列成一张表。在哪儿按 ? 都能打开；「我的」里的设置也有一扇门 */
  openHelp() {
    if (!$('#keySheet').hidden) return; // 填 Key 的面板开着：不开第二个
    this.showSheet('help'); this.sheetEp = null;
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('paw', 15)}</span><span>宇宙狗 · 论文串烧</span><span class="sh-no">键盘</span></div>
      <h2 class="sh-t">键盘快捷键</h2>
      <p class="sh-p">接了键盘的时候，在刷刷页上直接按就行。面板开着的时候按 Esc 关掉；Tab 在按钮之间走。</p>
      <div class="sh-sec">翻篇和播放</div>
      <dl class="key-list">
        <dt><kbd>↓</kbd><kbd>→</kbd><kbd>PageDown</kbd></dt><dd>下一篇</dd>
        <dt><kbd>↑</kbd><kbd>←</kbd><kbd>PageUp</kbd></dt><dd>上一篇</dd>
        <dt><kbd>空格</kbd><kbd>K</kbd></dt><dd>暂停、继续</dd>
        <dt><kbd>M</kbd></dt><dd>声音开、关</dd>
        <dt><kbd>F</kbd></dt><dd>全屏看这一集</dd>
      </dl>
      <div class="sh-sec">这一集</div>
      <dl class="key-list">
        <dt><kbd>L</kbd></dt><dd>点赞</dd>
        <dt><kbd>S</kbd></dt><dd>稍后看</dd>
        <dt><kbd>T</kbd></dt><dd>文稿：边听边看，点哪一镜就跳到哪一镜</dd>
        <dt><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd></dt><dd>片尾考一题的时候，选答案</dd>
      </dl>
      <div class="sh-sec">找和看</div>
      <dl class="key-list">
        <dt><kbd>/</kbd></dt><dd>去搜索框</dd>
        <dt><kbd>?</kbd></dt><dd>这张表</dd>
        <dt><kbd>Esc</kbd></dt><dd>关掉面板；退出全屏</dd>
        <dt><kbd>←</kbd><kbd>→</kbd></dt><dd>焦点停在进度条上的时候，各挪 5%</dd>
      </dl>`;
  },
  onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return; // 带着 ⌘/Ctrl/Alt 的是浏览器自己的快捷键；正在用输入法打字的时候也不抢
    const k = e.key.toLowerCase();
    const t = e.target instanceof Element ? e.target : null;
    if (!$('#sheet').hidden) { // 面板开着：Esc 关（焦点停在面板里的输入框上也算）；复习面板里 1–4 选、回车下一题
      if (e.key === 'Escape') { this.closeSheet(); return; }
      if (t && t.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"])')) return;
      if (this.sheetMode === 'review') { if (/^[1-4]$/.test(k)) { e.preventDefault(); if (!e.repeat) this.reviewPick(Number(k) - 1); } else if (e.key === 'Enter' && Learn.session && Learn.session.answered) this.reviewNext(); }
      return;
    }
    if (!$('#keySheet').hidden) return;
    // 正在打字、或者焦点停在自己接方向键的东西上（滑块、自己写的输入框）：快捷键不插手
    if (t && t.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="searchbox"], [role="listbox"], [role="slider"]')) return;
    if (document.body.classList.contains('pre-start')) return; // 开屏页还盖着：快捷键先不生效（否则在看不见的刷刷页上乱动）
    if (e.key === '?') { e.preventDefault(); if (!e.repeat) this.openHelp(); return; }
    if (this.view !== 'feed') return;
    if (/^[1-4]$/.test(k) && this.quiz && !this.quiz.done) { e.preventDefault(); if (!e.repeat) this.quizAnswer(Number(k) - 1); return; } // 片尾考一题：按 1–4 选
    if (e.key === 'Escape' && StageFS.on && !document.fullscreenElement) { StageFS.exit(); return; } // 页面内全屏：Esc 退出
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (!e.repeat) Player.next(); } // 按住不放不连翻：一篇一篇来
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); if (!e.repeat) Player.prev(); }
    else if (e.repeat) return; // 按住不放：点赞、静音这些只算一下，不会一开一关地闪
    else if ((k === ' ' || k === 'k') && !(t && t.closest('button, a[href], summary, label, [role="button"], [role="switch"], [role="checkbox"], [role="radio"]'))) { e.preventDefault(); Player.toggle(); } // 空格落在按钮上，是按那个按钮
    else if (k === 'l') Player.like();
    else if (k === 's') Player.save();
    else if (k === 'm') this.setMute(!Player.settings.mute);
    else if (k === 'f') StageFS.toggle(); // 视频全屏（不是让整个网页全屏）
    else if (k === 't') { if (Player.ep()) this.openScript(Player.ep()); } // 文稿：边听边看，点哪一镜跳哪一镜
    else if (k === '/') { e.preventDefault(); this.focusSearch(); }
  },

  /* ---------- 本地记录 ---------- */
  isLiked(id) { return !!this.likes[id]; },
  isSaved(id) { return this.saved.includes(id); },
  isFollowed(albumId) { return !!this.follows[albumId]; },
  setLike(id, on) {
    if (on) this.likes[id] = true; else delete this.likes[id];
    store.set('likes', this.likes);
    Player.syncRail(id);
  },
  setSave(id, on) {
    this.saved = on ? [...new Set([...this.saved, id])] : this.saved.filter((x) => x !== id);
    store.set('saved', this.saved);
    Player.syncRail(id);
    this.renderDock();
  },
  setFollow(albumId, on) {
    if (on) this.follows[albumId] = true; else delete this.follows[albumId];
    store.set('follows', this.follows);
    Player.syncFollow(albumId);
    if (this.view === 'planets') this.renderPlanets();
  },
  /** 一集刷完：记一笔，并续上连续天数 */
  markWatched(ep) {
    this.watched[ep.id] = Date.now();
    store.set('watched', this.watched);
    Reco.done(ep);
    this.touchStreak();
    this.renderDock();
  },
  /** 今天来过了（刷完一集，或者答了一道题都算）：续上连续天数。断了一天，有补签卡就补上，不清零 */
  touchStreak() {
    const s = this.streak, t = todayKey();
    if (s.last === t) return false;
    const gap = s.last ? dayDiff(s.last, t) : 0;
    if (gap === 1) {
      s.days++; s.clean = (s.clean || 0) + 1;
      if (s.clean % 3 === 0 && (s.mend || 0) < 2) { s.mend = (s.mend || 0) + 1; toast(`连续 ${s.days} 天，得了一张补签卡`); } // 每连着三天得一张，最多攒两张
    } else if (gap > 1 && s.mend > 0) {
      s.mend--; s.days++; s.clean = 0;
      toast(`${gap === 2 ? '昨天' : '有几天'}没来，用一张补签卡续上了：连续 ${s.days} 天（还剩 ${s.mend} 张）`, 4000);
    } else if (gap > 1) { s.days = 1; s.clean = 0; }
    else s.days = Math.max(1, s.days);
    s.last = t;
    store.set('streak', s);
    return true;
  },
  resetAll() {
    ['likes', 'saved', 'follows', 'watched', 'streak', 'reco', 'learn', 'qhist'].forEach((k) => { try { localStorage.removeItem('cosmodog:' + k); } catch (e) { /* ignore */ } });
    this.load(); Reco.reset(); Learn.reset(); this.syncReviewBadge(); this.renderResume();
    Player.syncAll();
    this.renderMe(); this.renderDock();
    toast('已清空观看记录');
  },

  /* ---------- 片尾考一题 ---------- */
  /** 一集读完，在手机屏幕中间出一张题卡。这一集出不了题就返回 false，照常往下走 */
  showQuiz(i) {
    const ep = Player.eps[i], el = Player.els.get(i), box = el && $('.quiz', el);
    if (!ep || !box) return false;
    const q = Learn.pick(ep, Data.list, (Learn.data.cards[ep.id] || {}).n || 0);
    if (!q) return false;
    this.hideQuiz(i);
    this.quiz = { i, ep, q, done: false };
    box.hidden = false;
    box.classList.remove('answered', 'right', 'wrong');
    $('.qz-q', box).textContent = q.q;
    $('.qz-opts', box).innerHTML = q.opts.map((o, k) => `<button class="qz-opt" data-act="quiz-opt" data-k="${k}"><i>${'ABCD'[k]}</i><span>${esc(o)}</span></button>`).join('');
    $('.qz-fb', box).hidden = true;
    $('.qz-next', box).hidden = true;
    $('.qz-next', box).textContent = '';
    $('.qz-skip', box).hidden = false;
    if (Player.settings.autoplay) this.quizT = setTimeout(() => Player.quizDone(true), 30000); // 一直没人答：半分钟后接着往下播，不停在这儿
    return true;
  },
  hideQuiz(i) {
    clearTimeout(this.quizT); clearInterval(this.quizTick);
    const z = this.quiz; this.quiz = null;
    const el = Player.els.get(i == null ? (z ? z.i : -1) : i), box = el && $('.quiz', el);
    if (box) box.hidden = true;
  },
  quizAnswer(k) {
    const z = this.quiz, box = z && $('.quiz', Player.els.get(z.i));
    if (!z || z.done || !box) return;
    z.done = true; clearTimeout(this.quizT);
    const ok = k === z.q.a;
    Learn.record(z.ep.id, ok); this.touchStreak(); this.syncReviewBadge();
    box.classList.add('answered', ok ? 'right' : 'wrong');
    $$('.qz-opt', box).forEach((b, j) => { b.disabled = true; if (j === z.q.a) b.classList.add('is-right'); else if (j === k) b.classList.add('is-wrong'); });
    const fb = $('.qz-fb', box);
    fb.hidden = false;
    fb.innerHTML = `<b>${ok ? '答对了' : `差一点，答案是 ${'ABCD'[z.q.a]}`}</b><span>${esc(z.q.why)}</span>${z.q.scene >= 0 ? `<button class="qz-link" data-act="quiz-replay">再听听讲到它的那一镜</button>` : ''}`;
    $('.qz-skip', box).hidden = true;
    const nx = $('.qz-next', box), label = z.i + 1 >= Player.eps.length ? '这一批刷完啦' : '下一篇';
    nx.hidden = false; nx.textContent = label;
    if (ok && Space.ok) Space.poke(); // 答对了：小狗表演一个
    if (!Player.settings.autoplay) return; // 没开自动连播：停在这儿，等用户点
    let left = ok ? 6 : 10; // 答错的留久一点，够把说明看完
    nx.textContent = `${label} · ${left}`;
    this.quizTick = setInterval(() => { left--; if (left <= 0) { Player.quizDone(true); return; } nx.textContent = `${label} · ${left}`; }, 1000);
  },
  /** 从题目跳回讲到它的那一镜，重新听一遍 */
  quizReplay() {
    const z = this.quiz; if (!z) return;
    const k = z.q.scene;
    this.hideQuiz(z.i);
    Player.replayScene(z.i, k);
  },

  /* ---------- 今日复习（在面板里一题一题问） ---------- */
  /** ids 不传就是「到期的」；传了就练这几集（比如昨天看过的） */
  openReview(ids, title) {
    const ok = (id) => Data.byId(id) && Learn.build(Data.byId(id), Data.list).length;
    const list = (ids || Learn.dueIds()).filter(ok);
    if (!list.length) { toast(ids ? '这几集还出不了题' : '今天没有到期的复习'); return; }
    Learn.start(list.slice(0, 10));
    this.reviewTitle = title || '今日复习';
    this.sheetEp = null;
    this.showSheet('review');
    this.renderReview();
  },
  renderReview() {
    const s = Learn.session, box = $('#sheetBody');
    if (!s) return;
    const id = Learn.current();
    $('.sheet-panel', $('#sheet')).scrollTop = 0;
    if (!id) {
      box.innerHTML = `
        <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('check', 15)}</span><span>${esc(this.reviewTitle)}</span><span class="sh-no">完成</span></div>
        <h2 class="sh-t">${s.again ? '错的又过了一遍' : '这一轮复习完了'}</h2>
        <p class="sh-p">${s.ids.length} 集里，一口气答对了 ${s.ok} 集${s.wrong.length ? `，还有 ${s.wrong.length} 集要再看看（十分钟后会再问你一次）` : '，全对！'}。</p>
        <div class="sh-acts">${s.wrong.length ? `<button class="sh-btn pri" data-x="rv-again">把错的再来一遍</button><button class="sh-btn" data-x="rv-done">先到这儿</button>` : `<button class="sh-btn pri" data-x="rv-done">好了</button>${Learn.dueIds().filter((x) => Data.byId(x)).length ? `<button class="sh-btn" data-x="rv-more">接着复习到期的</button>` : ''}`}</div>
        <p class="sh-p gl-note">答对的隔几天再问，越答对隔得越久；答错的十分钟后就来找你。</p>`;
      this.syncReviewBadge();
      return;
    }
    const ep = Data.byId(id);
    this.reviewQ = Learn.pick(ep, Data.list, (Learn.data.cards[id] || {}).n || 0);
    this.reviewPicked = null;
    box.innerHTML = this.reviewCard(ep, this.reviewQ, null);
  },
  /** 复习面板里的一道题；picked 是选了哪个（-1 = 直接看了答案） */
  reviewCard(ep, q, picked) {
    const alb = Data.album(ep.album), s = Learn.session, done = picked != null, ok = done && picked === q.a;
    const n = Math.min(s.at + 1, s.ids.length);
    return `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(this.reviewTitle)}</span><span class="sh-no">${n} / ${s.ids.length}</span></div>
      <h2 class="sh-t rv-t">${esc(ep.title_zh)}</h2>
      <div class="qz-card${done ? ' answered' : ''}">
        <div class="qz-q">${esc(q.q)}</div>
        <div class="qz-opts">${q.opts.map((o, k) => `<button class="qz-opt${done && k === q.a ? ' is-right' : done && k === picked ? ' is-wrong' : ''}" data-q="${k}"${done ? ' disabled' : ''}><i>${'ABCD'[k]}</i><span>${esc(o)}</span></button>`).join('')}</div>
        ${done ? `<div class="qz-fb"><b>${ok ? '答对了' : picked >= 0 ? `差一点，答案是 ${'ABCD'[q.a]}` : `正确答案是 ${'ABCD'[q.a]}`}</b><span>${esc(q.why)}</span></div>
        <div class="sh-acts"><button class="sh-btn pri" data-x="rv-next">${s.at + 1 >= s.ids.length ? '看看这一轮的结果' : '下一个'}</button>${q.scene >= 0 ? `<button class="sh-btn" data-x="rv-replay">${icon('play', 14)}再听听讲到它的那一镜</button>` : ''}</div>`
      : `<div class="sh-acts"><button class="sh-btn" data-x="rv-skip">想不起来，看答案</button></div>`}
      </div>
      <p class="sh-p gl-note">先自己想，再点。答对的隔几天再问，越答对隔得越久。</p>`;
  },
  reviewPick(k) {
    const s = Learn.session, id = Learn.current();
    if (!s || s.answered || !id || !this.reviewQ || k < 0 || k >= this.reviewQ.opts.length) return;
    Learn.answer(k === this.reviewQ.a);
    this.reviewPicked = k;
    this.touchStreak();
    $('#sheetBody').innerHTML = this.reviewCard(Data.byId(id), this.reviewQ, k);
  },
  reviewNext() { Learn.next(); this.renderReview(); },
  onReviewClick(e) {
    const b = e.target.closest('[data-q], [data-x]');
    if (!b) return;
    const s = Learn.session, id = Learn.current();
    if (b.dataset.q != null) { this.reviewPick(Number(b.dataset.q)); return; }
    const x = b.dataset.x;
    if (x === 'rv-skip') {
      if (!s || s.answered || !id || !this.reviewQ) return;
      Learn.answer(false); this.reviewPicked = -1;
      $('#sheetBody').innerHTML = this.reviewCard(Data.byId(id), this.reviewQ, -1);
    } else if (x === 'rv-next') this.reviewNext();
    else if (x === 'rv-again') { if (Learn.again()) this.renderReview(); }
    else if (x === 'rv-more') { this.openReview(); }
    else if (x === 'rv-done') { this.closeSheet(); }
    else if (x === 'rv-replay') { // 去刷刷页，从讲到它的那一镜开始放
      const ep = id && Data.byId(id), k = this.reviewQ ? this.reviewQ.scene : -1;
      this.closeSheet();
      if (!ep) return;
      this.jumpTo(ep, Math.max(0, k));
      setTimeout(() => { if (!Player.playing && Player.ep() && Player.ep().id === ep.id && !document.hidden) Player.resume(); }, 640);
    }
  },
  /** 导航上「我的」旁边的小红点：有几集到期该复习了 */
  syncReviewBadge() {
    const n = Learn.dueIds().filter((id) => Data.byId(id)).length;
    $$('[data-view="me"]').forEach((b) => { b.classList.toggle('has-dot', n > 0); b.dataset.n = String(n); if (n) b.setAttribute('aria-label', `我的，${n} 集该复习了`); else b.removeAttribute('aria-label'); });
  },
  /** 最近两周每天来过几次（刷完的集数 + 答过的题数）：一行小方格 */
  heat() {
    const out = [];
    for (let d = 13; d >= 0; d--) {
      const k = todayKey(new Date(Date.now() - d * 86400e3));
      const c = Learn.day(k).n + Object.keys(this.watched).filter((id) => typeof this.watched[id] === 'number' && todayKey(new Date(this.watched[id])) === k).length;
      out.push(`<i class="heat-c h${c ? (c >= 6 ? 3 : c >= 3 ? 2 : 1) : 0}" title="${k.slice(5)} ${c ? `学了 ${c} 次` : '没来'}"></i>`);
    }
    return `<div class="heat" role="img" aria-label="最近十四天，来了 ${out.filter((x) => !/h0"/.test(x)).length} 天">${out.join('')}</div>`;
  },

  /* ---------- 找得到、回得来：搜索、继续看、看过的时间线、不感兴趣的原因 ---------- */
  setQuery(text) { const q = $('#q'); if (q) q.value = text; this.query = text; this.renderPlanets(); },
  /** 搜过的词留在本机，最多八个，新的在前 */
  rememberQuery() { const q = (this.query || '').trim(); if (!q) return; this.qHist = [q, ...this.qHist.filter((x) => x !== q)].slice(0, 8); store.set('qhist', this.qHist); },
  /** 没搜到时给几个相近的词：从标签、术语、星球名里挑 */
  nearChips(q) {
    const cands = new Set([...Data.list.flatMap((ep) => ep.tags || []), ...TERMS.map((t) => t.t), ...Object.values(ALBUMS).map((a) => a.title)]);
    const lq = q.toLowerCase(), got = [];
    for (const c of cands) {
      const lc = c.toLowerCase(); if (lc === lq) continue;
      const d = lev(lc, lq);
      if (lc.includes(lq) || lq.includes(lc) || d <= (lq.length >= 3 ? 2 : 1)) got.push([d - (lc.startsWith(lq) ? 0.5 : 0), c]);
    }
    got.sort((a, b) => a[0] - b[0]);
    return got.length ? `<div class="sr-h">是不是想找</div><div class="sr-chips">${got.slice(0, 8).map(([, c]) => `<button class="sr-chip" data-qfill="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  },
  /** 「今日新鲜论文」里今天到的有几集 */
  hasFresh() { const t = todayKey(); return Data.episodesOf('today').some((e) => e.submitted && String(e.submitted).slice(0, 10) === t); },
  /** 「今日新鲜论文」卡上的更新标记：今天更新了几集；今天还没更新就照实说 */
  freshBadge(eps) {
    const day = todayKey(), n = eps.filter((e) => e.submitted && String(e.submitted).slice(0, 10) === day).length;
    if (n) return `<span class="pl-new on">今天更新了 ${n} 集</span>`;
    const last = eps.map((e) => String(e.submitted || '').slice(0, 10)).filter(Boolean).sort().pop();
    return `<span class="pl-new">最近更新 ${last ? last.slice(5).replace('-', '·') : '—'} · 今天还没更新</span>`;
  },
  /** 上次看了一半、最近七天碰过的那一集（最近的在前） */
  halfList() {
    return Object.keys(Reco.data.stats).map((id) => ({ ep: Data.byId(id), s: Reco.data.stats[id] }))
      .filter((x) => x.ep && x.s && !x.s.done && x.s.max >= 0.15 && x.s.max < 0.97 && Date.now() - (x.s.at || 0) < 30 * 864e5).sort((a, b) => (b.s.at || 0) - (a.s.at || 0));
  },
  /** 开屏页上的「接着看」 */
  renderResume() {
    const host = $('#btnStart') && $('#btnStart').parentElement;
    const old = $('#btnResume'); if (old) old.remove();
    const r = this.halfList()[0];
    if (!host || !r) return;
    const b = document.createElement('button');
    b.id = 'btnResume'; b.className = 'cta resume'; b.type = 'button';
    b.innerHTML = `${icon('play', 18)}<span>接着看：${esc(r.ep.title_zh)}</span>`;
    b.title = `上次看到 ${Math.round(r.s.max * 100)}%`;
    b.addEventListener('click', () => this.resume(r));
    host.insertBefore(b, $('#btnStart').nextSibling);
  },
  /** 从上次停下的地方接着播 */
  resume(r) {
    if (!r || !r.ep) return;
    const f = r.s.max;
    this.startFeed({ seed: r.ep });
    setTimeout(() => { if (Player.ep() && Player.ep().id === r.ep.id) Player.seekTo(f, true); }, 900);
  },
  /** 看过的时间线：按天分组，最近的在前；最多列四十集 */
  historyHTML() {
    const days = new Map();
    Object.keys(this.watched).forEach((id) => {
      const t = this.watched[id], ep = Data.byId(id);
      if (!ep || typeof t !== 'number') return;
      const k = todayKey(new Date(t));
      if (!days.has(k)) days.set(k, []);
      days.get(k).push({ ep, t });
    });
    const keys = [...days.keys()].sort().reverse(), t = todayKey(), y = todayKey(new Date(Date.now() - 864e5)), total = [...days.values()].reduce((n, l) => n + l.length, 0);
    if (!total) return '';
    let shown = 0;
    return `<section class="card"><div class="card-h"><h2>看过的</h2><small>${total} 集</small></div><div class="list hist">${keys.map((k) => {
      const rows = days.get(k).sort((a, b) => b.t - a.t).slice(0, Math.max(0, 40 - shown));
      if (!rows.length) return '';
      shown += rows.length;
      return `<div class="hist-day">${k === t ? '今天' : k === y ? '昨天' : k.slice(5).replace('-', '月') + '日'}</div>${rows.map(({ ep, t: at }) => `<button class="list-it" data-id="${ep.id}">${orb(Data.album(ep.album), 'orb-sm')}<span><span class="t">${esc(ep.title_zh)}</span><span class="s">${esc(Data.album(ep.album).title)} · ${new Date(at).toTimeString().slice(0, 5)}${this.isSaved(ep.id) ? ' · 在稍后看里' : ''}</span></span>${icon('right', 16)}</button>`).join('')}`;
    }).join('')}${total > shown ? `<div class="hist-more">只列出最近 ${shown} 集</div>` : ''}</div></section>`;
  },
  /** 说过不感兴趣的：都能一键恢复 */
  nopesHTML() {
    const ids = Object.keys(Reco.data.nope).filter((id) => Data.byId(id));
    if (!ids.length) return '';
    return `<section class="card"><div class="card-h"><h2>说过不感兴趣的</h2><small>${ids.length} 集</small></div><div class="list">${ids.map((id) => {
      const ep = Data.byId(id), w = (Reco.data.why || {})[id];
      return `<div class="list-it nope-it">${orb(Data.album(ep.album), 'orb-sm')}<span><span class="t">${esc(ep.title_zh)}</span><span class="s">${esc((Reco.WHY[w] || ['不感兴趣'])[0])}</span></span><button class="mini-b" data-unnope="${id}">恢复</button></div>`;
    }).join('')}</div></section>`;
  },
  halfHTML() {
    const l = this.halfList().slice(0, 12);
    if (!l.length) return '';
    return `<section class="card"><div class="card-h"><h2>看了一半的</h2><small>${l.length} 集</small></div><div class="list">${l.map(({ ep, s }) => `<div class="list-it half-it" data-resume="${ep.id}" role="button" tabindex="0">${orb(Data.album(ep.album), 'orb-sm')}<span><span class="t">${esc(ep.title_zh)}</span><span class="s">看到 ${Math.round(s.max * 100)}% · 点一下接着看</span><span class="half-p"><i style="width:${Math.round(s.max * 100)}%"></i></span></span>${icon('play', 16)}</div>`).join('')}</div></section>`;
  },
  /** 同一颗星球里的下一集（已经是最后一集就给上一集） */
  nextOf(ep) { const l = Data.episodesOf(ep.album), i = l.findIndex((e) => e.id === ep.id); return i < 0 ? null : l[i + 1] || l[i - 1] || null; },
  /** 贴着这个标签的论文；ep 是从哪一集点过来的（返回时用） */
  openTag(tag, ep) {
    const eps = Data.list.filter((e) => (e.tags || []).includes(tag));
    const from = (!(document.getElementById('sheet').hidden) && this.sheetMode === 'detail') ? 'detail' : 'close'; // 从详情点进来的，返回回详情
    this.sheetEp = ep || null; this.termEp = ep || null; this.termFrom = from; this.termTrail = [];
    this.showSheet('tag');
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><button class="mini-b" data-x="back">${icon('left', 14)}返回</button><span class="sh-no">${eps.length} 集</span></div>
      <h2 class="sh-t">#${esc(tag)}</h2>
      <p class="sh-p">贴着这个标签的论文，按推荐顺序排。</p>
      <div class="gl-eps">${eps.map((e) => `<button class="gl-ep" data-id="${e.id}"><b>${esc(e.title_zh)}</b><span>${esc(Data.album(e.album).title)} · ${fmtDur(Data.estSeconds(e))}${this.watched[e.id] ? ' · 看过' : ''}</span>${icon('play', 14)}</button>`).join('')}</div>`;
  },
  /** 点了「不感兴趣」，问一句为什么：按原因在推荐里生效，随时能恢复 */
  openNope(ep) {
    this.sheetMode = 'nope'; this.sheetEp = ep; this.labelSheet();
    Player.pause();
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><button class="mini-b" data-x="back">${icon('left', 14)}返回</button><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">为什么不感兴趣？</h2>
      <p class="sh-p">说一声，以后的推荐会跟着调。随时能在「我的」里恢复。</p>
      <div class="np-list">${Object.keys(Reco.WHY).map((k) => `<button class="np-it" data-why="${k}"><i>${icon(NOPE_ICON[k], 18)}</i><span><b>${Reco.WHY[k][0]}</b><small>${Reco.WHY[k][1]}</small></span></button>`).join('')}</div>`;
  },
  nopeWhy(k) {
    const ep = this.sheetEp; if (!ep || !Reco.WHY[k]) return;
    Reco.nopeWhy(ep, k);
    if (k === 'album' && this.isFollowed(ep.album)) this.setFollow(ep.album, false);
    Player.syncAll();
    this.closeSheet();
    toast(`知道了：${Reco.WHY[k][1]}`, 3500);
    if (Player.ep() && Player.ep().id === ep.id && Player.eps.length > 1) Player.next(); // 正在看的就是它：翻过去
  },

  /* ---------- 刷刷页周边 ---------- */
  onEpisode(ep) {
    const alb = Data.album(ep.album);
    Player.stage.style.setProperty('--glow', alb.color + '99');
    Space.setPalette(alb.planet); // 背景里那颗行星换成这颗星球的颜色
    Space.warp();
    this.syncHash(); // 地址栏永远是这一集的链接
    this.renderDock();
    this.renderNext();
  },
  syncHash() { if (this.routeReady && this.view === 'feed' && Player.ep()) history.replaceState(null, '', '#/ep/' + encodeURIComponent(Player.ep().id)); },
  renderDock() {
    const cur = Player.ep(), all = Object.values(ALBUMS);
    if (!this.dockOrder) {
      // 左栏放不下所有星球：追更的、正在连刷的、刷过的、有新论文的排在前面
      this.dockOrder = all.map((alb, i) => ({ alb, i, k: (this.isFollowed(alb.id) ? 30 : 0) + (Reco.focus === alb.id ? 20 : 0) + (Data.episodesOf(alb.id).some((e) => this.watched[e.id]) ? 10 : 0) + (alb.id === 'today' ? 5 : 0) + (alb.id === 'mine' ? 4 : 0) }))
        .sort((a, b) => b.k - a.k || a.i - b.i).map((x) => x.alb);
    }
    const item = (alb) => {
      const eps = Data.episodesOf(alb.id), seen = eps.filter((e) => this.watched[e.id]).length;
      return `<button class="dock-it${cur && cur.album === alb.id ? (Reco.focus ? ' on' : ' semi') : ''}" data-album="${alb.id}" title="${esc(alb.title)}">${orb(alb)}<span class="dock-t">${esc(alb.title)}</span><span class="dock-n">${!eps.length ? '去创作' : seen + '/' + eps.length}</span>${alb.id === 'today' && this.hasFresh() ? '<i class="dock-new" title="今天有新论文"></i>' : ''}<span class="dock-bar"><i style="width:${(seen / eps.length) * 100}%"></i></span></button>`;
    };
    const box = $('#dockPlanets'), head = `<button class="dock-it dock-fy${Reco.focus ? '' : ' on'}" data-foryou="1" title="按你的口味排的一条时间线"><span class="orb fy">${icon('spark', 15)}</span><span class="dock-t">为你推荐</span><span class="dock-n">${Data.list.length} 集</span></button>`;
    // 整栏垂直居中：每行 75px；上下要躲开顶栏，再加上标题和底部的「稍后看」，一共留 190px。放不下的星球收进「全部星球」
    const rows = Math.max(3, Math.floor((innerHeight - 190) / 75));
    let n = Math.min(all.length, rows - 1);
    if (n < all.length) n = Math.max(1, n - 1); // 再留一行给「全部星球」
    const draw = () => {
      const show = this.dockOrder.slice(0, n), more = all.length - show.length;
      box.innerHTML = head + show.map(item).join('') + (more > 0 ? `<button class="dock-it dock-more" data-view="planets">${icon('planet', 16)}<span class="dock-t">全部星球</span><span class="dock-n">+${more}</span></button>` : '');
    };
    draw();
    for (let guard = 0; guard < all.length && box.parentElement.offsetHeight > innerHeight - 112 && n > 1; guard++) { n--; draw(); } // 真放不下（字体不一样的时候）再收几颗
    $('#savedCount').textContent = this.saved.length;
  },
  renderNext() {
    const n = Player.eps.length, cur = Player.idx, rest = n - 1 - cur;
    $('#nextCount').textContent = rest > 0 ? `还有 ${rest} 集` : '最后一集';
    const items = [];
    for (let k = 1; k <= Math.min(6, rest); k++) items.push(Player.eps[cur + k]);
    const row = (ep) => { const w = Reco.why(ep); return `<button class="next-it" data-id="${ep.id}" title="${esc(w)}"><span class="no">${epNo(ep, 0, false)}</span><span class="t"><b>${esc(ep.title_zh)}</b>${w === '猜你喜欢' ? '' : `<small>${esc(w)}</small>`}</span><span class="d">${fmtDur(Data.estSeconds(ep))}</span></button>`; };
    $('#nextList').innerHTML = items.length ? items.map(row).join('')
      : '<div class="next-empty">这是这一批的最后一集<br>刷完可以去别的星球看看</div>';
    $('#btnReplay').textContent = Reco.focus ? '从头再刷' : '换一批推荐';
  },
  /** 打开页面时的第一条时间线：第一次来从祖师爷那一集开始（后面接两集最有名的）；老用户直接为你推荐 */
  firstFeed() {
    return Reco.build({ seed: Reco.isNew() ? Data.byId('transformer') : null });
  },
  /** 换一条时间线：focus = 连刷某颗星球（刷完接着为你推荐）；不给 = 为你推荐 */
  startFeed({ focus = null, seed = null, song = false } = {}) {
    const order = Reco.build({ focus, seed });
    Reco.seedId = seed ? seed.id : null;
    this.dockOrder = null;
    this.showView('feed');
    Player.setEpisodes(order);
    const i = Math.max(0, order.findIndex((e) => seed && e.id === seed.id));
    if (i > 0) Player.goTo(i, true); // goTo 自己会接着开始播
    if (!Player.started) { if (song && seed && seed.lyrics) Player.songPending = true; Player.start(); }
    else if (song && seed && seed.lyrics) Player.startSong(Player.idx);
    else if (i === 0) Player.begin(Player.idx); // 正在刷的时候换时间线：新时间线的第一集要接着播，不能停在一帧上
  },
  /** 刷完啦之后：连刷某颗星球就从这颗星球的开头再来；为你推荐就换一批 */
  replay() {
    if (Reco.focus) { const eps = Data.episodesOf(Reco.focus); this.startFeed({ focus: Reco.focus, seed: eps[0] }); }
    else this.startFeed({});
  },
  /** 地址栏里的 #/…：页面（planets / songs / studio / me）、单集（可以带 /song 歌曲版、/at/<秒> 从某一镜开始）、星球、分享来的作品 */
  parseRoute(hash) {
    const parts = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (!parts.length) return {};
    if (VIEWS.slice(1).includes(parts[0])) return { view: parts[0] };
    if (parts[0] === 'ep' && parts[1]) return { ep: parts[1], song: parts[2] === 'song', at: parts[2] === 'at' && /^\d{1,6}$/.test(parts[3] || '') ? Number(parts[3]) : 0 }; // at：从第几秒开始（别人分享的是某一镜）
    if (parts[0] === 'song' && parts[1]) return { ep: parts[1], song: true };
    if (parts[0] === 'a' && parts[1]) return { album: parts[1] };
    if (parts[0] === 'w' && parts[1]) return { work: parts[1] };
    return {};
  },
  /** 按地址栏打开对应的内容 */
  applyRoute(hash, first) {
    const r = this.parseRoute(hash);
    if (r.view) { document.body.classList.remove('pre-start'); this.showView(r.view, true); return true; }
    if (r.work) { if (typeof Shares !== 'undefined') Shares.open(r.work); return true; }
    if (r.album) {
      if (!Data.album(r.album)) { if (!first) toast('这颗星球不存在'); return false; }
      const eps = Data.episodesOf(r.album);
      if (!eps.length) { this.showView('studio', true); return true; }
      this.startFeed({ focus: r.album, seed: eps.find((e) => !this.watched[e.id]) || eps[0] });
      return true;
    }
    if (r.ep) {
      const ep = Data.byId(r.ep);
      if (!ep) {
        if (first) this.pendingEp = { id: r.ep, song: !!r.song, at: r.at || 0 }; // 刚打开页面：这一集可能在每日更新包里、或者自己的作品还没从本机读出来——先记着，到了再打开
        else toast('这一集不存在，可能已经下架');
        return false;
      }
      this.startFeed({ seed: ep, song: !!r.song });
      if (r.at) this.seekLater(ep, r.at);
      return true;
    }
    return false;
  },
  /** 别人分享的是某一镜：等这一集摆好了，从那一秒开始。进度条的位置是按「字数 / 总字数」算的，秒数要先换回字数 */
  seekLater(ep, at) {
    const total = Data.totalChars(ep), secs = Math.max(1, Data.estSeconds(ep));
    let p = Math.min(total - 1, Math.max(0, Math.floor(at / secs * total))), acc = 0;
    for (const sc of ep.scenes) { if (p < acc && acc - p <= 3) { p = acc; break; } acc += sc.n.length; } // 差两三个字就到下一镜开头了：链接里的秒数是取整过的，直接从那一镜开始
    setTimeout(() => { if (Player.ep() && Player.ep().id === ep.id && !Player.songOn()) Player.seekTo(p / total, true); }, 900);
  },
  /** 降落：从这颗星球还没刷的第一集开始，按集数连着刷 */
  goAlbum(id) {
    const eps = Data.episodesOf(id);
    if (!eps.length) { this.showView('studio'); return; } // 自己的星球还是空的：去做第一集
    this.startFeed({ focus: id, seed: eps.find((e) => !this.watched[e.id]) || eps[0] });
  },
  /** 作品增删改之后，重新排一遍时间线（尽量停在原来那一集） */
  refreshEpisodes() {
    const cur = Player.ep() || null, live = Player.playing && !Player.songOn(); // 正在讲的这一集：重排完要接着讲
    const order = Reco.build({ focus: Reco.focus, seed: cur });
    Player.setEpisodes(order);
    const i = cur ? order.findIndex((e) => e.id === cur.id) : -1;
    if (i > 0) Player.goTo(i, true);
    else if (live) Player.begin(Player.idx);
    this.renderDock(); this.renderNext();
  },
  openEpisode(id) {
    const i = Player.eps.findIndex((e) => e.id === id);
    if (i < 0) { const ep = Data.byId(id); if (ep) this.startFeed({ seed: ep }); return; } // 不在当前时间线里（比如设过不感兴趣）：换一条，把它放第一条
    this.showView('feed');
    Player.goTo(i, true);
    if (!Player.started) Player.start();
    else if (!Player.playing && i === Player.idx && !Player.atEnd) Player.begin(Player.idx);
  },

  /* ---------- 星球页 ---------- */
  epRow(ep, withOrb, j, curId) {
    const alb = Data.album(ep.album), done = !!this.watched[ep.id];
    return `<button class="pl-ep${withOrb ? ' w-orb' : ''}${ep.id === curId ? ' on' : ''}${done ? ' seen' : ''}" data-id="${ep.id}">${withOrb ? orb(alb, 'orb-sm') : ''}<span class="no">${epNo(ep, j)}</span><span class="t">${esc(ep.title_zh)}</span><span class="st">${done ? '<i class="seen"></i>已刷' : fmtDur(Data.estSeconds(ep))}</span></button>`;
  },
  renderPlanets() {
    const grid = $('#planetGrid'), res = $('#searchRes'), q = this.query.toLowerCase();
    const curId = Player.ep() && Player.ep().id, hs = !!Player.settings.hideSeen;
    grid.classList.toggle('hide-seen', hs); res.classList.toggle('hide-seen', hs);
    const ub = $('#btnUnseen');
    if (ub) { ub.classList.toggle('on', hs); ub.setAttribute('aria-pressed', String(hs)); ub.textContent = hs ? '正在只看没刷过的' : '只看没刷过的'; ub.title = hs ? '点一下，刷过的也显示出来' : '把刷过的集先藏起来'; }
    if (q) {
      grid.hidden = true; res.hidden = false;
      const hits = Data.list.filter((ep) => { const alb = Data.album(ep.album); return [ep.title_zh, ep.title_en, ep.org, alb.title, alb.sub, ...(ep.tags || [])].join(' ').toLowerCase().includes(q); });
      // 敲的词像是个术语：先给术语卡，再把解说里讲到它的集也找出来（标题里不一定有这个词）
      const gl = Glossary.look(q), more = gl.slice(0, 2).flatMap((t) => Glossary.eps(t.id, Data.list)).filter((ep) => !hits.includes(ep)).slice(0, 12);
      const albs = Object.values(ALBUMS).filter((a) => (a.title + ' ' + (a.sub || '')).toLowerCase().includes(q)), hidN = (l) => (hs ? l.filter((ep) => this.watched[ep.id]).length : 0), hid = hidN(hits), hidM = hidN(more);
      res.innerHTML = (albs.length ? `<div class="sr-h">星球</div><div class="sr-albs">${albs.map((a) => `<button class="sr-alb" data-go="${a.id}">${orb(a, 'orb-sm')}${esc(a.title)}${icon('right', 13)}</button>`).join('')}</div>` : '') + gl.map((t) => `<button class="sr-term" data-term="${t.id}"><span class="sr-k">术语</span><b>${esc(t.t)}</b><span class="en">${esc(t.en)}</span><span class="s">${esc(t.s)}</span></button>`).join('')
        + `<div class="sr-h">${hits.length ? `找到 ${hits.length} 集${hid ? `，其中 ${hid} 集刷过先藏起来了` : ''}` : more.length ? '标题里没有，不过这些集讲到了它' : albs.length ? '论文里没找到，倒是有一颗星球' : ''}</div>` + (hits.length ? hits.map((ep) => this.epRow(ep, true)).join('') : '')
        + (more.length ? `<div class="sr-h">${more.length} 集讲到${gl.length === 1 ? `「${esc(gl[0].t)}」` : '相关术语'}${hidM ? `，其中 ${hidM} 集刷过先藏起来了` : ''}</div>` + more.map((ep) => this.epRow(ep, true)).join('') : '')
        + (!hits.length && !more.length && !albs.length ? `<div class="search-empty">没找到「${esc(q)}」</div>${this.nearChips(q)}` : '');
      return;
    }
    grid.hidden = false; res.hidden = true;
    grid.innerHTML = (this.qHist.length ? `<div class="q-hist"><span>最近搜过</span>${this.qHist.map((x) => `<button class="sr-chip" data-qfill="${esc(x)}" title="再搜一次">${esc(x)}</button>`).join('')}<button class="q-clear" data-qclear>清空</button></div>` : '') + Object.values(ALBUMS).map((alb) => {
      const eps = Data.episodesOf(alb.id), seen = eps.filter((e) => this.watched[e.id]).length;
      const next = eps.find((e) => !this.watched[e.id]) || eps[0], on = this.isFollowed(alb.id), mine = alb.id === 'mine', open = !!this.openAlbums && this.openAlbums.has(alb.id);
      return `<article class="pl-card" style="--c1:${alb.color};--c2:${alb.color2}">
        <div class="pl-top">${orb(alb, 'pl-orb')}<div class="pl-h"><div class="pl-t">${esc(alb.title)}</div><div class="pl-s">${esc(alb.sub)}</div><div class="pl-k"><span class="bar"><i style="width:${(seen / (eps.length || 1)) * 100}%"></i></span><span>${eps.length ? seen + '/' + eps.length + ' 集' : '还没有作品'}</span>${alb.id === 'today' && eps.length ? this.freshBadge(eps) : ''}${mine ? '' : `<button class="pl-go${on ? ' on' : ''}" data-album="${alb.id}" aria-pressed="${on}" aria-label="追更：${esc(alb.title)}">${icon(on ? 'check' : 'plus', 13)}<span>${on ? '已追更' : '追更'}</span></button>`}</div></div></div>
        <p class="pl-b">${esc(alb.blurb)}</p>
        <div class="pl-eps">${(open || eps.length <= 6 ? eps : eps.slice(0, 6)).map((ep, j) => this.epRow(ep, false, j, curId)).join('')}${eps.length > 6 ? `<button class="pl-more" data-more="${alb.id}">${open ? '收起' : `展开全部 ${eps.length} 集`}${icon(open ? 'up' : 'down', 13)}</button>` : ''}</div>
        ${mine && eps.length ? `<button class="pl-cta ghost" data-go="mine">${icon('spark', 14)}再去做一集</button>` : ''}
        ${next ? `<button class="pl-cta" data-id="${next.id}">${icon('play', 14)}${mine ? '播放我的作品' : seen === 0 ? '降落这颗星球' : seen === eps.length ? '再刷一遍' : '接着刷'}</button>` : `<button class="pl-cta" data-go="mine">${icon('spark', 14)}去做第一集</button>`}
      </article>`;
    }).join('');
  },

  /* ---------- 歌单页 ---------- */
  /** 封面 = 这集所在星球的行星，位置和光环角度按集数错开；每张都印着曲风 */
  songCover(ep, extra = '') {
    const alb = Data.album(ep.album), L = ep.lyrics, style = String(L.style).split('·')[0].trim();
    const n = (ep.ep || 1) - 1, word = Array.from(style, (c) => (c.charCodeAt(0) < 0x4e00 ? c : '')).join('').trim(); // 封面上只印拉丁字母的曲风
    return `<span class="cov ${extra}" style="--c1:${alb.color};--c2:${alb.color2};--ox:${34 + (n % 3) * 16}%;--oy:${14 + (n % 4) * 9}%;--rot:${-30 + (n % 5) * 14}deg"><i class="cov-stars"></i><b class="cov-style" data-long="${word.length >= 9 ? 1 : 0}">${esc(word)}</b>${orb(alb, 'cov-orb')}<span class="cov-word">COSMODOG · 论文串烧</span><span class="cov-ep">EP ${String(ep.ep).padStart(2, '0')}</span><span class="cov-badge">${L.bpm} BPM</span><i class="eq cov-eq"><i></i><i></i><i></i><i></i></i><span class="cov-play">${icon('play', 20)}</span></span>`;
  },
  songCard(ep, cur, on) {
    const L = ep.lyrics, style = String(L.style).split('·')[0].trim(), now = ep.id === cur && on;
    return `<button class="sd-card${now ? ' on' : ''}${now && Player.playing ? ' playing' : ''}" data-id="${ep.id}" aria-label="${now ? '继续歌曲版' : '播放歌曲版'}：${esc(L.title)}">
      ${this.songCover(ep)}
      <span class="sd-t">${esc(L.title)}</span>
      <span class="sd-m">${now ? `<span class="sd-live"><i class="eq"><i></i><i></i><i></i><i></i></i>${Player.playing ? '正在打歌' : '暂停中'}</span>` : `${icon('song', 13)}${ep.audio ? '真歌 · ' : ''}${esc(style)} · ${fmtDur(Data.songDuration(ep))}`}</span>
    </button>`;
  },
  songRow(ep, k, cur, on) {
    const alb = Data.album(ep.album), L = ep.lyrics, style = String(L.style).split('·')[0].trim(), now = ep.id === cur && on;
    return `<button class="song-it${now ? ' on' : ''}${now && Player.playing ? ' playing' : ''}" data-id="${ep.id}">
      <span class="no">${now ? '<i class="eq"><i></i><i></i><i></i><i></i></i>' : String(k + 1).padStart(2, '0')}</span>
      ${this.songCover(ep, 'cov-sm')}
      <span class="s-main"><span class="s-t">${esc(L.title)}</span><span class="s-alb">${esc(whoName(ep))} · ${esc(alb.title)}</span></span>
      <span class="s-style">${esc(style)}</span>
      <span class="s-dur">${fmtDur(Data.songDuration(ep))}</span>
      <span class="s-go">${icon('play', 14)}</span>
    </button>`;
  },
  renderSongs() {
    const songs = Data.songs(), cur = Player.ep() ? Player.ep().id : null, on = Player.songOn();
    const row = $('#songRow'), keep = row.scrollLeft, tabsEl = $('#songTabs'), keepTabs = tabsEl.scrollLeft, wasTab = document.activeElement && tabsEl.contains(document.activeElement) ? document.activeElement.dataset.tab : '';
    const tabs = songTabs(songs);
    if (this.songTab === 'mine' && !tabs.some((t) => t.id === 'mine')) this.songTab = 'all';
    $('#songTabs').innerHTML = tabs.map((t) => {
      const n = t.id === 'all' ? songs.length : songs.filter((e) => e.album === t.id).length;
      return `<button class="tab-i${this.songTab === t.id ? ' on' : ''}" data-tab="${t.id}" role="tab" aria-selected="${this.songTab === t.id}">${t.t}<small>${n}</small></button>`;
    }).join('');
    const list = this.songTab === 'all' ? songs : songs.filter((e) => e.album === this.songTab);
    row.innerHTML = list.map((ep) => this.songCard(ep, cur, on)).join('');
    row.scrollLeft = keep;
    tabsEl.scrollLeft = keepTabs; // 标签条重画之后还停在原来的位置：不然手机上一点，它就弹回最左边，刚点的那个标签被挤出视野
    if (wasTab) { const b = tabsEl.querySelector('[data-tab="' + wasTab + '"]'); if (b && b.focus) { try { b.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } } }
    $('#songListT').textContent = (this.songTab === 'all' ? '全部' : (Data.album(this.songTab) || {}).title || '') + '歌曲';
    $('#songCount').textContent = list.length + ' 首';
    $('#songList').innerHTML = list.map((ep, k) => this.songRow(ep, k, cur, on)).join('');
    this.syncArrows();
  },
  syncArrows() {
    const row = $('#songRow'), max = row.scrollWidth - row.clientWidth - 2;
    $('#carPrev').disabled = row.scrollLeft <= 2;
    $('#carNext').disabled = row.scrollLeft >= max;
  },
  slideSongs(dir) {
    const row = $('#songRow');
    row.scrollBy({ left: dir * row.clientWidth * .92, behavior: 'smooth' });
  },
  /** 点一首歌：回到舞台，直接进这一集的歌曲版 */
  openSong(id) {
    const i = Player.eps.findIndex((e) => e.id === id);
    if (i < 0) return;
    this.showView('feed');
    Player.playSongAt(i);
  },
  /** DJ 小狗：歌单页和歌曲版戴着耳机，放歌时跟着 BPM 摇 */
  syncDJ() {
    const on = Player.songOn(), L = on && Player.ep() ? Player.ep().lyrics : null;
    Space.setPhones(on || this.view === 'songs');
    Space.groove(on && Player.playing && L ? L.bpm : 0);
    const b = $('#djBubble');
    if (b) b.innerHTML = on && L ? `正在打歌<br><b>${esc(L.title)}</b>` : '今晚听哪篇？';
    if (this.view === 'songs') this.renderSongs();
  },

  /* ---------- 我的页 ---------- */
  listItem(ep) {
    const alb = Data.album(ep.album);
    return `<button class="list-it" data-id="${ep.id}">${orb(alb, 'orb-sm')}<span><span class="t">${esc(ep.title_zh)}</span><span class="s">${esc(alb.title)} · ${fmtDur(Data.estSeconds(ep))}</span></span>${icon('right', 16)}</button>`;
  },
  planetItem(alb) {
    const eps = Data.episodesOf(alb.id), seen = eps.filter((e) => this.watched[e.id]).length;
    return `<button class="list-it" data-album="${alb.id}">${orb(alb, 'orb-sm')}<span><span class="t">${esc(alb.title)}</span><span class="s">${eps.length} 集 · 已刷 ${seen} 集</span></span>${icon('right', 16)}</button>`;
  },
  renderMe() {
    const s = Player.settings, box = $('#meBody');
    const was = document.activeElement, keepKey = box.contains(was) ? this.focusKey(was) : null, keepList = [...box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(canFocus), keepIdx = keepKey ? -1 : keepList.indexOf(was); // 重画会把停着焦点的那个按钮换掉：记下是哪一个
    const liked = Object.keys(this.likes), saved = this.saved.map((id) => Data.byId(id)).filter(Boolean);
    const followed = Object.keys(this.follows).map((id) => ALBUMS[id]).filter(Boolean);
    const n = Object.keys(this.watched).length, total = Data.list.length;
    this.syncReviewBadge();
    const seenOn = (k) => Object.keys(this.watched).filter((id) => typeof this.watched[id] === 'number' && Data.byId(id) && todayKey(new Date(this.watched[id])) === k);
    const fresh = seenOn(todayKey()), yday = seenOn(todayKey(new Date(Date.now() - 86400e3)));
    const canQuiz = (id) => Data.byId(id) && Learn.build(Data.byId(id), Data.list).length;
    const due = Learn.dueIds().filter(canQuiz);
    this.ydayList = yday.filter(canQuiz);
    const today = !n ? '' : `
        <section class="card today">
          <div class="card-h"><h2>今天</h2><small>${due.length ? `${due.length} 集该复习了` : '今天没有到期的复习'}</small></div>
          <div class="today-row">
            <div class="today-it"><b>${fresh.length}</b><span>今天新看</span></div>
            <div class="today-it"><b>${yday.length}</b><span>昨天看过</span></div>
            <div class="today-it${due.length ? ' hot' : ''}"><b>${due.length}</b><span>到期复习</span></div>
          </div>
          ${this.heat()}
          <div class="today-acts">${due.length ? `<button class="mini-b on" data-review>${icon('check', 14)}开始复习 · ${Math.min(due.length, 10)} 集</button>` : ''}${this.ydayList.length ? `<button class="mini-b" data-quiz-yday>考考昨天看过的 · ${this.ydayList.length} 集</button>` : ''}</div>
          ${due.length || this.ydayList.length ? '' : '<p class="today-s">看完一集顺手答一道题，它会在快忘的时候回来找你。</p>'}
        </section>`;
    let rank = RANKS[0], next = null;
    RANKS.forEach((r, i) => { if (n >= r[0]) { rank = r; next = RANKS[i + 1] || null; } });
    const zh = Narrator.supported ? Narrator.zhVoices() : [];
    const voices = zh.map((v) => `<option value="${esc(v.voiceURI)}"${Narrator.voice && Narrator.voice.voiceURI === v.voiceURI ? ' selected' : ''}>${esc(v.name.replace(/^(Microsoft|Google)\s+/i, ''))} · ${esc(v.lang)}</option>`).join('');
    const sw = (key, on, label, sub) => `<div class="set-row"><div><div class="set-l">${label}</div><div class="set-s">${sub}</div></div><button class="switch${on ? ' on' : ''}" data-set="${key}" role="switch" aria-checked="${on}" aria-label="${label}"></button></div>`;
    const empty = (t, sub) => `<div class="empty"><div class="logo">${LOGO}</div>${t}<br><span class="empty-s">${sub}</span></div>`;
    box.innerHTML = `
      <div class="me-col">
        ${today}
        <section class="card">
          <div class="profile">
            <span class="logo">${LOGO}</span>            <div><div class="name">${rank[1]}</div><div class="title">已刷 ${n} / ${total} 集${next ? ` · 再刷 ${next[0] - n} 集晋升「${next[1]}」` : ''}</div><div class="rank">${rank[2]}</div></div>
          </div>
          <div class="stats">
            <div class="stat"><b>${n}<small>集</small></b><span>刷过的论文</span></div>
            <div class="stat"><b>${this.streak.days}<small>天</small></b><span>连续在刷${this.streak.mend ? ` · 补签卡 ${this.streak.mend} 张` : ''}</span></div>
            <div class="stat"><b>${liked.length}</b><span>点赞</span></div>
            <div class="stat"><b>${saved.length}</b><span>稍后看</span></div>
          </div>
        </section>
        ${this.halfHTML()}${this.historyHTML()}${this.nopesHTML()}
        <section class="card"><div class="card-h"><h2>稍后看</h2><small>${saved.length} 集</small></div><div class="list">${saved.length ? saved.map((ep) => this.listItem(ep)).join('') : empty('骨头盒还是空的', '刷到想细读的论文，点右边的骨头存进来')}</div></section>
        <section class="card"><div class="card-h"><h2>点赞过</h2><small>${liked.length} 集</small></div><div class="list">${liked.length ? liked.map((id) => Data.byId(id)).filter(Boolean).map((ep) => this.listItem(ep)).join('') : empty('还没点过赞', '双击屏幕，或者点右边的爱心')}</div></section>
        <section class="card"><div class="card-h"><h2>追更的星球</h2><small>${followed.length} 颗</small></div><div class="list">${followed.length ? followed.map((alb) => this.planetItem(alb)).join('') : empty('还没有追更的星球', '在刷刷页点星球头像上的加号，把它记在这里')}</div></section>
      </div>
      <div class="me-col">
        <section class="card">
          <div class="card-h"><h2>观看设置</h2></div>
          <div class="set-row"><div><div class="set-l">解说速度</div><div class="set-s" id="rateV">${Number(s.rate).toFixed(1)}×</div></div><input class="rng" type="range" min="0.7" max="1.4" step="0.1" value="${s.rate}" data-set="rate" aria-label="解说速度"></div>
          <div class="set-row"><div><div class="set-l">系统声音</div><div class="set-s">${Voice.use() ? '现在用的是真人声，这里是备用的' : '浏览器自带的声音，各家听起来不一样'}</div></div><select class="sel" data-set="voiceURI" aria-label="系统声音"><option value="">跟随浏览器默认</option>${voices}</select></div>
          <div class="set-row"><div><div class="set-l">真人声解说</div><div class="set-s">${Voice.use() ? '已开启 · ' + esc(Voice.label()) : '更像真人的声音，需要填一个语音合成的 Key'}</div></div><button class="mini-b${Voice.use() ? ' on' : ''}" data-voice>${Voice.use() ? '已开启' : '设置'}</button></div>
          ${sw('captions', s.captions, '字幕', '解说词跟着读音逐字高亮')}
          ${sw('bgm', s.bgm, '背景音乐', '讲解时的垫乐，歌曲版的伴奏')}
          ${sw('autoplay', s.autoplay, '自动连播', '一集播完自动滑到下一集')}
          ${sw('quiz', s.quiz !== false, '片尾考一题', '一集读完，用一道小题看看记住了没有；答错的会排进复习')}
          ${sw('dblLike', s.dblLike !== false, '双击点赞', '像刷短视频那样，快速点两下画面就是点赞。关掉以后，点一下立刻暂停或继续，不用先等一下看有没有第二下')}
          <div class="set-row"><div><div class="set-l">观看记录</div><div class="set-s">只保存在这台设备的浏览器里</div></div><button class="mini-b${this.resetArm ? ' warn' : ''}" data-reset>${this.resetArm ? '再点一次确认' : '清空'}</button></div>
        </section>
        <section class="card">
          <div class="card-h"><h2>数据与关于</h2></div>
          ${this.installEvt ? `<div class="set-row"><div><div class="set-l">装到桌面</div><div class="set-s">全屏打开，没网也能刷已经看过的星球</div></div><button class="mini-b" data-install>安装</button></div>`
            : this.canInstallIOS() ? `<div class="set-row"><div><div class="set-l">装到桌面</div><div class="set-s">${this.installHow ? '点 Safari 底部中间的「分享」按钮，往下找「添加到主屏幕」，再点右上角的「添加」。' : '全屏打开，没网也能刷已经看过的星球'}</div></div><button class="mini-b" data-install-how>${this.installHow ? '收起' : '怎么做'}</button></div>` : ''}
          <div class="set-row"><div><div class="set-l">备份</div><div class="set-s">把这台设备上的记录和作品存成一个文件（不含 Key）</div></div><button class="mini-b" data-backup>备份</button></div>
          <div class="set-row"><div><div class="set-l">恢复</div><div class="set-s">用备份文件恢复，会覆盖现在的记录和作品</div></div><button class="mini-b${this.restoreArm ? ' warn' : ''}" data-restore>${this.restoreArm ? '选择备份文件' : '恢复'}</button><input id="restoreFile" type="file" accept=".json,application/json" hidden></div>
          <div class="set-row"><div><div class="set-l">隐私说明</div><div class="set-s">哪些数据存在哪里，Key 会不会被上传</div></div><button class="mini-b" data-about>看看</button></div>
          <div class="set-row"><div><div class="set-l">本机空间</div><div class="set-s" id="roomUse">看看这台设备上存了什么、能清什么</div></div><button class="mini-b" data-room-open>看看</button></div>
          <div class="set-row"><div><div class="set-l">键盘快捷键</div><div class="set-s">接了键盘的时候：空格暂停、上下翻篇、按 ? 看全部</div></div><button class="mini-b" data-keyhelp>看看</button></div>
        </section>
      </div>`;
    if (!$('#meDog')._poke) { $('#meDog')._poke = true; $('#meDog').addEventListener('click', () => Space.poke()); } // 小狗现在在页面标题那儿（不跟着重画）：只接一次点击
    $('#restoreFile')
.addEventListener('change', async (e) => { // 选好备份文件：覆盖，然后重新打开
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { const n = await Backup.restore(f); toast(`恢复好了：${n} 个作品`); setTimeout(() => location.reload(), 900); }
      catch (err) { toast(err && err.message ? err.message : '这个文件恢复不了', 4000); }
    });
    { const el = document.getElementById('roomUse'); if (el && typeof Room !== 'undefined') Room.usage().then((u) => { if (el.isConnected) el.textContent = !u.videos && !u.songs && !u.prepDone && !u.prepLive && !u.junk ? '这台设备上现在没存什么' : '成片 ' + u.videos + ' 条、歌曲 ' + u.songs + ' 首、中间文件 ' + Room.mb(u.prepDone + u.prepLive) + (u.junk ? '；还有 ' + Room.mb(u.junk) + ' 早就用不着的' : ''); }).catch(() => {}); } // 「本机空间」那一行：算好了再写上去
    { const again = keepKey ? box.querySelector(keepKey) : (keepIdx >= 0 ? keepList[keepIdx] : null); if (again && !again.disabled) again.focus({ preventScroll: true }); } // 画完了：焦点接回去
    if (Space.ok && this.view === 'me') Space.flyTo($('#meDog'), .6);
  },
  async onMeClick(e) {
    const rs = e.target.closest('[data-resume]'); if (rs) { this.resume({ ep: Data.byId(rs.dataset.resume), s: Reco.data.stats[rs.dataset.resume] }); return; }
    const un = e.target.closest('[data-unnope]'); if (un) { Reco.undo(un.dataset.unnope); Player.syncAll(); toast('已恢复推荐'); this.renderMe(); return; }
    const b = e.target.closest('[data-id]'); if (b) { this.openEpisode(b.dataset.id); return; }
    const p = e.target.closest('[data-album]'); if (p) { this.showView('planets'); return; }
    const r = e.target.closest('[data-reset]');
    if (r) {
      const now = Date.now();
      if (now - this.resetArm < 3500) { this.resetArm = 0; this.resetAll(); }
      else {
        this.resetArm = now;
        r.classList.add('warn'); r.textContent = '再点一次确认';
        setTimeout(() => { this.resetArm = 0; if (r.isConnected) { r.classList.remove('warn'); r.textContent = '清空'; } }, 3500);
      }
      return;
    }
    if (e.target.closest('[data-review]')) { this.openReview(); return; }
    if (e.target.closest('[data-quiz-yday]')) { this.openReview(this.ydayList, '考考昨天看过的'); return; }
    if (e.target.closest('[data-about]')) { this.openAbout(); return; }
    if (e.target.closest('[data-keyhelp]')) { this.openHelp(); return; }
    if (e.target.closest('[data-room-open]')) { this.openRoom(); return; }
    if (e.target.closest('[data-voice]')) { this.openVoice(); return; }
    if (e.target.closest('[data-backup]')) {
      const b = e.target.closest('[data-backup]');
      b.disabled = true;
      try { const bk = await Backup.save(); toast(`备份好了：${Object.keys(bk.data).length} 项记录、${bk.works.length} 个作品`); } catch (err) { toast('备份没成功，再试一次', 4000); }
      b.disabled = false; return;
    }
    if (e.target.closest('[data-restore]')) {
      const now = Date.now();
      if (now - this.restoreArm < 5000) { this.restoreArm = 0; $('#restoreFile').click(); }
      else { this.restoreArm = now; this.renderMe(); toast('恢复会覆盖这台设备上现在的记录，再点一次选择备份文件', 4000); }
      return;
    }
    if (e.target.closest('[data-install-how]')) { this.installHow = !this.installHow; this.renderMe(); return; }
    if (e.target.closest('[data-install]') && this.installEvt) {
      const evt = this.installEvt; this.installEvt = null; // 这个机会只有一次：点了就不能再用，装没装成都要把「安装」收掉
      evt.prompt();
      if (evt.userChoice) evt.userChoice.then(() => { if (this.view === 'me') this.renderMe(); }).catch(() => { if (this.view === 'me') this.renderMe(); });
      return;
    }
    const sw = e.target.closest('.switch[data-set]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') !== 'true';
      Player.applySettings({ [sw.dataset.set]: on });
      sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on));
    }
  },

  /* ---------- 分享 ---------- */
  /** 这一集的链接：官方的集有分享页（贴到聊天里有卡片图）；自己的作品和歌曲版用 #/ep/<id>。给了 at：对方打开就从第 at 秒开始 */
  epLink(ep, song, at) {
    const t = Math.max(0, Math.round(at || 0));
    if (!song && typeof SHARE_PAGES !== 'undefined' && SHARE_PAGES.has(ep.id)) return new URL('ep/' + ep.id + '.html', document.baseURI).href + (t ? '#at=' + t : ''); // 分享页会把这个秒数接着交给 app
    return location.origin + location.pathname + '#/ep/' + encodeURIComponent(ep.id) + (song ? '/song' : '') + (t ? '/at/' + t : '');
  },
  /** 正在刷的这一集停在了哪一镜（还没开始、放到片尾、歌曲版：都不算） */
  liveScene(ep) {
    const i = Player.eps.findIndex((e) => e.id === ep.id), rt = Player.rt.get(i);
    if (i !== Player.idx || !rt || !rt.active || rt.song || rt.done) return null;
    return ep.scenes[rt.scene] ? { i: rt.scene, at: this.sceneAt(ep, rt.scene) } : null;
  },
  /** 第 i 镜从第几秒开始（和文稿里写的时间是同一个算法） */
  sceneAt(ep, i) {
    let acc = 0;
    for (let k = 0; k < i && k < ep.scenes.length; k++) acc += ep.scenes[k].n.length;
    return Math.round(acc / Data.totalChars(ep) * Data.estSeconds(ep));
  },
  /** 分享某一镜：解说词加上「从这一秒开始」的链接，一起复制好 */
  async shareScene(ep, sc) {
    if (!ep || !sc || !ep.scenes[sc.i]) return;
    const link = this.epLink(ep, false, sc.at), head = `「${ep.title_zh}」${sc.at ? fmtDur(sc.at) + ' 这一镜' : '开头这一镜'}`;
    const ok = await this.copyText(`${head}：\n${ep.scenes[sc.i].n}\n${link}`);
    toast(ok ? '这一镜复制好了：解说词加链接，对方点开就从这里播' : '复制失败', 4000);
  },
  async copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) { /* 再用老办法试一次 */ }
    try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  },
  /** 分享面板：链接打开就是这一集；自己做的作品可以把整个作品装进链接 */
  openShare(ep) {
    this.sheetMode = 'share';
    this.openSheetBase(ep);
    const alb = Data.album(ep.album), own = ep.source === 'creator' && Works.get(ep.id); // 自己做的作品：要把整个作品装进链接，别人才看得到
    const song = Player.songOn() && Player.ep() === ep, sc = own || song ? null : this.liveScene(ep); // 正停在某一镜上：可以把这一镜分享出去
    const link = this.epLink(ep, song);
    this.sheetScene = sc;
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">${esc(ep.title_zh)}</h2>
      <div class="sh-en">${esc(ep.evidence || '')}</div>
      ${own ? '' : `<div class="share-link"><span>${esc(link.replace(/^https?:\/\//, ''))}</span><button class="mini-b" data-x="sxlink">${icon('copy', 14)}复制</button></div>`}
      <div class="share-grid">
        ${own ? '' : `<button class="share-b" data-x="sxlink">${icon('link', 20)}<span>复制链接</span></button>
        <button class="share-b" data-x="sxtext">${icon('doc', 20)}<span>复制文案</span></button>`}
        ${navigator.share ? `<button class="share-b" data-x="sxnative">${icon('rocket', 20)}<span>发给朋友</span></button>` : ''}
        ${own ? `<button class="share-b wide" data-x="sxwork">${icon('up', 20)}<span>${own.shared ? '转发这个作品（保留原作者署名）' : '把整个作品装进链接（不含音频）'}</span></button>` : ''}
      </div>
      ${sc ? `<div class="share-more"><button class="share-b wide" data-x="sxscene">${icon('film', 20)}<span>分享这一镜${sc.at ? ' · 从 ' + fmtDur(sc.at) + ' 开始' : ' · 从开头'}</span></button></div>` : ''}
      <p class="share-s">${own ? '作品装在链接里：对方点开就能看，还会存进他的「我的星球」。' : '链接打开就是这一集，对方不用装任何东西。'}</p>`;
    this.sheetLink = link; this.sheetText = `「${ep.title_zh}」${Data.estSeconds(ep)} 秒讲明白 · 宇宙狗论文串烧`;
  },
  openSheetBase(ep) {
    const sh = $('#sheet');
    if (sh.hidden) this.rememberFocus();
    if (sh.hidden || Player.playing) this.resumeAfter = Player.playing; // 面板已经开着（从详情点了「分享」）：关掉之后要不要接着播，沿用当初打开时的判断；从边听边看的文稿、术语点进来，按现在是不是正在播算
    this.sheetEp = ep; Player.pause(); sh.hidden = false; $('.sheet-panel', sh).scrollTop = 0; this.labelSheet(); $('#sheetX').focus(); },
  async onShareClick(x, b) {
    const ep = this.sheetEp; if (!ep) return;
    if (x === 'sxlink') { this.closeSheet(); (await this.copyText(this.sheetLink)) ? toast('链接已复制，发给朋友吧') : toast('复制失败，长按上面的链接手动复制', 4000); }
    else if (x === 'sxtext') { this.closeSheet(); (await this.copyText(`${this.sheetText}
${this.sheetLink}`)) ? toast('文案和链接已复制') : toast('复制失败', 4000); }
    else if (x === 'sxscene') { const sc = this.sheetScene; this.closeSheet(); this.shareScene(ep, sc); }
    else if (x === 'sxnative') {
      if (!navigator.share) return;
      let url = this.sheetLink;
      const own = ep.source === 'creator' && Works.get(ep.id);
      if (own) { // 自己做的作品：把整个作品装进链接。只发 #/ep/<id> 的话，对方的设备上没有这一集，打开是空的
        b.disabled = true; b.classList.add('busy');
        const payload = await Shares.pack(own);
        b.disabled = false; b.classList.remove('busy');
        if (!payload) { toast('这个作品太大，系统的分享装不下。请用「把整个作品装进链接」，或者到创作舱里导出', 5000); return; }
        url = location.origin + location.pathname + '#/w/' + payload;
      }
      const data = { title: ep.title_zh, text: this.sheetText, url };
      if (typeof SHARE_PAGES !== 'undefined' && SHARE_PAGES.has(ep.id)) { // 带上卡片图：聊天里显示成一张图
        try { const r = await fetch(new URL('og/' + ep.id + '.jpg', document.baseURI)); if (r.ok) data.files = [new File([await r.blob()], ep.id + '.jpg', { type: 'image/jpeg' })]; } catch (e) { /* 没有图也照样分享 */ }
        if (data.files && !(navigator.canShare && navigator.canShare({ files: data.files }))) delete data.files;
      }
      this.closeSheet();
      navigator.share(data).catch(() => {});
    }
    else if (x === 'sxwork') {
      const w = Works.get(ep.id); if (!w) return;
      b.disabled = true; b.classList.add('busy');
      const payload = w ? await Shares.pack(w) : null;
      if (!payload) { b.disabled = false; b.classList.remove('busy'); toast('这个作品太大，链接装不下，请用创作舱里的「导出」', 5000); return; }
      const link = location.origin + location.pathname + '#/w/' + payload;
      this.closeSheet();
      (await this.copyText(link)) ? toast('作品链接已复制：对方打开，这一集就进了他的「我的星球」', 5000) : toast('复制失败', 4000);
    }
  },

  /* ---------- 真人声解说 ---------- */
  openVoice() {
    this.sheetMode = 'voice';
    this.openSheetBase(null);
    const c = Voice.cfg, p = VOICE_PRESETS[c.provider] || VOICE_PRESETS.custom, on = Voice.use();
    const opts = (list, cur) => list.map((x) => `<option value="${esc(x)}"${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('');
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('sound', 15)}</span><span>真人声解说</span><span class="sh-no">可选</span></div>
      <h2 class="sh-t">让解说不像机器</h2>
      <p class="sh-p">填一个语音合成的 Key，解说就换成更像真人的声音。声音按需生成，听过一遍就存在本机，再刷不用重新生成。</p>
      <div class="set-row"><div><div class="set-l">用真人声解说</div><div class="set-s">关掉就用系统自带的声音</div></div><button class="switch${c.on ? ' on' : ''}" data-v="on" role="switch" aria-checked="${!!c.on}" aria-label="用真人声解说"></button></div>
      <label class="st-f">服务商<select data-v="provider">${Object.keys(VOICE_PRESETS).map((k) => `<option value="${k}"${k === c.provider ? ' selected' : ''}>${esc(VOICE_PRESETS[k].label)}</option>`).join('')}</select><i>${esc(p.note)}</i></label>
      <label class="st-f">Key<input data-v="apiKey" type="password" value="${esc(c.apiKey)}" autocomplete="off" spellcheck="false" placeholder="粘贴你的 Key"><i>只保存在这台设备的浏览器里；备份文件里不包含它</i></label>
      ${keySiteLink(p)}
      ${c.provider === 'custom' ? `<label class="st-f">接口地址<input data-v="baseUrl" value="${esc(c.baseUrl)}" spellcheck="false" placeholder="https://…/v1"><i>以 /v1 结尾、兼容 /audio/speech 的地址</i></label>` : ''}
      <label class="st-f">模型<input data-v="model" value="${esc(c.model)}" list="vcModels" spellcheck="false" autocomplete="off"><datalist id="vcModels">${opts(p.models, c.model)}</datalist><i>一般不用改；也可以填服务商文档里的其它模型</i></label>
      <label class="st-f">声音<input data-v="voice" value="${esc(c.voice)}" list="vcVoices" spellcheck="false" autocomplete="off"><datalist id="vcVoices">${opts(p.voices, c.voice)}</datalist><i>换一个声音名试试，点「试听」听效果</i></label>
      <div class="set-row"><div><div class="set-l">语速</div><div class="set-s" id="vcSpeed">${Voice.speed().toFixed(2).replace(/0$/, '')}×</div></div><input class="rng" type="range" min="0.7" max="1.3" step="0.05" value="${Voice.speed()}" data-v="speed" aria-label="语速"></div>
      <div class="sh-acts">
        <button class="sh-btn pri" data-x="vtest">${icon('sound', 16)}试听</button>
        <button class="sh-btn" data-x="vclear">清空本机的声音缓存</button>
      </div>
      <p class="share-s">合成要按服务商的价格付费，一集解说大约三四百字。请求由浏览器直接发给你选的服务商，不经过本站。拿不到声音时会自动换回系统声音。</p>`;
  },
  onSheetInput(e) {
    if (this.sheetMode !== 'voice') return;
    const el = e.target.closest('[data-v]');
    if (!el || el.dataset.v === 'on') return;
    const k = el.dataset.v;
    if (k === 'speed') { Voice.save({ speed: Number(el.value) }); const lb = $('#vcSpeed'); if (lb) lb.textContent = Number(el.value).toFixed(2).replace(/0$/, '') + '×'; return; }
    if (k === 'provider') { Voice.useProvider(el.value); this.openVoice(); return; } // 换服务商：接口、模型、声音跟着换成它的默认值
    Voice.save({ [k]: el.value.trim() });
  },
  async onVoiceClick(e) {
    const sw = e.target.closest('.switch[data-v="on"]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') !== 'true';
      Voice.save({ on });
      if (on && !Voice.cfg.apiKey) toast('填好 Key 才能用真人声');
      sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on));
      return;
    }
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'vtest') {
      if (!Voice.cfg.apiKey || !Voice.cfg.baseUrl || !Voice.cfg.model || !Voice.cfg.voice) { toast('先把 Key 填上（接口地址、模型、声音也要有）', 4000); return; }
      b.disabled = true; b.classList.add('busy');
      try { toast(await Voice.test(), 4000); if (!Voice.cfg.on) { Voice.save({ on: true }); this.openVoice(); } }
      catch (err) { toast(err && err.message ? err.message : '连不上，再检查一下 Key 和接口地址', 6000); }
      b.disabled = false; b.classList.remove('busy');
    } else if (b.dataset.x === 'vclear') { await Voice.clear(); toast('本机的声音缓存清掉了'); }
  },

  /* ---------- 文稿：这一集的解说词，点哪一镜就从哪一镜开始播（边听边看，不暂停） ---------- */
  showSheet(mode) { // 开面板、不暂停：文稿和术语是边听边看的
    const sh = $('#sheet');
    if (sh.hidden) { this.rememberFocus(); this.resumeAfter = false; }
    this.sheetMode = mode; sh.hidden = false; $('.sheet-panel', sh).scrollTop = 0; this.labelSheet(); $('#sheetX').focus();
  },
  openScript(ep) {
    this.showSheet('script'); this.sheetEp = ep;
    const alb = Data.album(ep.album), total = Data.totalChars(ep), secs = Data.estSeconds(ep);
    let acc = 0;
    const rows = ep.scenes.map((s, i) => { const at = fmtDur(Math.round(acc / total * secs)); acc += s.n.length; return `<div class="sc-row" data-scene="${i}"><span class="sc-t">${at}</span><div class="sc-n">${s.t === 'takeaway' ? '<span class="sc-k">重点</span>' : s.t === 'hook' ? '<span class="sc-k">开场</span>' : ''}${Glossary.link(s.n)}<button class="sc-sx" data-sx="${i}" aria-label="分享这一镜（从 ${at} 开始）" title="分享这一镜">${icon('link', 14)}</button></div></div>`; }).join('');
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">解说文稿</h2>
      <div class="sh-en">${esc(ep.title_zh)}</div>
      <div class="sh-acts">
        <button class="sh-btn" data-x="detail">${icon('doc', 16)}论文详情</button>
        <button class="sh-btn" data-x="copy-script">${icon('copy', 15)}复制全文</button>
      </div>
      <p class="sh-p gl-note">点哪一镜，就从那一镜开始播；点一镜右边的小链接，把这一镜连同链接复制走。带虚线的词是术语，点一下看解释。${Player.songOn() && Player.ep() === ep ? '现在是歌曲版，点一镜会切回讲解版。' : ''}</p>
      <div class="script">${rows}</div>`;
    this.syncScript();
  },
  /** 文稿面板里把正在读的那一镜亮出来、带进视野 */
  syncScript() {
    if (this.sheetMode !== 'script' || !this.sheetEp || $('#sheet').hidden) return;
    const at = Player.eps.findIndex((e) => e.id === this.sheetEp.id), rt = Player.rt.get(at);
    const i = rt && at === Player.idx && !rt.song && !Player.atEnd ? rt.scene : -1;
    let live = null;
    $$('#sheetBody .sc-row').forEach((r) => { const on = Number(r.dataset.scene) === i; r.classList.toggle('on', on); if (on) live = r; });
    if (live) live.scrollIntoView({ block: 'nearest' });
  },
  /** 从第 i 镜开始播：正在刷的这集就地跳；别的集先打开再跳 */
  jumpTo(ep, i) {
    if (!ep || !ep.scenes[i]) return;
    const total = Data.totalChars(ep), f = ep.scenes.slice(0, i).reduce((s, x) => s + x.n.length, 0) / total;
    const seek = () => { if (Player.ep() && Player.ep().id === ep.id) Player.seekTo(Math.max(0, f)); };
    const at = Player.eps.findIndex((e) => e.id === ep.id);
    if (at === Player.idx) { if (Player.songOn()) { Player.stopSong(at, true, true); setTimeout(seek, 80); } else seek(); return; }
    this.closeSheet(); this.openEpisode(ep.id); setTimeout(seek, 520);
  },

  /* ---------- 术语（词条在 js/glossary.js） ---------- */
  openTerm(id, from) {
    const t = Glossary.byId.get(id); if (!t) return;
    if (from === 'term') this.termTrail = (this.termTrail || []).concat([this.termId]); // 术语里又点了术语：记下来，「返回」一个一个退
    else { this.termTrail = []; this.termFrom = from; this.termEp = this.sheetEp; }
    this.termId = id;
    this.showSheet('term');
    const eps = Glossary.eps(id, Data.list);
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><button class="mini-b" data-x="back">${icon('left', 14)}${from === 'term' ? '上一个术语' : '返回'}</button><span class="sh-no">${esc(Glossary.group(t.g))}</span></div>
      <h2 class="gl-t">${esc(t.t)}<small>${esc(t.en)}</small></h2>
      <p class="gl-s">${esc(t.s)}</p>
      <p class="sh-p">${esc(t.d)}</p>
      ${t.see.length ? `<div class="sh-sec">相关术语</div><div class="term-row">${t.see.map((s) => { const o = Glossary.byId.get(s); return o ? `<button class="term-chip" data-term="${s}">${esc(o.t)}</button>` : ''; }).join('')}</div>` : ''}
      <div class="sh-sec">讲到它的集</div>
      ${eps.length ? `<div class="gl-eps">${eps.slice(0, 8).map((ep) => `<button class="gl-ep" data-id="${ep.id}"><b>${esc(ep.title_zh)}</b><span>${esc((Data.album(ep.album) || {}).title || '')} · ${fmtDur(Data.estSeconds(ep))}</span>${icon('play', 14)}</button>`).join('')}</div>` : '<p class="sh-p">还没有单独讲到它的集。</p>'}`;
  },
  termBack() {
    const trail = this.termTrail || [];
    if (trail.length) { this.termId = trail.pop(); this.openTerm(this.termId, 'term'); this.termTrail = trail; return; }
    const m = this.termFrom;
    if (m === 'script' && this.termEp) this.openScript(this.termEp);
    else if (m === 'detail' && this.termEp) this.openSheet(this.termEp);
    else if (m === 'terms') this.openTerms();
    else this.closeSheet();
  },
  /** 术语表：九个分组，全在这儿 */
  openTerms() {
    this.showSheet('terms'); this.sheetEp = null;
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('doc', 15)}</span><span>术语表</span><span class="sh-no">${TERMS.length} 个词</span></div>
      <h2 class="sh-t">刷到的词，这里都有</h2>
      <p class="sh-p">都是用大白话写的。解说文稿里带虚线的词，点一下就跳到这里。</p>
      <div class="gl-tabs">${TERM_GROUPS.map((g) => `<button class="gl-tab" data-g="${g[0]}">${g[1]}</button>`).join('')}</div>
      ${TERM_GROUPS.map((g) => `<div class="sh-sec gl-sec" id="gl-${g[0]}">${g[1]}</div><div class="gl-list">${TERMS.filter((t) => t.g === g[0]).map((t) => `<button class="gl-it" data-term="${t.id}"><b>${esc(t.t)}</b><span>${esc(t.s)}</span></button>`).join('')}</div>`).join('')}`;
  },

  /* ---------- 关于与隐私 ---------- */
  openAbout() {
    this.sheetMode = 'about';
    this.openSheetBase(null);
    $('#sheetBody').innerHTML = `
      <div class="sh-ep"><span class="orb orb-sm about-dog">${icon('paw', 15)}</span><span>宇宙狗 · 论文串烧</span><span class="sh-no">${VERSION}</span></div>
      <h2 class="sh-t">刷论文，像刷短视频一样</h2>
      <div class="sh-sec">这是什么</div>
      <p class="sh-p">一个方向一颗星球，一篇论文一集。每集用一分钟左右讲明白一篇 AI 论文，再把它唱成一首歌。</p>
      <div class="sh-sec">内容</div>
      <p class="sh-p">每一集都按论文原文撰写，画面和解说里的数字以论文为准，详情里可以读原文。「今日新鲜论文」来自 arXiv 上的公开预印本，之后还要经过同行评审，结论可能会变。</p>
      <div class="sh-sec">隐私</div>
      <p class="sh-p">不用注册登录。点赞、稍后看、追更、看过的记录、设置，还有你在创作舱做的作品，都只存在这台设备的浏览器里。没有账号，也没有可以上传它们的服务器；「为你推荐」的排序也是在这台设备上算的。哪一份存坏了、读不出来了，页面会换成空的照常用，那份读不出来的会留在本机备查（最多 5 份，做备份时一并带走）。</p>
      <p class="sh-p">你在创作舱填的 Key 只保存在本机，只会在你点「生成」的时候用上：讲解、歌曲、画面都是直接发给你选的服务商，成片在你的浏览器里拼出来，都不经过本站。清空浏览器数据会一并清掉，备份文件里也不包含它。</p>
      <p class="sh-p">解说用的是设备自带的语音。分享出去什么由你决定：「把整个作品装进链接」只带文字，不带 Key 和音频。</p>
      <div class="sh-sec">署名</div>
      <p class="sh-p">官方剧集由宇宙狗撰写。创作者做的作品归作者本人，分享时带着作者的署名。</p>`;
  },

  /* ---------- 论文详情 ---------- */
  openSheet(ep) {
    this.sheetMode = 'detail';
    this.dropCard();
    const alb = Data.album(ep.album), saved = this.isSaved(ep.id), isCur = !!(Player.ep() && Player.ep().id === ep.id), nope = !!Reco.data.nope[ep.id];
    const terms = Glossary.in([ep.title_zh, ep.title_en].concat(ep.tags || []).concat(ep.scenes.map((s) => s.n)).join(' ')).slice(0, 8); // 这一集用到的术语：点一下看解释
    const nx = this.nextOf(ep), nOrder = nx ? Data.episodesOf(ep.album).findIndex((e) => e.id === nx.id) - Data.episodesOf(ep.album).findIndex((e) => e.id === ep.id) : 0, whyN = (Reco.data.why || {})[ep.id];
    const sh = $('#sheet');
    if (sh.hidden) this.rememberFocus();
    if (sh.hidden || Player.playing) this.resumeAfter = Player.playing; // 开面板之前是不是正在播：从边听边看的文稿、术语点进来按现在的状态算，详情 → 分享 → 详情沿用最初那次的判断
    this.sheetEp = ep;
    Player.pause();
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">${esc(ep.title_zh)}</h2>
      <div class="sh-en">${esc(ep.title_en)}</div>
      <div class="sh-meta">${ep.score == null ? '' : `<span class="sh-tag lime">推荐 ${Number(ep.score).toFixed(1)}</span>`}${ep.venue ? `<span class="sh-tag">${esc(ep.venue)}</span>` : ''}${(ep.tags || []).map((t) => `<button class="sh-tag sh-tag-b" data-tag="${esc(t)}" title="看看贴着这个标签的其它论文">#${esc(t)}</button>`).join('')}</div>
      ${terms.length ? `<div class="sh-sec">本集术语</div><div class="term-row">${terms.map((t) => `<button class="term-chip" data-term="${t.id}">${esc(t.t)}</button>`).join('')}</div>` : ''}
      <div class="sh-acts">
        <a class="sh-btn pri" href="${esc(paperUrl(ep))}" target="_blank" rel="noopener">${icon('external', 16)}读原文</a>${ep.arxiv ? `<a class="sh-btn" href="${esc(arxivPdfUrl(ep.arxiv))}" target="_blank" rel="noopener">PDF</a>` : ''}
        <button class="sh-btn${saved ? ' on' : ''}" data-x="save">${icon('bone', 16)}${saved ? '已存 · 取消' : '稍后看'}</button>
        ${ep.lyrics ? `<button class="sh-btn" data-x="song">${icon('song', 16)}歌曲版</button>` : ''}
        <button class="sh-btn" data-x="script">${icon('doc', 16)}看文稿</button>
        ${isCur ? '' : `<button class="sh-btn" data-x="play">${icon('play', 14)}去刷这集</button>`}
        ${ep.source === 'creator' ? `<button class="sh-btn" data-x="edit">${icon('spark', 14)}去创作舱</button>` : `<button class="sh-btn${nope ? ' on' : ''}" data-x="nope">${icon(nope ? 'check' : 'close', 14)}${nope ? `${Reco.WHY[whyN] ? Reco.WHY[whyN][0] : '不感兴趣'} · 撤销` : '不感兴趣'}</button>`}
        <button class="sh-btn" data-x="share">${icon('rocket', 15)}分享</button>
      </div>
      <div class="sh-why">${icon('spark', 13)}<span>${esc(Reco.why(ep))}</span></div>
      ${nx ? `<button class="sh-next" data-x="go" data-id="${nx.id}"><span>${nOrder > 0 ? '这颗星球的下一集' : '这颗星球的上一集'}</span><b>${esc(nx.title_zh)}</b>${icon('right', 15)}</button>` : ''}
      <div class="sh-sec">一句话</div>
      <p class="sh-p">${esc(ep.evidence)}</p>
      <div class="sh-sec">四格看懂</div>
      <div class="quad">
        <div class="qcard mot"><div class="qk">要解决什么</div><div class="qt">${esc(ep.motivation)}</div></div>
        <div class="qcard mth"><div class="qk">怎么做的</div><div class="qt">${esc(ep.method)}</div></div>
        <div class="qcard res"><div class="qk">效果怎样</div><div class="qt">${esc(ep.result)}</div></div>
        <div class="qcard con"><div class="qk">意味着什么</div><div class="qt">${esc(ep.conclusion)}</div></div>
      </div>
      <div class="sh-sec">带走</div>
      <div class="sh-acts">
        <button class="sh-btn" data-x="card">${icon('card', 16)}带走卡片</button>
        <button class="sh-btn" data-x="cite">${icon('quote', 15)}复制引用</button>
        <button class="sh-btn" data-x="cite-md">${icon('doc', 15)}复制笔记</button>
      </div>
      <details class="sh-det"><summary>引用和笔记长什么样</summary><p class="sh-p gl-note">引用是 BibTeX 格式，写论文的时候贴进参考文献里；笔记是 Markdown，贴进备忘录、Obsidian、Notion 都认。</p><pre class="cite-pre">${esc(Cite.bib(ep))}</pre><pre class="cite-pre">${esc(Cite.md(ep))}</pre></details>
      <div class="sh-sec">论文信息</div>
      <dl class="sh-kv">${ep.authors ? `<dt>作者</dt><dd>${esc(ep.authors)}</dd>` : ''}${ep.org ? `<dt>机构</dt><dd>${esc(ep.org)}</dd>` : ''}${ep.venue ? `<dt>发表</dt><dd>${esc(ep.venue)}</dd>` : ''}${ep.arxiv ? `<dt>arXiv</dt><dd><a href="${esc(arxivAbsUrl(ep.arxiv))}" target="_blank" rel="noopener">${esc(ep.arxiv)}</a></dd>` : ''}</dl>
      <details class="sh-det"><summary>解说词</summary><p class="sh-p gl-note">带虚线的词是术语，点一下看解释；想一镜一镜跟着看，点上面的「看文稿」。</p>${ep.scenes.map((s) => `<p class="sh-p">${Glossary.link(s.n)}</p>`).join('')}</details>`;
    this.labelSheet();
    sh.hidden = false;
    $('.sheet-panel', sh).scrollTop = 0;
    $('#sheetX').focus();
  },
  /** 带走卡：把这一集的一句话和四格画成一张竖图，先给人看一眼，再存、再发 */
  async openCard(ep) {
    this.sheetMode = 'card';
    this.openSheetBase(ep);
    this.dropCard();
    const seq = this.cardSeq = (this.cardSeq || 0) + 1, alb = Data.album(ep.album);
    const canSend = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] }));
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">带走这一集</h2>
      <div class="card-prev"><div class="card-wait">${icon('spark', 18)}<span>正在画卡片…</span></div></div>
      <div class="sh-acts">
        <button class="sh-btn pri" data-x="card-save" disabled>${icon('download', 16)}存成图片</button>
        ${canSend ? `<button class="sh-btn" data-x="card-send" disabled>${icon('rocket', 15)}发给朋友</button>` : ''}
        <button class="sh-btn" data-x="detail">${icon('left', 14)}返回</button>
      </div>
      <p class="sh-p gl-note">卡片上是这一集的一句话和四格看懂，右下角带着链接。存下来发朋友圈、发群里都行。</p>`;
    try {
      const blob = await TakeCard.make(ep);
      if (this.cardSeq !== seq || this.sheetMode !== 'card' || $('#sheet').hidden) return; // 画图这几百毫秒里，人已经翻到别处了
      this.cardBlob = blob;
      this.cardUrl = URL.createObjectURL(blob);
      $('.card-prev', $('#sheetBody')).innerHTML = `<img src="${this.cardUrl}" alt="「${esc(ep.title_zh)}」的带走卡：一句话和四格看懂">`;
      document.querySelectorAll('#sheetBody [data-x^="card-"]').forEach((b) => { b.disabled = false; });
    } catch (e) {
      if (this.cardSeq === seq) $('.card-prev', $('#sheetBody')).innerHTML = '<p class="sh-p">这张卡片没能画出来，换个浏览器试试。</p>';
    }
  },
  /** 带走卡直接发给朋友（手机上能这么发）；这里发不了就改成存成图片 */
  async sendFile(ep) {
    if (!this.cardBlob) return;
    try {
      const r = await TakeCard.share(this.cardBlob, ep);
      if (r === 'sent') this.closeSheet();
      else if (r === 'saved') toast('这里发不出去，已经改成存成图片了', 4000);
    } catch (e) { toast('没发出去，再试一次', 3000); }
  },
  dropCard() { if (this.cardUrl) URL.revokeObjectURL(this.cardUrl); this.cardUrl = null; this.cardBlob = null; },
  closeSheet() {
    const sh = $('#sheet');
    if (sh.hidden) return;
    sh.hidden = true;
    this.syncInert(); // 先把面板后面的界面「放开」，再送焦点——隔着的时候送不过去，焦点会掉到页面最外面
    this.dropCard();
    let back = this.lastFocus;
    if (back && !back.isConnected && this.lastFocusKey && this.lastFocusKey.sel) { // 面板开着的时候那一页自己重画过（比如「我的」里的声音列表晚到了）：原来的按钮换成了新的，按门牌再找一遍
      const root = this.lastFocusKey.root ? document.getElementById(this.lastFocusKey.root) : null, again = (root || document).querySelector(this.lastFocusKey.sel);
      if (again) back = again;
    }
    if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (this.resumeAfter) { this.resumeAfter = false; setTimeout(() => Player.resume(), 80); }
  },
  onSheetClick(e) {
    const rm = e.target.closest('[data-room]'); if (rm) { this.roomAct(rm.dataset.room); return; } // 「本机空间」里的两个清掉
    if (this.sheetMode === 'voice') { this.onVoiceClick(e); return; }
    if (this.sheetMode === 'review') { this.onReviewClick(e); return; }
    if (this.sheetMode === 'nope') { const w = e.target.closest('[data-why]'); if (w) { this.nopeWhy(w.dataset.why); return; } if (e.target.closest('[data-x="back"]')) this.openSheet(this.sheetEp); return; }
    const tg = e.target.closest('[data-tag]'); if (tg) { this.openTag(tg.dataset.tag, this.sheetEp); return; } // 详情里的标签
    const idb = e.target.closest('[data-id]'); if (idb) { this.closeSheet(); this.openEpisode(idb.dataset.id); return; } // 列表里的某一集（讲到它的集、同一标签的论文、下一集）
    const term = e.target.closest('[data-term]');
    if (term) { this.openTerm(term.dataset.term, this.sheetMode); return; }
    const g = e.target.closest('[data-g]'); // 术语表顶上的分组：跳到那一组
    if (g) { const el = document.getElementById('gl-' + g.dataset.g); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const sx = e.target.closest('[data-sx]'); // 文稿里每一镜的「分享」
    if (sx) { const i = Number(sx.dataset.sx); this.shareScene(this.sheetEp, { i, at: this.sceneAt(this.sheetEp, i) }); return; }
    const row = e.target.closest('[data-scene]');
    if (row) { this.jumpTo(this.sheetEp, Number(row.dataset.scene)); return; }
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.id) { this.closeSheet(); this.openEpisode(b.dataset.id); return; } // 术语里「讲到它的集」
    if (b.dataset.x === 'back') { this.termBack(); return; }
    if (!this.sheetEp) return;
    const ep = this.sheetEp, x = b.dataset.x;
    if (this.sheetMode === 'share') { this.onShareClick(x, b); return; }
    if (x === 'script') { this.openScript(ep); return; }
    if (x === 'detail') { this.openSheet(ep); return; }
    if (x === 'card') { this.openCard(ep); return; }
    if (x === 'cite') { this.copyText(Cite.bib(ep)).then((ok) => toast(ok ? '引用已复制（BibTeX）：写论文时贴进参考文献就行' : '复制失败', 3500)); return; }
    if (x === 'cite-md') { this.copyText(Cite.md(ep, this.epLink(ep))).then((ok) => toast(ok ? '笔记已复制（Markdown）' : '复制失败', 3000)); return; }
    if (x === 'card-save') { if (this.cardBlob) { TakeCard.save(this.cardBlob, ep); toast('卡片存好了，在「下载」里'); } return; }
    if (x === 'card-send') { this.sendFile(ep); return; }
    if (x === 'copy-script') { this.copyText(`${ep.title_zh}\n\n${ep.scenes.map((s) => s.n).join('\n')}`).then((ok) => toast(ok ? '解说词已复制' : '复制失败', 3000)); return; }
    if (x === 'save') {
      const on = !this.isSaved(ep.id);
      this.setSave(ep.id, on);
      b.classList.toggle('on', on);
      b.innerHTML = `${icon('bone', 16)}${on ? '已存 · 取消' : '稍后看'}`;
      toast(on ? '已存起来，稍后慢慢看' : '已从稍后看移除');
    } else if (x === 'song') { // 歌曲版：按刷刷页时间线里的位置放（这里和推荐列表的顺序不一样，不能拿推荐列表的下标）
      this.closeSheet();
      const at = Player.eps.findIndex((e) => e.id === ep.id);
      if (at >= 0) Player.playSongAt(at);
      else { this.openEpisode(ep.id); if (Player.ep() && Player.ep().id === ep.id) Player.startSong(Player.idx); }
    }
    else if (x === 'play') { this.closeSheet(); this.openEpisode(ep.id); }
    else if (x === 'edit') { this.closeSheet(); this.showView('studio', false, () => Studio.edit(ep.id)); }
    else if (x === 'share') { this.openShare(ep); }
    else if (x.slice(0, 2) === 'sx') { this.onShareClick(x, b); }
    else if (x === 'nope') {
      if (Reco.data.nope[ep.id]) { Reco.undo(ep.id); Player.syncAll(); toast('已恢复推荐'); this.openSheet(ep); return; }
      this.openNope(ep); // 先问一句为什么
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  try { App.init(); } catch (e) { // 最可能是本机存的数据坏了（比如旧版本留下的）：别留一个点不动的页面
    console.error(e);
    const s = document.querySelector('#start');
    if (!s) return;
    document.body.classList.add('pre-start');
    const n = document.createElement('div');
    n.className = 'start-error';
    n.innerHTML = `<p>页面没能加载出来。多半是刚更新了版本，或者这台设备上存的旧数据和新版本对不上。<br>先点「重新打开」试一下；还是不行，再清掉本机数据重新来——<b>作品、成片和填过的 Key 都会没掉</b>，清之前会先把作品列表存成一个文件留底。</p>
      <div class="start-error-btns"><button class="cta" type="button" data-again>重新打开</button><button class="ghost-b" type="button" data-wipe>清掉本机数据，重新来</button></div>`;
    n.querySelector('[data-again]').addEventListener('click', () => location.reload());
    const wipe = n.querySelector('[data-wipe]');
    let armed = false;
    wipe.addEventListener('click', () => { // 清数据是最后一步：要点两次，第二次之前说清楚会丢什么
      if (!armed) { armed = true; wipe.textContent = '再点一次确认：作品、成片、Key 都会清掉'; wipe.classList.add('warn'); return; }
      try { // 能读出来的作品列表先存成文件留底（之后可以在创作舱里一份份导入）
        const raw = localStorage.getItem('cosmodog:works');
        if (raw && raw.length > 4) {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
          a.download = '宇宙狗-作品留底.json';
          document.body.appendChild(a); a.click();
        }
      } catch (err) { /* 留不了底也得让人能重新打开 */ }
      setTimeout(() => {
        Object.keys(localStorage).filter((k) => k.indexOf('cosmodog:') === 0).forEach((k) => localStorage.removeItem(k));
        try { indexedDB.deleteDatabase('cosmodog'); } catch (err) { /* ignore */ }
        location.reload();
      }, 600);
    });
    s.appendChild(n);
  }
});
