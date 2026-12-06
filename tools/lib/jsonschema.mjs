/* ============================================================
 * 宇宙狗 · 迷你 JSON Schema 校验器
 * ------------------------------------------------------------
 * 只实现 tools/episode.schema.json 用到的那部分 draft 2020-12：
 * $ref（限本文件内）、type、enum、const、数值和字符串的范围、
 * 数组和对象的约束、allOf / anyOf / oneOf / not / if-then-else。
 * 另外认几个宇宙狗自己的标注（标准工具会忽略它们）：
 *   x-label           出错时叫它什么（中文名）
 *   x-width-max       「宽度」上限：一个汉字算 1，其余算半个；超了算提醒
 *   x-width-min       「宽度」下限；不够算提醒
 *   x-width-hard-max  同 x-width-max，但超了算错误
 * tools/validate.py 里有一份一模一样的 Python 实现，两边共用
 * tools/test/fixtures.json 的测试样例，结果必须一致。
 * ============================================================ */

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const CN = { null: '空值', boolean: '布尔值', object: '对象', array: '数组', number: '数字', string: '字符串', integer: '整数' };
const isType = (v, t) => (t === 'integer' ? typeof v === 'number' && Number.isInteger(v) : t === 'number' ? typeof v === 'number' && Number.isFinite(v) : typeOf(v) === t);
/** 一行文字的宽度：汉字算 1，其余算半个 */
export const width = (s) => [...String(s)].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2E7F ? 1 : 0.5), 0);
const fmt = (v) => { const s = typeof v === 'string' ? `「${v}」` : JSON.stringify(v); return s.length > 60 ? s.slice(0, 58) + '…' + (typeof v === 'string' ? '」' : '') : s; };
const isErr = (f) => f.level === 'error';
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (typeOf(a) !== typeOf(b)) return false;
  if (typeOf(a) === 'array') return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  if (typeOf(a) === 'object') { const ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && deepEqual(a[k], b[k])); }
  return false;
};
const pointer = (ref) => { // 只认 #/a/b 这种指向本文件内部的引用
  if (!ref.startsWith('#/')) throw new Error(`只支持本文件内的 $ref：${ref}`);
  return ref.slice(2).split('/').map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'));
};
/** 只按某一种来查（episode / pack / album），不走最外层的「三选一」 */
export const part = (schema, name) => Object.assign({}, schema, { oneOf: undefined, $ref: '#/$defs/' + name });

/**
 * 校验一个值。返回 [{ path, message, level }]，空数组就是完全合规。
 * level 是 error（不合约定）或 warn（合规，但字数之类超出了建议范围）。
 */
export function validate(schema, value) {
  const out = [];
  const refs = new Map();
  const resolve = (ref) => {
    if (!refs.has(ref)) {
      let node = schema;
      for (const k of pointer(ref)) node = node == null ? undefined : node[k];
      if (node === undefined) throw new Error(`$ref 找不到：${ref}`);
      refs.set(ref, node);
    }
    return refs.get(ref);
  };
  const show = (p) => (p.length ? p.join('/') : '(最外层)');
  const push = (p, level, message) => out.push({ path: show(p), level, message });

  const check = (sch, v, p) => {
    if (sch === true) return;
    if (sch === false) { push(p, 'error', '这里不允许出现内容'); return; }
    if (sch.$ref) check(resolve(sch.$ref), v, p);
    if (sch.type !== undefined) {
      const types = Array.isArray(sch.type) ? sch.type : [sch.type];
      if (!types.some((t) => isType(v, t))) { push(p, 'error', `必须是${types.map((t) => CN[t] || t).join('或')}（现在是${CN[typeOf(v)]}）`); return; }
    }
    if (sch.enum !== undefined && !sch.enum.some((x) => deepEqual(v, x))) { push(p, 'error', `只能是${sch.enum.map(fmt).join('/')}之一（现在是${fmt(v)}）`); return; }
    if (sch.const !== undefined && !deepEqual(v, sch.const)) { push(p, 'error', `必须是${fmt(sch.const)}（现在是${fmt(v)}）`); return; }
    if (typeof v === 'number') {
      if (sch.minimum !== undefined && v < sch.minimum) push(p, 'error', `不能小于 ${sch.minimum}（现在是 ${v}）`);
      if (sch.maximum !== undefined && v > sch.maximum) push(p, 'error', `不能大于 ${sch.maximum}（现在是 ${v}）`);
      if (sch.exclusiveMinimum !== undefined && v <= sch.exclusiveMinimum) push(p, 'error', `必须大于 ${sch.exclusiveMinimum}（现在是 ${v}）`);
      if (sch.exclusiveMaximum !== undefined && v >= sch.exclusiveMaximum) push(p, 'error', `必须小于 ${sch.exclusiveMaximum}（现在是 ${v}）`);
    }
    if (typeof v === 'string') {
      const n = [...v].length;
      if (sch.minLength !== undefined && n < sch.minLength) push(p, 'error', `至少 ${sch.minLength} 个字符（现在是 ${n}）`);
      if (sch.maxLength !== undefined && n > sch.maxLength) push(p, 'error', `最多 ${sch.maxLength} 个字符（现在是 ${n}）`);
      if (sch.pattern !== undefined && !new RegExp(sch.pattern, 'u').test(v)) push(p, 'error', `格式不对（要符合 ${sch.pattern}）：${v}`);
      const w = width(v), name = sch['x-label'] || (p.length ? p[p.length - 1] : '内容');
      if (sch['x-width-hard-max'] !== undefined && w > sch['x-width-hard-max']) push(p, 'error', `${name}太长（${w} 字，最多 ${sch['x-width-hard-max']} 字）：${v}`);
      else {
        if (sch['x-width-max'] !== undefined && w > sch['x-width-max']) push(p, 'warn', `${name}太长（${w} 字，建议 ${sch['x-width-max']} 以内）：${v}`);
        if (sch['x-width-min'] !== undefined && w < sch['x-width-min']) push(p, 'warn', `${name}太短（${w} 字，建议 ${sch['x-width-min']} 字以上）：${v}`);
      }
    }
    if (Array.isArray(v)) {
      if (sch.minItems !== undefined && v.length < sch.minItems) push(p, 'error', `至少 ${sch.minItems} 项（现在 ${v.length} 项）`);
      if (sch.maxItems !== undefined && v.length > sch.maxItems) push(p, 'error', `最多 ${sch.maxItems} 项（现在 ${v.length} 项）`);
      if (sch.uniqueItems) { const seen = []; v.forEach((x) => { if (seen.some((y) => deepEqual(x, y))) push(p, 'error', `有重复的项：${fmt(x)}`); else seen.push(x); }); }
      if (sch.items !== undefined && typeof sch.items === 'object') v.forEach((x, i) => check(sch.items, x, p.concat(i)));
      if (sch.prefixItems) sch.prefixItems.forEach((s, i) => { if (i < v.length) check(s, v[i], p.concat(i)); });
    }
    if (typeOf(v) === 'object') {
      const keys = Object.keys(v);
      for (const k of sch.required || []) if (!(k in v)) push(p, 'error', `缺少必填字段 ${k}`);
      if (sch.minProperties !== undefined && keys.length < sch.minProperties) push(p, 'error', `至少要有 ${sch.minProperties} 个字段（现在 ${keys.length} 个）`);
      const props = sch.properties || {}, pats = Object.entries(sch.patternProperties || {}).map(([re, s]) => [new RegExp(re, 'u'), s]);
      for (const k of keys) {
        const q = p.concat(k);
        if (props[k] !== undefined) { check(props[k], v[k], q); continue; }
        const hit = pats.find(([re]) => re.test(k));
        if (hit) { check(hit[1], v[k], q); continue; }
        if (sch.additionalProperties === false) push(q, 'error', `不认识的字段 ${k}（这里只认 ${Object.keys(props).join('、')}）`);
        else if (sch.additionalProperties && typeof sch.additionalProperties === 'object') check(sch.additionalProperties, v[k], q);
      }
    }
    /* ---------- 组合：先试着走一遍、把这一路查出来的问题取走，再决定留不留 ---------- */
    const trial = (s) => { const before = out.length; check(s, v, p); return out.splice(before); };
    const best = (all) => all.reduce((a, b) => (b.length < a.length ? b : a));
    if (sch.allOf) sch.allOf.forEach((s) => check(s, v, p));
    if (sch.anyOf) {
      const all = sch.anyOf.map(trial), ok = all.filter((e) => !e.some(isErr));
      if (ok.length) out.push(...ok[0]);
      else out.push(...best(all), { path: show(p), level: 'error', message: `以上问题让它不符合任何一种允许的写法（现在是${fmt(v)}）` });
    }
    if (sch.oneOf) {
      const all = sch.oneOf.map(trial), ok = all.filter((e) => !e.some(isErr));
      if (ok.length === 1) out.push(...ok[0]);
      else if (!ok.length) out.push(...best(all), { path: show(p), level: 'error', message: `以上问题让它不符合任何一种允许的写法（现在是${fmt(v)}）` });
      else push(p, 'error', `符合了 ${ok.length} 种写法，只能符合一种`);
    }
    if (sch.not) { const e = trial(sch.not); if (!e.some(isErr)) push(p, 'error', '这里不允许这样写'); }
    if (sch.if !== undefined) {
      const e = trial(sch.if);
      if (!e.some(isErr)) { out.push(...e); if (sch.then) check(sch.then, v, p); }
      else if (sch.else) check(sch.else, v, p);
    }
  };
  check(schema, value, []);
  return out;
}
