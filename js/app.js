/* ============================================================
 * 宇宙狗 · 页面逻辑
 * ------------------------------------------------------------
 * 视图切换（刷刷 / 星球 / 我的）、开屏、星球导航、「接下来」、
 * 论文详情面板、搜索、设置，以及只保存在本机浏览器里的观看记录。
 * ============================================================ */
const RANKS = [
  [0, '见习宇航员', '刚登上飞船，先刷三集热热身'],
  [3, '星际学徒', '有点上头了，继续保持'],
  [6, '星球领航员', '半支舰队的话题都接得住'],
  [9, '深空船长', '再刷几集就能带新人了'],
  [12, '宇宙狗同行者', '这一批全部刷完，和宇宙狗并肩飞行'],
];

const App = {
  view: 'feed', query: '', lastFocus: null, resumeAfter: false, resetArm: 0, sheetEp: null,
  likes: {}, saved: [], follows: {}, watched: {}, streak: { days: 0, last: '' },

  init() {
    hydrateIcons();
    this.load();
    Player.init();
    Player.on('episode', ({ ep }) => this.onEpisode(ep));
    Player.setEpisodes(Data.list);
    this.renderDock();
    Space.init().then((ok) => { if (ok) Space.flyTo($('#dogAnchorBig'), .01); });
    this.wire();
    this.syncTools();
    const v = location.hash.replace(/^#\/?/, '');
    if (v === 'planets' || v === 'me') { document.body.classList.remove('pre-start'); this.showView(v, true); }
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
    $('#btnReplay').addEventListener('click', () => Player.replay());
    $('#btnGoPlanets').addEventListener('click', () => this.showView('planets'));
    $('#btnSaved').addEventListener('click', () => this.showView('me'));
    $('#dockPlanets').addEventListener('click', (e) => { const b = e.target.closest('[data-album]'); if (b) this.goAlbum(b.dataset.album); });
    $('#nextList').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) this.openEpisode(b.dataset.id); });

    const listClick = (e) => {
      const b = e.target.closest('[data-id]'); if (b) { this.openEpisode(b.dataset.id); return; }
      const f = e.target.closest('[data-album]'); if (f) this.setFollow(f.dataset.album, !this.isFollowed(f.dataset.album));
    };
    $('#planetGrid').addEventListener('click', listClick);
    $('#searchRes').addEventListener('click', listClick);
    $('#meBody').addEventListener('click', (e) => this.onMeClick(e));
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
    if (!document.documentElement.requestFullscreen) $('#btnFull').hidden = true;

    $('#sheetX').addEventListener('click', () => this.closeSheet());
    $('#sheetBg').addEventListener('click', () => this.closeSheet());
    $('#sheetBody').addEventListener('click', (e) => this.onSheetClick(e));

    window.addEventListener('hashchange', () => {
      const v = location.hash.replace(/^#\/?/, '') || 'feed';
      if (v !== this.view) this.showView(v, true);
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    if (Narrator.supported) window.speechSynthesis.addEventListener('voiceschanged', () => { if (this.view === 'me' && document.activeElement.tagName !== 'SELECT') this.renderMe(); });
  },

  /* ---------- 视图 ---------- */
  showView(v, skipHash) {
    if (v !== 'feed') { Player.pause(); this.closeSheet(); this.leaveStart(); }
    this.view = v;
    $$('.view').forEach((el) => el.classList.toggle('on', el.id === v));
    $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    if (!skipHash && location.hash !== (v === 'feed' ? '#/' : '#/' + v)) location.hash = v === 'feed' ? '/' : v;
    if (v === 'planets') this.renderPlanets();
    if (v === 'me') this.renderMe();
    if (v === 'feed') Player.refit();
    if (Space.ok) Space.flyTo(v === 'feed' ? $('#dogAnchor') : v === 'me' ? $('#meDog') : null, .9);
  },

  leaveStart() {
    const s = $('#start');
    if (!s.classList.contains('hide')) {
      s.classList.add('hide');
      document.body.classList.remove('pre-start');
      if (Space.ok && this.view === 'feed') Space.flyTo($('#dogAnchor')); // 小狗飞到舞台旁边
    }
  },

  focusSearch() {
    this.showView('planets');
    setTimeout(() => $('#q').focus(), 80);
  },

  fullscreen() {
    if (!document.fullscreenElement) {
      const p = document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => toast('这台设备暂不支持全屏'));
    } else document.exitFullscreen();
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
    const k = e.key.toLowerCase();
    if (this.view !== 'feed') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); Player.next(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); Player.prev(); }
    else if ((k === ' ' || k === 'k') && !(t && t.closest('button'))) { e.preventDefault(); Player.toggle(); }
    else if (k === 'l') Player.like(true);
    else if (k === 's') Player.save();
    else if (k === 'm') this.setMute(!Player.settings.mute);
    else if (k === 'f') this.fullscreen();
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
    const t = todayKey(), last = this.streak.last;
    if (last !== t) {
      this.streak = { days: last && dayDiff(last, t) === 1 ? this.streak.days + 1 : 1, last: t };
      store.set('streak', this.streak);
    }
    this.renderDock();
  },
  resetAll() {
    ['likes', 'saved', 'follows', 'watched', 'streak'].forEach((k) => { try { localStorage.removeItem('cosmodog:' + k); } catch (e) { /* ignore */ } });
    this.load();
    Player.syncAll();
    this.renderMe(); this.renderDock();
    toast('已清空观看记录');
  },

  /* ---------- 刷刷页周边 ---------- */
  onEpisode(ep) {
    const alb = Data.album(ep.album);
    Player.stage.style.setProperty('--glow', alb.color + '99');
    Space.warp();
    this.renderDock();
    this.renderNext();
  },
  renderDock() {
    $('#dockPlanets').innerHTML = Object.values(ALBUMS).map((alb) => {
      const eps = Data.episodesOf(alb.id), seen = eps.filter((e) => this.watched[e.id]).length;
      return `<button class="dock-it${Player.ep() && Player.ep().album === alb.id ? ' on' : ''}" data-album="${alb.id}" title="${esc(alb.title)}">${orb(alb)}<span class="dock-t">${esc(alb.title)}</span><span class="dock-n">${seen}/${eps.length}</span><span class="dock-bar"><i style="width:${(seen / eps.length) * 100}%"></i></span></button>`;
    }).join('');
    $('#savedCount').textContent = this.saved.length;
  },
  renderNext() {
    const n = Player.eps.length, cur = Player.idx, rest = n - 1 - cur;
    $('#nextCount').textContent = rest > 0 ? `还有 ${rest} 集` : '最后一集';
    const items = [];
    for (let k = 1; k <= Math.min(6, rest); k++) items.push(Player.eps[cur + k]);
    $('#nextList').innerHTML = items.length
      ? items.map((ep) => `<button class="next-it" data-id="${ep.id}"><span class="no">${String(ep.ep).padStart(2, '0')}</span><span class="t">${esc(ep.title_zh)}</span><span class="d">${fmtDur(Data.estSeconds(ep))}</span></button>`).join('')
      : '<div class="next-empty">这是这一批的最后一集<br>刷完可以去别的星球看看</div>';
  },
  /** 降落：从这颗星球还没刷的第一集开始 */
  goAlbum(id) {
    const eps = Data.episodesOf(id);
    if (!eps.length) return;
    this.openEpisode((eps.find((e) => !this.watched[e.id]) || eps[0]).id);
  },
  openEpisode(id) {
    const i = Player.eps.findIndex((e) => e.id === id);
    if (i < 0) return;
    this.showView('feed');
    Player.goTo(i, true);
    if (!Player.started) Player.start();
    else if (!Player.playing && i === Player.idx && !Player.atEnd) Player.begin(Player.idx);
  },

  /* ---------- 星球页 ---------- */
  epRow(ep, withOrb, j, curId) {
    const alb = Data.album(ep.album), done = !!this.watched[ep.id];
    return `<button class="pl-ep${withOrb ? ' w-orb' : ''}${ep.id === curId ? ' on' : ''}" data-id="${ep.id}">${withOrb ? orb(alb, 'orb-sm') : ''}<span class="no">EP ${String(ep.ep || j + 1).padStart(2, '0')}</span><span class="t">${esc(ep.title_zh)}</span><span class="st">${done ? '<i class="seen"></i>已刷' : fmtDur(Data.estSeconds(ep))}</span></button>`;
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
      const next = eps.find((e) => !this.watched[e.id]) || eps[0], on = this.isFollowed(alb.id);
      return `<article class="pl-card" style="--c1:${alb.color};--c2:${alb.color2}">
        <div class="pl-top">${orb(alb, 'pl-orb')}<div class="pl-h"><div class="pl-t">${esc(alb.title)}</div><div class="pl-s">${esc(alb.sub)}</div><div class="pl-k"><span class="bar"><i style="width:${(seen / eps.length) * 100}%"></i></span><span>${seen}/${eps.length} 集</span><button class="pl-go${on ? ' on' : ''}" data-album="${alb.id}" aria-pressed="${on}" aria-label="追更：${esc(alb.title)}">${icon(on ? 'check' : 'plus', 13)}<span>${on ? '已追更' : '追更'}</span></button></div></div></div>
        <p class="pl-b">${esc(alb.blurb)}</p>
        <div class="pl-eps">${eps.map((ep, j) => this.epRow(ep, false, j, curId)).join('')}</div>
        <button class="pl-cta" data-id="${next.id}">${icon('play', 14)}${seen === 0 ? '降落这颗星球' : seen === eps.length ? '再刷一遍' : '接着刷'}</button>
      </article>`;
    }).join('');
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
            <button id="meDog" class="me-dog" aria-label="宇宙狗，点它一下"></button>
            <div><div class="name">${rank[1]}</div><div class="title">已刷 ${n} / ${total} 集${next ? ` · 再刷 ${next[0] - n} 集晋升「${next[1]}」` : ''}</div><div class="rank">${rank[2]}</div></div>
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
          <div class="set-row"><div class="set-l">解说声音</div><select class="sel" data-set="voiceURI" aria-label="解说声音"><option value="">跟随浏览器默认</option>${voices}</select></div>
          ${sw('captions', s.captions, '字幕', '解说词跟着读音逐字高亮')}
          ${sw('bgm', s.bgm, '背景音乐', '讲解时的垫乐，歌曲版的伴奏')}
          ${sw('autoplay', s.autoplay, '自动连播', '一集播完自动滑到下一集')}
          <div class="set-row"><div><div class="set-l">观看记录</div><div class="set-s">只保存在这台设备的浏览器里</div></div><button class="mini-b${this.resetArm ? ' warn' : ''}" data-reset>${this.resetArm ? '再点一次确认' : '清空'}</button></div>
        </section>
      </div>`;
    $('#meDog').addEventListener('click', () => Space.poke());
    if (Space.ok && this.view === 'me') Space.flyTo($('#meDog'), .6);
  },
  onMeClick(e) {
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
    const sw = e.target.closest('.switch[data-set]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') !== 'true';
      Player.applySettings({ [sw.dataset.set]: on });
      sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on));
    }
  },

  /* ---------- 论文详情 ---------- */
  openSheet(ep) {
    const alb = Data.album(ep.album), saved = this.isSaved(ep.id), isCur = !!(Player.ep() && Player.ep().id === ep.id);
    this.lastFocus = document.activeElement;
    this.resumeAfter = Player.playing;
    this.sheetEp = ep;
    Player.pause();
    $('#sheetBody').innerHTML = `
      <div class="sh-ep">${orb(alb, 'orb-sm')}<span>${esc(alb.title)}</span><span class="sh-no">EP ${String(ep.ep).padStart(2, '0')}</span></div>
      <h2 class="sh-t">${esc(ep.title_zh)}</h2>
      <div class="sh-en">${esc(ep.title_en)}</div>
      <div class="sh-meta"><span class="sh-tag lime">推荐 ${Number(ep.score).toFixed(1)}</span>${ep.venue ? `<span class="sh-tag">${esc(ep.venue)}</span>` : ''}${(ep.tags || []).map((t) => `<span class="sh-tag">#${esc(t)}</span>`).join('')}</div>
      <div class="sh-acts">
        <a class="sh-btn pri" href="${arxivAbsUrl(ep.arxiv)}" target="_blank" rel="noopener">${icon('external', 16)}读原文</a>
        <a class="sh-btn" href="${arxivPdfUrl(ep.arxiv)}" target="_blank" rel="noopener">PDF</a>
        <button class="sh-btn${saved ? ' on' : ''}" data-x="save">${icon('bone', 16)}${saved ? '已存 · 取消' : '稍后看'}</button>
        ${ep.lyrics ? `<button class="sh-btn" data-x="song">${icon('song', 16)}歌曲版</button>` : ''}
        ${isCur ? '' : `<button class="sh-btn" data-x="play">${icon('play', 14)}去刷这集</button>`}
      </div>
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
      <dl class="sh-kv"><dt>作者</dt><dd>${esc(ep.authors || '')}</dd><dt>机构</dt><dd>${esc(ep.org || '')}</dd><dt>发表</dt><dd>${esc(ep.venue || '')}</dd><dt>arXiv</dt><dd><a href="${arxivAbsUrl(ep.arxiv)}" target="_blank" rel="noopener">${esc(ep.arxiv)}</a></dd></dl>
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
    const b = e.target.closest('[data-x]');
    if (!b || !this.sheetEp) return;
    const ep = this.sheetEp, x = b.dataset.x;
    if (x === 'save') {
      const on = !this.isSaved(ep.id);
      this.setSave(ep.id, on);
      b.classList.toggle('on', on);
      b.innerHTML = `${icon('bone', 16)}${on ? '已存 · 取消' : '稍后看'}`;
      toast(on ? '已存起来，稍后慢慢看' : '已从稍后看移除');
    } else if (x === 'song') { this.closeSheet(); if (Player.ep() && Player.ep().id === ep.id) Player.startSong(Player.idx); }
    else if (x === 'play') { this.closeSheet(); this.openEpisode(ep.id); }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
