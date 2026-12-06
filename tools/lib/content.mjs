/* ============================================================
 * 宇宙狗 · 读出全部内容（给各个工具共用）
 * ------------------------------------------------------------
 * 把 js/data.js、js/episodes/*.js 跑一遍，再读 data/packs/*.json（每日更新包），
 * 得到星球和剧集——和浏览器里看到的一致。
 * ============================================================ */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

/** 每日更新包：文件名就是日期，新的排在前面；读不动的也返回一条，带着 broken 说明 */
export function loadPacks(ROOT) {
  const dir = join(ROOT, 'data/packs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().map((f) => {
    const path = join(dir, f);
    try {
      const p = JSON.parse(readFileSync(path, 'utf8'));
      if (p.format !== 'cosmodog-pack' || !Array.isArray(p.episodes)) return { date: f.slice(0, 10), file: 'data/packs/' + f, broken: '不是宇宙狗的更新包（format 要是 cosmodog-pack，episodes 要是数组）', episodes: [] };
      return Object.assign({ date: f.slice(0, 10), file: 'data/packs/' + f }, p, { episodes: p.episodes.map((e) => Object.assign({}, e, { album: 'today', source: 'pack', submitted: e.submitted || p.date })) });
    } catch (e) { return { date: f.slice(0, 10), file: 'data/packs/' + f, broken: 'JSON 读不出来：' + e.message, episodes: [] }; }
  });
}

/** tolerant：某个星球文件语法坏了也不抛（写内容时用 --only 自查），坏掉的文件记在 broken 里 */
export function loadContent(ROOT, { tolerant = false, only = '' } = {}) {
  const ctx = vm.createContext({ console });
  vm.runInContext(readFileSync(join(ROOT, 'js/data.js'), 'utf8'), ctx, { filename: 'js/data.js' });
  const files = readdirSync(join(ROOT, 'js/episodes')).filter((f) => f.endsWith('.js')).sort();
  const broken = [];
  for (const f of files) {
    try { vm.runInContext(readFileSync(join(ROOT, 'js/episodes', f), 'utf8'), ctx, { filename: 'js/episodes/' + f }); }
    catch (e) { if (!tolerant || f === only) throw e; broken.push({ file: 'js/episodes/' + f, error: e.message }); }
  }
  const { ALBUMS, EPISODES } = vm.runInContext('({ ALBUMS, EPISODES })', ctx);
  const packs = loadPacks(ROOT);
  for (const p of packs) for (const ep of p.episodes) EPISODES.push(ep);
  return { ALBUMS, EPISODES, packs, files, broken };
}
