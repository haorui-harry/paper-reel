// 有新版本时的提示：离线缓存有了新版本，页面自己去问，新版本装好、接管页面，顶上提示「刷新一下」；刷新过以后不再提示。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// run.mjs 为这一份起一个小代理（页面还是那个页面），把代理的端口号当 mode 传进来：第一次打开、离线缓存装好以后，访问一下 /__bump，
// 之后取到的 sw.js 版本号就变了一位。没有代理的（内置浏览器那套）：得先把仓库里 sw.js 的版本号改一位再跑，跑完 node tools/release.mjs 还原。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], bad = [];
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) bad.push(name + (detail !== undefined ? '：' + detail : '')); };
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://127.0.0.1:8766');
const pw = tab.playwright, VIA = /^\d+$/.test(mode || '') ? 'http://127.0.0.1:' + mode : '', BASE = VIA || OR;
const state = () => pw.evaluate(() => ({ ctrl: !!navigator.serviceWorker.controller, toast: (document.querySelector('#toast') || {}).textContent || '', shown: !!document.getElementById('toast') && document.getElementById('toast').classList.contains('show'), ready: App.updateReady, upd: window.__upd }));
let made = false;
try {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await tab.goto(BASE + '/?upd=' + Date.now() + '#/');
  await pw.waitForLoadState({ state: 'domcontentloaded' });
  await sleep(3500);
  const before = await state();
  out.push('之前 ' + JSON.stringify(before));
  ok('第一次打开：离线缓存装好、接管了这个页面，还没有「新版本」这回事', before.ctrl === true && !before.ready && !before.shown, JSON.stringify(before));
  if (VIA) { try { const r = await fetch(VIA + '/__bump'); made = r.ok; } catch (e) { made = false; } } // 从这里起，sw.js 是「新版本」
  await pw.evaluate(() => { window.__upd = null; navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => { window.__upd = 'asked'; }, (e) => { window.__upd = 'ERR ' + e; }); });
  let seen = null;
  for (let i = 0; i < 120; i++) { await sleep(250); seen = await state(); if (seen.ready || /ERR/.test(String(seen.upd))) break; }
  out.push('之后 ' + JSON.stringify(seen));
  if (!made) out.push('（没有代理：仓库里的 sw.js 得先改过一位版本号，才看得到提示）');
  ok('页面自己去问：问成了', seen.upd === 'asked', seen.upd);
  ok('有新版本：装好以后顶上提示「刷新一下」', made && seen.ready === true && seen.shown === true && /新版本/.test(seen.toast) && /刷新/.test(seen.toast), JSON.stringify(seen));
  // 刷新之后：页面被新版本接管，提示不再出现
  await tab.goto(BASE + '/?upd=' + Date.now() + '#/');
  await pw.waitForLoadState({ state: 'domcontentloaded' });
  await sleep(3000);
  const after = await state();
  out.push('刷新之后 ' + JSON.stringify(after));
  ok('刷新过以后：被新版本接管，不再提示', after.ctrl === true && !after.ready && !after.shown, JSON.stringify(after));
} catch (e) {
  bad.push('跑到一半出错：' + String(e && e.stack || e).slice(0, 500));
}
nodeRepl.write(JSON.stringify({ n, bad, out }));
