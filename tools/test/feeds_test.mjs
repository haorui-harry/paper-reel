#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 订阅清单（tools/feeds.mjs）的自测：不联网、不开浏览器、不用任何依赖
 * ------------------------------------------------------------
 *   1. loadData：读得全吗（数一数每个星球文件里登记了几集）、顺序和网页一样吗；
 *      把 js/packs.js 原样跑一遍对答案——真实的数据一遍，人造的一套边角情况（读不动的包、不能播的集、重名的 id……）再一遍
 *   2. RSS：结构、转义、日期、顺序、条数
 *   3. feed-papers.json：读得回来、字段齐、和 RSS 是同一个顺序
 *   4. sitemap：只有真实存在的地址、不重复
 *   5. JSON-LD：读得回来、不会提前结束 <script>
 *   6. 刁钻的文字：真实的 + 人造的（</script>、& < > 引号、控制字符、落单的代理项、表情）
 *
 *       node tools/test/feeds_test.mjs
 *
 * 只在系统临时目录里建自己用的测试数据，跑完就删；仓库里什么都不写。
 * ============================================================ */
import { readFileSync, readdirSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadData, buildRss, buildJson, buildSitemap, jsonLd, SITE } from '../feeds.mjs';
import { loadContent } from '../lib/content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const throws = (fn) => { try { fn(); return null; } catch (e) { return e; } };

const BASE = 'https://cosmodog.example/'; // .example 是专门留给举例用的域名，不会真有这个站
const NOW = new Date('2026-12-06T04:05:06Z'); // 构建时间由测试给死：输出里不该出现别的任何时间
const OLD = new Date('2001-02-03T04:05:06Z');

/* ---------- 迷你 XML 解析器（自测用，不依赖任何库） ---------- */
/** 只认 XML 1.0 的五种实体和数字实体；标签要配对、属性要带引号；文本和属性值里有裸露的 & < > " '、不认识的实体，都记进 errs */
function xmlParse(src) {
  const errs = [], ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }, root = { name: '', kids: [] }, stack = [root];
  const decode = (s, where) => {
    if (/[&<>"']/.test(s.replace(/&(?:amp|lt|gt|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);/g, ''))) errs.push(`${where}里有没转义的 & < > " '：${JSON.stringify((s.match(/[&<>"'].{0,16}/g) || []).slice(0, 3))}`); // 引号在 XML 里本来可以不转义，这里也要求转义：文本和属性值一个规矩
    return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (m, e) => {
      if (e in ENT) return ENT[e];
      const hex = e[1] === '#' && (e[2] === 'x' || e[2] === 'X'), n = e[1] === '#' ? parseInt(e.slice(hex ? 3 : 2), hex ? 16 : 10) : NaN;
      if (!(e[1] === '#' && (n === 9 || n === 10 || n === 13 || (n >= 0x20 && n <= 0xd7ff) || (n >= 0xe000 && n <= 0xfffd) || (n >= 0x10000 && n <= 0x10ffff)))) { errs.push(`${where}里有 XML 不认的实体 ${m}`); return m; }
      return String.fromCodePoint(n);
    });
  };
  const text = (s) => { if (s) { const top = stack[stack.length - 1]; top.text = (top.text || '') + decode(s, `<${top.name}> 的文本`); } };
  let i = 0;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { text(src.slice(i)); break; }
    text(src.slice(i, lt));
    if (src.startsWith('<?', lt)) { const e = src.indexOf('?>', lt); if (e < 0) { errs.push('XML 声明没结束'); break; } root.decl = src.slice(lt + 2, e); i = e + 2; continue; }
    let j = lt + 1, q = ''; // 找标签的结尾：引号里的 > 不算
    for (; j < src.length && (q || src[j] !== '>'); j++) { if (!q && (src[j] === '"' || src[j] === "'")) q = src[j]; else if (q && src[j] === q) q = ''; }
    if (j >= src.length) { errs.push('标签没结束：' + src.slice(lt, lt + 30)); break; }
    const raw = src.slice(lt + 1, j);
    i = j + 1;
    if (raw.startsWith('/')) { // 结束标签
      const name = raw.slice(1).trim(), top = stack.pop();
      if (top === root) stack.push(root);
      if (top === root || top.name !== name) errs.push(`结束标签 </${name}> 对不上 <${top.name}>`);
      continue;
    }
    const self = raw.endsWith('/'), m = /^([A-Za-z_:][\w.:-]*)([\s\S]*)$/.exec(self ? raw.slice(0, -1) : raw);
    if (!m) { errs.push('不是一个标签：' + raw.slice(0, 30)); break; }
    const node = { name: m[1], attrs: {}, kids: [], text: '' };
    const am = /\s*([A-Za-z_:][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/g; let a, last = 0;
    while ((a = am.exec(m[2]))) { // 一个一个读属性
      if (a.index !== last) errs.push(`<${m[1]}> 的属性之间有读不懂的东西：${JSON.stringify(m[2].slice(last, a.index))}`);
      node.attrs[a[1]] = decode(a[3] !== undefined ? a[3] : a[4], `<${m[1]} ${a[1]}>`);
      last = am.lastIndex;
    }
    if (m[2].slice(last).trim()) errs.push(`<${m[1]}> 里多出东西：${JSON.stringify(m[2].slice(last))}`);
    stack[stack.length - 1].kids.push(node);
    if (!self) stack.push(node);
  }
  if (stack.length > 1) errs.push('有标签没结束：' + stack.slice(1).map((n) => n.name).join(' <'));
  return { decl: root.decl, root: root.kids[0] || null, errs };
}
const kid = (n, name) => (n ? n.kids.find((k) => k.name === name) : null) || null;
const txt = (n, name) => { const k = kid(n, name); return k ? k.text : null; };
const find = (n, name) => { const out = []; const walk = (m) => (m ? m.kids : []).forEach((k) => { if (k.name === name) out.push(k); walk(k); }); walk(n); return out; };
/** 整份 XML 结构好不好：标签配对、没有没转义的 & < > " '、没有 XML 不许有的字符 */
const wellFormed = (name, src) => { const t = xmlParse(src); one(`${name}：标签配对、没有没转义的 & < > " '、没有 XML 不许有的字符`, t.errs.length === 0 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(src), t.errs.slice(0, 3)); return t; };

/** 极简的 HTML 检查（只认我们自己生成的那几种标签）：别的标签，正文和 href 里没转义的 & < > "，都算错。返回 { text, hrefs, errs } */
function htmlCheck(html) {
  const errs = [], hrefs = []; let text = '';
  const decode = (s, where) => {
    if (/[&<>"]/.test(s.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, ''))) errs.push(`${where}里有没转义的东西：${JSON.stringify(s.slice(0, 40))}`);
    return s.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (m) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" }[m]));
  };
  for (const part of html.split(/(<[^>]*>)/)) {
    if (!part) continue;
    if (part[0] !== '<') { if (part.trim()) text += decode(part, '正文'); continue; } // 标签之间的换行、空格：页面上不显示，不算正文
    const a = /^<a href="([^"]*)">$/.exec(part);
    if (part === '<p>' || part === '</p>' || part === '</a>') continue;
    if (a) { hrefs.push(decode(a[1], 'href')); continue; }
    errs.push('不认识的标签：' + part.slice(0, 40));
  }
  return { text, hrefs, errs };
}

/* ---------- 测试自己的算法：照着 js/packs.js、js/creator.js 里写的规矩另写一遍，拿来对答案 ---------- */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, WEEKS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const dayOf = (e) => (DAY_RE.test(String(e.submitted || '')) ? e.submitted : /^\d{4}$/.test(String(e.year ?? '').trim()) ? String(e.year).trim() + '-01-01' : null); // 有日期用日期，没有用论文年份的 1 月 1 日
const paperOf = (e) => (e.arxiv ? 'https://arxiv.org/abs/' + encodeURIComponent(String(e.arxiv).replace(/v\d+$/, '')) : /^https?:\/\//i.test(String(e.url || '')) ? String(e.url) : '');
const titleOf = (e) => (e.title_en ? e.title_zh + ' · ' + e.title_en : e.title_zh);
const newest = (list) => list.map((e, i) => ({ e, i, d: dayOf(e) })).sort((a, b) => cmp(b.d || '', a.d || '') || a.i - b.i).map((o) => o.e); // 最新的在前，同一天保持原来的顺序
const rfc = (d) => d.toUTCString().replace('GMT', '+0000'); // 和模块里不一样的写法：交给 toUTCString
/** 模块写文字之前会去掉 XML 不许有的字符（控制字符、落单的代理项）；这里照样去掉一遍，剩下的应该一字不差 */
const stripped = (s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '');
/** 把 js/packs.js 原样在 vm 里跑一遍：给它一个假的 fetch（按网址读 root 下的文件，读不到就是 404）。这就是网页合并每日包的那段代码。
 *  packs.js 永远用仓库里的那一份；data.js、星球文件、更新包读 root（可以是人造的目录） */
async function webMerge(root, files) {
  const ctx = vm.createContext({ console, URL, document: { baseURI: BASE }, fetch: async (url) => { try { return { ok: true, json: async () => JSON.parse(readFileSync(join(root, decodeURIComponent(new URL(url).pathname)), 'utf8')) }; } catch (e) { return { ok: false }; } } }); // 沙箱里没有 URL 这些全局变量，要递进去
  vm.runInContext(readFileSync(join(root, 'js/data.js'), 'utf8'), ctx);
  for (const f of files) vm.runInContext(readFileSync(join(root, 'js/episodes', f), 'utf8'), ctx);
  vm.runInContext(read('js/packs.js'), ctx);
  return vm.runInContext('(async () => { Packs.apply(await Packs.load()); return { ids: EPISODES.map((e) => e.id), eps: JSON.stringify(EPISODES), sub: ALBUMS.today.sub, updated: ALBUMS.today.updated }; })()', ctx);
}
/** 在系统临时目录里搭一个小小的站点目录，给边角情况用 */
const mkRoot = () => mkdtempSync(join(tmpdir(), 'cosmodog-feeds-'));
const put = (root, p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };

/* ============================================================
 * 1. loadData
 * ============================================================ */
const data = loadData(ROOT), eps = data.episodes, ids = eps.map((e) => e.id), byId = new Map(eps.map((e) => [e.id, e]));

const mounted = [...read('index.html').matchAll(/<script src="(js\/episodes\/[^"]+)"><\/script>/g)].map((m) => m[1].replace('js/episodes/', '')); // 和 check_content.mjs 是同一个写法
const disk = readdirSync(join(ROOT, 'js/episodes')).filter((f) => f.endsWith('.js')).sort();
one('index.html 把 js/episodes 里的文件都挂上了，也没挂不存在的', mounted.length > 0 && mounted.length === disk.length && disk.every((f) => mounted.includes(f)), [mounted, disk]);

/* 每个星球文件里登记了几集：三种互相独立的写法各数一遍——一行一个的「id: …, album: …, ep: …, source: …」、evidence:、开场的 S('hook' */
const ID_LINE = /^\s*id:\s*'([^']+)',\s*album:\s*'([^']+)',\s*ep:\s*(\d+),\s*source:/gm;
const files = mounted.map((f) => { const src = read('js/episodes/' + f); return { f, src, rows: [...src.matchAll(ID_LINE)], evidence: (src.match(/\bevidence:\s*["']/g) || []).length, hook: (src.match(/\bS\('hook',/g) || []).length, album: (src.match(/addAlbum\(\{\s*id:\s*'(\w+)'/) || [])[1] }; });
const same3 = (x) => x.rows.length === x.evidence && x.rows.length === x.hook;
one('每个星球文件里，三种数法的集数一样', files.every(same3), files.filter((x) => !same3(x)).map((x) => [x.f, x.rows.length, x.evidence, x.hook]));
const official = files.reduce((s, x) => s + x.rows.length, 0);
const reg = files.flatMap((x) => x.rows.map((m) => ({ id: m[1], album: m[2], ep: +m[3], file: x.f })));
one(`官方剧集：js/episodes 里一共登记了 ${official} 集，loadData 读出来的官方剧集和它一样多、一集不少`, ids.slice(0, official).join() === reg.map((r) => r.id).join(), [reg.map((r) => r.id).filter((id) => !ids.includes(id)), ids.length, official]);
one('每一集的星球、集号和登记的一样，来源都是 handwritten', reg.every((r, i) => eps[i].album === r.album && eps[i].ep === r.ep && eps[i].source === 'handwritten'), reg.filter((r, i) => !(eps[i].album === r.album && eps[i].ep === r.ep)).map((r) => r.id));
one('官方剧集的顺序 = index.html 挂星球文件的顺序，文件里从上到下（网页上「全部剧集」就是这个顺序）', eps.slice(0, official).map((e) => e.album).filter((a, i, l) => l.indexOf(a) === i).join() === files.map((x) => x.album).join(), [files.map((x) => x.album), eps.slice(0, official).map((e) => e.album).filter((a, i, l) => l.indexOf(a) === i)]);

/* 每日更新包：照 index.json 找，数一数能播的 */
const dates = (JSON.parse(read('data/packs/index.json')).packs || []).filter((d) => DAY_RE.test(d)).slice(0, 7);
const packRows = dates.flatMap((d) => {
  let p = null;
  try { p = JSON.parse(read('data/packs/' + d + '.json')); } catch (e) { /* 读不动 = 没有这个包 */ }
  return p && p.format === 'cosmodog-pack' && Array.isArray(p.episodes) ? p.episodes.filter((e) => e.scenes[0].t === 'hook' && e.scenes[e.scenes.length - 1].t === 'outro').map((e) => [e.id, e.submitted || (DAY_RE.test(p.date || '') ? p.date : d)]) : [];
});
one(`每日更新包：index.json 里 ${dates.length} 个包、能播的 ${packRows.length} 集，都接在官方剧集后面`, ids.slice(official).join() === packRows.map((r) => r[0]).join() && eps.length === official + packRows.length, [packRows.map((r) => r[0]).filter((id) => !ids.includes(id)), eps.length, official + packRows.length]);
one('每日包里的集：星球是 today、来源是 pack、日期是包的日期', eps.slice(official).every((e, i) => e.album === 'today' && e.source === 'pack' && e.submitted === packRows[i][1]), eps.slice(official).filter((e, i) => !(e.album === 'today' && e.source === 'pack' && e.submitted === packRows[i][1])).map((e) => [e.id, e.album, e.source, e.submitted]));
one('没有重复的 id', new Set(ids).size === ids.length, ids.filter((id, i) => ids.indexOf(id) !== i));
const readme = (read('README.md').match(/连每日更新在内一共 (\d+) 集/) || [])[1];
console.log(`  官方 ${official} 集（${files.length} 个星球文件）+ 每日更新 ${eps.length - official} 集（${dates.length} 个包）= ${eps.length} 集；README 里写的是${readme ? ' ' + readme : '（没找到）'}`);

/* 把 js/packs.js 原样跑一遍（就是网页合并每日包的那段代码），对答案 */
const web = await webMerge(ROOT, mounted);
one('把 js/packs.js 原样跑一遍：同一批集、同一个顺序、每一集的内容一字不差', web.ids.join() === ids.join() && web.eps === JSON.stringify(eps), [web.ids.filter((id) => !ids.includes(id)), ids.filter((id) => !web.ids.includes(id)), web.ids.length, ids.length]);
one('「今日新鲜论文」的副标题和更新日期，和 Packs.apply 改完的一样', web.sub === data.albums.today.sub && web.updated === data.albums.today.updated, [web.sub, data.albums.today.sub, web.updated, data.albums.today.updated]);

/* 人造的一套数据：仓库里现在只有一个好好的包，可每日更新什么都可能出。把边角情况都摆出来——
 * 没列进 index.json 的包、第 8 个包、读不动的包、格式不对的包、一集能播的都没有的包、包里写错日期、不能播的集、和官方剧集重名的 id、
 * 没挂进 index.html 的星球文件、index.html 挂的顺序和文件名排序不一样——看 loadData 和 js/packs.js 原代码是不是还给出同一个结果。
 * 放在系统临时目录里，跑完就删 */
const fx = mkRoot(), putFx = (p, s) => put(fx, p, s);
const mini = (album, list) => `addAlbum({ id: '${album}', title: '星球 ${album}', sub: '', color: '#fff', color2: '#000', ink: '#000', planet: ['#fff', '#000', '#000'], blurb: '' });\naddEpisodes([\n${list.map((id, i) => `  { id: '${id}', album: '${album}', ep: ${i + 1}, source: 'handwritten', title_zh: '标题 ${id}', scenes: [S('hook', '一'), S('flow', '二'), S('outro', '')] },`).join('\n')}\n]);\n`;
const pk = (id, n = 1, o = {}) => Object.assign({ id, album: 'today', ep: n, source: 'pack', title_zh: '标题 ' + id, scenes: [{ t: 'hook', n: '一' }, { t: 'flow', n: '二' }, { t: 'outro', n: '' }] }, o);
const packOf = (date, list) => JSON.stringify({ format: 'cosmodog-pack', version: 1, date, episodes: list });
try {
  putFx('js/data.js', read('js/data.js'));
  putFx('js/episodes/a.js', mini('a', ['a1', 'a2']));
  putFx('js/episodes/b.js', mini('b', ['b1']));
  putFx('js/episodes/today.js', mini('today', [])); // 每日包并进来的星球，先是空的
  putFx('js/episodes/z.js', mini('z', ['z1'])); // 没挂进 index.html：网页里不存在
  putFx('index.html', '<script src="js/data.js"></script><script src="js/episodes/b.js"></script><script src="js/episodes/today.js"></script><script src="js/episodes/a.js"></script>'); // 故意先挂 b 再挂 a
  putFx('data/packs/index.json', JSON.stringify({ packs: ['2026-01-09', 'bad', '2026-01-08', '2026-01-07', '2026-01-06', '2026-01-05', '2026-01-04', '2026-01-03', '2026-01-02'] }));
  putFx('data/packs/2026-01-09.json', packOf('2026-01-09', [pk('p9-1'), Object.assign(pk('p9-2'), { scenes: [{ t: 'hook', n: '一' }, { t: 'flow', n: '二' }, { t: 'flow', n: '三' }] }), pk('p9-3', 3), pk('a1', 4)])); // p9-2 结尾不是 outro，播不了；a1 和官方剧集重名
  // 2026-01-08：index.json 列了，文件却不存在
  putFx('data/packs/2026-01-07.json', '{ 读不动的 JSON');
  putFx('data/packs/2026-01-06.json', JSON.stringify({ format: '别的格式', date: '2026-01-06', episodes: [pk('p6-1')] }));
  putFx('data/packs/2026-01-05.json', packOf('2026-01-05', [Object.assign(pk('p5-1'), { scenes: [{ t: 'flow', n: '一' }] })])); // 一集能播的都没有
  putFx('data/packs/2026-01-04.json', packOf('2026-1-4', [pk('p4-1')])); // 包里写的日期不对：用 index.json 里的
  putFx('data/packs/2026-01-03.json', packOf('2026-01-03', [pk('p3-1'), pk('p3-2', 2, { submitted: '2026-01-01' })]));
  putFx('data/packs/2026-01-02.json', packOf('2026-01-02', [pk('p2-1')])); // 第 8 个：网页只带最近 7 个
  putFx('data/packs/2026-01-10.json', packOf('2026-01-10', [pk('p10-1')])); // 没列进 index.json
  const fxData = loadData(fx), fxIds = fxData.episodes.map((e) => e.id), fxWeb = await webMerge(fx, ['b.js', 'today.js', 'a.js']);
  const FX = ['b1', 'a1', 'a2', 'p9-1', 'p9-3', 'p4-1', 'p3-1', 'p3-2'];
  one('人造数据：只有该来的集来了，顺序也对（官方的按 index.html 的顺序在前，每日包按 index.json 的顺序接在后面）', fxIds.join() === FX.join(), [fxIds, FX]);
  const byFx = new Map(fxData.episodes.map((e) => [e.id, e]));
  one('人造数据：每日包里的集星球是 today、来源是 pack；没写日期的用包的日期，包的日期写错了用 index.json 里的，自己写了日期的用自己的', ['p9-1', 'p9-3', 'p4-1', 'p3-1', 'p3-2'].every((id) => byFx.get(id) && byFx.get(id).album === 'today' && byFx.get(id).source === 'pack') && byFx.get('p9-3').submitted === '2026-01-09' && byFx.get('p4-1').submitted === '2026-01-04' && byFx.get('p3-2').submitted === '2026-01-01', ['p9-3', 'p4-1', 'p3-2'].map((id) => [id, byFx.get(id) && byFx.get(id).submitted]));
  one('人造数据：js/packs.js 原代码跑这一套，和 loadData 的结果一字不差（连「今日新鲜论文」的副标题、更新日期）', fxWeb.eps === JSON.stringify(fxData.episodes) && fxWeb.sub === fxData.albums.today.sub && fxWeb.updated === fxData.albums.today.updated && fxData.albums.today.sub === 'arXiv 新论文 · 1 月 9 日更新' && fxData.albums.today.updated === '2026-01-09', [fxWeb.ids, fxIds, fxWeb.sub, fxData.albums.today.sub, fxWeb.updated, fxData.albums.today.updated]);
  /* 同一个 id 出现在两个包里：网页那段代码只和「已经有的」比，两个都会塞进去；清单里不能有重复的链接，所以只认先来的 */
  putFx('data/packs/2026-01-03.json', packOf('2026-01-03', [pk('p3-1'), pk('p3-2', 2, { submitted: '2026-01-01' }), pk('p4-1', 3)]));
  const fx2 = loadData(fx), fxWeb2 = await webMerge(fx, ['b.js', 'today.js', 'a.js']);
  console.log(`  同一个 id 出现在两个包里：js/packs.js 的代码会列出 ${fxWeb2.ids.filter((id) => id === 'p4-1').length} 个 p4-1，loadData 只留先来的那个`);
  one('同一个 id 出现在两个包里：loadData 只认先来的，不重复', fx2.episodes.map((e) => e.id).join() === FX.join(), fx2.episodes.map((e) => e.id));
} finally { rmSync(fx, { recursive: true, force: true }); }
const no = mkRoot(); // 有包的文件、但没有 index.json
try {
  put(no, 'js/data.js', read('js/data.js')); put(no, 'js/episodes/a.js', mini('a', ['a1'])); put(no, 'js/episodes/today.js', mini('today', [])); put(no, 'index.html', '<script src="js/episodes/a.js"></script><script src="js/episodes/today.js"></script>'); put(no, 'data/packs/2026-01-09.json', packOf('2026-01-09', [pk('p9-1')]));
  const n = loadData(no);
  one('人造数据：没有 index.json 就当没有每日包（文件在、没列进去，网页上看不见），「今日新鲜论文」的副标题、更新日期也不动', n.episodes.map((e) => e.id).join() === 'a1' && n.albums.today.sub === '' && n.albums.today.updated === undefined, [n.episodes.map((e) => e.id), n.albums.today.sub, n.albums.today.updated]);
} finally { rmSync(no, { recursive: true, force: true }); }

const other = loadContent(ROOT).EPISODES.map((e) => e.id);
one('和 release.mjs 现在用的 loadContent（tools/lib/content.mjs）是同一批 id（那边按文件名排序、不筛更新包，所以只比集合）', [...new Set(other)].sort().join() === [...ids].sort().join(), [other.length, ids.length, other.filter((id) => !ids.includes(id)), ids.filter((id) => !other.includes(id))]);
one('每一集的星球都在注册表里；一颗星球一个文件', eps.every((e) => data.albums[e.album] && data.albums[e.album].title) && Object.keys(data.albums).length === mounted.length, Object.keys(data.albums));
one('带出来的 estSeconds 就是 js/data.js 的那个：每集都算得出正整数', eps.every((ep) => Number.isInteger(data.estSeconds(ep)) && data.estSeconds(ep) > 0));

/* ============================================================
 * 2. RSS
 * ============================================================ */
const rss = buildRss({ ...data, base: BASE, now: NOW });
const tr = wellFormed('RSS', rss), ch = kid(tr.root, 'channel');
const allRss = buildRss({ ...data, base: BASE, now: NOW, count: Infinity }); // 全部剧集都写进去
const allItems = find(kid(xmlParse(allRss).root, 'channel'), 'item');
const idOfLink = (l) => l.slice(BASE.length + 3, -5); // https://cosmodog.example/ep/<id>.html
one('RSS：XML 声明、<rss version="2.0">、atom 的命名空间', /^xml version="1\.0" encoding="UTF-8"$/.test(tr.decl || '') && tr.root.name === 'rss' && tr.root.attrs.version === '2.0' && tr.root.attrs['xmlns:atom'] === 'http://www.w3.org/2005/Atom', [tr.decl, tr.root.name, tr.root.attrs]);
const self = kid(ch, 'atom:link');
one('RSS：频道有标题、链接、简介、<language>zh-cn</language>、lastBuildDate、指向自己的 atom:link', txt(ch, 'title') === SITE.title && txt(ch, 'link') === BASE && (txt(ch, 'description') || '').length > 10 && txt(ch, 'language') === 'zh-cn' && self && self.attrs.href === BASE + 'feed.xml' && self.attrs.rel === 'self' && self.attrs.type === 'application/rss+xml', [txt(ch, 'title'), txt(ch, 'link'), txt(ch, 'description'), txt(ch, 'language'), self && self.attrs]);
one('RSS：lastBuildDate 就是传进来的 now（RFC 822）；函数自己不取当前时间（同一个 now 跑两遍一字不差）', txt(ch, 'lastBuildDate') === rfc(NOW) && buildRss({ ...data, base: BASE, now: OLD }).match(/<lastBuildDate>([^<]+)/)[1] === rfc(OLD) && buildRss({ ...data, base: BASE, now: NOW }) === rss, txt(ch, 'lastBuildDate'));
const items = find(ch, 'item');
one(`RSS：默认 ${Math.min(20, eps.length)} 条（count 默认 20）`, items.length === Math.min(20, eps.length), items.length);
const want = newest(eps).map((e) => e.id).slice(0, 20);
one('RSS：最新的在前，顺序和测试自己排出来的一样', items.map((it) => idOfLink(txt(it, 'link'))).join() === want.join(), [items.map((it) => idOfLink(txt(it, 'link'))).slice(0, 8), want.slice(0, 8)]);
const noFull = items.find((it) => !['title', 'link', 'guid', 'pubDate', 'description'].every((k) => kid(it, k)) || !kid(it, 'guid') || kid(it, 'guid').attrs.isPermaLink !== 'true');
one('RSS：每一条都有 title / link / guid / pubDate / description，guid 的 isPermaLink="true"', !noFull, noFull && noFull.kids.map((k) => k.name));
const epOf = (it) => byId.get(idOfLink(txt(it, 'link')));
one('RSS：category 就是所属星球的名字', items.every((it) => txt(it, 'category') === data.albums[epOf(it).album].title), items.filter((it) => txt(it, 'category') !== data.albums[epOf(it).album].title).map((it) => [txt(it, 'link'), txt(it, 'category')]));
one('RSS：link 都以 base 开头、互不重复；guid 和 link 是同一个地址', items.every((it) => txt(it, 'link').startsWith(BASE)) && new Set(items.map((it) => txt(it, 'link'))).size === items.length && items.every((it) => txt(it, 'guid') === txt(it, 'link')), items.map((it) => txt(it, 'link')).slice(0, 3));
one('RSS：title = 中文标题 · 英文标题', allItems.every((it) => txt(it, 'title') === titleOf(epOf(it))), allItems.filter((it) => txt(it, 'title') !== titleOf(epOf(it))).map((it) => [txt(it, 'title'), titleOf(epOf(it))]).slice(0, 2));
const pub = items.map((it) => txt(it, 'pubDate')), pd = pub.map((s) => new Date(s));
one('RSS：pubDate 是合法的 RFC 822——new Date() 读得回来，星期几、年月日都对得上', pd.every((d, i) => !isNaN(d) && pub[i] === rfc(d) && pub[i].startsWith(WEEKS[d.getUTCDay()] + ', ')), pub.slice(0, 3));
one('RSS：pubDate 是这一集该有的那一天（UTC 正午：只知道日期，0 点的话西半球的阅读器会显示成前一天）', items.every((it, i) => pd[i].toISOString().slice(0, 10) === dayOf(epOf(it)) && pub[i].endsWith('12:00:00 +0000')), items.filter((it, i) => pd[i].toISOString().slice(0, 10) !== dayOf(epOf(it))).map((it, i) => [pub[i], dayOf(epOf(it))]).slice(0, 3));
one('RSS：日期从新到旧', pd.every((d, i) => !i || d <= pd[i - 1]), pub.slice(0, 6));
/* description 是一段 HTML：先按 XML 读一层，再按 HTML 读一层，剩下的纯文本要和原来的字一模一样 */
const descs = items.map((it) => htmlCheck(txt(it, 'description')));
one('RSS：description 是转义过的 HTML——只有 <p> 和 <a href>，正文里没有裸露的 & < "', descs.every((d) => d.errs.length === 0), (descs.find((d) => d.errs.length) || {}).errs);
const descBad = items.map((it, i) => { const e = epOf(it), wantText = e.evidence + '星球：' + data.albums[e.album].title + (paperOf(e) ? '读原文' : ''); return descs[i].text !== wantText || descs[i].hrefs.join() !== paperOf(e) ? [descs[i].text, wantText, descs[i].hrefs, paperOf(e)] : null; }).filter(Boolean);
one('RSS：description 的内容 = 一句话 + 所属星球 + 读原文的链接（两层转义都还原之后，和原来的字一模一样）', descBad.length === 0, descBad.slice(0, 2));
const nItems = (c) => find(kid(xmlParse(buildRss({ ...data, base: BASE, now: NOW, count: c })).root, 'channel'), 'item').length;
one('RSS：count 能调（5 → 5 条，Infinity → 全部，0 → 0 条但结构仍然完整）', nItems(5) === 5 && nItems(Infinity) === eps.length && nItems(0) === 0, [nItems(5), nItems(Infinity), nItems(0)]);
one('RSS：count 不是非负整数就报错（-1 会从后面少切一条）', [-1, 2.5, '20', NaN].every((c) => throws(() => buildRss({ ...data, base: BASE, now: NOW, count: c }))));
const sub = xmlParse(buildRss({ ...data, base: 'https://cosmodog.example/paper-reel', now: NOW })).root; // base 不带结尾的 /
one('RSS：base 不带结尾的 / 也行，链接里会补上', find(kid(sub, 'channel'), 'item').every((it) => txt(it, 'link').startsWith('https://cosmodog.example/paper-reel/ep/')) && txt(kid(sub, 'channel'), 'link') === 'https://cosmodog.example/paper-reel/', [txt(kid(sub, 'channel'), 'link'), txt(find(kid(sub, 'channel'), 'item')[0], 'link')]);
one('RSS / JSON / sitemap / JSON-LD：base 不是站点的绝对地址就报错，不悄悄写成相对地址', ['', 'cosmodog.example/', 'ftp://cosmodog.example/', 'https://cosmodog.example/?a=1', 'https://cosmodog.example/#x', undefined].every((b) => throws(() => buildRss({ ...data, base: b, now: NOW })) && throws(() => buildJson({ ...data, base: b, generatedAt: NOW })) && throws(() => buildSitemap({ base: b, episodes: eps })) && throws(() => jsonLd(eps[0], { albums: data.albums, base: b }))));
one('RSS / JSON：now、generatedAt 没传或者不是时间就报错（null 漏过去会被 new Date 当成 1970 年）', [undefined, null, '', 'not a date', {}].every((v) => throws(() => buildRss({ ...data, base: BASE, now: v })) && throws(() => buildJson({ ...data, base: BASE, generatedAt: v }))));

/* 时区：一律按 UTC 写。把进程的时区换来换去，输出一个字都不该变 */
const tz0 = process.env.TZ, snap = () => buildRss({ ...data, base: BASE, now: NOW }) + buildJson({ ...data, base: BASE, generatedAt: NOW }).episodes[0].date + buildSitemap({ base: BASE, episodes: eps, lastmod: NOW }) + jsonLd(eps[0], { albums: data.albums, base: BASE }).html;
const a0 = snap();
const tzOk = ['America/Los_Angeles', 'Asia/Shanghai', 'Pacific/Kiritimati', 'UTC'].every((z) => { process.env.TZ = z; return snap() === a0; });
if (tz0 === undefined) delete process.env.TZ; else process.env.TZ = tz0;
one('换到别的时区（洛杉矶、上海、UTC+14）再跑一遍，RSS / JSON / sitemap / JSON-LD 一个字都不变', tzOk);

/* ============================================================
 * 3. feed-papers.json
 * ============================================================ */
const J = buildJson({ ...data, base: BASE, generatedAt: NOW }), j = JSON.parse(JSON.stringify(J)), rows = j.episodes;
const FIELDS = ['id', 'titleZh', 'titleEn', 'albumId', 'albumTitle', 'ep', 'date', 'datePrecision', 'source', 'year', 'venue', 'arxiv', 'paperUrl', 'authors', 'org', 'tags', 'evidence', 'estimatedSeconds', 'shareUrl'];
one('JSON：能原样读回来（JSON.stringify 再 JSON.parse，一字不差）', JSON.stringify(j) === JSON.stringify(J));
one('JSON：顶层是 $schema（一段说明文字）、generatedAt（UTC 的 ISO 8601）、count、episodes', Object.keys(J).join() === '$schema,generatedAt,count,episodes' && typeof J.$schema === 'string' && J.generatedAt === NOW.toISOString() && J.count === eps.length && rows.length === eps.length, [Object.keys(J), J.generatedAt, J.count, rows.length]);
one('JSON：$schema 里把每个字段都讲到了', FIELDS.every((k) => J.$schema.includes(k)), FIELDS.filter((k) => !J.$schema.includes(k)));
one('JSON：每一集的字段都齐、顺序都一样', rows.every((r) => Object.keys(r).join() === FIELDS.join()), rows.filter((r) => Object.keys(r).join() !== FIELDS.join()).map((r) => r.id).slice(0, 3));
const secsOf = (e) => Math.round(e.scenes.reduce((s, x) => s + x.n.length / 4.4 + 0.7, 0)); // tools/release.mjs 里给卡片图算时长的那个式子
one('JSON：estimatedSeconds 是正整数，和 release.mjs、js/data.js 算的一样', rows.every((r) => Number.isInteger(r.estimatedSeconds) && r.estimatedSeconds > 0 && r.estimatedSeconds === secsOf(byId.get(r.id)) && r.estimatedSeconds === data.estSeconds(byId.get(r.id))), rows.filter((r) => !(Number.isInteger(r.estimatedSeconds) && r.estimatedSeconds > 0)).map((r) => [r.id, r.estimatedSeconds]));
one('JSON：分享页链接都以 base 开头、互不重复；读原文链接是 https:// 或者 null', rows.every((r) => r.shareUrl === BASE + 'ep/' + r.id + '.html') && new Set(rows.map((r) => r.shareUrl)).size === rows.length && rows.every((r) => r.paperUrl === null || r.paperUrl.startsWith('https://')), rows.filter((r) => r.paperUrl !== null && !r.paperUrl.startsWith('https://')).map((r) => [r.id, r.paperUrl]));
const withArxiv = rows.filter((r) => r.arxiv), urlOnly = rows.filter((r) => r.arxiv === null && r.paperUrl);
one(`JSON：读原文链接——有 arXiv 编号的 ${withArxiv.length} 集是 arxiv.org/abs/<编号>，没有编号、只有 url 的 ${urlOnly.length} 集就是那个 url，都没有的是 null`, rows.every((r) => r.paperUrl === (paperOf(byId.get(r.id)) || null)) && withArxiv.every((r) => r.paperUrl === 'https://arxiv.org/abs/' + r.arxiv) && urlOnly.every((r) => r.paperUrl === byId.get(r.id).url), rows.filter((r) => r.paperUrl !== (paperOf(byId.get(r.id)) || null)).map((r) => [r.id, r.paperUrl]));
one('JSON：星球、集号、年份、发表处、标签、一句话、作者、机构、来源都原样带着', rows.every((r) => { const e = byId.get(r.id); return r.titleZh === e.title_zh && r.titleEn === e.title_en && r.albumId === e.album && r.albumTitle === data.albums[e.album].title && r.ep === e.ep && r.year === e.year && r.venue === e.venue && r.org === (e.org ?? '') && r.authors === e.authors && Array.isArray(r.tags) && r.tags.join() === (e.tags || []).join() && r.evidence === e.evidence && r.arxiv === (e.arxiv ?? null) && r.source === e.source; }), rows.filter((r) => { const e = byId.get(r.id); return !(r.titleZh === e.title_zh && r.albumTitle === data.albums[e.album].title && r.org === (e.org ?? '')); }).map((r) => r.id));
const hasDay = (e) => DAY_RE.test(String(e.submitted || ''));
const srcs = new Set(eps.map((e) => e.source));
one('JSON：来源 source 和数据里的一样（官方是 handwritten、每日包是 pack，数据里有哪种清单里就有哪种）', rows.every((r) => r.source === byId.get(r.id).source) && srcs.has('handwritten') && [...srcs].every((s) => rows.some((r) => r.source === s)), [...srcs]);
one('JSON：日期——有 submitted 的就是那一天（datePrecision = day），其余官方剧集是论文年份的 1 月 1 日（year）；数据里有哪种，清单里就有哪种', rows.every((r) => { const e = byId.get(r.id); return r.date === dayOf(e) && r.datePrecision === (hasDay(e) ? 'day' : 'year'); }) && eps.some(hasDay) === rows.some((r) => r.datePrecision === 'day') && eps.some((e) => !hasDay(e)) === rows.some((r) => r.datePrecision === 'year'), rows.filter((r) => r.date !== dayOf(byId.get(r.id))).map((r) => [r.id, r.date]));
one('JSON：最新的在前，和 RSS（count = Infinity）的顺序一模一样', rows.map((r) => r.id).join() === newest(eps).map((e) => e.id).join() && rows.map((r) => r.shareUrl).join() === allItems.map((it) => txt(it, 'link')).join(), [rows.slice(0, 6).map((r) => r.id), newest(eps).slice(0, 6).map((e) => e.id)]);
one('JSON：不传 estSeconds 用的默认算法，和 data.js 的那个算出来一样；generatedAt 传时间戳、字符串、带时区的时间，结果都一样', JSON.stringify(buildJson({ episodes: eps, albums: data.albums, base: BASE, generatedAt: NOW })) === JSON.stringify(J) && buildJson({ ...data, base: BASE, generatedAt: NOW.getTime() }).generatedAt === J.generatedAt && buildJson({ ...data, base: BASE, generatedAt: '2026-12-06T12:05:06+08:00' }).generatedAt === J.generatedAt);

/* ============================================================
 * 4. sitemap
 * ============================================================ */
const FILES = ['feed.xml', 'feed-papers.json'];
const sm = buildSitemap({ base: BASE, episodes: eps, files: FILES, lastmod: NOW });
const ts = wellFormed('sitemap', sm);
const urls = find(ts.root, 'url'), locs = urls.map((u) => txt(u, 'loc'));
one('sitemap：根元素是 <urlset>，带着 sitemap 的命名空间', ts.root.name === 'urlset' && ts.root.attrs.xmlns === 'http://www.sitemaps.org/schemas/sitemap/0.9' && Object.keys(ts.root.attrs).length === 1, ts.root.attrs);
const wantLocs = [BASE, ...eps.map((e) => BASE + 'ep/' + e.id + '.html'), ...FILES.map((f) => BASE + f)];
one('sitemap：首页、每一集的分享页、调用方给的其它文件，一个不多一个不少，顺序照传进来的', locs.join() === wantLocs.join(), [locs.length, wantLocs.length, locs.filter((l) => !wantLocs.includes(l)), wantLocs.filter((l) => !locs.includes(l))]);
one('sitemap：每个 <loc> 都以 base 开头、互不重复', locs.every((l) => l.startsWith(BASE)) && new Set(locs).size === locs.length, locs.filter((l) => !l.startsWith(BASE)));
const mods = urls.map((u) => txt(u, 'lastmod'));
one('sitemap：每个地址都有 lastmod，是 W3C 的 YYYY-MM-DD（按 UTC 算是哪一天），new Date() 读得回来', mods.every((m) => /^\d{4}-\d{2}-\d{2}$/.test(m) && m === NOW.toISOString().slice(0, 10) && !isNaN(new Date(m)) && new Date(m).toISOString().slice(0, 10) === m) && urls.every((u) => find(u, 'lastmod').length === 1 && find(u, 'loc').length === 1), mods.filter((m) => !/^\d{4}-\d{2}-\d{2}$/.test(m)));
one('sitemap：没有 #/ 这样的站内路由（搜索引擎不认 hash）', !sm.includes('#'));
const dup = xmlParse(buildSitemap({ base: BASE, episodes: eps, files: [...FILES, ...FILES.map((f) => '/' + f), './feed.xml', 'index.html', '', './', '/index.html'], lastmod: NOW })).root;
one('sitemap：传进来重复的文件、带 / 或 ./ 的、index.html（就是首页）都只留一条', find(dup, 'loc').map((n) => n.text).join() === locs.join(), [find(dup, 'loc').map((n) => n.text).filter((l) => !locs.includes(l)), find(dup, 'loc').length, locs.length]);
const per = find(xmlParse(buildSitemap({ base: BASE, episodes: eps.slice(0, 3), files: ['feed.xml'], lastmod: (p) => (p === 'ep/' + eps[1].id + '.html' ? '2026-12-05T00:00:00+08:00' : p === 'feed.xml' ? null : NOW) })).root, 'url');
one('sitemap：lastmod 可以传函数，每个地址各给一个；返回空值的那一条不写 lastmod', txt(per[0], 'lastmod') === NOW.toISOString().slice(0, 10) && txt(per[1], 'lastmod') === NOW.toISOString().slice(0, 10) && txt(per[2], 'lastmod') === '2026-12-04' && txt(per[3], 'lastmod') === NOW.toISOString().slice(0, 10) && !kid(per[4], 'lastmod'), per.map((u) => [txt(u, 'loc'), txt(u, 'lastmod')]));
const noMod = xmlParse(buildSitemap({ base: BASE, episodes: eps, files: FILES })).root;
one('sitemap：不传 lastmod 就一条都不写（它是可选项），结构照样完整', find(noMod, 'loc').length === locs.length && find(noMod, 'lastmod').length === 0);
const subS = find(xmlParse(buildSitemap({ base: 'https://cosmodog.example/paper-reel', episodes: eps, lastmod: NOW })).root, 'url');
one('sitemap：base 不带结尾的 / 也行', subS.length === eps.length + 1 && txt(subS[0], 'loc') === 'https://cosmodog.example/paper-reel/' && subS.every((u) => txt(u, 'loc').startsWith('https://cosmodog.example/paper-reel/')), subS.slice(0, 2).map((u) => txt(u, 'loc')));

/* ============================================================
 * 5. JSON-LD
 * ============================================================ */
const LD_OPEN = '<script type="application/ld+json">', LD_CLOSE = '</script>';
const rowById = new Map(rows.map((r) => [r.id, r]));
const ISO_DUR = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/;
const lds = eps.map((ep) => jsonLd(ep, { albums: data.albums, base: BASE })).map((l) => ({ ...l, d: JSON.parse(l.json), r: rowById.get(l.data.url.slice(BASE.length + 3, -5)) }));
const safe = (fn) => (o) => { try { return fn(o); } catch (e) { return false; } }; // 缺字段时抛的异常也算「不对」，不让自测自己崩掉
const ldBack = safe(({ html, json, data, d }) => html.startsWith(LD_OPEN) && html.endsWith(LD_CLOSE) && html === LD_OPEN + json + LD_CLOSE && JSON.stringify(d) === JSON.stringify(data));
const ldTag = safe(({ html, json }) => (html.match(/<\/script/gi) || []).length === 1 && (html.match(/<script/gi) || []).length === 1 && !/<|&/.test(json) && !json.includes('<!--'));
const ldFields = safe(({ d, r }) => { const e = byId.get(r.id); return d['@context'] === 'https://schema.org' && d['@type'] === 'VideoObject' && d['@id'] === r.shareUrl && d.url === r.shareUrl && d.name === titleOf(e) && d.description === e.evidence
  && /^\d{4}-\d{2}-\d{2}T12:00:00Z$/.test(d.uploadDate) && d.uploadDate.slice(0, 10) === r.date && !('contentUrl' in d) && !('thumbnailUrl' in d)
  && d.author['@type'] === 'Organization' && d.author.name === '宇宙狗 COSMODOG' && d.publisher['@type'] === 'Organization' && d.publisher.name === '宇宙狗 COSMODOG'
  && d.partOfSeries['@type'] === 'CreativeWorkSeries' && d.partOfSeries.name === r.albumTitle && d.partOfSeries.url === BASE + '#/a/' + r.albumId
  && d.about['@type'] === 'ScholarlyArticle' && d.about.name === e.title_en && d.citation === r.paperUrl && d.about.url === r.paperUrl
  && (hasDay(e) ? d.about.datePublished === e.submitted : !('datePublished' in d.about)); });
const ldDur = safe(({ d, r }) => { const m = ISO_DUR.exec(d.duration || ''); return !!m && (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) === r.estimatedSeconds; });
const miss = (ok) => { const f = lds.find((l) => !ok(l)); return f ? [f.data.url, f.json.slice(0, 240)] : ''; };
one(`JSON-LD：${eps.length} 集每一集都读得回来（JSON.parse(json) 和 data 完全一样，html = <script type="application/ld+json"> + json + </script>）`, lds.every(ldBack), miss(ldBack));
one('JSON-LD：VideoObject 的 @context、@type、@id、name、description、uploadDate、url、author、publisher、partOfSeries、about、citation 都对；不放 contentUrl，没给 thumbnail 就没有 thumbnailUrl', lds.every(ldFields), miss(ldFields));
one('JSON-LD：duration 是合法的 ISO 8601 时长（PT1M42S 这样），换算回秒正好是 estimatedSeconds', lds.every(ldDur), miss(ldDur));
one('JSON-LD：html 里只有一个 </script（结尾那个），json 里一个 < 都没有，所以不会提前结束 <script>', lds.every(ldTag), miss(ldTag));
const ld0 = jsonLd(eps[0], { albums: data.albums, base: BASE });
const page = `<head>${ld0.html}<script>location.replace('../#/ep/${eps[0].id}');</script></head>`; // 照 tools/release.mjs 的分享页摆
one('JSON-LD：放进分享页的 <head> 里，开头、结束的 <script> 各两个，后面的脚本没有被吞掉', (page.match(/<script/gi) || []).length === 2 && (page.match(/<\/script/gi) || []).length === 2);
one('JSON-LD：thumbnail 给了才有 thumbnailUrl（相对地址按 base 补全，绝对地址原样）', jsonLd(eps[0], { albums: data.albums, base: BASE, thumbnail: 'og/a.jpg' }).data.thumbnailUrl === BASE + 'og/a.jpg' && jsonLd(eps[0], { albums: data.albums, base: BASE, thumbnail: 'https://cdn.example/x.jpg' }).data.thumbnailUrl === 'https://cdn.example/x.jpg');
const nature = eps.find((e) => !e.arxiv && /^https?:\/\//.test(String(e.url || '')));
one('JSON-LD：没有 arXiv 编号的论文，about 和 citation 指向数据里的 url（数据里没有这样的集就不查）', !nature || jsonLd(nature, { albums: data.albums, base: BASE }).data.citation === nature.url, nature && [nature.id, nature.url]);

/* ============================================================
 * 6. 刁钻的文字
 * ============================================================ */
/* 真实的：全部剧集都写进 RSS（上面 allRss），再挑出带撇号、括号、百分号、重音字母、间隔号的单独过一遍 */
const tricky = eps.filter((e) => /['"()&<>?%]|[^\x00-\x7f\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test([e.title_zh, e.title_en, e.authors, e.org, e.venue, e.evidence].join(' ')));
const quotes = eps.filter((e) => /['"]/.test([e.title_zh, e.title_en, e.authors, e.org, e.venue].join(' ')));
console.log(`  真实剧集里带撇号、括号、百分号、重音字母、间隔号的：${tricky.length} 集，比如 ${tricky.slice(0, 7).map((e) => e.id).join('、')}${quotes.length ? `；标题、作者、机构里带撇号或双引号的：${quotes.map((e) => e.id).join('、')}` : ''}`);
one(`全部 ${eps.length} 集（连最刁钻的真实标题一起）写进 RSS：没有裸露的 &（每个 & 后面都跟着合法的实体），结构完整`, xmlParse(allRss).errs.length === 0 && !/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(allRss) && allItems.length === eps.length, xmlParse(allRss).errs.slice(0, 3));
const trickyBad = tricky.filter((e) => { const it = allItems.find((x) => epOf(x) === e); return !it || txt(it, 'title') !== titleOf(e) || htmlCheck(txt(it, 'description')).text !== e.evidence + '星球：' + data.albums[e.album].title + (paperOf(e) ? '读原文' : '') || txt(it, 'category') !== data.albums[e.album].title; });
one('这些集的 RSS 标题、一句话、星球名读回来和原来一模一样（撇号、括号、& 都是原来的字）', trickyBad.length === 0, trickyBad.map((e) => e.id));
const allSm = buildSitemap({ base: BASE, episodes: eps, lastmod: NOW });
one('全部剧集写进 sitemap、JSON：结构完整、读得回来', xmlParse(allSm).errs.length === 0 && find(xmlParse(allSm).root, 'loc').length === eps.length + 1 && rows.length === eps.length);

/* 人造的：比真实数据刁钻得多 */
const NASTY = '</script><script>alert(1)</script>';
const S = (t, n) => ({ t, n });
const mk = (o) => Object.assign({ id: 'evil-1', album: 'x', ep: 1, source: 'handwritten', year: 2026, title_zh: '标题', title_en: 'Title', evidence: '一句话', authors: 'A, B, C 等', org: '', venue: 'arXiv 2026', tags: ['t'], scenes: [S('hook', '一'.repeat(44)), S('outro', '')] }, o);
const evil = mk({
  title_zh: `标题 & <b>"双引号"</b> '单引号' ${NASTY} <!-- ]]>-->\u0001\u0000🐶\ud800结尾`,
  title_en: "A & B < C > D \"E\" 'F' \\ / \u2028\u2029 &lt;script&gt; &amp; &#39; \u00a0 é 😀 中文",
  authors: `O'Brien & "Sons" <R&D>; 张三 等`, org: `AT&T <R&D> "实验室"`, venue: 'NeurIPS "2026" & <Oral>',
  evidence: `a < b && c > d；"引号" '撇号' </p><script>x</script>`, tags: ['a&b', '<x>', '"q"'],
  arxiv: '2601.01234v2', url: 'javascript:alert(1)', submitted: '2026-12-05',
});
const evilAlbums = { x: { id: 'x', title: `星球 & <Co.> "引号" '单'` } };
const eArgs = { episodes: [evil], albums: evilAlbums, base: BASE };
const eRss = wellFormed('人造刁钻剧集的 RSS', buildRss({ ...eArgs, now: NOW }));
const eItem = find(kid(eRss.root, 'channel'), 'item')[0];
const eTitle = stripped(evil.title_zh) + ' · ' + stripped(evil.title_en);
one(`人造：RSS 的 title 读回来一字不差（& < > " ' 都转义了；控制字符、落单的代理项去掉了，表情 🐶 和 😀 留着）`, txt(eItem, 'title') === eTitle && eTitle.includes('🐶结尾') && eTitle.includes('😀') && !eTitle.includes('\u0001') && !eTitle.includes('\ud800'), [txt(eItem, 'title'), eTitle]);
const eDesc = htmlCheck(txt(eItem, 'description'));
one('人造：RSS 的 description 两层转义都对——原文里的 </p><script>、<!--、]]>、&amp; 都只是文字', eDesc.errs.length === 0 && eDesc.text === stripped(evil.evidence) + '星球：' + stripped(evilAlbums.x.title) + '读原文' && eDesc.hrefs.join() === 'https://arxiv.org/abs/2601.01234', [eDesc, txt(eItem, 'description')]);
one('人造：pubDate 用 submitted（2026-12-05），category 是带 & < > " \' 的星球名', txt(eItem, 'pubDate') === rfc(new Date('2026-12-05T12:00:00Z')) && txt(eItem, 'pubDate').startsWith('Sat, ') && txt(eItem, 'category') === evilAlbums.x.title, [txt(eItem, 'pubDate'), txt(eItem, 'category')]);
const eJ = buildJson({ ...eArgs, generatedAt: NOW }), eRow = JSON.parse(JSON.stringify(eJ)).episodes[0];
one('人造：JSON 读回来一字不差，标题里的 </script><script>alert(1)</script> 原样在；arxiv 带版本号也不碍事，javascript: 的 url 不用', eRow.titleZh === stripped(evil.title_zh) && eRow.titleEn === stripped(evil.title_en) && eRow.authors === evil.authors && eRow.org === evil.org && eRow.tags.join('|') === evil.tags.join('|') && eRow.paperUrl === 'https://arxiv.org/abs/2601.01234' && eRow.date === '2026-12-05' && eRow.datePrecision === 'day', [eRow.titleZh, eRow.paperUrl]);
const eLd = jsonLd(evil, { albums: evilAlbums, base: BASE, thumbnail: 'og/evil-1.jpg' });
const ePage = `<head>${eLd.html}<script>location.replace('../#/ep/evil-1');</script></head>`;
one('人造：JSON-LD 读回来和 data 一样，标题里的 </script><script>alert(1)</script> 不会提前结束——整页里开头、结束的 <script> 各两个', JSON.stringify(JSON.parse(eLd.json)) === JSON.stringify(eLd.data) && eLd.data.name === eTitle && (ePage.match(/<script/gi) || []).length === 2 && (ePage.match(/<\/script/gi) || []).length === 2 && eLd.json.includes('alert(1)') && !eLd.json.includes('<'), [eLd.json.slice(0, 120), (ePage.match(/<script/gi) || []).length]);
one('人造：JSON-LD 里写 < > & 用的是 \\u003c 这样的写法（不只换掉 </：还有「<!-- + <script」这种会让浏览器进入双重转义状态的写法）', eLd.json.includes('\\u003cscript\\u003ealert(1)\\u003c/script\\u003e') && eLd.json.includes('\\u0026lt;') && eLd.json.includes('\\u003c!--'));
const eSm = wellFormed('人造刁钻剧集的 sitemap', buildSitemap({ base: BASE, episodes: [evil], lastmod: NOW }));
one('人造：sitemap 里的地址只用 id 拼，标题再乱也进不了网址', find(eSm.root, 'loc').map((n) => n.text).join() === [BASE, BASE + 'ep/evil-1.html'].join());

const plainAlbums = { x: { id: 'x', title: '星球' } };
const noPaper = buildRss({ episodes: [mk({ arxiv: undefined, url: 'javascript:alert(1)' })], albums: plainAlbums, base: BASE, now: NOW });
const onlyUrl = mk({ arxiv: undefined, url: 'https://www.nature.com/articles/nature16961?x=1&y=2' });
one('没有能用的原文链接（没有 arXiv，url 不是 http(s)）：RSS 的 description 里不放链接，JSON 是 null，JSON-LD 里没有 about.url / citation', !/<a /.test(txt(find(kid(xmlParse(noPaper).root, 'channel'), 'item')[0], 'description')) && buildJson({ episodes: [mk({ arxiv: undefined })], albums: plainAlbums, base: BASE, generatedAt: NOW }).episodes[0].paperUrl === null && !('citation' in jsonLd(mk({ arxiv: undefined }), { albums: plainAlbums, base: BASE }).data));
const uHtml = htmlCheck(txt(find(kid(xmlParse(buildRss({ episodes: [onlyUrl], albums: plainAlbums, base: BASE, now: NOW })).root, 'channel'), 'item')[0], 'description'));
one('只有 url 的论文：读原文就是它（不是 arXiv 的那几篇），href 里的 & 转义对了', uHtml.hrefs.join() === onlyUrl.url && uHtml.errs.length === 0, uHtml);
const badDay = buildJson({ episodes: [mk({ submitted: '2026-02-30' }), mk({ id: 'no-date', submitted: '', year: 'unknown' })], albums: plainAlbums, base: BASE, generatedAt: NOW }).episodes;
const badDayRss = find(kid(xmlParse(buildRss({ episodes: [mk({ id: 'no-date', submitted: '', year: 'unknown' })], albums: plainAlbums, base: BASE, now: NOW })).root, 'channel'), 'item')[0];
one('日期推不出来时不瞎编：2 月 30 日不是日子 → 退到论文年份；连年份都没有 → JSON 是 null，RSS 不写 pubDate，JSON-LD 不写 uploadDate', badDay[0].date === '2026-01-01' && badDay[0].datePrecision === 'year' && badDay[1].date === null && badDay[1].datePrecision === null && !kid(badDayRss, 'pubDate') && !('uploadDate' in jsonLd(mk({ id: 'no-date', submitted: '', year: 'unknown' }), { albums: plainAlbums, base: BASE }).data), badDay);
const badIds = ['', 'a/b', 'a b', 'a#b', 'a?b', 'a.b', 'A&B', '../x', 'x y', 'x"y', null, undefined, 42];
const idFns = (e) => [() => buildRss({ episodes: [e], albums: plainAlbums, base: BASE, now: NOW }), () => buildJson({ episodes: [e], albums: plainAlbums, base: BASE, generatedAt: NOW }), () => buildSitemap({ base: BASE, episodes: [e] }), () => jsonLd(e, { albums: plainAlbums, base: BASE })];
const slipped = badIds.filter((id) => idFns(mk({ id })).some((f) => !throws(f)));
one('id 里有网址、文件名里不能有的字符（/ 空格 # ? . & 引号，或者没有 id）：四个函数都报错，不放它进地址', slipped.length === 0, slipped);
one('id 是大写字母、数字、连字符的没问题', ['a', 'A-1', 'p20261204-6', 'x'.repeat(41)].every((id) => idFns(mk({ id })).every((f) => !throws(f))));
one('传进来的剧集有重复 id：只认先来的（和网页的规矩一样），链接不会重复', buildRss({ episodes: eps.concat(eps.slice(official)), albums: data.albums, base: BASE, now: NOW, count: Infinity }) === allRss && buildJson({ episodes: [mk({}), mk({})], albums: plainAlbums, base: BASE, generatedAt: NOW }).count === 1 && find(xmlParse(buildSitemap({ base: BASE, episodes: [mk({}), mk({})] })).root, 'loc').length === 2);
const none = { episodes: [], albums: {}, base: BASE };
one('一集都没有：RSS / sitemap 结构照样完整（sitemap 只剩首页），JSON 的 count 是 0', xmlParse(buildRss({ ...none, now: NOW })).errs.length === 0 && find(kid(xmlParse(buildRss({ ...none, now: NOW })).root, 'channel'), 'item').length === 0 && find(xmlParse(buildSitemap(none)).root, 'loc').length === 1 && buildJson({ ...none, generatedAt: NOW }).count === 0);
one('sitemap：传进来的文件跑到了站点外面（别的域名，或者 //host/… 这种）就报错', ['https://other.example/x.xml', '//other.example/x.xml'].every((f) => throws(() => buildSitemap({ base: BASE, episodes: [], files: [f] }))));
one('sitemap：lastmod 不是时间就报错', !!throws(() => buildSitemap({ base: BASE, episodes: [], lastmod: 'yesterday' })));

console.log(`\n订阅清单自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
