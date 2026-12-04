/* ============================================================
 * PaperReel · 创作台（右侧面板）
 * ------------------------------------------------------------
 * 脚本分镜可编辑 / 论文卡片（DPR 速览四宫格）/ 导入与制作 / 设置
 * ============================================================ */
const TYPE_LABEL = {
  hook: '开场钩子', compare: '对比', attention: '注意力图解', flow: '流程', loop: '循环', noise: '去噪显影', bars: '数据条', curve: '曲线',
  chain: '演进链', counter: '关键数字', bullets: '要点', figure: '论文配图', takeaway: '划重点', quad: '速览四宫格', outro: '结尾预告',
};

const Studio = {
  ep: null, tab: 'script', scene: 0, editing: false,
  openAlbums: null, // null = 全部展开；Set = 只展开其中的专辑

  init() {
    this.el = $('#studio');
    Player.on('episode', ({ ep }) => this.setEpisode(ep));
    Player.on('scene', ({ scene }) => this.highlight(scene));
    Player.on('list', ({ list }) => this.renderStrip(list));
    Player.on('state', () => this.markStrip());
    Player.on('openStudio', ({ tab }) => { this.switchTab(tab); document.body.classList.add('studio-open'); });

    $$('.st-tabs button', this.el).forEach((b) => b.addEventListener('click', () => this.switchTab(b.dataset.tab)));
    $('#btnRewrite').addEventListener('click', () => this.aiRewrite());
    $('#btnLyrics').addEventListener('click', () => this.song());
    $('#btnDprImport').addEventListener('click', () => this.importDPR());
    $('#btnArxiv').addEventListener('click', () => this.arxivGenerate());
    $('#btnAiTest').addEventListener('click', () => this.aiTest());
    $('#btnAiSave').addEventListener('click', () => this.aiSave());
    $('#aiProvider').addEventListener('change', (e) => this.aiPreset(e.target.value));
    $('#studioToggle').addEventListener('click', () => document.body.classList.toggle('studio-open'));
    $('#studioClose').addEventListener('click', () => document.body.classList.remove('studio-open'));

    // 设置
    const s = Player.settings;
    const rate = $('#setRate'); rate.value = s.rate; $('#setRateVal').textContent = s.rate.toFixed(2) + '×';
    rate.addEventListener('input', () => { $('#setRateVal').textContent = Number(rate.value).toFixed(2) + '×'; });
    rate.addEventListener('change', () => Player.applySettings({ rate: Number(rate.value) }));
    const bindToggle = (id, key) => { const c = $(id); c.checked = !!s[key]; c.addEventListener('change', () => Player.applySettings({ [key]: c.checked })); };
    bindToggle('#setCaps', 'captions'); bindToggle('#setBgm', 'bgm'); bindToggle('#setAutoplay', 'autoplay');
    $('#setMute').addEventListener('click', (e) => { BGM.setMuted(!BGM.muted); e.currentTarget.classList.toggle('on', BGM.muted); e.currentTarget.textContent = BGM.muted ? '已静音' : '静音'; });
    $('#setVoice').addEventListener('change', (e) => Player.applySettings({ voiceURI: e.target.value }));
    setTimeout(() => this.renderVoices(), 600);
    // AI 配置回填
    const c = AI.cfg;
    $('#aiProvider').value = c.provider; $('#aiBase').value = c.baseUrl; $('#aiModel').value = c.model; $('#aiKey').value = c.apiKey;
    this.aiPreset(c.provider, true);
    $('#dprSite').value = store.get('dprSite', 'https://ziwenhahaha.github.io/daily-paper-reader');
  },

  renderVoices() {
    const sel = $('#setVoice');
    const all = Narrator.voices;
    const zh = Narrator.zhVoices();
    const cur = (Narrator.voice && Narrator.voice.voiceURI) || Player.settings.voiceURI;
    sel.innerHTML = '';
    if (!Narrator.supported) { sel.innerHTML = '<option>当前浏览器不支持语音合成（字幕仍会滚动）</option>'; return; }
    if (!all.length) { sel.innerHTML = '<option>正在加载系统语音…</option>'; setTimeout(() => this.renderVoices(), 800); return; }
    const grp = (label, arr) => { const g = h('optgroup', { label }); arr.forEach((v) => g.appendChild(h('option', { value: v.voiceURI }, `${v.name} (${v.lang})${v.localService ? '' : ' · 在线'}`))); return g; };
    if (zh.length) sel.appendChild(grp('中文', zh));
    const other = all.filter((v) => !/^zh/i.test(v.lang)).slice(0, 12);
    if (other.length) sel.appendChild(grp('其他', other));
    sel.value = cur || (zh[0] && zh[0].voiceURI) || (all[0] && all[0].voiceURI);
    $('#voiceHint').textContent = Narrator.boundaryCapable === false ? '当前语音不支持逐字事件，字幕按字数估算同步' : (zh.length ? `检测到 ${zh.length} 个中文语音；逐字卡拉 OK 取决于浏览器（Chrome 最佳）` : '未检测到中文语音，字幕将按计时滚动');
  },

  switchTab(tab) {
    this.tab = tab;
    $$('.st-tabs button', this.el).forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('[data-pane]', this.el).forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
  },

  setEpisode(ep) {
    this.ep = ep;
    if (!ep) return;
    const alb = Data.album(ep.album);
    const epNo = Player.eps.filter((e) => e.album === ep.album).findIndex((e) => e.id === ep.id) + 1;
    $('#stAlbum').textContent = alb ? `${alb.title} · EP${String(epNo || ep.ep || 1).padStart(2, '0')}` : '';
    $('#stTitleZh').textContent = ep.title_zh || ep.title_en || '';
    $('#stTitleEn').textContent = ep.title_en && ep.title_en !== ep.title_zh ? ep.title_en : '';
    const chips = [];
    if (ep.score) chips.push(h('span', { class: 'chip score' }, '★ ' + ep.score));
    (ep.tags || []).forEach((t) => chips.push(h('span', { class: 'chip tag' }, '#' + t)));
    const srcLabel = { handwritten: '人工精编', ai: 'AI 生成', arxiv: 'AI 生成', dpr: '模板生成' }[ep.source] || (String(ep.source || '').startsWith('dpr') ? '模板生成 · DPR' : String(ep.source || ''));
    chips.push(h('span', { class: 'chip' + (/^(ai|dpr|arxiv)/.test(ep.source) ? ' chip-ai' : '') }, srcLabel));
    const cl = $('#stChips'); cl.innerHTML = ''; chips.forEach((c) => cl.appendChild(c));
    this.renderScenes();
    this.renderPaper();
    $$('#stScenes .sl-item').forEach((li) => li.classList.toggle('cur', parseInt(li.dataset.k, 10) === this.scene));
    this.markStrip();
  },

  renderScenes() {
    const ep = this.ep; if (!ep) return;
    const list = $('#stScenes'); list.innerHTML = '';
    ep.scenes.forEach((sc, k) => {
      const li = h('li', { class: 'sl-item' + (k === this.scene ? ' cur' : ''), 'data-k': k },
        h('div', { class: 'sl-no' }, String(k + 1).padStart(2, '0')),
        h('div', { class: 'sl-main' },
          h('div', { class: 'sl-top' }, h('span', { class: 'sl-type' }, TYPE_LABEL[sc.t] || sc.t), h('span', { class: 'sl-dur' }, `≈ ${(sc.n.length / 4.4 + 0.6).toFixed(1)}s · ${sc.n.length} 字`)),
          h('textarea', { class: 'sl-n', rows: 2 }, sc.n)),
        h('div', { class: 'sl-ops' },
          h('button', { class: 'mini', title: '播放这一镜', 'aria-label': '播放这一镜', html: icon('play', 14, true), onclick: () => this.playScene(k) }),
          h('button', { class: 'mini', title: '上移', 'aria-label': '上移', html: icon('chevronUp', 16), onclick: () => this.move(k, -1) }),
          h('button', { class: 'mini', title: '删除', 'aria-label': '删除', html: icon('trash', 15), onclick: () => this.del(k) })));
      const ta = $('.sl-n', li);
      ta.addEventListener('input', () => { ep.scenes[k].n = ta.value; $('.sl-dur', li).textContent = `≈ ${(ta.value.length / 4.4 + 0.6).toFixed(1)}s · ${ta.value.length} 字`; this.updateStats(); });
      ta.addEventListener('change', () => this.apply());
      ta.addEventListener('focus', () => { this.editing = true; });
      ta.addEventListener('blur', () => { this.editing = false; });
      list.appendChild(li);
    });
    this.updateStats();
  },

  updateStats() {
    const ep = this.ep; if (!ep) return;
    $('#stChars').textContent = Data.totalChars(ep);
    $('#stSecs').textContent = Data.estSeconds(ep);
    $('#stSceneCount').textContent = ep.scenes.length;
    $('#btnLyricsTx').textContent = ep.lyrics ? '播放歌曲版' : 'AI 写歌';
    $('#songHint').textContent = ep.lyrics ? `已有歌词《${ep.lyrics.title}》` : '';
  },

  highlight(k) { this.scene = k; $$('#stScenes .sl-item').forEach((li) => li.classList.toggle('cur', parseInt(li.dataset.k, 10) === k)); },

  apply() {
    const ep = this.ep; if (!ep) return;
    if (ep === Player.eps[Player.idx] && !(Player.started && Player.playing)) Player.mountStatic(Player.idx);
    this.updateStats();
  },

  playScene(k) {
    if (!Player.started) Player.start();
    if (this.ep !== Player.eps[Player.idx]) Player.goTo(Player.eps.indexOf(this.ep));
    setTimeout(() => Player.seek(k), 80);
  },
  move(k, d) {
    const s = this.ep.scenes; const j = k + d; if (j < 0 || j >= s.length) return;
    [s[k], s[j]] = [s[j], s[k]]; this.renderScenes(); this.apply();
  },
  del(k) {
    if (this.ep.scenes.length <= 2) { toast('至少保留两个分镜'); return; }
    this.ep.scenes.splice(k, 1); this.renderScenes(); this.apply(); toast('已删除分镜');
  },

  renderPaper() {
    const ep = this.ep, box = $('#paperBody'); if (!ep) return;
    const quad = [['Motivation', ep.motivation, 'mot'], ['Method', ep.method, 'mth'], ['Result', ep.result, 'res'], ['Conclusion', ep.conclusion, 'con']];
    box.innerHTML = '';
    if (quad.some((q) => q[1])) {
      box.appendChild(h('div', { class: 'quad' }, quad.map(([k, t, c]) => h('div', { class: 'qcard ' + c }, h('div', { class: 'qk' }, k), h('div', { class: 'qt' }, t || '—')))));
    } else if (ep.abstract) {
      box.appendChild(h('div', { class: 'pblock' }, h('div', { class: 'pk' }, 'Abstract'), h('div', { class: 'pv' }, ep.abstract)));
    }
    if (ep.evidence) box.appendChild(h('div', { class: 'pblock evi' }, h('div', { class: 'pk' }, '为什么推荐'), h('div', { class: 'pv' }, ep.evidence)));
    if (ep.tldr) box.appendChild(h('div', { class: 'pblock' }, h('div', { class: 'pk' }, 'TL;DR'), h('div', { class: 'pv' }, ep.tldr)));
    const rows = [['作者', ep.authors || ep.org], ['发表', [ep.year, ep.venue].filter(Boolean).join(' · ')], ['arXiv', ep.arxiv], ['来源', ep.dprPage ? 'daily-paper-reader 论文页' : 'arXiv API']];
    const dl = h('dl', { class: 'meta-list' });
    rows.forEach(([k, v]) => { if (!v) return; dl.appendChild(h('dt', {}, k)); dl.appendChild(h('dd', {}, k === 'arXiv' ? h('a', { href: arxivAbsUrl(v), target: '_blank', rel: 'noopener' }, v + ' ↗') : k === '发表' ? v : k === '来源' ? (ep.dprPage ? h('a', { href: ep.dprPage, target: '_blank', rel: 'noopener' }, '打开 ↗') : v) : v)); });
    if (ep.arxiv) { dl.appendChild(h('dt', {}, 'PDF')); dl.appendChild(h('dd', {}, h('a', { href: arxivPdfUrl(ep.arxiv), target: '_blank', rel: 'noopener' }, 'arxiv.org/pdf/' + ep.arxiv + ' ↗'))); }
    box.appendChild(dl);
    if (ep.longSummary) box.appendChild(h('details', { class: 'pblock long' }, h('summary', {}, '精读长文 · daily-paper-reader 自动生成'), h('div', { class: 'pv', html: esc(ep.longSummary.slice(0, 8000)).replace(/\n/g, '<br>') })));
    box.appendChild(h('div', { class: 'pnote' }, '速览四宫格与 TL;DR 由 daily-paper-reader 的 Step 4（大模型打分）产出，中文摘要与精读长文由 Step 6 生成；PaperReel 直接复用为脚本素材。'));
  },

  /** 节目单：左栏导读与创作台「剧集」页共用同一份结构，按专辑分组、可折叠 */
  renderStrip(list) {
    // 超过 10 集时默认只展开当前专辑，避免节目单太长
    if (!this.openAlbums && list.length > 10) this.openAlbums = new Set([list[Player.idx] && list[Player.idx].album]);
    const ids = Array.from(new Set(list.map((e) => e.album)));
    const counts = {};
    list.forEach((e) => { counts[e.album] = (counts[e.album] || 0) + 1; });
    $$('.ep-strip').forEach((strip) => {
      strip.innerHTML = '';
      const seen = {};
      ids.forEach((aid) => {
        const alb = Data.album(aid); if (!alb) return;
        seen[aid] = 0;
        const open = this.isOpen(aid);
        strip.appendChild(h('div', { class: 'strip-group' + (open ? '' : ' closed'), 'data-album': aid },
          h('button', { class: 'strip-alb', 'aria-expanded': open ? 'true' : 'false', onclick: () => this.toggleAlbum(aid) },
            h('span', { class: 'alb-tile', style: `--c1:${alb.color};--ci:${alb.ink || '#fff'}` }, alb.glyph || alb.emoji),
            h('span', { class: 'alb-name' }, alb.title),
            h('span', { class: 'alb-count' }, `${counts[aid]} 集`),
            h('span', { class: 'chev', html: icon('chevronDown', 16) })),
          h('div', { class: 'strip-items' }, list.map((ep, i) => {
            if (ep.album !== aid) return null;
            return h('button', { class: 'strip-item', 'data-i': i, onclick: () => Player.goTo(i) },
              h('span', { class: 'no' }, 'EP' + String(++seen[aid]).padStart(2, '0')),
              h('span', { class: 't' }, ep.title_zh),
              h('span', { class: 'd' }, fmtDur(Data.estSeconds(ep))),
              h('span', { class: 'eq', 'aria-label': '正在播放' }, h('i'), h('i'), h('i')));
          }))));
      });
    });
    this.markStrip();
  },

  isOpen(aid) { return !this.openAlbums || this.openAlbums.has(aid); },

  toggleAlbum(aid) {
    if (!this.openAlbums) this.openAlbums = new Set($$('.strip-group').map((g) => g.dataset.album));
    this.openAlbums.has(aid) ? this.openAlbums.delete(aid) : this.openAlbums.add(aid);
    $$('.strip-group').forEach((g) => { const open = this.isOpen(g.dataset.album); g.classList.toggle('closed', !open); $('.strip-alb', g).setAttribute('aria-expanded', String(open)); });
  },

  /** 同步节目单里的「当前集」高亮；当前专辑保持展开；播放中显示跳动条 */
  markStrip() {
    const cur = Player.eps[Player.idx];
    if (!cur) return;
    if (this.openAlbums && !this.openAlbums.has(cur.album)) this.toggleAlbum(cur.album);
    const paused = !(Player.started && Player.playing);
    $$('.strip-item').forEach((el) => {
      const on = Number(el.dataset.i) === Player.idx;
      el.classList.toggle('on', on);
      el.classList.toggle('paused', on && paused);
      if (on) reveal(el, el.closest('.guide, .st-body'));
    });
  },

  /* ---------- AI ---------- */
  status(el, msg, on = true) { const s = $(el); if (!s) return; s.textContent = msg || ''; s.classList.toggle('show', !!msg && on); },

  async aiRewrite() {
    const ep = this.ep; if (!ep) return;
    if (!AI.ready()) { this.switchTab('settings'); toast('先在「设置」里填一个大模型 API Key（推荐 DeepSeek）'); return; }
    if (AI.busy) return;
    AI.busy = true; $('#btnRewrite').disabled = true;
    try {
      if (!ep.motivation && ep.abstract) { this.status('#aiStatus', '正在根据摘要补写速览 …'); Object.assign(ep, await AI.refine(ep)); ep.title_zh = ep.title_zh || ''; this.renderPaper(); }
      this.status('#aiStatus', '正在写脚本 …');
      const t0 = performance.now();
      const scenes = await AI.script(ep, { onToken: (t) => { this.status('#aiStatus', '正在写脚本 … 已收到 ' + t.length + ' 字'); } });
      ep.scenes = scenes; ep.source = 'ai'; ep.lyrics = null;
      Player.replaceEpisode(ep);
      this.renderScenes(); this.updateStats(); this.renderPaper();
      this.status('#aiStatus', `已用 ${AI.cfg.model} 重写，耗时 ${((performance.now() - t0) / 1000).toFixed(1)}s，约 ¥0.02`, false);
    } catch (e) { this.status('#aiStatus', '生成失败：' + e.message, false); toast('生成失败：' + e.message, 4000); }
    AI.busy = false; $('#btnRewrite').disabled = false;
  },

  async song() {
    const ep = this.ep; if (!ep) return;
    if (ep.lyrics) { if (!Player.started) Player.start(); if (Player.eps[Player.idx] !== ep) Player.goTo(Player.eps.indexOf(ep)); setTimeout(() => Player.playSong(Player.idx), 80); return; }
    if (!AI.ready()) { this.switchTab('settings'); toast('先在「设置」里填一个大模型 API Key'); return; }
    if (AI.busy) return;
    AI.busy = true; $('#btnLyrics').disabled = true;
    try {
      this.status('#aiStatus', '正在写歌词 …');
      ep.lyrics = await AI.lyrics(ep);
      this.updateStats();
      Player.replaceEpisode(ep, { replay: false });
      Player.playSong(Player.idx);
      this.status('#aiStatus', '歌词已生成，正在播放歌曲版', false);
    } catch (e) { this.status('#aiStatus', '生成失败：' + e.message, false); }
    AI.busy = false; $('#btnLyrics').disabled = false;
  },

  aiPreset(id, silent) {
    const p = AI.presets[id]; if (!p) return;
    if (!silent || !$('#aiBase').value) $('#aiBase').value = p.baseUrl;
    $('#aiNote').textContent = p.note || '';
    const dl = $('#aiModels'); dl.innerHTML = ''; (p.models || []).forEach((m) => dl.appendChild(h('option', { value: m }, m)));
    if (!silent && p.models && p.models.length) $('#aiModel').value = p.models[0];
  },
  aiSave() {
    const provider = $('#aiProvider').value;
    AI.save({ provider, baseUrl: $('#aiBase').value.trim(), model: $('#aiModel').value.trim(), apiKey: $('#aiKey').value.trim() });
    toast(AI.ready() ? '已保存到本机浏览器（localStorage）' : '还差 Base URL / 模型名 / Key');
  },
  async aiTest() {
    this.aiSave();
    if (!AI.ready()) { toast('请先填完整配置'); return; }
    const b = $('#btnAiTest'); b.disabled = true; b.textContent = '测试中…';
    try { const ms = await AI.test(); b.textContent = `连接正常 ${ms}ms`; toast(`连接正常，模型 ${AI.cfg.model}`); }
    catch (e) { b.textContent = '测试连接'; toast('连接失败：' + e.message, 5000); }
    b.disabled = false; setTimeout(() => { b.textContent = '测试连接'; }, 2500);
  },

  /* ---------- 导入 / 生成 ---------- */
  async importDPR() {
    const url = $('#dprSite').value.trim(); const limit = parseInt($('#dprLimit').value, 10) || 6;
    store.set('dprSite', url);
    const b = $('#btnDprImport'); b.disabled = true; b.textContent = '导入中…';
    try {
      const { eps, host, date, total } = await Gen.importDPR(url, { limit, onProgress: (m) => { b.textContent = m.length > 18 ? m.slice(0, 18) + '…' : m; } });
      if (!eps.length) throw new Error('没有可导入的论文');
      const at = Player.idx + 1;
      Player.insertEpisodes(eps, at);
      this.renderStrip(Player.eps);
      b.textContent = '导入并生成串烧';
      toast(`已从 ${host} 导入 ${eps.length} 集（${date}，站点共 ${total} 篇），开始连刷`);
      Player.goTo(at);
    } catch (e) { b.textContent = '导入并生成串烧'; toast('导入失败：' + e.message, 5000); }
    b.disabled = false;
  },

  async arxivGenerate() {
    const q = $('#arxivInput').value.trim();
    if (!q) { toast('粘贴一个 arXiv 链接或编号，例如 2612.04357'); return; }
    if (!AI.ready()) { this.switchTab('settings'); toast('只有摘要时需要大模型来写速览和脚本，请先配置 AI 接口'); return; }
    const b = $('#btnArxiv'); b.disabled = true; b.textContent = '生成中…';
    try {
      b.textContent = '读取 arXiv…'; const a = await Gen.fetchArxiv(q);
      const ep = Gen.fromArxiv(a);
      b.textContent = '补写速览…'; Object.assign(ep, await AI.refine(ep));
      b.textContent = '写脚本…'; ep.scenes = await AI.script(ep); ep.source = 'ai';
      const at = Player.idx + 1;
      Player.insertEpisodes([ep], at); this.renderStrip(Player.eps);
      toast(`已生成《${ep.title_zh}》`);
      Player.goTo(at);
    } catch (e) { toast('生成失败：' + e.message, 5000); }
    b.disabled = false; b.textContent = '生成这一集';
  },
};
