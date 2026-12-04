/* ============================================================
 * PaperReel · 启动与视图切换
 * ============================================================ */
const App = {
  view: 'reel',
  init() {
    hydrateIcons();
    $$('.tab').forEach((t) => t.addEventListener('click', () => this.switchView(t.dataset.view)));
    $$('[data-goto]').forEach((b) => b.addEventListener('click', () => this.switchView(b.dataset.goto)));
    Player.init();
    Studio.init();
    Pipeline.init();
    Player.on('list', ({ list }) => this.guide(list));
    Player.setEpisodes(Data.list.slice());
    this.fit();
    const refit = () => this.fit();
    window.addEventListener('resize', refit);
    window.addEventListener('load', refit);
    if (window.ResizeObserver && $('#phoneWrap').parentElement) new ResizeObserver(refit).observe($('#phoneWrap').parentElement); // 中栏宽度变化（断点 / 面板开合）时重算
    window.addEventListener('keydown', (e) => this.onKey(e));
    const h = location.hash.replace('#', '');
    if (h === 'pipeline' || h === 'api') this.switchView(h);
  },

  switchView(v) {
    this.view = v;
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.view === v));
    $$('.view').forEach((s) => s.classList.toggle('on', s.id === 'view-' + v));
    location.hash = v === 'reel' ? '' : v;
    if (v !== 'reel' && Player.playing) Player.pause();
    window.scrollTo(0, 0);
    this.fit();
  },

  /** 手机框自适应：保证 390×844 完整可见；窄屏去掉边框 */
  fit() {
    const wrap = $('#phoneWrap'); if (!wrap) return;
    const w = window.innerWidth, narrow = w <= 980, mobile = w <= 480;
    const side = wrap.parentElement;
    if (!side.clientWidth) { if (this.view === 'reel') setTimeout(() => this.fit(), 80); return; } // 布局尚未就绪
    const bez = mobile ? 0 : 7;
    // 可用高度 = 视口高度 − 顶栏(60) − 视图上下留白（窄屏 / 左栏隐藏时再减去手机下方的操作提示）
    const availH = window.innerHeight - (mobile ? 60 : narrow ? 112 : w <= 1255 ? 138 : 108);
    const availW = Math.min(side.clientWidth, 560);
    const s = Math.min((availW - bez * 2) / 390, (availH - bez * 2) / 844);
    wrap.style.setProperty('--s', clamp(s, 0.4, 1).toFixed(3));
  },

  /** 左栏导读：日期、总览数字、开屏海报上的首播信息 */
  guide(list) {
    const d = new Date();
    $('#guideDate').textContent = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${'日一二三四五六'[d.getDay()]}`;
    const albums = new Set(list.map((e) => e.album)).size;
    const secs = list.reduce((s, e) => s + Data.estSeconds(e), 0);
    $('#guideStats').innerHTML = [[list.length, '集', '已上线剧集'], [albums, '个专辑', '按方向成季'], [Math.round(secs / 60), '分钟', '总时长']]
      .map(([n, u, label]) => `<div class="stat"><b>${n}<small>${u}</small></b><span>${label}</span></div>`).join('');
    const first = list[0];
    if (first) {
      const alb = Data.album(first.album);
      $('#startLayer').style.setProperty('--c1', alb ? alb.color : '#6C8CFF');
      $('#slNext').textContent = `首播 · EP01 ${first.title_zh}`;
    }
  },

  onKey(e) {
    if (this.view !== 'reel' || e.defaultPrevented) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); Player.next(); break;
      case 'ArrowUp': e.preventDefault(); Player.prev(); break;
      case ' ': e.preventDefault(); Player.started ? Player.toggle() : Player.start(); break;
      case 'ArrowRight': if (Player.started) Player.seek(Math.min(Player.eps[Player.idx].scenes.length - 1, (Player.rt.get(Player.idx) || {}).scene + 1)); break;
      case 'ArrowLeft': if (Player.started) Player.seek(Math.max(0, (Player.rt.get(Player.idx) || {}).scene - 1)); break;
      case 'm': case 'M': BGM.setMuted(!BGM.muted); break;
      default: return;
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
