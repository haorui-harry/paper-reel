/* 宇宙狗离线缓存 —— 由 tools/release.mjs 生成，不要手改；改了任何文件后重新运行它。版本 6891a23fc9 */
const VERSION = '6891a23fc9';
const CORE = ["assets/apple-touch-icon.png","assets/figures/fig-001.webp","assets/figures/fig-003.webp","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/logo.svg","css/depth.css","css/style.css","index.html","js/app.js","js/bgm.js","js/card.js","js/compose.js","js/creator.js","js/data.js","js/depth.js","js/episodes/agent.js","js/episodes/aiscience.js","js/episodes/align.js","js/episodes/coding.js","js/episodes/efficient.js","js/episodes/llm.js","js/episodes/multimodal.js","js/episodes/paint.js","js/episodes/rag.js","js/episodes/reason.js","js/episodes/today.js","js/export.js","js/glossary.js","js/learn.js","js/packs.js","js/player.js","js/reco.js","js/render.js","js/scenes.js","js/selftest.js","js/share-pages.js","js/space.js","js/studio.js","js/tts.js","js/util.js","js/voice.js","manifest.webmanifest","vendor/fonts/space-grotesk-latin-500-normal.woff2","vendor/fonts/space-grotesk-latin-700-normal.woff2"];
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
  if (url.origin !== self.location.origin || /\/sw\.js$/.test(url.pathname)) return;
  const rel = decodeURIComponent(url.pathname.slice(new URL(SCOPE).pathname.length));

  if (req.mode === 'navigate') {
    // 页面：先问网络（拿最新的），断网就用缓存里的那一份
    const share = rel.match(/^ep\/([a-z0-9-]+)\.html$/); // 分享页离线打不开：直接送回 app 里对应的集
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
