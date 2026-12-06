/* ============================================================
 * 宇宙狗 · 一集的语义检查
 * ------------------------------------------------------------
 * 结构（字段、画面参数）由 tools/episode.schema.json 管，这里只管
 * 约定文件表达不了的那些：先后顺序、跨字段的约束、解说和歌词的长短、
 * 引用的下一集在不在。长短的数字也都从约定文件的 x-cosmodog 里读。
 * strict：给自动生成的更新包用，把「建议」升级成「必须」。
 * tools/lib/epcheck.py 是同一套规则的 Python 实现，共用测试样例
 * （tools/test/fixtures.json），查出来的每一句话都必须一样。
 * ============================================================ */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { validate, width } from './jsonschema.mjs';

export function loadSchema(text) {
  const schema = JSON.parse(text);
  return { schema, rules: schema['x-cosmodog'] };
}

const num = (v) => (typeof v === 'number' ? String(v) : '没写');

/** 把 scenes/2/v/lines 这样的位置写成给人看的话 */
function where(ep, path, withPath) {
  const m = path.match(/^scenes\/(\d+)(?:\/(.+))?$/);
  if (m) {
    const s = Array.isArray(ep.scenes) ? ep.scenes[m[1]] : null;
    const t = s && typeof s === 'object' && typeof s.t === 'string' ? s.t : '?';
    return `第 ${+m[1] + 1} 镜(${t})` + (withPath && m[2] ? ' ' + m[2] : ''); // 提醒已经写明是哪个字段，不再带路径
  }
  const l = path.match(/^lyrics\/lines\/(\d+)\/(\d+)$/);
  if (l) return `歌词第 ${+l[1] + 1} 段第 ${+l[2] + 1} 行`;
  return path === '(最外层)' ? '' : path;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * 检查一集。返回 { errors: [...], warns: [...] }，每条是不带 id 的完整句子。
 * albums：全站已登记的星球（查 album 和 teaser 引用）；root：网站根目录（查配图文件在不在）；
 * knownIds：全站的 id（查 outro 指向的下一集在不在）；strict：自动生成的内容用；
 * packDate：这一集所在的更新包的日期（更新包里的集，submitted 要和它一致）。
 */
export function checkEpisode(ep, { schema, rules, albums = null, root = null, knownIds = null, strict = false, packDate = null } = {}) {
  const errors = [], warns = [];
  for (const f of validate(schema, ep)) (f.level === 'error' ? errors : warns).push([where(ep, f.path, f.level === 'error'), f.message].filter(Boolean).join('：'));
  if (!isObj(ep)) return { errors, warns };
  const sc = Array.isArray(ep.scenes) ? ep.scenes : [];
  const N = rules.narration;
  if (albums && ep.album && !albums[ep.album]) errors.push(`星球「${ep.album}」没有登记`);
  if (sc.length && !(isObj(sc[0]) && sc[0].t === 'hook')) errors.push('第一镜必须是 hook');
  if (sc.length && !(isObj(sc[sc.length - 1]) && sc[sc.length - 1].t === 'outro')) errors.push('最后一镜必须是 outro');
  if (!sc.some((s) => isObj(s) && rules.numericScenes.includes(s.t))) warns.push(rules.numericSceneWarning);

  let total = 0;
  sc.forEach((s, i) => {
    if (!isObj(s)) return; // 结构检查已经报了「必须是对象」，这里不再重复
    const t = s.t, v = isObj(s.v) ? s.v : {};
    const tag = `第 ${i + 1} 镜(${typeof t === 'string' ? t : '?'})`, n = typeof s.n === 'string' ? s.n : '';
    if (!n.trim()) { if (t !== 'outro') errors.push(`${tag}：缺解说`); else warns.push(`${tag}：结尾镜建议写一句承上启下的话`); }
    total += width(n);
    if (width(n) > N.sceneMax) (strict ? errors : warns).push(`${tag}：解说偏长（${width(n)} 字），这一镜会讲很久`);
    if (width(n) < N.sceneMin && !(t === 'outro' && width(n) === 0)) warns.push(`${tag}：解说偏短（${width(n)} 字）`);
    if (strict && t !== 'outro' && width(n) < N.packSceneMin) errors.push(`${tag}：解说偏短（${width(n)} 字），生成的每一镜至少 ${N.packSceneMin} 字`);
    const lecture = rules.lectureWords.filter((w) => n.includes(w));
    if (lecture.length) (strict ? errors : warns).push(`${tag}：有讲课腔：${lecture.join('、')}`);
    if (t === 'attention' && typeof v.from === 'number' && Array.isArray(v.to) && Array.isArray(v.tokens)) {
      const bad = v.from >= v.tokens.length || v.to.some((x) => x >= v.tokens.length || x === v.from);
      if (bad) errors.push(`${tag}：注意力连线的 from / to 越界或指向自己`);
    }
    if (t === 'figure' && root && typeof v.src === 'string' && !/^https?:\/\//.test(v.src) && !existsSync(join(root, v.src))) errors.push(`${tag}：配图文件不存在：${v.src}`);
  });
  if (sc.length) {
    if (total < N.totalMin) errors.push(`全片解说太短（${total} 字），不到一分钟`);
    else if (total > N.totalMax) warns.push(`全片解说偏长（${total} 字），会超过两分钟`);
    if (strict && (total < N.packTotalMin || total > N.packTotalMax)) errors.push(`全片解说 ${total} 字，要在 ${N.packTotalMin}~${N.packTotalMax} 字`);
  }

  const L = ep.lyrics;
  if (isObj(L)) {
    const m = typeof L.style === 'string' ? L.style.match(/(\d+)\s*BPM/i) : null;
    if (m && typeof L.bpm === 'number' && Number(m[1]) !== L.bpm) (strict ? errors : warns).push(`style 里写的 ${m[1]} BPM 和 bpm ${L.bpm} 对不上`);
    if (rules.beats[L.beat] !== undefined && Math.abs((typeof L.lineSecs === 'number' ? L.lineSecs : 0) - rules.beats[L.beat]) > rules.lineSecsTolerance) (strict ? errors : warns).push(`lineSecs 应该是 ${rules.beats[L.beat]}（${L.beat}），现在是 ${num(L.lineSecs)}`);
    if (strict && Array.isArray(L.lines)) L.lines.forEach((p, i) => (Array.isArray(p) ? p : []).forEach((ln, j) => {
      if (typeof ln !== 'string') return;
      const w = width(ln);
      if (w < rules.lyrics.packLineMin || w > rules.lyrics.packLineMax) errors.push(`歌词第 ${i + 1} 段第 ${j + 1} 行 ${w} 字，要在 ${rules.lyrics.packLineMin}~${rules.lyrics.packLineMax} 个字`);
    }));
  }

  if (isObj(ep.teaser) && albums && ep.teaser.album && !albums[ep.teaser.album]) errors.push(`teaser 指向不存在的星球 ${ep.teaser.album}`);
  const last = sc.length ? sc[sc.length - 1] : null;
  const next = isObj(last) && isObj(last.v) ? last.v.teaser : null;
  if (typeof next === 'string' && next && knownIds && !knownIds.has(next)) errors.push(`outro 指向的下一集「${next}」不存在`);

  if (ep.source === 'pack') {
    if (typeof ep.score === 'number' && ep.score > 9.3) (strict ? errors : warns).push(`这是预印本，score 不要超过 9.3（现在是 ${ep.score}）`);
    if (ep.submitted && ep.id) {
      const want = 'p' + String(ep.submitted).replace(/-/g, '') + '-';
      if (!String(ep.id).startsWith(want)) (strict ? errors : warns).push(`id 应该以 ${want} 开头（和日期对上），现在是 ${ep.id}`);
    }
    if (packDate && ep.submitted !== packDate) (strict ? errors : warns).push(`这一集的日期是 ${ep.submitted || '没写'}，和更新包的日期 ${packDate} 对不上`);
    if (strict) {
      if (width(ep.title_zh || '') > 16) errors.push(`中文标题 ${width(ep.title_zh)} 字，太长了`);
      if (width(ep.evidence || '') > 30) errors.push(`推荐语 ${width(ep.evidence)} 字，要在 25 字以内`);
    }
  }
  return { errors, warns };
}

/**
 * 一批集之间：id 重复、同一个星球（同一天）里集数重复、两集讲同一篇论文。返回 [{ id, message }]
 */
export function checkSeries(eps) {
  const out = [], seenId = new Map(), seenEp = new Map(), seenArxiv = new Map();
  for (const ep of eps) {
    if (!isObj(ep)) continue;
    const id = ep.id || '(没有 id)';
    if (ep.id !== undefined) { if (seenId.has(ep.id)) out.push({ id, message: 'id 重复' }); seenId.set(ep.id, id); }
    // 「今日新鲜论文」里的集按日期各编各的，别的星球全星球连续编号
    const k = ep.album + (ep.album === 'today' ? '|' + (ep.submitted || '') : '');
    if (ep.ep !== undefined) {
      if (!seenEp.has(k)) seenEp.set(k, new Set());
      if (seenEp.get(k).has(ep.ep)) out.push({ id, message: `${ep.album === 'today' ? (ep.submitted || '没有日期') + ' 这一天' : '星球 ' + ep.album}里 ep 编号 ${ep.ep} 重复` });
      seenEp.get(k).add(ep.ep);
    }
    if (ep.arxiv) { if (seenArxiv.has(ep.arxiv)) out.push({ id, message: `和 ${seenArxiv.get(ep.arxiv)} 讲的是同一篇论文` }); seenArxiv.set(ep.arxiv, id); }
  }
  return out;
}

/** 一颗星球的定义 */
export function checkAlbum(album, key, { schema } = {}) {
  const out = validate(schema, album).map((f) => [f.path === '(最外层)' ? '' : f.path, f.message].filter(Boolean).join('：'));
  if (album && typeof album === 'object' && !Array.isArray(album) && album.id !== key) out.unshift('id 和键名不一致');
  return out;
}
