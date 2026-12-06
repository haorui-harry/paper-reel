#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 内容校验
 * ------------------------------------------------------------
 * 检查 js/episodes/*.js 里的星球和剧集、data/packs/*.json 里的更新包，
 * 能不能被播放器安全地渲染。规则都在 tools/episode.schema.json 里
 * （结构、画面参数、字数预算），这里再加上跨集的检查（id 重复、
 * 引用的下一集在不在）和 index.html 有没有漏挂 / 多挂剧集文件。
 *
 * 用法：node tools/check_content.mjs            （有 error 时退出码为 1）
 *       node tools/check_content.mjs --quiet    （只看汇总和问题）
 *       node tools/check_content.mjs --only paint.js   （只查一个星球文件，适合写内容时自查）
 *       node tools/check_content.mjs --strict   （更新包按自动生成的标准查：建议变必须）
 *       node tools/check_content.mjs --dump out.json   （把全部剧集导出成 JSON，给别的程序用）
 *
 * 不装 Node 也行：python3 tools/validate.py <文件> 用的是同一份约定。
 * ============================================================ */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { loadSchema, checkEpisode, checkAlbum, checkSeries } from './lib/epcheck.mjs';
import { part, validate, width } from './lib/jsonschema.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : '');
const QUIET = process.argv.includes('--quiet');
const STRICT = process.argv.includes('--strict');
const ONLY = arg('--only');
const DUMP = arg('--dump'); // 把全部剧集导出成 JSON（给别的程序用，比如视频 agent）
const { schema, rules } = loadSchema(readFileSync(join(ROOT, 'tools/episode.schema.json'), 'utf8'));

const errors = [], warns = [];
const err = (id, msg) => errors.push(`✗ ${id}：${msg}`);
const warn = (id, msg) => warns.push(`! ${id}：${msg}`);

/* ---------- 把数据文件跑一遍（星球文件 + 每日更新包） ---------- */
const files = readdirSync(join(ROOT, 'js/episodes')).filter((f) => f.endsWith('.js')).sort();
const { ALBUMS, EPISODES, packs, broken } = loadContent(ROOT, { tolerant: !!ONLY, only: ONLY }); // 只查一个星球时，别的星球文件没写完也不碍事
for (const b of broken) err(b.file, '这个文件有语法错误：' + b.error);
for (const p of packs) if (p.broken) err(p.file, p.broken);
for (const p of packs) { // 整个包：format、日期、id 的样子、必填的日期
  if (p.broken) continue;
  for (const f of validate(part(schema, 'pack'), JSON.parse(readFileSync(join(ROOT, p.file), 'utf8')))) (f.level === 'error' ? err : warn)(p.file, (f.path === '(最外层)' ? '' : f.path + '：') + f.message);
}

/* ---------- index.html 有没有挂全 ---------- */
const html = readFileSync(join(ROOT, 'index.html'), 'utf8'); // 只查一个星球时也要读：不然每个文件都会被误报成「没挂」
const focusSrc = ONLY ? readFileSync(join(ROOT, 'js/episodes', ONLY), 'utf8') : '';
const FOCUS = focusSrc ? ((focusSrc.match(/addAlbum\(\{\s*id: '(\w+)'/) || [])[1] || '') : '';
const mounted = new Set([...html.matchAll(/<script src="(js\/episodes\/[^"]+)"><\/script>/g)].map((m) => m[1].replace('js/episodes/', '')));
for (const f of files) if (!mounted.has(f)) err(f, 'index.html 里没有挂这个文件');
for (const f of mounted) if (!files.includes(f)) err(f, 'index.html 挂了一个不存在的文件');
const pos = (name) => html.indexOf(`js/${name}`);
if (!ONLY && !(pos('data.js') < pos('episodes/') && pos('episodes/') < pos('app.js'))) err('index.html', '剧集文件要排在 data.js 之后、app.js 之前');

/* ---------- 星球 ---------- */
const albumSrc = ONLY ? Object.fromEntries(Object.entries(ALBUMS).filter(([k]) => k === FOCUS)) : ALBUMS;
for (const [k, a] of Object.entries(albumSrc)) for (const m of checkAlbum(a, k, { schema })) err(a.id || k, m);

/* ---------- 剧集 ---------- */
const textStats = [];
const mine = ONLY && FOCUS ? EPISODES.filter((e) => e.album === FOCUS) : EPISODES;
const knownIds = new Set(EPISODES.map((e) => e.id).filter(Boolean));
for (const ep of mine) {
  const id = ep.id || '(没有 id)';
  const r = checkEpisode(ep, { schema, rules, albums: ALBUMS, root: ROOT, knownIds, strict: STRICT });
  for (const m of r.errors) err(id, m);
  for (const m of r.warns) warn(id, m);
  if (Array.isArray(ep.scenes)) textStats.push({ id, n: Math.round(ep.scenes.reduce((s, x) => s + width(x.n || ''), 0)), k: ep.scenes.length });
}

/* ---------- 导出 ---------- */
if (DUMP) {
  writeFileSync(resolve(DUMP), JSON.stringify({ albums: ALBUMS, episodes: EPISODES }, null, 1) + '\n');
  console.log(`已导出 ${Object.keys(ALBUMS).length} 颗星球、${EPISODES.length} 集 → ${resolve(DUMP)}`);
}

for (const d of checkSeries(mine)) err(d.id, d.message);

/* ---------- 汇总 ---------- */
if (ONLY && FOCUS) {
  const keep = (m) => m.startsWith(`✗ ${FOCUS}`) || m.startsWith(`! ${FOCUS}`) || [...mine].some((e) => m.startsWith(`✗ ${e.id}`) || m.startsWith(`! ${e.id}`)); // 前缀只对到 id：镜级的提醒写成「! <id> 第 3 镜(flow)：…」
  for (let i = errors.length - 1; i >= 0; i--) if (!keep(errors[i])) errors.splice(i, 1);
  for (let i = warns.length - 1; i >= 0; i--) if (!keep(warns[i])) warns.splice(i, 1);
}
const byAlbum = {}; for (const ep of mine) (byAlbum[ep.album] = byAlbum[ep.album] || []).push(ep);
if (!QUIET) {
  for (const k of Object.keys(albumSrc)) {
    const list = byAlbum[k] || [];
    console.log(`◆ ${ALBUMS[k].title}  ${list.length} 集`);
    for (const ep of list) console.log(`   ${String(ep.ep).padStart(2, '0')}  ${String(ep.id || '').padEnd(24)} ${String(Math.round(ep.scenes.reduce((s, x) => s + width(x.n), 0))).padStart(3)} 字  ${ep.lyrics ? '♪ ' : '  '}${ep.title_zh}  (${ep.year}${ep.arxiv ? ' · ' + ep.arxiv : ''})`);
  }
}
const st = ONLY && FOCUS ? textStats.filter((x) => mine.some((e) => e.id === x.id)) : textStats;
const mean = st.length ? Math.round(st.reduce((s, x) => s + x.n, 0) / st.length) : 0, shots = st.length ? (st.reduce((s, x) => s + x.k, 0) / st.length).toFixed(1) : 0;
const packed = packs.reduce((n, p) => n + p.episodes.length, 0);
console.log(`\n${ONLY ? '这个星球' : '共 ' + Object.keys(albumSrc).length + ' 颗星球'}、${mine.length} 集${packed && !ONLY ? `（其中 ${packs.length} 个每日更新包 ${packed} 集）` : ''}；平均每集 ${mean} 字解说、${shots} 镜；有歌词的 ${mine.filter((e) => e.lyrics).length} 集`);
if (warns.length) console.log(`\n提醒 ${warns.length} 条：\n` + warns.join('\n'));
if (errors.length) { console.log(`\n错误 ${errors.length} 条：\n` + errors.join('\n')); process.exit(1); }
console.log('\n内容校验通过。');
