// 第 8 天：无障碍体检——没有名字的按钮、太小的点按目标、横向溢出。body of async (tab, fs, browser, mode)
// mode 可以给宽度列表（比如 '320,360,390'），默认三个都查。每个宽度把几个页面和面板各摆一遍（面板比屏幕长的滚一遍），把问题列出来。返回一段文字。

// 页面从哪来：跑的人给的 ORIGIN；没给就用原来的写法
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://localhost.:8766');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const widths = (mode && mode.split(',').map((x) => Number(x)).filter(Boolean)) || [320, 360, 390];
const out = [];
const audit = () => tab.playwright.evaluate(() => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null; if (el.closest('[hidden], [inert]')) return null; if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null; return r; };
  const name = (el) => { const lb = el.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (t) return t; } return (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || (el.labels && [...el.labels].map((l) => l.textContent).join(' ')) || el.textContent || (el.querySelector('img[alt]') || {}).alt || (el.querySelector('svg title') || {}).textContent || '').replace(/\s+/g, ' ').trim(); };
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (el.dataset.act ? '[act=' + el.dataset.act + ']' : '') + (el.dataset.x ? '[x=' + el.dataset.x + ']' : '') + (el.dataset.view ? '[view=' + el.dataset.view + ']' : '') + (el.dataset.sx !== undefined ? '[sx]' : '') + (el.dataset.sc ? '[sc]' : '');
  const sel = 'button, a[href], input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
  const unnamed = [], small = [], tiny = [], inline = [], covered = [];
  const bars = [...document.querySelectorAll('.tabbar, .topbar, .toast, .pv-bar')].filter((el) => el.getBoundingClientRect().height && !el.closest('[hidden]') && getComputedStyle(el).position === 'fixed').map((el) => el.getBoundingClientRect()); // 固定在屏幕上的横条：从它们底下滚过去的时候不算
  for (const el of document.querySelectorAll(sel)) {
    const r = vis(el); if (!r) continue;
    if (r.bottom < -2 || r.top > vh + 2) continue; // 不在眼前的先不管（滚一滚都会到眼前，所以每个面板多量几个滚动位置）
    if (!name(el)) unnamed.push(desc(el));
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, at = (x, y) => { if (x < 0 || y < 0 || x >= vw || y >= vh) return null; return document.elementFromPoint(x, y); };
    const own = (e, x, y) => !!e && (e === el || el.contains(e));
    if (!own(at(cx, cy), cx, cy)) continue; // 正中间都点不到：是被别的东西整个盖住了（比如歌曲版盖住了底下的标题）、或者这会儿正被底栏挡着——换个滚动位置再量
    if (bars.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom + 12 && r.bottom > b.top - 12)) continue; // 这一屏正压在底栏、顶栏底下：滚一滚就不压着了，换个滚动位置再量
    { let edge = false; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (o.overflowX !== 'visible' || o.overflowY !== 'visible') { const scroll = /auto|scroll/.test(o.overflowX + o.overflowY), m = scroll ? 24 : 3, pr = p.getBoundingClientRect(); if (r.top < pr.top + m || r.bottom > pr.bottom - m || r.left < pr.left + m || r.right > pr.right - m) { edge = true; break; } } } if (edge) continue; } // 离滚动区域的边很近：能点的范围这一屏被边切掉一截，换个滚动位置再量；不动的裁切边只让 3 像素，那才是真会被切掉的
    // 本身够大的也要查：四条边的中点（往里 2 像素）是不是都点得到自己——够大但被别的东西压住一角，也不算数
    { const hw = r.width / 2 - 2, hh = r.height / 2 - 2, pts = [[0, -hh], [0, hh], [-hw, 0], [hw, 0]], bad = pts.map(([dx, dy]) => { const e = at(cx + dx, cy + dy); return own(e, cx + dx, cy + dy) ? null : (e ? desc(e) : '屏幕外'); }).filter(Boolean); if (bad.length) covered.push(desc(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' 被 ' + bad.join('、') + ' 压着'); }
    const m = Math.min(r.width, r.height);
    if (m >= 42) continue;
    // 文稿里夹在句子当中的术语、正文里的链接：WCAG 2.5.8 的「正文里」豁免；单列一行，不算不达标
    const isInline = el.tagName === 'BUTTON' && el.classList.contains('term') || el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    const hit = (x, y) => own(at(x, y), x, y);
    const reach = (dx, dy, from) => { let n = 0; for (let k = 2; k <= 48; k += 2) { if (!hit(cx + dx * (from + k), cy + dy * (from + k))) break; n = k; } if (n < 48 && n > 0 && hit(cx + dx * (from + n + 1), cy + dy * (from + n + 1))) n++; return n; };
    const ext = [reach(-1, 0, r.width / 2), reach(1, 0, r.width / 2), reach(0, -1, r.height / 2), reach(0, 1, r.height / 2)];
    const ew = r.width + ext[0] + ext[1], eh = r.height + ext[2] + ext[3];
    if (Math.min(ew, eh) < 42) { // 量出来总比真的少一两像素（两像素两像素地往外试），所以 42 就算够 44
      const row = desc(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' → 点得中 ' + Math.round(ew) + 'x' + Math.round(eh);
      (isInline ? inline : Math.min(ew, eh) < 24 ? tiny : small).push(row);
    }
  }
  const over = [];
  if (document.documentElement.scrollWidth > vw + 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.right <= vw + 1 || !vis(el)) continue;
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { if (p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } } p = p.parentElement; }
      if (!clipped) over.push(el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '') + (el.id ? '#' + el.id : '') + ' 右边 ' + Math.round(r.right));
      if (over.length >= 6) break;
    }
  }
  return { vw, scrollW: document.documentElement.scrollWidth, over, unnamed, small, tiny, inline, covered };
});
const scrollAll = async (label, bag) => {
  // 面板和页面都可能比屏幕长：滚一遍，把每一屏的点按目标都量到（被底栏挡着的，滚过去就量得到了）
  for (let i = 0; i < 8; i++) {
    // 先把入场动画直接掰到画完的样子（按钮从小变大的那一瞬间量出来的尺寸不算）。标签页在后台不出帧，动画会停在半路，等是等不到的
    await tab.playwright.evaluate(() => { for (const an of document.getAnimations()) { const t = an.effect && an.effect.getComputedTiming(); if (an.playState === 'running' && t && t.iterations !== Infinity) { try { an.finish(); } catch (e) { /* 没法掰的就算了 */ } } } });
    await sleep(80);
    const a = await audit();
    bag.over[label + ' ' + a.vw] = a.scrollW > a.vw + 1 ? a.scrollW - a.vw : 0;
    if (a.over.length) (bag.overEls[label + ' ' + a.vw] = bag.overEls[label + ' ' + a.vw] || []).push(...a.over.slice(0, 3));
    for (const u of a.unnamed) (bag.unnamed[u] = bag.unnamed[u] || new Set()).add(label + '@' + a.vw);
    for (const s of a.small) { const mm = /点得中 (\d+)x(\d+)/.exec(s), k = s.split(' →')[0], sz = Math.min(Number(mm[1]), Number(mm[2])), cur = bag.small[k]; if (!cur || sz < cur.min) bag.small[k] = { min: sz, at: label + '@' + a.vw, txt: s.split(' → ')[1] }; }
    for (const s of a.tiny) bag.tiny.add(s + '（' + label + '@' + a.vw + '）');
    for (const s of a.covered) bag.covered.add(s + '（' + label + '@' + a.vw + '）');
    for (const s of a.inline) bag.inline.add(s.split(' →')[0] + '（' + label + '@' + a.vw + '）');
    const moved = await tab.playwright.evaluate(() => { const sc = [...document.querySelectorAll('.sheet-panel:not([hidden]), .page.on, .view.on')].filter((el) => el.scrollHeight > el.clientHeight + 4); let did = 0; for (const el of sc) { const b = el.scrollTop; el.scrollTop = el.scrollTop + innerHeight * 0.8; if (el.scrollTop !== b) did++; } if (!did && document.scrollingElement.scrollHeight > innerHeight + 4) { document.scrollingElement.scrollTop += innerHeight * 0.8; did = document.scrollingElement.scrollTop ? 1 : 0; } return did; });
    if (!moved) break;
    await sleep(120);
  }
};
const bag = { over: {}, overEls: {}, unnamed: {}, small: {}, tiny: new Set(), inline: new Set(), covered: new Set() };
try {
  const load = async () => { await tab.goto(OR + '/?a11y=' + Date.now() + '#/'); await tab.playwright.waitForLoadState({ state: 'domcontentloaded' }); await sleep(2000); };
  await load();
  await tab.playwright.evaluate(() => { localStorage.setItem('cosmodog:keys:llm', JSON.stringify({ provider: 'siliconflow', baseUrl: 'http://127.0.0.1:8787/v1', model: 'mock', apiKey: 'test' })); document.querySelector('#btnStart').click(); });
  await sleep(1500);
  for (const w of widths) {
    await tab.setViewportSize({ width: w, height: 740 });
    await sleep(400);
    // 视口偶尔会被面板的实际宽度卡住（要 390、给的是 354）：再要一次、重开页面；还不对就照实记下来
    if (Math.abs((await tab.playwright.evaluate(() => innerWidth)) - w) > 2) { await tab.setViewportSize({ width: w, height: 740 }); await sleep(400); await load(); }
    const got = await tab.playwright.evaluate(() => innerWidth);
    if (Math.abs(got - w) > 2) out.push('注意：宽度要的是 ' + w + '，页面实际拿到的是 ' + got);
    const seed = 'Data.list.find((e) => e.lyrics)';
    const go = async (label, js, wait) => { await tab.playwright.evaluate(js); await sleep(wait || 800); await scrollAll(label, bag); };
    await tab.playwright.evaluate((s) => { App.showView('feed'); App.startFeed({ seed: eval(s) }); }, seed);
    await sleep(1800);
    await scrollAll('刷刷页', bag);
    await go('歌曲版', new Function('const b = document.querySelector(\'.slide[data-pos="active"] [data-act="song"]\'); if (b) b.click();'), 1500);
    await go('考一考', new Function('App.showQuiz(Player.idx);'), 700);
    await tab.playwright.evaluate((s) => App.startFeed({ seed: eval(s) }), seed);
    await sleep(1500);
    for (const v of ['planets', 'songs', 'me', 'studio']) await go(v === 'planets' ? '星球页' : v === 'songs' ? '歌单' : v === 'me' ? '我的' : '创作舱', new Function('App.showView(\'' + v + '\')'), v === 'studio' ? 2000 : 600);
    const ep = 'Data.byId(\'transformer\')';
    await go('详情', new Function('App.showView(\'feed\'); App.openSheet(' + ep + ');'), 700);
    await go('文稿', new Function('App.closeSheet(); App.openScript(' + ep + ');'), 700);
    await go('术语', new Function('App.closeSheet(); App.openTerms();'), 700);
    await go('关于', new Function('App.closeSheet(); App.openAbout();'), 500);
    await go('带走卡', new Function('App.closeSheet(); App.openCard(' + ep + ');'), 900);
    await go('分享', new Function('App.closeSheet(); App.openShare(' + ep + ');'), 700);
    await go('真人声', new Function('App.closeSheet(); App.openVoice();'), 700);
    await go('标签', new Function('App.closeSheet(); App.openTag(\'注意力机制\', ' + ep + ');'), 700);
    await go('术语条', new Function('App.closeSheet(); App.openTerm(\'transformer\', \'term\');'), 700);
    await go('歌', new Function('App.closeSheet(); App.openSong(\'transformer\');'), 900);
    await go('搜索', new Function('App.closeSheet(); App.showView(\'me\'); App.focusSearch();'), 700);
    await go('快捷键表', new Function('App.closeSheet(); App.showView(\'feed\'); App.openHelp();'), 500);
    await go('Key 设置', new Function('App.closeSheet(); App.showView(\'studio\'); Studio.openKeys(\'llm\');'), 1200);
    await tab.playwright.evaluate(() => { App.closeSheet(); App.showView('feed'); });
    await tab.setViewportSize({ width: 1280, height: 800 });
    await sleep(300);
  }
  const fmt = (m) => Object.keys(m).length;
  out.push('没有名字的可点元素（去重 ' + fmt(bag.unnamed) + ' 个）:');
  for (const [k, v] of Object.entries(bag.unnamed)) out.push('  ' + k + '   ← ' + [...v].slice(0, 4).join('，'));
  out.push('点得中的范围不到 24 像素的（无障碍 AA 的底线；' + bag.tiny.size + ' 条）: ' + (bag.tiny.size ? [...bag.tiny].join('；') : '没有'));
  out.push('点得中的范围 24～41 像素的（够 AA、不到 44；本身 → 实际能点到的；去重 ' + fmt(bag.small) + ' 个）:');
  for (const [k, v] of Object.entries(bag.small).sort((x, y) => x[1].min - y[1].min)) out.push('  ' + k + '   → ' + v.txt + '（最小的一次 ' + v.at + '）');
  out.push('正文里的小目标（豁免，只记一笔；' + bag.inline.size + ' 条）: ' + [...bag.inline].slice(0, 8).join('；'));
  const overs = Object.entries(bag.over).filter(([, n]) => n > 0);
  out.push('够大却被压住一角的（' + bag.covered.size + ' 条）: ' + (bag.covered.size ? [...bag.covered].join('；') : '没有'));
  out.push('横向溢出: ' + (overs.length ? overs.map(([k, n]) => k + ' 多出 ' + n + 'px').join('；') : '没有'));
  for (const [k, v] of Object.entries(bag.overEls)) out.push('  ' + k + ': ' + v.join(' | '));
  out.push('RESULT ' + JSON.stringify({ widths, unnamed: fmt(bag.unnamed), tiny: bag.tiny.size, small: fmt(bag.small), covered: bag.covered.size, over: overs.length }));
} catch (e) { out.push('ERR ' + (e && e.stack || e)); }
return out.join('\n');
