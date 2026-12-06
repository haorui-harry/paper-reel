#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 校验器自测
 * ------------------------------------------------------------
 * 跑 tools/test/fixtures.json 里的样例：该过的要过、该拦的要拦，提醒数也要对得上。
 * python3 tools/validate.py --selftest 用的是同一批样例、同一套规则。
 *
 *       node tools/test/selftest.mjs            只跑 JS 这一侧
 *       node tools/test/selftest.mjs --compare   再跑一遍 Python 那一侧，两边查出来的每一句话都要一样
 * ============================================================ */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSchema, checkEpisode, checkAlbum, checkSeries } from '../lib/epcheck.mjs';
import { part, validate } from '../lib/jsonschema.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOLS = dirname(HERE);
const f = JSON.parse(readFileSync(join(HERE, 'fixtures.json'), 'utf8'));
const { schema: SCHEMA, rules } = loadSchema(readFileSync(join(TOOLS, 'episode.schema.json'), 'utf8'));
const JSON_OUT = process.argv.includes('--json');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const kindOf = (doc) => Array.isArray(doc) ? 'episodes' : isObj(doc) ? ('format' in doc || 'episodes' in doc ? 'pack' : 'scenes' in doc ? 'episode' : 'planet' in doc ? 'album' : null) : null;
const fmt = (x) => [x.path === '(最外层)' ? '' : x.path, x.message].filter(Boolean).join('：');

/** 按 set / remove 的说明在样例上改：位置写成 scenes/2/v/lines 这样的路径 */
function patch(doc, set, remove) {
  const walk = (path) => { let node = doc; const keys = path.split('/'); for (const k of keys.slice(0, -1)) node = Array.isArray(node) ? node[+k] : node[k]; return [node, Array.isArray(node) ? +keys[keys.length - 1] : keys[keys.length - 1]]; };
  for (const [path, val] of Object.entries(set || {})) { const [node, last] = walk(path); node[last] = val; }
  for (const path of [...(remove || [])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).reverse()) { const [node, last] = walk(path); Array.isArray(node) ? node.splice(last, 1) : delete node[last]; }
  return doc;
}

function run(doc, kind, c) {
  const errors = [], warns = [];
  const strict = !!c.strict;
  const albums = 'albums' in c ? c.albums : f.albums;
  const knownIds = new Set(f.knownIds);
  if (kind === null) {
    for (const x of validate(SCHEMA, doc)) (x.level === 'error' ? errors : warns).push(fmt(x));
  } else if (kind === 'album') {
    errors.push(...checkAlbum(doc, c.key ?? (isObj(doc) ? doc.id : null), { schema: SCHEMA }));
  } else if (kind === 'episode') {
    const r = checkEpisode(doc, { schema: part(SCHEMA, 'episode'), rules, albums, knownIds, strict });
    errors.push(...r.errors); warns.push(...r.warns);
  } else {
    if (kind === 'pack') for (const x of validate(part(SCHEMA, 'pack'), doc)) (x.level === 'error' ? errors : warns).push(fmt(x));
    const eps = kind === 'pack' ? (isObj(doc) && Array.isArray(doc.episodes) ? doc.episodes : []) : doc;
    for (const ep of eps) {
      if (!isObj(ep)) { errors.push('每一集必须是对象'); continue; }
      const tag = ep.id || '(没有 id)';
      const r = checkEpisode(ep, { schema: part(SCHEMA, 'episode'), rules, albums, knownIds, strict, packDate: kind === 'pack' && isObj(doc) ? doc.date : null });
      errors.push(...r.errors.map((m) => `${tag}：${m}`)); warns.push(...r.warns.map((m) => `${tag}：${m}`));
    }
    for (const d of checkSeries(eps)) errors.push(`${d.id}：${d.message}`);
  }
  return { errors, warns };
}

const results = {};
let bad = 0;
for (const c of f.cases) {
  const baseKey = c.from || (typeof c.doc === 'string' ? c.doc : null);
  const base = baseKey ? f.base[baseKey] : null;
  const doc = base ? patch(structuredClone(base), c.set, c.remove) : structuredClone(c.doc);
  const kind = 'kind' in c ? c.kind : base ? kindOf(base) : kindOf(doc);
  const r = results[c.name] = run(doc, kind, c);
  const all = r.errors.concat(r.warns);
  let ok = c.valid ? r.errors.length === 0 : r.errors.length > 0;
  if ('warns' in c) ok = ok && r.warns.length === c.warns;
  if (c.has) ok = ok && all.some((m) => m.includes(c.has));
  if (!ok) bad++;
  if (!JSON_OUT) console.log(`${ok ? '✓' : '✗'} ${c.name}${ok ? '' : `\n    错误 ${r.errors.length}：${r.errors.slice(0, 3).join('；').slice(0, 260)}\n    提醒 ${r.warns.length}：${r.warns.slice(0, 3).join('；').slice(0, 260)}`}`);
}

if (JSON_OUT) {
  console.log(JSON.stringify({ cases: results }, null, 1));
} else {
  console.log(`\n测试样例 ${f.cases.length} 个，${bad ? `${bad} 个不符合预期` : '全部符合预期'}。`);
  if (process.argv.includes('--compare')) {
    const py = spawnSync('python3', [join(TOOLS, 'validate.py'), '--selftest', '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (py.status !== 0 && !py.stdout.trim().startsWith('{')) { console.log(`\nPython 那一侧没跑起来（退出码 ${py.status}）：\n${py.stderr.slice(0, 600)}`); process.exit(1); }
    const theirs = JSON.parse(py.stdout).cases, mine = results;
    const names = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])];
    const diff = names.filter((n) => JSON.stringify(mine[n]) !== JSON.stringify(theirs[n]));
    console.log(diff.length ? `两边结果不一样的样例 ${diff.length} 个：\n` + diff.map((n) => `  ${n}\n    JS   错误 ${mine[n].errors.length} 提醒 ${mine[n].warns.length}\n    Py   错误 ${theirs[n].errors.length} 提醒 ${theirs[n].warns.length}\n    ${[...mine[n].errors.map((m) => '+ ' + m), ...theirs[n].errors.map((m) => '- ' + m), ...mine[n].warns.map((m) => '+ ' + m), ...theirs[n].warns.map((m) => '- ' + m)].slice(0, 8).join('\n    ')}`).join('\n') : 'JS 和 Python 两侧查出来的每一句话都一样。');
    if (diff.length) process.exitCode = 1;
  }
  if (bad) process.exitCode = 1;
}
