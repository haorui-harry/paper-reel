// 用真的鼠标和真的手指点一遍（自动化工具把点击、滚轮送到浏览器里，不是在页面里造假事件）。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// 验的是「真的点下去点得到」：屏幕上看得见的按钮，按它画出来的位置去点；第 8 天给小按钮撑出来的那一圈，也真的点得到。
// 先在电脑大小上用鼠标（点、滚轮、双击），再在一个手机大小上用手指点。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], bad = [];
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) bad.push(name + (detail !== undefined ? '：' + detail : '')); };
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://127.0.0.1:8766');
const wrap = (page) => ({ playwright: page, goto: (u) => page.goto(u), setViewportSize: (v) => page.setViewportSize(v), screenshot: () => page.screenshot() });
const box = (page, sel) => page.evaluate((s) => {
  const els = [...document.querySelectorAll(s)], el = els.find((x) => x.getBoundingClientRect().width > 0) || els[0]; // 手机上顶栏藏起来了、底栏另有一套：取看得见的那个
  if (!el) return null;
  let r = el.getBoundingClientRect();
  if (r.width > 0 && (r.top < 0 || r.bottom > innerHeight)) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); } // 只有没整个在屏幕里的时候才滚过去
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
}, sel);
// 真的点一下：先确认这个点上最上面的就是它自己（没被别的东西盖住），再点
// 面板滑入、按钮浮起这类有限的动画先摆到画完的样子：不然按下去的那一刻它还在半路上
const settle = (page) => page.evaluate(() => { for (const an of document.getAnimations()) { const t = an.effect && an.effect.getComputedTiming(); if (an.playState === 'running' && t && t.iterations !== Infinity) { try { an.finish(); } catch (e) { /* 没法掰的就算了 */ } } } });
const tapAt = async (page, sel, how) => {
  await settle(page); await sleep(120);
  const b = await box(page, sel);
  if (!b || b.w === 0) return '找不到 ' + sel;
  const top = await page.evaluate(([p, s]) => { const e = document.elementFromPoint(p.x, p.y); return e ? (e.closest(s) ? 'self' : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30)) : 'nothing'; }, [b, sel]);
  if (top !== 'self') return '点不到：那个位置上面是 ' + top;
  if (how === 'tap') await page.touchscreen.tap(b.x, b.y); else await page.mouse.click(b.x, b.y);
  return 'ok ' + Math.round(b.w) + '×' + Math.round(b.h);
};
const load = async (page, hash) => { await page.goto(OR + '/?rin=' + Date.now() + (hash || '#/')); await page.waitForLoadState('domcontentloaded'); await sleep(2600); };
const st = (page) => page.evaluate(() => ({ view: App.view, idx: Player.idx, liked: App.isLiked(Player.ep() && Player.ep().id), saved: App.isSaved(Player.ep() && Player.ep().id), playing: Player.playing, sheet: App.sheetMode, open: !document.getElementById('sheet').hidden, pos: +document.querySelector('.slide[data-pos="active"] .prog').getAttribute('aria-valuenow') }));
const errsOf = (page) => page.evaluate(() => (window.__errs || []).slice());
const watch = (page) => page.evaluate(() => { window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('error: ' + (e.message || ''))); window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason))); });
try {
  /* ---------- 电脑大小：鼠标 ---------- */
  const page = tab.playwright;
  await tab.setViewportSize({ width: 1280, height: 800 });
  await load(page);
  await watch(page);
  let r = await tapAt(page, '#btnStart');
  ok('鼠标点「开始刷」', r.startsWith('ok'), r); await sleep(1600);
  let a = await st(page);
  ok('点了就开始刷', a.view === 'feed' && !a.open, JSON.stringify(a));
  const liked0 = a.liked;
  r = await tapAt(page, '.slide[data-pos="active"] [data-act="like"]'); await sleep(400);
  ok('鼠标点点赞按钮', r.startsWith('ok') && (await st(page)).liked === !liked0, r);
  r = await tapAt(page, '.slide[data-pos="active"] [data-act="like"]'); await sleep(300);
  ok('再点一下取消', r.startsWith('ok') && (await st(page)).liked === liked0, r);
  const saved0 = (await st(page)).saved;
  r = await tapAt(page, '.slide[data-pos="active"] [data-act="save"]'); await sleep(400);
  ok('鼠标点稍后看', r.startsWith('ok') && (await st(page)).saved === !saved0, r);
  // 滚轮：往下滚一篇
  const i0 = (await st(page)).idx;
  const mid = await page.evaluate(() => { const r = document.querySelector('.slide[data-pos="active"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(mid.x, mid.y); await sleep(200);
  await page.mouse.wheel(0, 120); await sleep(1300); // 鼠标滚轮一格算一次手势（隔 80 毫秒以上的第二下才算下一次）
  ok('滚轮往下滚：下一篇', (await st(page)).idx === i0 + 1, (await st(page)).idx + '（原来 ' + i0 + '）');
  await page.mouse.wheel(0, -120); await sleep(1300);
  ok('滚轮往上滚：回到上一篇', (await st(page)).idx === i0, (await st(page)).idx);
  // 点标题：打开论文详情；点右上角的叉：关掉
  await sleep(600);
  r = await tapAt(page, '.slide[data-pos="active"] .ttl'); await sleep(700);
  a = await st(page);
  ok('鼠标点标题：打开论文详情', r.startsWith('ok') && a.open && a.sheet === 'detail', r + ' ' + JSON.stringify(a));
  r = await tapAt(page, '#sheetX'); await sleep(500);
  ok('鼠标点面板右上角的叉：关掉', r.startsWith('ok') && !(await st(page)).open, r);
  // 双击画面：点赞（默认开着）
  await sleep(700);
  const l1 = (await st(page)).liked;
  // 画面上哪一块是空的（不在标题、字幕、按钮上）：找一格，按下去就是「点画面」
  const blank = await page.evaluate(() => { const s = document.querySelector('.slide[data-pos="active"]'), r = s.getBoundingClientRect();
    for (const fy of [0.34, 0.42, 0.5, 0.58, 0.64, 0.28]) for (const fx of [0.12, 0.5, 0.88, 0.25, 0.75]) { const x = r.left + r.width * fx, y = r.top + r.height * fy, e = document.elementFromPoint(x, y); if (e && s.contains(e) && !e.closest('button, a[href], [data-act], .ttl, .captions, .meta, .tags, .swipe-hint, .sound-hint')) return { x, y, on: e.className || e.tagName }; }
    return null; });
  ok('找得到一块空画面可以双击', !!blank, blank && blank.on);
  if (blank) await page.mouse.dblclick(blank.x, blank.y); await sleep(600);
  ok('双击画面：点赞', (await st(page)).liked === !l1, JSON.stringify(await st(page)));
  if (blank) await page.mouse.dblclick(blank.x, blank.y); await sleep(600);
  ok('再双击：还是点赞，不会取消（要取消按 L 或者点爱心）', (await st(page)).liked === !l1, (await st(page)).liked);
  // 单击画面：暂停 / 接着播（先等一下看有没有第二下）
  await sleep(700);
  const p1 = (await st(page)).playing;
  if (blank) await page.mouse.click(blank.x, blank.y);
  await sleep(120);
  const early = (await st(page)).playing;
  await sleep(700);
  ok('单击画面：先等一下看有没有第二下，然后暂停', early === p1 && (await st(page)).playing === !p1, early + ' → ' + (await st(page)).playing + '（原来 ' + p1 + '）');
  // 点进度条的一半：跳到中间
  await sleep(900);
  const pb = await page.evaluate(() => { const r = document.querySelector('.slide[data-pos="active"] .prog').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height / 2 }; });
  await page.mouse.click(pb.x, pb.y); await sleep(700);
  const pos = (await st(page)).pos;
  ok('鼠标点进度条的一半：跳到中间附近', pos > 30 && pos < 78, pos);
  // 顶栏：切到星球、歌单、我的，再回刷刷
  for (const [sel, view] of [['[data-view="planets"]', 'planets'], ['[data-view="songs"]', 'songs'], ['[data-view="me"]', 'me']]) {
    r = await tapAt(page, sel); await sleep(900);
    ok('鼠标点顶栏「' + { planets: '星球', songs: '歌单', me: '我的' }[view] + '」', r.startsWith('ok') && (await st(page)).view === view, r + ' → ' + (await st(page)).view);
  }
  r = await tapAt(page, '[data-view="feed"]'); await sleep(900);
  ok('鼠标点顶栏回刷刷页', r.startsWith('ok') && (await st(page)).view === 'feed', r);
  const e1 = await errsOf(page);
  ok('电脑大小：一路点下来页面没报错', e1.length === 0, e1.join('；'));
  out.push('电脑大小：' + n + ' 项到这里');

  /* ---------- 手机大小：手指 ---------- */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const m = await ctx.newPage(), mt = wrap(m), page2 = mt.playwright;
  await load(page2);
  await watch(page2);
  ok('手机大小：横向不溢出', await page2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await page2.evaluate(() => document.documentElement.scrollWidth + ' / ' + innerWidth));
  r = await tapAt(page2, '#btnStart', 'tap'); await sleep(1600);
  ok('手指点「开始刷」', r.startsWith('ok') && (await st(page2)).view === 'feed', r);
  const likedM = (await st(page2)).liked;
  r = await tapAt(page2, '.slide[data-pos="active"] [data-act="like"]', 'tap'); await sleep(400);
  ok('手指点点赞', r.startsWith('ok') && (await st(page2)).liked === !likedM, r);
  r = await tapAt(page2, '.slide[data-pos="active"] [data-act="like"]', 'tap'); await sleep(300);
  ok('手指再点一下取消', (await st(page2)).liked === likedM, r);
  // 小按钮下面那一圈（第 8 天撑出来的）：点在看得见的小按钮下面 6 像素，也算点它
  const below = await page2.evaluate(() => {
    const el = document.querySelector('.slide[data-pos="active"] .tags button[data-act="tag"]');
    if (!el) return null;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.bottom + 6, e = document.elementFromPoint(x, y), a = e && e.closest('[data-act]');
    return { x, y, size: [Math.round(r.width), Math.round(r.height)], mine: !!e && a === el, on: e ? (a ? a.dataset.act : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30)) : 'nothing' };
  });
  if (!below) bad.push('手机大小：没找到标签这个小按钮');
  else {
    out.push('标签小按钮本身 ' + below.size.join('×') + '；它下面 6 像素那一圈：' + (below.mine ? '算它的' : '不算它的，是 ' + below.on));
    await page2.touchscreen.tap(below.x, below.y); await sleep(800);
    const o = await st(page2);
    ok('手指点在小按钮下面那一圈：也算点了它（打开了标签）', below.mine && o.open && o.sheet === 'tag', JSON.stringify(o));
    await page2.evaluate(() => App.closeSheet()); await sleep(400);
  }
  {
  await page2.evaluate(() => App.openSheet(Player.ep())); await sleep(700);
    r = await tapAt(page2, '#sheetX', 'tap'); await sleep(500);
    ok('手指点面板右上角的叉：关掉', r.startsWith('ok') && !(await st(page2)).open, r);
    for (const [sel, view] of [['[data-view="planets"]', 'planets'], ['[data-view="songs"]', 'songs'], ['[data-view="studio"]', 'studio'], ['[data-view="me"]', 'me']]) {
      r = await tapAt(page2, sel, 'tap'); await sleep(sel.indexOf('studio') >= 0 ? 2600 : 900);
      ok('手指点底栏「' + { planets: '星球', songs: '歌单', studio: '创作', me: '我的' }[view] + '」', r.startsWith('ok') && (await st(page2)).view === view, r + ' → ' + (await st(page2)).view);
    }
    r = await tapAt(page2, '[data-view="feed"]', 'tap'); await sleep(900);
    ok('手指点底栏回刷刷页', r.startsWith('ok') && (await st(page2)).view === 'feed', r);
    const e2 = await errsOf(page2);
    ok('手机大小：一路点下来页面没报错', e2.length === 0, e2.join('；'));
  }
  await ctx.close();
} catch (e) {
  bad.push('跑到一半出错：' + String(e && e.stack || e).slice(0, 600));
}
nodeRepl.write(JSON.stringify({ n, bad, out }));
