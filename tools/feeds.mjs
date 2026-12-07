#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 机器可读的清单：RSS / 论文清单 / sitemap / JSON-LD
 * ------------------------------------------------------------
 * 给 tools/release.mjs 用。把剧集变成四种给机器读的东西：
 *   buildRss()      feed.xml           RSS 2.0：给阅读器订阅，最新的在前
 *   buildJson()     feed-papers.json   全部剧集的清单：给自己的 AI 助手、阅读器读
 *   buildSitemap()  sitemap.xml        真实存在的文件地址：首页、每一集的分享页、调用方给的其它文件
 *   jsonLd()        分享页 <head> 里的一段 schema.org VideoObject
 *
 * 只有 loadData 读文件；其余都是纯函数——数据由调用方传进来，不读文件、不看系统时间
 * （now / generatedAt / lastmod 都由调用方传），同样的输入永远得到同样的输出。
 *
 *   const data = loadData(ROOT);                                   // { episodes, albums, estSeconds }
 *   writeFileSync('feed.xml', buildRss({ ...data, base: BASE, now }));
 *   writeFileSync('feed-papers.json', JSON.stringify(buildJson({ ...data, base: BASE, generatedAt: now }), null, 1));
 *   writeFileSync('sitemap.xml', buildSitemap({ base: BASE, episodes: data.episodes, files: ['feed.xml', 'feed-papers.json'], lastmod: now }));
 *   const ld = jsonLd(ep, { albums: data.albums, base: BASE, thumbnail: cards ? BASE + 'og/' + ep.id + '.jpg' : '' });
 *
 * base 一律要是站点的绝对地址（https://example.com/ 或 https://example.com/paper-reel/，带不带结尾的 / 都行）：
 * 清单里的链接是给站外的人点的，写成相对地址就是坏的，所以不合规直接报错，不替调用方猜。
 * ============================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FEED = 'feed.xml';
const KEEP = 7; // 最多带最近几天的更新包（= js/packs.js 的 Packs.KEEP）
const CPS = 4.4, PAD = 0.7; // 语速（字 / 秒）和每镜的留白：= js/data.js 的 Data.estSeconds

export const SITE = {
  title: '宇宙狗 COSMODOG · 论文串烧',
  publisher: '宇宙狗 COSMODOG',
  language: 'zh-cn',
  // 和默认分享卡片（tools/release.mjs）用的是同一句，提炼自 README 的头两段
  description: '把 AI 论文做成一分钟的竖屏讲解，外加一首歌。一个方向一颗星球，一篇论文一集，上滑连刷。',
};

/* ============================================================
 * loadData：读出全部剧集（星球文件 + 每日更新包）
 * ============================================================ */

/** 一集至少得能播：标题、分镜齐，开头是 hook、结尾是 outro（= js/packs.js 的 Packs.ok） */
const playable = (e) => !!(e && typeof e.id === 'string' && typeof e.title_zh === 'string' && Array.isArray(e.scenes) && e.scenes.length >= 3
  && e.scenes[0].t === 'hook' && e.scenes[e.scenes.length - 1].t === 'outro' && e.scenes.every((s) => s && typeof s.t === 'string' && typeof s.n === 'string'));

/**
 * loadData(root = 仓库根目录) → { episodes, albums, estSeconds }
 *   episodes    全部能播的集，顺序 = 网页上「全部剧集」（Data.list）的顺序：官方的集在前——按 index.html 挂星球文件的
 *               顺序、文件里从上到下；每日更新包接在后面——按 index.json 的顺序、包里从上到下
 *   albums      星球注册表 { id: { id, title, sub, … } }；today 的 sub / updated 和网页一样，跟着最新一包变
 *   estSeconds  js/data.js 里的 Data.estSeconds 原函数：原样传给下面几个函数，时长就和网页用的是同一个算法
 *
 * 直接展开传给下面几个函数：buildRss({ ...loadData(ROOT), base, now })
 */
export function loadData(root = ROOT) {
  const ctx = vm.createContext({ console });
  const read = (p) => readFileSync(join(root, p), 'utf8');
  vm.runInContext(read('js/data.js'), ctx, { filename: 'js/data.js' });
  const disk = readdirSync(join(root, 'js/episodes')).filter((f) => f.endsWith('.js')).sort();
  let mounted = [];
  try { mounted = [...read('index.html').matchAll(/<script\b[^>]*\bsrc=["']js\/episodes\/([^"']+\.js)["']/g)].map((m) => m[1]); } catch (e) { /* 没有 index.html：下面按文件名排序 */ }
  // 按 index.html 挂的顺序跑：网页上剧集的顺序就是这么来的。按文件名排序（agent、aiscience…）和它不一样
  const order = mounted.filter((f) => disk.includes(f)); // 挂了却不在磁盘上的：网页里是 404、等于没挂
  for (const f of order.length ? order : disk) vm.runInContext(read('js/episodes/' + f), ctx, { filename: 'js/episodes/' + f }); // 一个都没挂：退回按文件名排序
  const { ALBUMS, EPISODES, Data } = vm.runInContext('({ ALBUMS, EPISODES, Data })', ctx); // 顶层 const 不挂在 context 上，要在里面取
  /* 每日更新包：和 js/packs.js 的 Packs.load 一样，只认 index.json 里列的最近 KEEP 个；index.json 读不到就当没有包。
   * 文件在、没列进去（或者太旧），网页上看不见——清单里也就不能有，不然 sitemap 里是打不开的链接 */
  let packs = [];
  try {
    packs = (JSON.parse(read('data/packs/index.json')).packs || []).filter((d) => DAY.test(d)).slice(0, KEEP).map((d) => {
      try {
        const p = JSON.parse(read('data/packs/' + d + '.json'));
        return p && p.format === 'cosmodog-pack' && Array.isArray(p.episodes) ? { date: DAY.test(p.date || '') ? p.date : d, episodes: p.episodes.filter(playable) } : null; // 日期以包自己写的为准，写得不对才用 index.json 里的
      } catch (e) { return null; } // 读不动、格式不对：网页是跳过这一个包，这里也一样
    }).filter((p) => p && p.episodes.length);
  } catch (e) { packs = []; }
  const episodes = EPISODES.slice(), seen = new Set(episodes.map((e) => e.id));
  for (const p of packs) for (const e of p.episodes) {
    if (seen.has(e.id)) continue; // 同名 id 只认先来的：官方的集排在前面，永远压过更新包里的
    seen.add(e.id);
    episodes.push(Object.assign({}, e, { album: 'today', source: 'pack', submitted: e.submitted || p.date })); // = Packs.apply
  }
  if (ALBUMS.today && episodes.length > EPISODES.length) { // = Packs.apply：有新论文进来，「今日新鲜论文」的副标题改成最新一包的日期
    const latest = packs.map((p) => p.date).sort().pop();
    ALBUMS.today.updated = latest;
    ALBUMS.today.sub = 'arXiv 新论文 · ' + Number(latest.slice(5, 7)) + ' 月 ' + Number(latest.slice(8, 10)) + ' 日更新';
  }
  return { episodes, albums: ALBUMS, estSeconds: Data.estSeconds };
}

/* ============================================================
 * 小工具：转义、日期、网址
 * ============================================================ */

const X = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }, H = { ...X, "'": '&#39;' };
/** 文本：null / undefined 当空串；去掉 XML 1.0 不许有的字符（控制字符、落单的代理项：它们连转义都救不了，会让整份 XML 不合法）；换行统一成 \n */
const clean = (v) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '');
const x = (s) => clean(s).replace(/[&<>"']/g, (m) => X[m]); // XML：文本和属性值里五个都要转义
const h = (s) => clean(s).replace(/[&<>"']/g, (m) => H[m]); // HTML：和 js/util.js 的 esc 一样

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** RFC 822 的日期（RSS 的 pubDate）：一律按 UTC 写，不跟着发布机器的时区变 */
const rfc822 = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${WEEK[d.getUTCDay()]}, ${p(d.getUTCDate())} ${MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000`; };
/** 秒数 → ISO 8601 时长（PT1M42S）：schema.org 的 duration 要这个写法 */
const isoDuration = (sec) => { const s = Math.max(0, Math.round(sec) || 0), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (s % 60 || !(h || m) ? (s % 60) + 'S' : ''); };

/** 调用方传进来的时间：Date、时间戳、ISO 字符串都行。null / '' / 不认识的值直接报错——不然 null 会被 new Date() 当成 1970 年 */
const toDate = (v, what) => {
  if (v == null || v === '') throw new TypeError(`${what} 要由调用方传进来（Date、时间戳或 ISO 字符串）：这几个函数不自己取当前时间`);
  const d = new Date(v);
  if (isNaN(d)) throw new TypeError(`${what} 不是能用的时间：${JSON.stringify(v)}`);
  return d;
};

/** base：站点的绝对地址，去掉结尾的 /（后面统一用 site() 拼） */
function absBase(base) {
  let u = null;
  try { u = new URL(String(base ?? '')); } catch (e) { /* 下面一起报错 */ }
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash) throw new TypeError(`base 要是站点的绝对地址，例如 https://example.com/ 或 https://example.com/paper-reel/（不带账号、查询串和 #）；现在收到的是 ${JSON.stringify(base ?? null)}`);
  return u.href.replace(/\/+$/, '');
}
/** 相对站点根目录的路径 → 绝对地址；空串就是首页（带结尾的 /）。顺手把该转义的字符（空格、中文）转成网址里的写法 */
const site = (B, path) => new URL(String(path ?? ''), B + '/').href;

/** 日期 YYYY-MM-DD → 这一天 UTC 正午的时间戳；不是真的日历日期（2 月 30 日之类）→ null */
function noon(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? ''));
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], 12), d = new Date(t);
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
}
const yearOf = (ep) => { const m = /^(\d{4})$/.exec(String(ep.year ?? '').trim()); return m ? +m[1] : null; }; // 只认四位数的年份

/**
 * 一集的日期 → { day: 'YYYY-MM-DD', at: 时间戳, precision: 'day' | 'year' }，什么都推不出来 → null
 *
 * 有 submitted 的（每日更新包、官方「今日新鲜论文」里的集）就是那一天。其余官方剧集没有发布日期，数据里只有论文年份
 * → 用那一年的 1 月 1 日，precision 记成 'year'（只精确到年，别当成确切的发表日）。
 *
 * 为什么拿论文年份兜底，而不拿构建时间：阅读器按 pubDate 排序、认新旧。官方剧集要是都写成「构建那一刻」，
 * 每次发布它们都会变成最新的，把真正当天的论文挤出前 20 条，阅读器还会把它们当成新内容。论文年份是数据里本来就有的、
 * 每次构建都不变，排出来正好是「新论文在前」。（代价：给一篇老论文新做的一集，不会冒到订阅源的前面——数据里没有
 * 「这一集是哪天发布的」，要它冒上来得往内容约定里加这个字段。）
 *
 * 为什么是正午：只知道日期、不知道几点。阅读器都按用户自己的时区显示，取 0 点的话西半球的用户会看到前一天。
 */
function dayOf(ep) {
  const at = noon(ep.submitted);
  if (at !== null) return { day: String(ep.submitted), at, precision: 'day' };
  const y = yearOf(ep);
  return y ? { day: y + '-01-01', at: Date.UTC(y, 0, 1, 12), precision: 'year' } : null;
}

/** 时长估计 = js/data.js 的 Data.estSeconds：每秒 4.4 个字、每镜留白 0.7 秒。loadData 会把 data.js 里的原函数带出来，一般用不到这份 */
const estSecondsDefault = (ep) => Math.round((Array.isArray(ep && ep.scenes) ? ep.scenes : []).reduce((s, x) => s + (x && typeof x.n === 'string' ? x.n.length : 0) / CPS + PAD, 0));

/** 读原文的链接，和网页上那个按钮是同一个算法（js/creator.js 的 paperUrl）：有 arXiv 编号用 arXiv；没有的只认 http(s) 的 url，
 *  别的协议（javascript: 之类）不要；都没有返回空串 */
const paperUrl = (ep) => ep.arxiv ? 'https://arxiv.org/abs/' + encodeURIComponent(String(ep.arxiv).replace(/v\d+$/, '')) : (/^https?:\/\//i.test(String(ep.url ?? '')) ? String(ep.url) : '');

/** id 要进网址和文件名（ep/<id>.html）：只认字母、数字、连字符。别的（/ ? # 空格 …）能改掉地址、能在发布脚本里写到别的目录去，所以一律报错 */
const idOf = (ep) => {
  const id = ep && typeof ep.id === 'string' ? ep.id : '';
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) throw new TypeError(`剧集的 id 只能是字母、数字、连字符（要放进网址和文件名里）：${JSON.stringify(ep && ep.id)}${ep && ep.title_zh ? '（' + clean(ep.title_zh) + '）' : ''}`);
  return id;
};

/** 同名 id 只认先来的（网页合并每日更新包的规则）。调用方哪怕把官方剧集和每日包直接拼在一起传进来，也不会出重复的链接 */
const unique = (list) => { const seen = new Set(); return (Array.isArray(list) ? list : []).filter((ep) => ep && !seen.has(idOf(ep)) && seen.add(idOf(ep))); };

/** 最新的在前；同一天（或者都没有日期）的保持传进来的顺序，也就是网页上「全部剧集」的顺序 */
const newestFirst = (list) => list.map((ep, i) => ({ ep, i, at: (dayOf(ep) || {}).at })).sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity) || a.i - b.i).map((o) => o.ep);

/** 去掉没有值的键（undefined / null / 空串）：留下的就是会写进 JSON 的 */
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));

/** 一集在几种输出里共用的东西。episodes 里的对象多半是 vm 那边的（原型和这边的不一样），所以只用 typeof / Array.isArray，不用 instanceof */
function record(ep, { albums, base: B, estSeconds }) {
  const id = idOf(ep), albumId = typeof ep.album === 'string' ? ep.album : '', alb = albums && Object.prototype.hasOwnProperty.call(albums, albumId) ? albums[albumId] : null;
  const zh = clean(ep.title_zh), en = clean(ep.title_en), n = Math.round(Number(estSeconds(ep))), day = dayOf(ep);
  return {
    id, ep: Number.isInteger(ep.ep) ? ep.ep : null, albumId, albumTitle: clean(alb && alb.title),
    titleZh: zh, titleEn: en, title: en ? zh + ' · ' + en : zh || id, // 标题：中文在前，英文跟在后面（RSS 和 JSON-LD 用）
    evidence: clean(ep.evidence), authors: clean(ep.authors), org: clean(ep.org), venue: clean(ep.venue),
    tags: (Array.isArray(ep.tags) ? ep.tags : []).map((t) => clean(t)),
    arxiv: typeof ep.arxiv === 'string' && ep.arxiv ? ep.arxiv : null, year: yearOf(ep),
    source: ['handwritten', 'pack', 'creator'].includes(ep.source) ? ep.source : null,
    paperUrl: paperUrl(ep), shareUrl: site(B, 'ep/' + id + '.html'),
    secs: Number.isFinite(n) && n > 0 ? n : 0,
    day, // { day, at, precision }，见 dayOf
  };
}

/* ============================================================
 * buildRss：feed.xml
 * ============================================================ */

/**
 * buildRss({ episodes, albums, base, count = 20, now }) → RSS 2.0 的 XML 字符串
 *   episodes / albums  loadData() 的那两个（或任何同样形状的数据）
 *   base              站点根地址（绝对地址，见文件开头）
 *   count             最多几条，默认 20；Infinity = 全部
 *   now               构建时间（Date / 时间戳 / ISO 字符串）→ 频道的 lastBuildDate。必须传
 * 条目最新的在前，日期的算法见 dayOf。description 是一段 HTML（一句话、所属星球、读原文的链接），按 RSS 的规矩整段转义过。
 */
export function buildRss({ episodes, albums, base, count = 20, now }) {
  const B = absBase(base), built = toDate(now, 'now');
  if (!(count === Infinity || (Number.isInteger(count) && count >= 0))) throw new TypeError(`count 要是不小于 0 的整数（Infinity = 全部），现在收到的是 ${JSON.stringify(count)}`);
  const items = newestFirst(unique(episodes)).slice(0, count).map((ep) => {
    const r = record(ep, { albums, base: B, estSeconds: estSecondsDefault });
    const desc = `<p>${h(r.evidence)}</p>\n` + (r.albumTitle ? `<p>星球：${h(r.albumTitle)}</p>\n` : '') + (r.paperUrl ? `<p><a href="${h(r.paperUrl)}">读原文</a></p>` : '');
    return `    <item>
      <title>${x(r.title)}</title>
      <link>${x(r.shareUrl)}</link>
      <guid isPermaLink="true">${x(r.shareUrl)}</guid>${r.day ? `
      <pubDate>${rfc822(r.day.at)}</pubDate>` : ''}
      <description>${x(desc)}</description>${r.albumTitle ? `
      <category>${x(r.albumTitle)}</category>` : ''}
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${x(SITE.title)}</title>
    <link>${x(site(B, ''))}</link>
    <description>${x(SITE.description)}</description>
    <language>${SITE.language}</language>
    <lastBuildDate>${rfc822(built)}</lastBuildDate>
    <atom:link href="${x(site(B, FEED))}" rel="self" type="application/rss+xml"/>${items ? '\n' + items : ''}
  </channel>
</rss>
`;
}

/* ============================================================
 * buildJson：feed-papers.json
 * ============================================================ */

/** 写在 $schema 里的字段说明：读的人（AI 助手、阅读器）不用翻仓库也知道每个字段是什么 */
const NOTE = '宇宙狗 COSMODOG · 论文串烧的全部剧集清单（官方剧集 + 每日更新包）。字段名和 tools/episode.schema.json 的叫法一致，只是改成了小驼峰。'
  + 'episodes 按日期从新到旧，同一天按站内的顺序。每集：id 全站唯一；titleZh / titleEn 中英文标题；albumId / albumTitle 所属星球；ep 星球里的集数；'
  + 'date 日期（YYYY-MM-DD）：数据里写了 submitted 的就是那一天，其余官方剧集只有论文年份，取那年 1 月 1 日；datePrecision 说明精确到 day 还是 year；'
  + 'source 来源：handwritten 官方、pack 每日更新包；year / venue / arxiv / authors / org 论文的年份、发表处、arXiv 编号（没有是 null）、作者、机构；'
  + 'paperUrl 读原文的链接；tags 标签；evidence 一句话推荐；estimatedSeconds 讲解时长的估计（秒）；shareUrl 分享页。';

/**
 * buildJson({ episodes, albums, base, generatedAt, estSeconds }) → 一个对象，调用方自己 JSON.stringify
 *   generatedAt  生成时间（Date / 时间戳 / ISO 字符串），写成 UTC 的 ISO 8601。必须传
 *   estSeconds   算时长的函数，默认和 js/data.js 的 Data.estSeconds 同一个算法；展开 loadData() 的结果就会用到 data.js 里的原函数
 * 顶层：$schema（字段说明）、generatedAt、count、episodes（全部剧集，最新的在前，字段见 NOTE）
 */
export function buildJson({ episodes, albums, base, generatedAt, estSeconds = estSecondsDefault }) {
  const B = absBase(base), at = toDate(generatedAt, 'generatedAt').toISOString();
  const list = newestFirst(unique(episodes)).map((ep) => {
    const r = record(ep, { albums, base: B, estSeconds });
    return {
      id: r.id, titleZh: r.titleZh, titleEn: r.titleEn, albumId: r.albumId, albumTitle: r.albumTitle, ep: r.ep,
      date: r.day ? r.day.day : null, datePrecision: r.day ? r.day.precision : null, source: r.source,
      year: r.year, venue: r.venue, arxiv: r.arxiv, paperUrl: r.paperUrl || null, authors: r.authors, org: r.org, tags: r.tags,
      evidence: r.evidence, estimatedSeconds: r.secs, shareUrl: r.shareUrl,
    };
  });
  return { $schema: NOTE, generatedAt: at, count: list.length, episodes: list };
}

/* ============================================================
 * buildSitemap：sitemap.xml
 * ============================================================ */

/**
 * buildSitemap({ base, episodes, files = [], lastmod }) → sitemap.xml 的字符串
 *   地址只有真实存在的文件：首页、每一集的分享页 ep/<id>.html、files 里的其它文件（相对站点根目录，比如 'feed.xml'）。
 *   站内的页面是 #/planets 这样的 hash 路由，搜索引擎不认，所以不列；feed-papers.json 这类给机器读的要不要列由调用方决定。
 *   lastmod  所有地址的最后修改时间（Date / 时间戳 / ISO 字符串），写成 YYYY-MM-DD（按 UTC 算是哪一天）；
 *            也可以传函数 lastmod(path) → 每个地址各给一个，path 是相对根目录的路径（首页是空串），返回空值 = 这一条不写 lastmod
 * 重复的地址只留一条；'index.html' 就是首页，不另列一条。files 里写了别的域名下的地址会报错。
 */
export function buildSitemap({ base, episodes, files = [], lastmod }) {
  const B = absBase(base), rows = [], seen = new Set();
  for (let p of ['', ...unique(episodes).map((ep) => 'ep/' + idOf(ep) + '.html'), ...(Array.isArray(files) ? files : [files])]) {
    p = String(p ?? '');
    if (p.startsWith('./')) p = p.slice(2); // 开头单个 ./ 或 / 都去掉：一律相对站点根目录。两个 / 开头（//host/…）是别的域名，不动它，下面会报错
    else if (p.startsWith('/') && !p.startsWith('//')) p = p.slice(1);
    if (p === 'index.html') p = ''; // 首页就是 base，别再列一条 /index.html
    const loc = site(B, p);
    if (!loc.startsWith(B + '/')) throw new TypeError(`sitemap 里的地址要在这个站点下面（${B}/）：${p}`); // 传进来的文件写成了别的域名（或者 //host/…）：搜索引擎不认，是指路指错了
    if (seen.has(loc)) continue; // 先来的那条留着（lastmod 可以不一样，不后来居上）
    seen.add(loc);
    const d = typeof lastmod === 'function' ? lastmod(p) : lastmod;
    rows.push({ loc, lastmod: d == null || d === '' ? '' : toDate(d, `lastmod（${p || '首页'}）`).toISOString().slice(0, 10) });
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.map((r) => `  <url>
    <loc>${x(r.loc)}</loc>${r.lastmod ? `
    <lastmod>${r.lastmod}</lastmod>` : ''}
  </url>`).join('\n')}
</urlset>
`;
}

/* ============================================================
 * jsonLd：分享页 <head> 里的结构化信息
 * ============================================================ */

/** 塞进 <script> 里的 JSON：把 < > & 和两个行分隔符都写成 \uXXXX。只换掉 </ 是不够的——出现「<!--」再接「<script」时，
 *  浏览器会进入「双重转义」状态，后面真正的 </script> 反而结束不了这个元素，整页都被吞进去。一个 < 都不留，就都没有了 */
const SCRIPT_SAFE = { '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' };
const org = (name) => (name ? { '@type': 'Organization', name } : undefined);

/**
 * jsonLd(episode, { albums, base, thumbnail = '', estSeconds }) → { data, json, html }
 *   data    schema.org 的 VideoObject 对象（没有值的键不出现，所以 JSON.parse(json) 和它完全一样）
 *           name、description（一句话）、keywords、thumbnailUrl（给了 thumbnail 才有）、uploadDate、duration（PT1M42S，按讲解的字数估）、
 *           url（分享页；没有 contentUrl——视频是在浏览器里现做的，没有文件可放）、author / publisher（宇宙狗 COSMODOG）、
 *           partOfSeries（所属星球）、about（论文：ScholarlyArticle，指向原文；日期只在确切知道是哪一天时才写）、citation（原文链接，和 about.url 同一个）
 *   json    可以直接放进 <script> 的字符串：JSON.stringify(data) 再把 < > & 转成 \u003c 这样的写法，不会提前结束 <script>
 *   html    `<script type="application/ld+json">…</script>`，放进分享页的 <head>
 *   thumbnail  卡片图的地址（og/<id>.jpg）：给了才写 thumbnailUrl；相对地址按 base 补全
 */
export function jsonLd(episode, { albums, base, thumbnail = '', estSeconds = estSecondsDefault } = {}) {
  const B = absBase(base), r = record(episode, { albums, base: B, estSeconds });
  const data = compact({
    '@context': 'https://schema.org', '@type': 'VideoObject', '@id': r.shareUrl,
    name: r.title, description: r.evidence, keywords: r.tags.join(', '), inLanguage: 'zh-CN',
    thumbnailUrl: thumbnail ? site(B, thumbnail) : undefined,
    uploadDate: r.day ? r.day.day + 'T12:00:00Z' : undefined, // 日期的算法见 dayOf：只知道年的，1 月 1 日只是个占位
    duration: isoDuration(r.secs),
    url: r.shareUrl,
    author: org(SITE.publisher), publisher: org(SITE.publisher),
    partOfSeries: r.albumTitle ? compact({ '@type': 'CreativeWorkSeries', name: r.albumTitle, url: site(B, '') + '#/a/' + r.albumId }) : undefined, // 星球页在 app 里的路由
    // 论文。不写机构：数据里的 org 有「预印本」这种不是机构的值，写成 Organization 就成了假话；机构在 feed-papers.json 里原样给
    about: compact({
      '@type': 'ScholarlyArticle', name: r.titleEn || r.titleZh, alternateName: r.titleEn && r.titleZh ? r.titleZh : undefined,
      url: r.paperUrl || undefined, author: r.authors || undefined, // 作者是「前三位加等」的一整个字符串（还有「Qwen 团队 · …」这种写法），拆成一个个 Person 会拆错，原样给
      datePublished: r.day && r.day.precision === 'day' ? r.day.day : undefined, // 只知道年份的不写：免得把 1 月 1 日当成论文的发表日
    }),
    citation: r.paperUrl || undefined,
  });
  const json = JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => SCRIPT_SAFE[c]);
  return { data, json, html: `<script type="application/ld+json">${json}</script>` };
}
