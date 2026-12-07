#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 页面实测的跑法：起一个无头浏览器，把 tools/test/browser/ 里的一份脚本从头跑到尾
 * ------------------------------------------------------------
 *   node tools/test/browser/run.mjs <名字> [这一段的参数]
 *
 * 名字（就是 *.body.js 的文件名去掉后缀）：
 *   local_data          本机数据坏了、存不进去的时候页面怎么兜住；页面自检；「本机空间」
 *                       （太长，分 1 / 1b / 1c / 2 / 3 / 4 / 5 七段，参数写段名）
 *   keyboard            只用键盘走一遍：快捷键、面板里的焦点、Esc、焦点回去、读屏念字幕（按键是脚本送进页面的）
 *   keyboard_real       用真的按键走一遍：浏览器自己挪焦点、回车按原生按钮、Esc、焦点回去
 *   real_input          用真的鼠标和手指点一遍：点得到、滚轮翻篇、小按钮旁边那一圈也算
 *   touch_targets       手指点得中点不中：三个手机宽度下每个能点的地方够不够大、有没有被挡住
 *   update_prompt       有新版本时的提示（自己起一个小代理来造「新版本」）
 *   feed_regression     刷刷页到创作舱的全量回归（要起两个假的服务）
 *   run_feed            全量回归，并且和基线逐项对照（要起两个假的服务；参数 save = 存成新基线，390x844 = 换窗口大小，390x844save = 给这个窗口大小存基线）
 *   generate_regression 一键生成（接在全量回归后面跑）
 *   shots              给 README 拍截图，存到 docs/（basic = 只拍前五张，不用起假服务；要起两个假的服务）
 *
 * 要装的：Node 18 以上、playwright-core 和它的无头浏览器——
 *   npm i -D playwright-core && npx playwright-core install chromium-headless-shell
 * 这个仓库不带 package.json。不想装进仓库的话，装到别处再用环境变量指过来：
 *   PLAYWRIGHT_CORE=/别处/node_modules/playwright-core   PLAYWRIGHT_BROWSERS_PATH=/别处/browsers
 *
 * 页面从哪来：环境变量 ORIGIN（默认 http://127.0.0.1:8766）。这个地址上要是没有服务，就自己起一个
 *   （python3 serve.py 8766 --no-open），全量回归要的两个假服务（8787、8788）没起的话也自己起；跑完都关掉。
 * 跑完按「有没有没通过的项、页面有没有报错」给退出码。脚本里要发的截图存到 tools/test/browser/out/。
 * ============================================================ */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..');
const name = process.argv[2];
if (!name) { console.log(readFileSync(new URL('./README.md', import.meta.url), 'utf8')); process.exit(2); }
const arg = process.argv[3] || '';
const ORIGIN = (process.env.ORIGIN || 'http://127.0.0.1:8766').replace(/\/+$/, '');
const port = Number(new URL(ORIGIN).port || 80);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 这个端口上有没有人在听 */
const taken = (p) => new Promise((yes) => { const s = createServer(); s.once('error', () => yes(true)); s.once('listening', () => s.close(() => yes(false))); s.listen(p, '127.0.0.1'); });

const kids = [];
/** 这个端口上没人听才起；起来以后等它开始听 */
const start = async (p, cmd, args) => {
  if (await taken(p)) return false;
  const k = spawn(cmd, args, { cwd: ROOT, stdio: 'ignore' });
  kids.push(k);
  for (let i = 0; i < 80 && (await taken(p)); i++) await sleep(250);
  return true;
};
const stopAll = () => { for (const k of kids) { try { k.kill('SIGTERM'); } catch (e) { /* 已经退了 */ } } };
process.on('exit', stopAll);
process.on('SIGINT', () => { stopAll(); process.exit(130); });

let pw;
try { pw = await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(join(process.env.PLAYWRIGHT_CORE, 'index.mjs')).href : 'playwright-core'); }
catch (e) { console.error('找不到 playwright-core。装法（或者用环境变量 PLAYWRIGHT_CORE 指到装好的那一处）见这个文件的开头。\n' + e.message); process.exit(2); }

const needsMocks = /regression|run_feed/.test(name) || (name === 'shots' && arg !== 'basic'); // 拍创作舱那一张要真的走一遍出片
const started = [];
try {
  if (await start(port, 'python3', ['serve.py', String(port), '--no-open'])) started.push('页面服务 :' + port);
  if (needsMocks) { if (await start(8787, 'python3', ['tools/mock_llm.py', '--port', '8787', '--fast'])) started.push('假的文本模型 :8787'); if (await start(8788, 'python3', ['tools/mock_video_agent.py', '--port', '8788', '--fast'])) started.push('假的视频服务 :8788'); }
} catch (e) { console.error('起服务没成：' + e.message + '\n可以先自己起好（python3 serve.py 8766 --no-open），再跑这个。'); stopAll(); process.exit(2); }
if (started.length) console.log('（自己起了：' + started.join('、') + '；跑完会关掉）');

const browser = await pw.chromium.launch({ headless: true, args: (process.env.PW_ARGS || '').split(' ').filter(Boolean) }); // PW_ARGS：想给浏览器加启动参数的话
let fails = 0;
// update_prompt 要一个「新版本」：起一个小代理，页面还是那个页面，只是它的 /__bump 被访问一次，之后取到的 sw.js 版本号就变一位。
// 浏览器取缓存脚本不经过自动化工具的改写，所以只能这样造。端口号作为这一段的 mode 交给脚本
let proxy = null, via = '';
if (name === 'update_prompt') {
  const http = await import('node:http'), target = 'http://127.0.0.1:' + port;
  let bump = false;
  proxy = http.createServer(async (req, res) => {
    if (req.url.startsWith('/__bump')) { bump = true; res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
    try {
      const hd = { ...req.headers }; for (const k of ['host', 'connection', 'content-length']) delete hd[k];
      const r = await fetch(target + req.url, { headers: hd });
      const h = Object.fromEntries(r.headers);
      for (const k of ['transfer-encoding', 'connection', 'content-length']) delete h[k];
      if (new URL(req.url, target).pathname === '/sw.js' && bump) {
        const body = (await r.text()).replace(/const VERSION = '([0-9a-f]+)'/, (m, v) => "const VERSION = '" + (v[0] === '0' ? '1' : '0') + v.slice(1) + "'");
        res.writeHead(200, { 'content-type': h['content-type'] || 'text/javascript', 'cache-control': h['cache-control'] || 'no-cache' }); res.end(body); return;
      }
      res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { res.writeHead(502); res.end(); }
  });
  await new Promise((yes) => proxy.listen(0, '127.0.0.1', yes));
  via = String(proxy.address().port);
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e && e.message || e)));
  const body = readFileSync(join(HERE, name + '.body.js'), 'utf8');
  let shots = 0;
  const emit = async (buf) => { mkdirSync(join(HERE, 'out'), { recursive: true }); shots++; const p = join(HERE, 'out', name + (arg ? '-' + arg : '') + '-' + shots + '.png'); writeFileSync(p, buf); return p; };
  // 脚本是按「一个标签页」写的：和自动化工具自己的那套名字对齐一下
  // 等页面加载那一下，脚本里写的是 waitForLoadState({ state: '…' })：换成这里认的写法
  const playwright = new Proxy(page, { get: (t, k) => (k === 'waitForLoadState' ? (a, b) => (a && typeof a === 'object' ? t.waitForLoadState(a.state, a) : t.waitForLoadState(a, b)) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
  const tab = { playwright, goto: (u) => page.goto(u), setViewportSize: (v) => page.setViewportSize(v), screenshot: () => page.screenshot(), url: () => page.url() };
  const printed = [];
  globalThis.nodeRepl = { write: (s) => { printed.push(String(s)); process.stdout.write(String(s) + '\n'); }, emitImage: emit };
  const run = new Function('tab', 'fs', 'browser', 'mode', 'emit', 'KIT', 'ORIGIN', 'return (async () => {' + body + '\n})()');
  const fs = await import('node:fs');
  // 一键生成的回归接在全量回归后面（要它留下的作品、Key 和页面）：先不声不响把全量回归跑一遍
  if (name === 'generate_regression') {
    const pre = readFileSync(join(HERE, 'feed_regression.body.js'), 'utf8');
    await new Function('tab', 'fs', 'browser', 'mode', 'emit', 'KIT', 'ORIGIN', 'return (async () => {' + pre + '\n})()')(tab, fs, browser, '', emit, HERE + '/', ORIGIN);
    console.log('（全量回归先跑了一遍，接着跑一键生成）');
  }
  const out = await run(tab, fs, browser, via || arg, emit, HERE + '/', ORIGIN);
  if (out !== undefined && out !== null) { const text = typeof out === 'string' ? out : JSON.stringify(out, null, 1); console.log(text); printed.push(text); }
  // 数一数没通过的：脚本自己报的（RESULT 那一行、bad 清单），和回归那种一步步的原始结果
  /** 一份结果里没通过的有几项 */
  const count = (r) => {
    if (!r || typeof r !== 'object') return;
    if (typeof r.bad === 'number') fails += r.bad;
    if (Array.isArray(r.bad)) fails += r.bad.length;
    for (const k of ['tiny', 'covered', 'over']) if (r[k] > 0) fails += r[k];
    if (r.unnamed) fails++;
    if (Array.isArray(r.steps)) {
      const bad = r.steps.filter((s) => typeof s[1] === 'string' && s[1].indexOf('EVAL-ERROR') === 0);
      console.log('steps ' + r.steps.length + '，在页面里出错的 ' + bad.length + ' 步，页面报错 ' + (r.errors || []).length + ' 条');
      fails += bad.length + (r.errors || []).length;
    }
  };
  for (const line of printed.join('\n').split('\n')) {
    for (const m of line.matchAll(/RESULT (\{.*\})/g)) { try { count(JSON.parse(m[1])); } catch (e) { /* 不是 JSON 就不管 */ } }
    try { count(JSON.parse(line)); } catch (e) { /* 不是 JSON 就不管 */ }
  }
  count(out);
  if (errors.length) { console.log('页面报错 ' + errors.length + ' 条（前面 ' + Math.min(5, errors.length) + ' 条）：\n  ' + errors.slice(0, 5).join('\n  ')); fails += errors.length; }
  if (shots) console.log('截图 ' + shots + ' 张，在 tools/test/browser/out/');
  console.log(fails ? '\n没通过 ' + fails + ' 项。' : '\n都通过了。');
} catch (e) {
  console.error('跑到一半出错：' + String(e && e.stack || e)); fails++;
} finally { await browser.close().catch(() => {}); if (proxy) await new Promise((yes) => proxy.close(() => yes())); }
stopAll();
process.exit(fails ? 1 : 0);
