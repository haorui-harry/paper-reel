#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 发布前打包
 * ------------------------------------------------------------
 * 改过内容或代码之后、上线之前运行一次：
 *
 *   node tools/release.mjs                            本机预览用：卡片图写相对地址
 *   node tools/release.mjs --base https://你的域名/    上线用：分享页和首页的卡片图写绝对地址（贴到微信 / QQ / X 里才显示预览图），
 *                                                      再生成订阅源、论文清单、sitemap 和 robots.txt
 *   node tools/release.mjs --check                     只检查 sw.js 是不是最新的（改了文件却忘了重新运行，它会报错）
 *
 * 它做四件事：
 *   1. 每一集生成一个分享页 ep/<id>.html —— 贴到聊天里有标题、简介和卡片图，
 *      人点开会跳回 app 的 #/ep/<id>（链接里带着 #at=<秒> 的，接着传过去，从那一镜开始播）；
 *      卡片图 og/<id>.jpg 由 tools/build_cards.py 画（需要 Pillow），右下角写站点的地址；首页的卡片图地址也跟着换成绝对的
 *   2. 生成 js/share-pages.js：告诉 app 哪些集有分享页，复制链接时优先用它
 *   3. 带了 --base 才做：给机器读的清单（tools/feeds.mjs）—— 订阅源 feed.xml、论文清单 feed-papers.json、
 *      sitemap.xml、robots.txt，再往每个分享页里放一段结构化信息（schema.org）。清单里的地址必须是站点的绝对地址，所以不给 --base 不生成
 *   4. 生成 sw.js：离线缓存的文件清单，版本号是这些文件内容的哈希（内容一变，缓存自动换新）
 * ============================================================ */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { loadData, buildRss, buildJson, buildSitemap, jsonLd } from './feeds.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const BASE = argv.includes('--base') ? argv[argv.indexOf('--base') + 1].replace(/\/?$/, '/') : '';
const CHECK = argv.includes('--check'); // 只检查 sw.js 是不是最新的：什么都不写
/** 卡片图的地址：给了 --base 就是绝对的；没给就按分享页的位置写相对路径 */
const imgUrl = (p) => (BASE ? BASE + p : '../' + p);

/* ---------- 读出全部剧集（星球文件 + 每日更新包） ---------- */
const DATA = loadData(ROOT); // 和网页上看到的完全一致：只收能播的集、只收最近几天的更新包，重名的只认先来的
const { episodes: EPISODES, albums: ALBUMS, estSeconds } = DATA;
const list = EPISODES.map((ep) => { const a = ALBUMS[ep.album]; return { id: ep.id, title: ep.title_zh, evidence: ep.evidence, album: a.title, color: a.color, color2: a.color2, planet: a.planet, ep: ep.ep, secs: Math.round(estSeconds(ep)) /* 和网页上算的一模一样 */, lyrics: !!ep.lyrics, venue: ep.venue || '', year: ep.year, tags: ep.tags || [] }; });

/* ---------- 给机器读的清单（tools/feeds.mjs）：地址要写站点的绝对地址，所以带了 --base 才做 ---------- */
const now = new Date();
const feeds = BASE && !CHECK ? {
  rss: buildRss({ ...DATA, base: BASE, now }),
  json: JSON.stringify(buildJson({ ...DATA, base: BASE, generatedAt: now }), null, 1),
  sitemap: buildSitemap({ base: BASE, episodes: EPISODES, files: ['feed.xml', 'feed-papers.json'], lastmod: now }),
} : null;
/** 分享页 <head> 里的结构化信息（schema.org）：搜索引擎认得这是一集多长的讲解、讲的是哪篇论文 */
const ldOf = (ep) => (feeds ? jsonLd(ep, { albums: ALBUMS, base: BASE, thumbnail: cards ? 'og/' + ep.id + '.jpg' : '', estSeconds }).html : '');

/* ---------- 卡片图 ---------- */
let cards = false;
if (!argv.includes('--no-cards') && !CHECK) {
  const at = BASE ? new URL(BASE) : null;
  const host = at ? at.host + at.pathname.replace(/\/+$/, '') : ''; // 站点放在子目录里时（比如 GitHub Pages 的项目页）连路径一起写：只写域名会找错地方
  const py = spawnSync('python3', [join(ROOT, 'tools/build_cards.py')], { input: JSON.stringify({ outDir: 'og', host, eps: [{ id: 'default', title: '宇宙狗 · 论文串烧', evidence: '把 AI 论文做成一分钟的竖屏讲解，外加一首歌。一个方向一颗星球，一篇论文一集，上滑连刷。', album: '刷论文，像刷短视频一样', color: '#D8FF3E', color2: '#9DB520', planet: ['#F6FFD0', '#B9E62A', '#62740A'], ep: 1, secs: 60, lyrics: true, venue: '' }, ...list] }), encoding: 'utf8', maxBuffer: 1 << 26 });
  if (py.status === 0) cards = true;
  else console.log(`! 卡片图没有生成（${(py.stderr || py.stdout || '').trim().split('\n').pop() || 'python3 / Pillow 不可用'}），分享页照样能用，只是没有配图。\n  装好 Pillow 后重新运行：pip3 install Pillow`);
}

/* ---------- 分享页 ---------- */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const page = (ep, ld = '') => `<!doctype html>
<!-- 由 tools/release.mjs 生成，不要手改。贴出链接时，聊天软件读的是这一页；人打开会跳回 app。 -->
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(ep.title)} · 宇宙狗论文串烧</title>
<meta name="description" content="${esc(ep.evidence)} ${ep.secs} 秒讲明白${ep.lyrics ? '，还有一首歌' : ''}。">
<meta name="theme-color" content="#05060F">
<meta property="og:type" content="article">
<meta property="og:locale" content="zh_CN">
<meta property="og:site_name" content="宇宙狗 · 论文串烧">
<meta property="og:title" content="${esc(ep.title)}">
<meta property="og:description" content="${esc(ep.evidence)}">
${cards ? `<meta property="og:image" content="${esc(imgUrl('og/' + ep.id + '.jpg'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
` : ''}<meta name="twitter:card" content="${cards ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(ep.title)}">
<meta name="twitter:description" content="${esc(ep.evidence)}">
${ld}<link rel="icon" href="../assets/logo.svg">
<style>
  html, body { margin: 0; min-height: 100%; background: #05060F; color: #F0F3FF; font: 16px/1.7 -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
  main { box-sizing: border-box; max-width: 640px; margin: 0 auto; padding: 28px 20px 48px; }
  img { display: block; width: 100%; height: auto; border-radius: 18px; border: 1px solid rgba(255,255,255,.1); }
  h1 { margin: 22px 0 8px; font-size: 26px; line-height: 1.35; }
  p { margin: 0 0 22px; color: #A8AFC4; }
  a { display: block; padding: 14px 22px; border-radius: 999px; background: #D8FF3E; color: #1A2200; font-weight: 700; text-align: center; text-decoration: none; }
</style>
</head>
<body>
<main>
  ${cards ? `<img src="../og/${esc(ep.id)}.jpg" width="1200" height="630" alt="${esc(ep.title)}">` : ''}
  <h1>${esc(ep.title)}</h1>
  <p>${esc(ep.evidence)} ${ep.secs} 秒讲明白${ep.lyrics ? '，还有一首歌' : ''}。${ep.venue ? esc(ep.venue) : ''}</p>
  <a id="go" href="../#/ep/${esc(ep.id)}">打开宇宙狗，刷这一集</a>
</main>
<script>var at = /[#&?]at=(\\d{1,6})/.exec(location.hash + '&' + location.search), tail = at ? '/at/' + at[1] : ''; document.getElementById('go').href = '../#/ep/${esc(ep.id)}' + tail; location.replace('../#/ep/${esc(ep.id)}' + tail);</script>
</body>
</html>
`;
if (!CHECK) { // --check 只检查，不改任何文件
rmSync(join(ROOT, 'ep'), { recursive: true, force: true }); // 旧分享页（已经下架的集）一并清掉
mkdirSync(join(ROOT, 'ep'), { recursive: true });
EPISODES.forEach((ep, i) => writeFileSync(join(ROOT, 'ep', ep.id + '.html'), page(list[i], ldOf(ep))));
for (const f of existsSync(join(ROOT, 'og')) ? readdirSync(join(ROOT, 'og')) : []) if (f.endsWith('.jpg') && f !== 'default.jpg' && !list.some((ep) => ep.id === f.slice(0, -4))) rmSync(join(ROOT, 'og', f));
}

/* ---------- 订阅源、论文清单、sitemap、robots ---------- */
if (feeds) {
  writeFileSync(join(ROOT, 'feed.xml'), feeds.rss);
  writeFileSync(join(ROOT, 'feed-papers.json'), feeds.json);
  writeFileSync(join(ROOT, 'sitemap.xml'), feeds.sitemap);
  writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
}

/* ---------- 首页的卡片图 ---------- */
// 聊天软件读的是图片的完整地址：带 --base 时把首页的 og:image 换成站点的绝对地址；不带时换回相对地址（本机预览）
if (!CHECK) {
  const file = join(ROOT, 'index.html'), html = readFileSync(file, 'utf8');
  const out = html.replace(/(<meta property="og:image" content=")[^"]*(")/, (m, a, b) => a + (BASE ? BASE + 'og/default.jpg' : 'og/default.jpg') + b);
  if (out !== html) writeFileSync(file, out);
}

/* ---------- share-pages.js ---------- */
if (!CHECK) writeFileSync(join(ROOT, 'js/share-pages.js'), `/* 由 tools/release.mjs 生成，不要手改：有分享页的集。复制链接时优先用分享页（贴到聊天里有卡片），其余用 #/ep/<id>。 */\nconst SHARE_PAGES = new Set(${JSON.stringify(cards ? list.map((ep) => ep.id) : [])});\n`);

/* ---------- sw.js ---------- */
const walk = (dir) => (existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)).filter((f) => !f.startsWith('.')).map((f) => dir + '/' + f) : []);
const CORE = ['index.html', 'manifest.webmanifest', 'css/style.css', 'css/depth.css', 'js/share-pages.js',
  ...readdirSync(join(ROOT, 'js')).filter((f) => f.endsWith('.js') && f !== 'share-pages.js').map((f) => 'js/' + f),
  ...walk('js/episodes'), ...['assets/logo.svg', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/apple-touch-icon.png'],
  ...walk('vendor/fonts').filter((f) => f.endsWith('.woff2')), ...walk('assets/figures')].sort();
// 分享页（ep/）和卡片图（og/）不预缓存：只有别人打开分享链接、爬虫抓预览图时才用得到，
// 本应用离线不需要它们；预缓存的话首次打开要多下 6 MB 多，每次发版还得重下一遍。用到时按需缓存。
const hash = createHash('sha256');
for (const f of CORE) { if (!existsSync(join(ROOT, f))) { console.error('✗ sw.js 需要的文件不存在：' + f); process.exit(1); } hash.update(f + '\0').update(readFileSync(join(ROOT, f))).update('\0'); }
const VERSION = hash.digest('hex').slice(0, 10);
if (CHECK) { // 只检查不生成：sw.js 里的版本号和现在文件算出来的对不上，就是改了文件忘了重新运行
  const cur = existsSync(join(ROOT, 'sw.js')) ? (readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/const VERSION = '([0-9a-f]+)'/) || [])[1] : '';
  if (cur !== VERSION) { console.error(`✗ sw.js 过期了：里面是 ${cur || '（没有）'}，按现在的文件应该是 ${VERSION}。改过任何文件之后要重新运行 node tools/release.mjs`); process.exit(1); }
  console.log(`sw.js 是最新的（${VERSION}）`);
  process.exit(0);
}
writeFileSync(join(ROOT, 'sw.js'), `/* 宇宙狗离线缓存 —— 由 tools/release.mjs 生成，不要手改；改了任何文件后重新运行它。版本 ${VERSION} */
const VERSION = '${VERSION}';
const CORE = ${JSON.stringify(CORE)};
const CORE_CACHE = 'cosmodog-core-' + VERSION, RUNTIME = 'cosmodog-runtime';
const SCOPE = new URL('./', self.location.href).href;

self.addEventListener('install', (e) => {
  // 一个文件一个文件地下：哪一个下不来（网络抖了）就再试两次，还不行就先拿旧缓存里的顶着。
  // 不这样的话，只要有一个文件没下下来，整个安装就失败：离线用不了，新版本也永远推不进来
  e.waitUntil(caches.open(CORE_CACHE).then((c) => Promise.all(CORE.map(async (f) => {
    const req = new Request(f, { cache: 'reload' });
    for (let k = 0; k < 3; k++) {
      try { const r = await fetch(req); if (r.ok) { await c.put(req, r); return; } } catch (err) { /* 等一下再试 */ }
      await new Promise((res) => setTimeout(res, 1200 * (k + 1)));
    }
    const old = await caches.match(req);
    if (old) await c.put(req, old);
  }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('cosmodog-') && k !== CORE_CACHE && k !== RUNTIME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromCache = (req, name) => caches.match(req, name ? { cacheName: name } : {});
const save = async (req, res, name) => { if (res && res.ok) { const c = await caches.open(name); await c.put(req, res.clone()); } return res; };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); // 网络卡住（连不上、被拦住）时不干等：到点就当没网

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || /\\/sw\\.js$/.test(url.pathname)) return;
  const rel = decodeURIComponent(url.pathname.slice(new URL(SCOPE).pathname.length));

  if (req.mode === 'navigate') {
    // 页面：先问网络（拿最新的），断网就用缓存里的那一份
    const share = rel.match(/^ep\\/([a-z0-9-]+)\\.html$/); // 分享页离线打不开：直接送回 app 里对应的集
    e.respondWith(withTimeout(fetch(req), 6000).then((res) => save(req, res, RUNTIME)).catch(async () => {
      // 分享页离线打不开：直接送回 app 里对应的集。要先于「拿首页顶着」：不然打开的是首页，要打开哪一集就丢了
      if (share) return new Response('<meta http-equiv="refresh" content="0;url=' + SCOPE + '#/ep/' + share[1] + '">', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      const hit = await fromCache(req) || await fromCache(new URL('index.html', SCOPE), CORE_CACHE);
      if (hit) return hit;
      return Response.error();
    }));
    return;
  }
  if (rel.startsWith('data/')) {
    // 每日更新：先问网络，断网用上一次的
    e.respondWith(fetch(req).then((res) => save(req, res, RUNTIME)).catch(() => fromCache(req)));
    return;
  }
  // 其余文件：版本清单里的直接用缓存；别的（比如读 PDF 用的库）先给缓存里的，同时在后台更新
  const core = CORE.includes(rel);
  e.respondWith((async () => {
    const hit = await fromCache(req, core ? CORE_CACHE : RUNTIME);
    if (core && hit) return hit;
    const net = fetch(req).then((res) => save(req, res, core ? CORE_CACHE : RUNTIME)).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});
`);
console.log(`分享页 ${list.length} 个（ep/<id>.html）${cards ? '，卡片图已生成' : '，卡片图未生成'}；sw.js 版本 ${VERSION}，离线可用文件 ${CORE.length} 个`);
if (feeds) console.log(`订阅源 feed.xml（最新 ${(feeds.rss.match(/<item>/g) || []).length} 集）、论文清单 feed-papers.json（${EPISODES.length} 集）、sitemap.xml、robots.txt 已生成；分享页里放了结构化信息`);
else console.log('提醒：没带 --base —— 卡片图是相对地址（贴到微信 / QQ / X 里不会显示预览图），订阅源、论文清单、sitemap 也没有生成。上线前请这样重新生成：node tools/release.mjs --base https://你的域名/');
