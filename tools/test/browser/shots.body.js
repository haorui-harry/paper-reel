// 给 README 拍截图：开屏、刷刷页、歌曲版、歌单、星球、创作舱、自己做的作品刷起来。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// 要用 run.mjs 跑（真的浏览器才存得了 jpg）。最好让浏览器用真显卡渲染（PW_ARGS="--use-angle=metal --enable-gpu --ignore-gpu-blocklist"）：
// 软件渲染的时候，顶上那条毛玻璃导航背后会多出一块深色，画面也不如真的好看。
// 默认存到 docs/；mode 给一个目录名（比如 shots）就存到那里，先看一眼再用。
//   mode：'basic' 只拍前五张（不用起假的服务）；'studio' 只拍创作舱（要起两个假的服务，走一遍「一键生成」）；别的或空 = 都拍
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://127.0.0.1:8766');
const up = (path, n) => { const a = path.replace(/\/+$/, '').split('/'); for (let i = 0; i < n; i++) a.pop(); return a.join('/') + '/'; }; // 往上数几层
const ROOT = up(KIT, 3), DIR = /^\w[\w/-]*$/.test(mode || '') ? KIT + mode : ROOT + 'docs'; // 先看一眼的放 tools/test/browser/<目录名>/，定稿的放 docs/
const only = mode === 'basic' || mode === 'studio' ? mode : 'all';
const ev = (fn, arg) => tab.playwright.evaluate(fn, arg);
// 入场动画直接摆到画完的样子：截的是静帧
const finish = () => ev(() => { for (const an of document.getAnimations()) { const t = an.effect && an.effect.getComputedTiming(); if (an.playState === 'running' && t && t.iterations !== Infinity) { try { an.finish(); } catch (e) { /* 没法掰的就算了 */ } } } });
const shot = async (name) => { await finish(); await sleep(400); const p = DIR + '/' + name + '.jpg'; await tab.playwright.screenshot({ path: p, type: 'jpeg', quality: 88 }); out.push(p.slice(ROOT.length)); };
const open = async (hash) => { await tab.goto(OR + '/?shot=' + Date.now() + hash); await tab.playwright.waitForLoadState({ state: 'domcontentloaded' }); await sleep(2800); await finish(); await sleep(300); };
const errs = () => ev(() => (window.__errs || []).slice());
try {
  fs.mkdirSync(DIR, { recursive: true });
  await tab.setViewportSize({ width: 1280, height: 800 });
  if (only !== 'studio') {
    await open('#/');
    await ev(() => { window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('error: ' + (e.message || ''))); window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason))); });
    await shot('start');
    await ev(() => { document.getElementById('btnStart').click(); }); // 和第一次来的人一样：点「开始刷」
    await sleep(2600); await ev(() => Player.pause());
    await shot('feed');
    await ev(() => Player.startSong(Player.idx)); await sleep(2800);
    await shot('song');
    await ev(() => { Player.stopSong(Player.idx, true, true); App.showView('songs'); }); await sleep(1800);
    await shot('songs');
    await ev(() => App.showView('planets')); await sleep(1800);
    await shot('planets');
    const e1 = await errs();
    if (e1.length) out.push('页面报错：' + e1.join('；'));
  }
  if (only !== 'basic') {
    // 创作舱：把 Key 指到两个假的服务上，照第一次来的人那样走一遍（示例试一试 → 出画面 → 存进星球），拍一张整页的
    await tab.goto(OR + '/?shot=' + Date.now() + '#/');
    await tab.playwright.waitForLoadState({ state: 'domcontentloaded' });
    await ev(() => { localStorage.setItem('cosmodog:keys:llm', JSON.stringify({ provider: 'siliconflow', baseUrl: 'http://127.0.0.1:8787/v1', model: 'mock', apiKey: 'test' })); localStorage.setItem('cosmodog:keys:video', JSON.stringify({ provider: 'dashscope', baseUrl: 'http://127.0.0.1:8788', model: 'wan2.7-t2v', apiKey: 'test-video-key' })); localStorage.removeItem('cosmodog:studio:gate'); });
    await open('#/studio');
    await ev(() => { window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('error: ' + (e.message || ''))); window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason))); document.querySelector('#studioBody [data-act="sample"]').click(); });
    await sleep(900);
    await ev(() => { const d = Studio.draft, base = Data.byId('transformer') || Data.list[0]; d.ep.scenes = JSON.parse(JSON.stringify(base.scenes)); d.ep.lyrics = JSON.parse(JSON.stringify(base.lyrics)); d.ep.title_zh = base.title_zh; d.ep.title_en = base.title_en; d.paper = { title: base.title_en, arxiv: base.arxiv, year: base.year }; Studio.persist(); Studio.renderAll(); });
    await sleep(500);
    await ev(() => document.querySelector('#studioBody [data-act="gen-video"]').click());
    for (let i = 0; i < 40; i++) { // 第一次出画面：先停下来看样片、再问一次数字出处，都选「继续」
      await sleep(700);
      const g = await ev(() => ({ gate: Studio.gate, running: !!Studio.busy.video, video: !!Studio.draft.video, skip: !!document.querySelector('#stGate [data-act="gate-skip"]'), go: !!document.querySelector('#stGate [data-act="qa-go"]') }));
      if (g.gate === 'sample' && g.skip) { await ev(() => document.querySelector('#stGate [data-act="gate-skip"]').click()); continue; }
      if (g.gate === 'qa' && g.go) { await ev(() => document.querySelector('#stGate [data-act="qa-go"]').click()); continue; }
      if (!g.gate && !g.running && g.video) break;
    }
    let done = false;
    for (let i = 0; i < 150; i++) { const r = await ev(() => ({ busy: Studio.busy.video, composing: Studio.composing, video: !!Studio.draft.video, status: Studio.status.video })); if (!r.busy && !r.composing && r.video) { done = true; break; } await sleep(1000); }
    out.push(done ? '出画面：好了' : '出画面：等太久，没等到成片');
    await ev(() => { const b = document.querySelector('#studioBody [data-act="save"]'); if (b) b.click(); });
    await sleep(900);
    await ev(() => { const g = document.querySelector('#stGate [data-act="qa-go"]'); if (g) g.click(); });
    await sleep(600);
    await tab.setViewportSize({ width: 1280, height: 1540 });
    await sleep(1200);
    await ev(() => { for (const el of document.querySelectorAll('#studio, #studio *')) if (el.scrollTop) el.scrollTop = 0; window.scrollTo(0, 0); Studio.renderAll(); for (const el of document.querySelectorAll('#studio, #studio *')) if (el.scrollTop) el.scrollTop = 0; });
    await sleep(900);
    await shot('studio');
    await tab.setViewportSize({ width: 1280, height: 800 }); await sleep(500);
    await ev(() => { const b = [...document.querySelectorAll('#studioBody [data-act="play"]')].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); }); await sleep(1800);
    await shot('mine'); // 「去舞台里看」：自己做的这一集进了我的星球，和官方的集一样刷
    const e2 = await errs();
    if (e2.length) out.push('页面报错：' + e2.join('；'));
    await ev(() => { for (const k of Object.keys(localStorage)) if (/^cosmodog:keys:/.test(k)) localStorage.removeItem(k); });
  }
} catch (e) {
  out.push('ERR ' + String(e && e.stack || e).slice(0, 500));
}
return out.join('\n');
