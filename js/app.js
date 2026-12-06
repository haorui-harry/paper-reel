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

const App = {
  view: 'feed', query: '', songTab: 'all', lastFocus: null, resumeAfter: false, resetArm: 0, sheetEp: null, routeReady: false, dockOrder: null, openAlbums: null,
  likes: {}, saved: [], follows: {}, watched: {}, streak: { days: 0, last: '' }, installEvt: null, restoreArm: 0,

  init() {
    if (typeof Render !== 'undefined' && Render.on()) return Render.init(); // 网址带 ?render=1：只出画面，不开屏（给视频 agent 用的）
    hydrateIcons();
    this.load();
    Player.init();
    Player.on('episode', ({ ep }) => this.onEpisode(ep));
    Player.on('song', () => this.syncDJ());
    Player.on('scene', ({ ep, index, scene }) => { // 开了真人声：提前把后面两镜的声音准备好
      if (typeof Voice === 'undefined' || !Voice.use()) return;
      Voice.prefetch([(ep.scenes[scene + 1] || {}).n, (ep.scenes[scene + 2] || {}).n, scene >= ep.scenes.length - 2 ? (((Player.eps[index + 1] || {}).scenes || [{}])[0] || {}).n : '']);
    });
    Player.on('state', () => this.syncDJ());
    Reco.load();
    ALBUMS.mine = MINE_ALBUM;
    Works.init(); // 自己做的集排在官方剧集后面
    Player.setEpisodes(this.firstFeed());
    this.renderDock();
    Space.init().then((ok) => { if (ok) { Space.flyTo(this.view === 'feed' ? $('#dogAnchorBig') : this.dogAnchor(this.view), .01); Space.setFocus(this.view !== 'feed'); } this.syncDJ(); });
    this.wire();
    Studio.init();
    this.syncTools();
    this.applyRoute(location.hash, true); // 地址栏可能带着单集 / 星球 / 分享来的作品
    this.routeReady = true;
    this.syncHash();
    this.initSW();
    Packs.load().then((list) => { if (list.length) this.packArrived(list); }).catch(() => {}); // 每日更新包取回来再合进「今日新鲜论文」
    if (Works.ready) Works.ready.then(() => { if (!Player.started && this.retryRoute() && this.view !== 'feed') this.showView('feed', true); }).catch(() => {}); // 自己的作品从本机读出来了：地址栏要是指着其中一集，现在打开它
    this.offline = !navigator.onLine;
    if (this.offline) this.syncOffline();
    this.syncInert(); // 开屏页盖着的时候，底下的界面先隔开（键盘走不进去）
  },
  /** 打开页面时地址栏指着的一集，那会儿还没到（更新包、本机的作品晚一步才读出来）：现在到了就打开 */
  retryRoute() {
    const p = this.pendingEp;
    if (!p || !Data.byId(p.id)) return false;
    this.pendingEp = null;
    return this.applyRoute('#/ep/' + encodeURIComponent(p.id) + (p.song ? '/song' : ''), true);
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
    this.likes = store.get('likes', {}) || {};
    this.saved = store.get('saved', []) || [];
    this.follows = store.get('follows', {}) || {};
    this.watched = store.get('watched', {}) || {};
    this.streak = Object.assign({ days: 0, last: '' }, store.get('streak', {}) || {});
  },

  /* ---------- 事件绑定 ---------- */
  wire() {
    $$('[data-view]').forEach((b) => b.addEventListener('click', () => this.showView(b.dataset.view)));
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
      const b = e.target.closest('[data-id]'); if (b) { this.openEpisode(b.dataset.id); return; }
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
    q.addEventListener('keydown', (e) => { if (e.key === 'Escape') { q.value = ''; this.query = ''; this.renderPlanets(); } });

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
    $('#sheetBody').addEventListener('click', (e) => this.onSheetClick(e));
    $('#sheetBody').addEventListener('input', (e) => this.onSheetInput(e));
    $('#sheetBody').addEventListener('change', (e) => this.onSheetInput(e));

    let rz = null;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (this.view === 'feed') this.renderDock(); }, 150); }); // 窗口变矮了：左栏可能要少放几颗星球
    window.addEventListener('hashchange', () => {
      const r = this.parseRoute(location.hash);
      if (r.view) { if (r.view !== this.view) this.showView(r.view, true); return; }
      if (r.ep && Player.ep() && r.ep === Player.ep().id && !r.song) { if (this.view !== 'feed') this.showView('feed', true); return; } // 回到刷刷页时地址栏指回当前这一集，不用重新排队；人还在别的页面的话带回刷刷页（返回键要能一路退回去）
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

  /* ---------- 视图 ---------- */
  showView(v, skipHash) {
    if (v !== 'feed') { this.resumeAfter = false; Player.pause(); this.closeSheet(); this.leaveStart(); StageFS.exit(); } // 离开刷刷页：面板关了也不要再接着播
    if (v !== 'studio') Studio.stopPreview();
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
    if (v === 'studio') Studio.renderAll();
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
    if (st) st.inert = !pre;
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

  onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest('input, select, textarea')) return;
    if (!$('#sheet').hidden) { if (e.key === 'Escape') this.closeSheet(); return; }
    if (document.body.classList.contains('pre-start')) return; // 开屏页还盖着：快捷键先不生效（否则在看不见的刷刷页上乱动）
    const k = e.key.toLowerCase();
    if (this.view !== 'feed') return;
    if (e.key === 'Escape' && StageFS.on && !document.fullscreenElement) { StageFS.exit(); return; } // 页面内全屏：Esc 退出
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); Player.next(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); Player.prev(); }
    else if ((k === ' ' || k === 'k') && !(t && t.closest('button'))) { e.preventDefault(); Player.toggle(); }
    else if (k === 'l') Player.like();
    else if (k === 's') Player.save();
    else if (k === 'm') this.setMute(!Player.settings.mute);
    else if (k === 'f') StageFS.toggle(); // 视频全屏（不是让整个网页全屏）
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
    const t = todayKey(), last = this.streak.last;
    if (last !== t) {
      this.streak = { days: last && dayDiff(last, t) === 1 ? this.streak.days + 1 : 1, last: t };
      store.set('streak', this.streak);
    }
    this.renderDock();
  },
  resetAll() {
    ['likes', 'saved', 'follows', 'watched', 'streak', 'reco'].forEach((k) => { try { localStorage.removeItem('cosmodog:' + k); } catch (e) { /* ignore */ } });
    this.load(); Reco.reset();
    Player.syncAll();
    this.renderMe(); this.renderDock();
    toast('已清空观看记录');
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
      return `<button class="dock-it${cur && cur.album === alb.id ? (Reco.focus ? ' on' : ' semi') : ''}" data-album="${alb.id}" title="${esc(alb.title)}">${orb(alb)}<span class="dock-t">${esc(alb.title)}</span><span class="dock-n">${!eps.length ? '去创作' : seen + '/' + eps.length}</span><span class="dock-bar"><i style="width:${(seen / eps.length) * 100}%"></i></span></button>`;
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
  /** 地址栏里的 #/…：页面（planets / songs / studio / me）、单集、星球、分享来的作品 */
  parseRoute(hash) {
    const parts = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (!parts.length) return {};
    if (VIEWS.slice(1).includes(parts[0])) return { view: parts[0] };
    if (parts[0] === 'ep' && parts[1]) return { ep: parts[1], song: parts[2] === 'song' };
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
        if (first) this.pendingEp = { id: r.ep, song: !!r.song }; // 刚打开页面：这一集可能在每日更新包里、或者自己的作品还没从本机读出来——先记着，到了再打开
        else toast('这一集不存在，可能已经下架');
        return false;
      }
      this.startFeed({ seed: ep, song: !!r.song });
      return true;
    }
    return false;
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
    return `<button class="pl-ep${withOrb ? ' w-orb' : ''}${ep.id === curId ? ' on' : ''}" data-id="${ep.id}">${withOrb ? orb(alb, 'orb-sm') : ''}<span class="no">${epNo(ep, j)}</span><span class="t">${esc(ep.title_zh)}</span><span class="st">${done ? '<i class="seen"></i>已刷' : fmtDur(Data.estSeconds(ep))}</span></button>`;
  },
  renderPlanets() {
    const grid = $('#planetGrid'), res = $('#searchRes'), q = this.query.toLowerCase();
    const curId = Player.ep() && Player.ep().id;
    if (q) {
      grid.hidden = true; res.hidden = false;
      const hits = Data.list.filter((ep) => { const alb = Data.album(ep.album); return [ep.title_zh, ep.title_en, ep.org, alb.title, alb.sub, ...(ep.tags || [])].join(' ').toLowerCase().includes(q); });
      res.innerHTML = `<div class="sr-h">${hits.length ? `找到 ${hits.length} 集` : '没有结果'}</div>` + (hits.length
        ? hits.map((ep) => this.epRow(ep, true)).join('')
        : `<div class="search-empty">换个词试试：论文标题、标签，或者 attention 这样的关键词</div>`);
      return;
    }
    grid.hidden = false; res.hidden = true;
    grid.innerHTML = Object.values(ALBUMS).map((alb) => {
      const eps = Data.episodesOf(alb.id), seen = eps.filter((e) => this.watched[e.id]).length;
      const next = eps.find((e) => !this.watched[e.id]) || eps[0], on = this.isFollowed(alb.id), mine = alb.id === 'mine', open = !!this.openAlbums && this.openAlbums.has(alb.id);
      return `<article class="pl-card" style="--c1:${alb.color};--c2:${alb.color2}">
        <div class="pl-top">${orb(alb, 'pl-orb')}<div class="pl-h"><div class="pl-t">${esc(alb.title)}</div><div class="pl-s">${esc(alb.sub)}</div><div class="pl-k"><span class="bar"><i style="width:${(seen / (eps.length || 1)) * 100}%"></i></span><span>${eps.length ? seen + '/' + eps.length + ' 集' : '还没有作品'}</span>${mine ? '' : `<button class="pl-go${on ? ' on' : ''}" data-album="${alb.id}" aria-pressed="${on}" aria-label="追更：${esc(alb.title)}">${icon(on ? 'check' : 'plus', 13)}<span>${on ? '已追更' : '追更'}</span></button>`}</div></div></div>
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
    const liked = Object.keys(this.likes), saved = this.saved.map((id) => Data.byId(id)).filter(Boolean);
    const followed = Object.keys(this.follows).map((id) => ALBUMS[id]).filter(Boolean);
    const n = Object.keys(this.watched).length, total = Data.list.length;
    let rank = RANKS[0], next = null;
    RANKS.forEach((r, i) => { if (n >= r[0]) { rank = r; next = RANKS[i + 1] || null; } });
    const zh = Narrator.supported ? Narrator.zhVoices() : [];
    const voices = zh.map((v) => `<option value="${esc(v.voiceURI)}"${Narrator.voice && Narrator.voice.voiceURI === v.voiceURI ? ' selected' : ''}>${esc(v.name.replace(/^(Microsoft|Google)\s+/i, ''))} · ${esc(v.lang)}</option>`).join('');
    const sw = (key, on, label, sub) => `<div class="set-row"><div><div class="set-l">${label}</div><div class="set-s">${sub}</div></div><button class="switch${on ? ' on' : ''}" data-set="${key}" role="switch" aria-checked="${on}" aria-label="${label}"></button></div>`;
    const empty = (t, sub) => `<div class="empty"><div class="logo">${LOGO}</div>${t}<br><span class="empty-s">${sub}</span></div>`;
    box.innerHTML = `
      <div class="me-col">
        <section class="card">
          <div class="profile">
            <span class="logo">${LOGO}</span> /* 小狗挪到了页面标题那儿：放在毛玻璃卡片里会被磨砂磨糊 */            <div><div class="name">${rank[1]}</div><div class="title">已刷 ${n} / ${total} 集${next ? ` · 再刷 ${next[0] - n} 集晋升「${next[1]}」` : ''}</div><div class="rank">${rank[2]}</div></div>
          </div>
          <div class="stats">
            <div class="stat"><b>${n}<small>集</small></b><span>刷过的论文</span></div>
            <div class="stat"><b>${this.streak.days}<small>天</small></b><span>连续在刷</span></div>
            <div class="stat"><b>${liked.length}</b><span>点赞</span></div>
            <div class="stat"><b>${saved.length}</b><span>稍后看</span></div>
          </div>
        </section>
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
          <div class="set-row"><div><div class="set-l">观看记录</div><div class="set-s">只保存在这台设备的浏览器里</div></div><button class="mini-b${this.resetArm ? ' warn' : ''}" data-reset>${this.resetArm ? '再点一次确认' : '清空'}</button></div>
        </section>
        <section class="card">
          <div class="card-h"><h2>数据与关于</h2></div>
          ${this.installEvt ? `<div class="set-row"><div><div class="set-l">装到桌面</div><div class="set-s">全屏打开，没网也能刷已经看过的星球</div></div><button class="mini-b" data-install>安装</button></div>`
            : this.canInstallIOS() ? `<div class="set-row"><div><div class="set-l">装到桌面</div><div class="set-s">${this.installHow ? '点 Safari 底部中间的「分享」按钮，往下找「添加到主屏幕」，再点右上角的「添加」。' : '全屏打开，没网也能刷已经看过的星球'}</div></div><button class="mini-b" data-install-how>${this.installHow ? '收起' : '怎么做'}</button></div>` : ''}
          <div class="set-row"><div><div class="set-l">备份</div><div class="set-s">把这台设备上的记录和作品存成一个文件（不含 Key）</div></div><button class="mini-b" data-backup>备份</button></div>
          <div class="set-row"><div><div class="set-l">恢复</div><div class="set-s">用备份文件恢复，会覆盖现在的记录和作品</div></div><button class="mini-b${this.restoreArm ? ' warn' : ''}" data-restore>${this.restoreArm ? '选择备份文件' : '恢复'}</button><input id="restoreFile" type="file" accept=".json,application/json" hidden></div>
          <div class="set-row"><div><div class="set-l">隐私说明</div><div class="set-s">哪些数据存在哪里，Key 会不会被上传</div></div><button class="mini-b" data-about>看看</button></div>
        </section>
      </div>`;
    if (!$('#meDog')._poke) { $('#meDog')._poke = true; $('#meDog').addEventListener('click', () => Space.poke()); } // 小狗现在在页面标题那儿（不跟着重画）：只接一次点击
    $('#restoreFile')
.addEventListener('change', async (e) => { // 选好备份文件：覆盖，然后重新打开
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { const n = await Backup.restore(f); toast(`恢复好了：${n} 个作品`); setTimeout(() => location.reload(), 900); }
      catch (err) { toast(err && err.message ? err.message : '这个文件恢复不了', 4000); }
    });
    if (Space.ok && this.view === 'me') Space.flyTo($('#meDog'), .6);
  },
  async onMeClick(e) {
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
    if (e.target.closest('[data-about]')) { this.openAbout(); return; }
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
  /** 这一集的链接：官方的集有分享页（贴到聊天里有卡片图）；自己的作品和歌曲版用 #/ep/<id> */
  epLink(ep, song) {
    if (!song && typeof SHARE_PAGES !== 'undefined' && SHARE_PAGES.has(ep.id)) return new URL('ep/' + ep.id + '.html', document.baseURI).href;
    return location.origin + location.pathname + '#/ep/' + encodeURIComponent(ep.id) + (song ? '/song' : '');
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
    const link = this.epLink(ep, Player.songOn() && Player.ep() === ep);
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
      <p class="share-s">${own ? '作品装在链接里：对方点开就能看，还会存进他的「我的星球」。' : '链接打开就是这一集，对方不用装任何东西。'}</p>`;
    this.sheetLink = link; this.sheetText = `「${ep.title_zh}」${Data.estSeconds(ep)} 秒讲明白 · 宇宙狗论文串烧`;
  },
  openSheetBase(ep) {
    const sh = $('#sheet');
    if (sh.hidden) { this.lastFocus = document.activeElement; this.resumeAfter = Player.playing; } // 面板已经开着（从详情点了「分享」）：关掉之后要不要接着播，沿用当初打开时的判断
    this.sheetEp = ep; Player.pause(); sh.hidden = false; $('.sheet-panel', sh).scrollTop = 0; $('#sheetX').focus(); },
  async onShareClick(x, b) {
    const ep = this.sheetEp; if (!ep) return;
    if (x === 'sxlink') { this.closeSheet(); (await this.copyText(this.sheetLink)) ? toast('链接已复制，发给朋友吧') : toast('复制失败，长按上面的链接手动复制', 4000); }
    else if (x === 'sxtext') { this.closeSheet(); (await this.copyText(`${this.sheetText}
${this.sheetLink}`)) ? toast('文案和链接已复制') : toast('复制失败', 4000); }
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
      <p class="sh-p">不用注册登录。点赞、稍后看、追更、看过的记录、设置，还有你在创作舱做的作品，都只存在这台设备的浏览器里。没有账号，也没有可以上传它们的服务器；「为你推荐」的排序也是在这台设备上算的。</p>
      <p class="sh-p">你在创作舱填的 Key 只保存在本机，只会在你点「生成」的时候用上：讲解、歌曲、画面都是直接发给你选的服务商，成片在你的浏览器里拼出来，都不经过本站。清空浏览器数据会一并清掉，备份文件里也不包含它。</p>
      <p class="sh-p">解说用的是设备自带的语音。分享出去什么由你决定：「把整个作品装进链接」只带文字，不带 Key 和音频。</p>
      <div class="sh-sec">署名</div>
      <p class="sh-p">官方剧集由宇宙狗撰写。创作者做的作品归作者本人，分享时带着作者的署名。</p>`;
  },

  /* ---------- 论文详情 ---------- */
  openSheet(ep) {
    this.sheetMode = 'detail';
    const alb = Data.album(ep.album), saved = this.isSaved(ep.id), isCur = !!(Player.ep() && Player.ep().id === ep.id), nope = !!Reco.data.nope[ep.id];
    this.lastFocus = document.activeElement;
    this.resumeAfter = Player.playing;
    this.sheetEp = ep;
    Player.pause();
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">${epNo(ep)}</span></div>
      <h2 class="sh-t">${esc(ep.title_zh)}</h2>
      <div class="sh-en">${esc(ep.title_en)}</div>
      <div class="sh-meta">${ep.score == null ? '' : `<span class="sh-tag lime">推荐 ${Number(ep.score).toFixed(1)}</span>`}${ep.venue ? `<span class="sh-tag">${esc(ep.venue)}</span>` : ''}${(ep.tags || []).map((t) => `<span class="sh-tag">#${esc(t)}</span>`).join('')}</div>
      <div class="sh-acts">
        <a class="sh-btn pri" href="${esc(paperUrl(ep))}" target="_blank" rel="noopener">${icon('external', 16)}读原文</a>${ep.arxiv ? `<a class="sh-btn" href="${esc(arxivPdfUrl(ep.arxiv))}" target="_blank" rel="noopener">PDF</a>` : ''}
        <button class="sh-btn${saved ? ' on' : ''}" data-x="save">${icon('bone', 16)}${saved ? '已存 · 取消' : '稍后看'}</button>
        ${ep.lyrics ? `<button class="sh-btn" data-x="song">${icon('song', 16)}歌曲版</button>` : ''}
        ${isCur ? '' : `<button class="sh-btn" data-x="play">${icon('play', 14)}去刷这集</button>`}
        ${ep.source === 'creator' ? `<button class="sh-btn" data-x="edit">${icon('spark', 14)}去创作舱</button>` : `<button class="sh-btn${nope ? ' on' : ''}" data-x="nope">${icon(nope ? 'check' : 'close', 14)}${nope ? '已设为不感兴趣' : '不感兴趣'}</button>`}
        <button class="sh-btn" data-x="share">${icon('rocket', 15)}分享</button>
      </div>
      <div class="sh-why">${icon('spark', 13)}<span>${esc(Reco.why(ep))}</span></div>
      <div class="sh-sec">一句话</div>
      <p class="sh-p">${esc(ep.evidence)}</p>
      <div class="sh-sec">四格看懂</div>
      <div class="quad">
        <div class="qcard mot"><div class="qk">要解决什么</div><div class="qt">${esc(ep.motivation)}</div></div>
        <div class="qcard mth"><div class="qk">怎么做的</div><div class="qt">${esc(ep.method)}</div></div>
        <div class="qcard res"><div class="qk">效果怎样</div><div class="qt">${esc(ep.result)}</div></div>
        <div class="qcard con"><div class="qk">意味着什么</div><div class="qt">${esc(ep.conclusion)}</div></div>
      </div>
      <div class="sh-sec">论文信息</div>
      <dl class="sh-kv">${ep.authors ? `<dt>作者</dt><dd>${esc(ep.authors)}</dd>` : ''}${ep.org ? `<dt>机构</dt><dd>${esc(ep.org)}</dd>` : ''}${ep.venue ? `<dt>发表</dt><dd>${esc(ep.venue)}</dd>` : ''}${ep.arxiv ? `<dt>arXiv</dt><dd><a href="${esc(arxivAbsUrl(ep.arxiv))}" target="_blank" rel="noopener">${esc(ep.arxiv)}</a></dd>` : ''}</dl>
      <details class="sh-det"><summary>解说词</summary>${ep.scenes.map((s) => `<p class="sh-p">${esc(s.n)}</p>`).join('')}</details>`;
    const sh = $('#sheet');
    sh.hidden = false;
    $('.sheet-panel', sh).scrollTop = 0;
    $('#sheetX').focus();
  },
  closeSheet() {
    const sh = $('#sheet');
    if (sh.hidden) return;
    sh.hidden = true;
    if (this.lastFocus && this.lastFocus.focus) { try { this.lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (this.resumeAfter) { this.resumeAfter = false; setTimeout(() => Player.resume(), 80); }
  },
  onSheetClick(e) {
    if (this.sheetMode === 'voice') { this.onVoiceClick(e); return; }
    const b = e.target.closest('[data-x]');
    if (!b || !this.sheetEp) return;
    const ep = this.sheetEp, x = b.dataset.x;
    if (this.sheetMode === 'share') { this.onShareClick(x, b); return; }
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
    else if (x === 'edit') { this.closeSheet(); Studio.edit(ep.id); this.showView('studio'); }
    else if (x === 'share') { this.openShare(ep); }
    else if (x.slice(0, 2) === 'sx') { this.onShareClick(x, b); }
    else if (x === 'nope') {
      if (Reco.data.nope[ep.id]) { Reco.undo(ep.id); toast('已恢复推荐'); b.classList.remove('on'); b.innerHTML = `${icon('close', 14)}不感兴趣`; return; }
      Reco.nope(ep.id);
      if (Player.ep() && Player.ep().id === ep.id) { this.closeSheet(); toast('知道了，以后少推这样的'); if (Player.eps.length > 1) Player.next(); return; }
      toast('知道了，以后少推这样的');
      b.classList.add('on'); b.innerHTML = `${icon('check', 14)}已设为不感兴趣`;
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
