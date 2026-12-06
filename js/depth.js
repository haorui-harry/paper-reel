/* ============================================================
 * 宇宙狗 · 界面的立体感（配合 css/depth.css）
 * ------------------------------------------------------------
 *   1) 刷刷页的手机跟着指针转一点点（朝指针的那一边转过来，机身的侧面跟着露出来），玻璃上有一道反光跟着走；
 *      屏幕里的界面层（顶部的星球标签、右边的按钮、左下的标题）比屏幕再高一点点，转的时候错开几像素；
 *      一阵子不动就自己轻轻晃、轻轻浮
 *   2) 开屏页左边那块文字跟着指针微微转，大标题上有一道反光跟着指针扫过去
 *   3) 卡片（星球、封面、作品）跟着指针倾斜，卡面上的柔光跟着指针走
 *   4) 页面上所有的星球是同一个光源照出来的：指针在哪儿，高光就偏向哪一边
 *   5) 页面往下滚的时候，身后的 3D 场景走得慢一点（镜头跟着抬），卡片像悬在它前面
 *   6) 顶栏导航里那块白色的「滑动指示块」跟着当前页滑过去
 *   7) 进页面时卡片一张接一张立起来（给页面加上 .enter，过一会儿去掉）
 *   8) 手机上用陀螺仪让镜头有视差（系统肯给方向数据才生效，不去弹权限请求）
 * 1～4 只在有鼠标的设备上做；系统设了「减少动态效果」时都不做。
 * 每一帧只改元素自己的 transform 这类属性，不用会继承的自定义属性：舞台里有上千个元素，继承的属性一变它们全得重算。
 * ============================================================ */
const Depth = {
  fine: false, reduced: false, shell: null, body: null, glare: null, hero: null, title: null, card: null,
  sx: 0, sy: 0, cx: 0, cy: 0, moved: -1e9, raf: 0, lightRaf: 0, heroRaf: 0, px: -1, py: -1, hx: 0, hy: 0,
  layers: [], layerSlide: null, orbL: new WeakMap(),
  TILT: '.pl-card, .sd-card, .st-work',    // 会跟着指针倾斜的卡片（只放「看」的卡片，放着输入框的不放）
  SHEEN: '.me-body .card, .st-grid .card', // 只跟柔光、不倾斜的卡片
  LAYERS: '.coord > .hud, .coord > .rail, .coord > .meta', // 手机里浮在屏幕玻璃上面的那几层界面

  init() {
    // 无头渲染（网址带 ?render=1，给视频 agent 截图 / 录屏用）只有一个舞台：不做指针效果，页面安安静静的
    this.fine = matchMedia('(hover: hover) and (pointer: fine)').matches && new URLSearchParams(location.search).get('render') !== '1';
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.shell = document.getElementById('stageShell');
    this.body = document.getElementById('stageBody');
    this.glare = document.getElementById('stageGlare');
    this.hero = document.querySelector('.start-copy');
    this.title = document.querySelector('.start-t');
    this.navThumb();
    this.pageEnter();
    this.scrollWatch();
    this.arm();
    const mq = matchMedia('(prefers-reduced-motion: reduce)'), sync = () => { this.reduced = mq.matches; this.arm(); };
    if (mq.addEventListener) mq.addEventListener('change', sync); else if (mq.addListener) mq.addListener(sync); // 系统的「减少动态效果」中途改了：现场跟上，不用重新打开页面
    window.addEventListener('deviceorientation', (e) => this.onTilt(e), true);
  },

  /* ---------- 跟着指针走的那几样：系统设了「减少动态效果」就都不做，设回来自动接上 ---------- */
  arm() {
    const want = !this.reduced;
    if (want === this.armed) return;
    this.armed = want;
    if (!want) { // 关掉：都停下来，手机、文字摆回正面
      cancelAnimationFrame(this.raf); cancelAnimationFrame(this.heroRaf); this.raf = this.heroRaf = 0;
      [this.shell, this.body].forEach((el) => { if (el) el.style.transform = ''; });
      if (this.glare) this.glare.style.backgroundPosition = '';
      if (this.hero) this.hero.style.transform = '';
      if (this.title) this.title.style.backgroundPosition = '';
      this.parallax(0, 0, true);
      return;
    }
    if (!this.fine) return;
    this.onMoveTo = this.onMoveTo || ((e) => this.onMove(e));
    if (!this.onLeave) this.onLeave = () => {
      if (this.card) this.untilt(this.card);
      this.card = null;
      this.orbL = new WeakMap(); // 指针离开窗口：光源回到左上（3D 场景里太阳的那一边）
      document.querySelectorAll('.orb').forEach((el) => { el.style.removeProperty('--lx'); el.style.removeProperty('--ly'); });
    };
    window.addEventListener('pointermove', this.onMoveTo, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    if (this.shell) this.run(); // 没碰鼠标也让手机慢慢晃着
  },

  /* ---------- 顶栏导航的滑动指示块 ---------- */
  navThumb() {
    const nav = document.querySelector('.nav');
    if (!nav) return;
    let last = '';
    const sync = (this.navSync = () => {
      const b = nav.querySelector('.nav-b.on');
      if (!b || !b.offsetWidth) return; // 量不到（手机上顶栏是隐藏的，或者页面刚打开窗口还没有大小）：还是原来每个按钮自己一块
      const pos = b.offsetLeft + 'x' + b.offsetWidth;
      if (pos === last) return; // 位置没变就什么都不写。注意 classList.add() 哪怕这个类已经在，也会动一次 class 属性，
      last = pos;                // 下面的监听器就又被叫醒 —— 写了又触发、触发了又写，页面会卡死
      nav.style.setProperty('--nx', b.offsetLeft + 'px');
      nav.style.setProperty('--nw', b.offsetWidth + 'px');
      if (!nav.classList.contains('thumb')) nav.classList.add('thumb'); // 量到位置了才换成「滑动指示块」
    });
    // 这个脚本比 App.init() 先跑，那一刻窗口可能还没有大小：等页面就绪、资源加载完、窗口变化、导航自己变了大小，各再量一次
    document.addEventListener('DOMContentLoaded', sync);
    window.addEventListener('load', sync, { once: true });
    window.addEventListener('resize', sync);
    requestAnimationFrame(sync);
    new MutationObserver(sync).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    if (window.ResizeObserver) new ResizeObserver(sync).observe(nav); // 字体加载完，按钮的宽度会变
    sync();
  },

  /* ---------- 进页面时卡片依次立起来 ---------- */
  pageEnter() {
    const timers = new WeakMap();
    const arm = (page) => {
      const box = page.querySelector('.page-in');
      if (!box) return;
      box.classList.remove('enter');
      void box.offsetWidth;
      box.classList.add('enter');
      clearTimeout(timers.get(box));
      timers.set(box, setTimeout(() => box.classList.remove('enter'), 1800));
    };
    $$('.page').forEach((page) => {
      if (page.classList.contains('on')) arm(page);
      else new MutationObserver((list) => { if (list.some((m) => m.target.classList.contains('on'))) arm(page); }).observe(page, { attributes: true, attributeFilter: ['class'] });
    });
  },

  /* ---------- 页面滚动：身后的 3D 场景走得比卡片慢一点，前后就有层次 ---------- */
  scrollWatch() {
    if (!Space.scroll) return;
    $$('.page').forEach((pg) => pg.addEventListener('scroll', () => {
      Space.scroll.to = clamp(pg.scrollTop / Math.max(320, window.innerHeight), -1, 1) * 1.8; // 最多滚一屏的量，再往下就不动了
    }, { passive: true }));
  },

  /* ---------- 指针 ---------- */
  onMove(e) {
    if (this.reduced) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.px = e.clientX; this.py = e.clientY;
    if (App.view === 'feed') {
      if (document.body.classList.contains('pre-start')) this.heroTilt(); // 开屏页还盖着：只有文字跟着转
      else if (w > 640) {
        this.sx = clamp((e.clientX / w) * 2 - 1, -1, 1); this.sy = clamp((e.clientY / h) * 2 - 1, -1, 1);
        this.moved = performance.now();
        this.run();
      }
    }
    if (!this.lightRaf) this.lightRaf = requestAnimationFrame(() => { this.lightRaf = 0; this.relight(); }); // 星球的高光一帧最多挪一次
    const el = e.target instanceof Element ? e.target.closest(this.TILT + ', ' + this.SHEEN) : null;
    if (el !== this.card) { if (this.card) this.untilt(this.card); this.card = el; }
    if (el) this.lit(el, e.clientX, e.clientY);
  },
  /** 页面上所有的星球是同一个光源照出来的：从每个星球的中心指向指针，高光就往那一边偏（css 里 .orb 的 --lx / --ly） */
  relight() {
    const W = window.innerWidth, H = window.innerHeight, out = [];
    document.querySelectorAll('.orb').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < -20 || r.top > H + 20 || r.right < -20 || r.left > W + 20) return; // 不在窗口里的不用管
      let dx = this.px - (r.left + r.width / 2), dy = this.py - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d < r.width) { dx = -0.7; dy = -0.7; } else { dx /= d; dy /= d; } // 指针就压在这个球上：当作光从左上来
      const k = Math.round(50 + dx * 26) + ' ' + Math.round(50 + dy * 26);
      if (this.orbL.get(el) === k) return; // 位置只变了一丁点（不到 1%）：不写，免得每动一下鼠标所有星球都重画
      this.orbL.set(el, k);
      out.push([el, k]);
    });
    out.forEach(([el, k]) => { const p = k.split(' '); el.style.setProperty('--lx', p[0] + '%'); el.style.setProperty('--ly', p[1] + '%'); }); // 先全部量完再写，免得来回重排
  },
  /** 卡面上的柔光挪到指针那儿；会倾斜的卡片再跟着转一点点（朝指针的那一边转过来，最多 7°） */
  lit(el, x, y) {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (x - r.left).toFixed(0) + 'px');
    el.style.setProperty('--my', (y - r.top).toFixed(0) + 'px');
    if (!el.matches(this.TILT)) return;
    const nx = clamp(((x - r.left) / r.width) * 2 - 1, -1, 1), ny = clamp(((y - r.top) / r.height) * 2 - 1, -1, 1);
    el.style.setProperty('--ry', (nx * -7).toFixed(2) + 'deg');
    el.style.setProperty('--rx', (ny * 7).toFixed(2) + 'deg');
  },
  untilt(el) { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); },

  /* ---------- 开屏页：文字跟着指针微微转，标题上那道反光跟着扫 ---------- */
  heroTilt() {
    if (this.heroRaf) return;
    this.heroRaf = requestAnimationFrame(() => {
      this.heroRaf = 0;
      const hero = this.hero, w = window.innerWidth, h = window.innerHeight;
      if (!hero || !w) return;
      const tx = clamp((this.px / w) * 2 - 1, -1, 1), ty = clamp((this.py / h) * 2 - 1, -1, 1);
      this.hx += (tx - this.hx) * .14; this.hy += (ty - this.hy) * .14;
      hero.style.transform = `perspective(1200px) rotateX(${(-this.hy * 4).toFixed(2)}deg) rotateY(${(this.hx * 6).toFixed(2)}deg)`;
      if (this.title) this.title.style.backgroundPosition = `${(50 - this.hx * 22).toFixed(1)}% 0`;
      if (Math.abs(this.hx - tx) + Math.abs(this.hy - ty) > .002) this.heroTilt(); // 还没跟到位就接着追
    });
  },

  /* ---------- 舞台那台手机：跟着指针转；指针停下 2.6 秒后改成慢慢晃 ---------- */
  run() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.frame(); });
  },
  frame() {
    const shell = this.shell;
    if (!shell) return;
    const now = performance.now(), feed = App.view === 'feed', start = feed && document.body.classList.contains('pre-start');
    const on = feed && !start && !StageFS.on && window.innerWidth > 640; // 视频全屏时手机就是整块屏幕，不转
    const idle = now - this.moved > 2600;
    const tx = !on ? 0 : idle ? Math.sin(now / 5200) * .3 : this.sx;
    const ty = !on ? 0 : idle ? Math.cos(now / 6400) * .26 : this.sy;
    this.cx += (tx - this.cx) * .07; this.cy += (ty - this.cy) * .07;
    // 直接写在元素自己身上（不用会继承的自定义属性）：舞台里有上千个元素，继承的属性一变它们全得重算
    const x = this.cx, y = this.cy;
    if (on) {
      const lift = Math.sin(now / 1900) * 3; // 整台手机慢慢浮着
      // 朝指针的那一边转过来（rotateY 取负号：指针在右边时右边缘朝观者转过来；rotateY 取正、指针在下边时下边缘转过来）
      shell.style.transform = `perspective(1900px) translateY(${lift.toFixed(2)}px) rotateX(${(y * 8).toFixed(3)}deg) rotateY(${(x * -8).toFixed(3)}deg)`;
      // 机身往转过来的那一边错开：转过来的这一边露出的是机身侧面，所以看起来厚了；转过去的那一边只留一圈边框
      if (this.body) this.body.style.transform = `translate(${(x * 9).toFixed(1)}px, ${(y * 9).toFixed(1)}px)`;
      if (this.glare) this.glare.style.backgroundPosition = `${(50 - x * 35).toFixed(1)}% 0`; // 反光跟着指针从左扫到右
      this.parallax(x, y);
      this.run();
    } else if (shell.style.transform) { // 开屏页还盖着、或者不在刷刷页：转回正面就停
      shell.style.transform = '';
      if (this.body) this.body.style.transform = '';
      if (this.glare) this.glare.style.backgroundPosition = '';
      this.parallax(0, 0, true);
    }
    if (this.hero && this.hero.style.transform && !start) { // 开屏页走了：文字转回正面
      this.hero.style.transform = '';
      if (this.title) this.title.style.backgroundPosition = '';
    }
  },
  /** 手机里的界面层比屏幕玻璃再高一点点：手机转的时候它们往同一方向多挪几像素，像浮在玻璃下面 */
  parallax(x, y, clear) {
    const slide = clear ? null : document.querySelector('.slide[data-pos="active"]:not(.song-on)');
    if (slide !== this.layerSlide) {
      this.layers.forEach((el) => { el.style.transform = ''; });
      this.layerSlide = slide;
      this.layers = slide ? [...slide.querySelectorAll(this.LAYERS)] : [];
    }
    const tf = `translate3d(${(x * 7).toFixed(2)}px, ${(y * 6).toFixed(2)}px, 0)`;
    this.layers.forEach((el) => { el.style.transform = tf; });
  },

  /* ---------- 手机：拿着的角度让镜头有视差（竖着拿、稍微朝自己倾是「正」） ---------- */
  onTilt(e) {
    if (e.gamma == null || e.beta == null || !Space.ok) return;
    Space.pointer.tx = clamp(e.gamma / 28, -1, 1);
    Space.pointer.ty = clamp((60 - e.beta) / 28, -1, 1);
  },
};

Depth.init();
