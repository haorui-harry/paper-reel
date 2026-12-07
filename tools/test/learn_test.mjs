#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 片尾考一题 + 今日复习的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 *   1. 出题：每一集都能出题，四个选项各不相同，正确答案不会总在同一个位置
 *   2. 数字题认得出哪些数字是「成绩」、哪些是型号
 *   3. 复习阶梯：答对往上升，答错退回起点，到期的算得对
 *   4. 一轮复习的流程；坏掉的存储不会拖垮队列
 *
 *       node tools/test/learn_test.mjs
 * ============================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 320)}`); if (!ok) bad++; };
const todayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

let mem = {};
const store = { get: (k, d) => { if (!(k in mem)) return d; try { return JSON.parse(mem[k]); } catch (e) { return d; } }, set: (k, v) => { mem[k] = JSON.stringify(v); return true; } };
const src = readFileSync(join(ROOT, 'js/glossary.js'), 'utf8') + '\n' + readFileSync(join(ROOT, 'js/learn.js'), 'utf8');
const { TERMS, Glossary, Learn } = new Function('store', 'todayKey', src + '\nreturn { TERMS, Glossary, Learn };')(store, todayKey);

const ctx = { console }; vm.createContext(ctx);
vm.runInContext(readFileSync(join(ROOT, 'js/data.js'), 'utf8'), ctx);
for (const f of readdirSync(join(ROOT, 'js/episodes'))) vm.runInContext(readFileSync(join(ROOT, 'js/episodes', f), 'utf8'), ctx);
vm.runInContext('globalThis.__o = EPISODES;', ctx);
const eps = ctx.__o.concat(JSON.parse(readFileSync(join(ROOT, 'data/packs/2026-12-04.json'), 'utf8')).episodes);

/* ---------- 1. 出题 ---------- */
const t0 = Date.now();
const built = eps.map((ep) => Learn.build(ep, eps));
const ms = Date.now() - t0;
const qs = built.flat();
const kinds = qs.reduce((m, q) => (m[q.k] = (m[q.k] || 0) + 1, m), {});
console.log(`  ${eps.length} 集共出 ${qs.length} 道题（术语 ${kinds.term || 0}、数字 ${kinds.num || 0}、结论 ${kinds.take || 0}），全部出完 ${ms} 毫秒`);
one('每一集都至少能出一道题', built.every((b) => b.length >= 1), eps.filter((_, i) => built[i].length < 1).map((ep) => ep.id));
one('绝大多数集能出两道以上', built.filter((b) => b.length >= 2).length >= eps.length * 0.85, [built.filter((b) => b.length >= 2).length, eps.length]);
one('每道题四个选项、互不相同、正确答案在其中', qs.every((q) => q.opts.length === 4 && new Set(q.opts).size === 4 && q.a >= 0 && q.a < 4 && q.q && q.why), qs.filter((q) => !(q.opts.length === 4 && new Set(q.opts).size === 4 && q.a >= 0 && q.a < 4 && q.q && q.why)).map((q) => [q.k, q.q.slice(0, 30)]));
const pos = [0, 0, 0, 0];
qs.forEach((q) => pos[q.a]++);
one('正确答案四个位置都有（各占 15% 以上），不会总在第一个', pos.every((n) => n >= qs.length * 0.15), pos.map((n) => (n / qs.length * 100).toFixed(0) + '%'));
one('题目都不长（40 字以内）', qs.every((q) => q.q.length <= 40), qs.filter((q) => q.q.length > 40).map((q) => [q.q.length, q.q.slice(0, 40)]));
one('选项都不长（60 字以内）', qs.every((q) => q.opts.every((o) => o.length <= 60)), qs.filter((q) => q.opts.some((o) => o.length > 60)).map((q) => [q.k, Math.max(...q.opts.map((o) => o.length))]));
one('同一集两次出的题一模一样（选项顺序也相同）', JSON.stringify(Learn.build(eps[0], eps)) === JSON.stringify(built[0]) && JSON.stringify(Learn.build(eps[40], eps)) === JSON.stringify(built[40]));
one('pick 轮着来：第 0、1、2、3 次问的是第 0、1、2、0 道', [0, 1, 2, 3].map((n) => { const q = Learn.pick(eps[0], eps, n); return built[0].findIndex((b) => JSON.stringify(b) === JSON.stringify(q)); }).join() === [0, 1, 2, 3].map((n) => n % built[0].length).join(), [0, 1, 2, 3].map((n) => built[0].findIndex((b) => JSON.stringify(b) === JSON.stringify(Learn.pick(eps[0], eps, n)))).join());
one('字段不全的集（比如还没做完的作品）出不了题，但不报错', Learn.build({ id: 'x', scenes: [{ t: 'hook', n: '你好', v: {} }] }, eps).length === 0 && Learn.build(null, eps).length === 0);
one('出题时哪一步出岔子都不会抛出来', (() => { const e = Object.assign({}, eps[1]); Object.defineProperty(e, 'result', { get() { throw new Error('boom'); } }); try { return Learn.build(e, eps) instanceof Array; } catch (err) { return false; } })());
one('讲到它的那一镜找得到：有 scene 的都落在这一集的镜数以内', qs.every((q) => q.scene >= -1 && q.scene < eps.find((e) => built[eps.indexOf(e)].includes(q)).scenes.length));

/* ---------- 2. 题目的内容对得上原文 ---------- */
const termQs = qs.filter((q) => q.k === 'term');
one('术语题：正确答案就是一句话里被挖掉的那个词（在原文里找得到）', termQs.every((q) => eps.some((ep) => (ep.evidence || '').includes(q.opts[q.a]) && built[eps.indexOf(ep)].includes(q))), termQs.filter((q) => !eps.some((ep) => (ep.evidence || '').includes(q.opts[q.a]))).map((q) => q.q).slice(0, 5));
one('术语题：干扰项不会出现在题干里', termQs.every((q) => q.opts.every((o, i) => i === q.a || !q.q.includes(o))), termQs.filter((q) => q.opts.some((o, i) => i !== q.a && q.q.includes(o))).map((q) => q.q).slice(0, 5));
const numQs = qs.filter((q) => q.k === 'num');
one('数字题：正确答案在「效果怎样」或「意味着什么」里', numQs.every((q) => eps.some((ep) => ((ep.result || '') + (ep.conclusion || '')).includes(q.opts[q.a]))), numQs.filter((q) => !eps.some((ep) => ((ep.result || '') + (ep.conclusion || '')).includes(q.opts[q.a]))).map((q) => q.q).slice(0, 5));
one('数字题：干扰项和正确答案长得像（单位一样）', numQs.every((q) => q.opts.every((o) => o.replace(/[\d. ]/g, '') === q.opts[q.a].replace(/[\d. ]/g, ''))), numQs.filter((q) => !q.opts.every((o) => o.replace(/[\d. ]/g, '') === q.opts[q.a].replace(/[\d. ]/g, ''))).map((q) => q.opts).slice(0, 3));
const takeQs = qs.filter((q) => q.k === 'take');
one('结论题：正确答案就是这一集的「意味着什么」（太长只留开头一段）', takeQs.every((q) => eps.some((ep) => { const c = (ep.conclusion || '').trim(); return c === q.opts[q.a] || (c.length > 48 && q.opts[q.a].endsWith('…') && c.startsWith(q.opts[q.a].slice(0, -1))); })), takeQs.filter((q) => !eps.some((ep) => (ep.conclusion || '').trim().startsWith(q.opts[q.a].slice(0, -1)))).map((q) => q.opts[q.a]).slice(0, 5));
one('结论题：干扰项是别的论文的结论', takeQs.every((q) => q.opts.every((o, i) => i === q.a || eps.some((ep) => (ep.conclusion || '').trim().startsWith(o.replace(/…$/, ''))))));

const nums = Learn.numsIn('数学基准 MATH 上 28.4%，对手 13.8%；代码基准 HumanEval 上 40.2%。');
one('数字：认得出「多少」和它前面的半句', nums.map((n) => n.s).join() === '28.4%,13.8%,40.2%' && nums[0].prefix === '数学基准 MATH 上', nums);
one('型号里的数字不算成绩：GPT-4、Llama 2 70B、v2', ['超过 Llama 2 70B 和 GPT-4', '版本 v2 快了 3 倍', '参数 1/3'].map((s) => Learn.numsIn(s).map((n) => n.s).join()).join('|') === '|3 倍|', ['超过 Llama 2 70B 和 GPT-4', '版本 v2 快了 3 倍', '参数 1/3'].map((s) => Learn.numsIn(s)));
one('全角的％也算百分比，记成半角', Learn.numsIn('准确率提高了 12％')[0].s === '12%');

/* ---------- 3. 复习阶梯 ---------- */
Learn.load();
const H = 3600e3, D = 86400e3, now = Date.UTC(2026, 11, 6, 9);
const c1 = Learn.record('a', true, now);
one('第一次答对：排在当天晚些时候（6 小时后）', c1.b === 0 && c1.due === now + 6 * H && c1.n === 1 && c1.w === 0, c1);
const c2 = Learn.record('a', true, now + 6 * H);
one('再答对：升到 1 天后（带一点随机，在 ±8% 以内）', c2.b === 1 && Math.abs(c2.due - (now + 6 * H + D)) <= D * 0.08, c2);
const snap = (c) => ({ b: c.b, due: c.due, n: c.n, w: c.w });
const c3 = snap(Learn.record('a', true, now + 2 * D)), c4 = snap(Learn.record('a', true, now + 6 * D)), c5 = snap(Learn.record('a', true, now + 17 * D)), c6 = snap(Learn.record('a', true, now + 42 * D));
one('一路升：4 天、11 天、25 天，到顶就停在 25 天', [c3.b, c4.b, c5.b, c6.b].join() === '2,3,4,4' && Math.abs(c5.due - (now + 17 * D + 25 * D)) <= 2 * D && Math.abs(c6.due - (now + 42 * D + 25 * D)) <= 2 * D, [c3, c4, c5, c6].map((c) => [c.b, Math.round((c.due - now) / D)]));
const c7 = snap(Learn.record('a', false, now + 43 * D));
one('答错一次：退回起点，十分钟后回来再问', c7.b === 0 && c7.due === now + 43 * D + 10 * 60e3 && c7.w === 1 && c7.n === 7, c7);
Learn.record('b', true, now + 43 * D + 5 * 60e3);
one('到期的算得到、没到期的算不到；最早的在前', Learn.dueIds(now + 43 * D + 4 * 60e3).join() === '' && Learn.dueIds(now + 43 * D + 11 * 60e3).join() === 'a' && Learn.dueIds(now + 44 * D).join() === 'a,b', Learn.dueIds(now + 44 * D));
one('按天记账：哪天答了几题、对了几题', Learn.day('2026-12-06').n === 2 && Learn.day('2026-12-06').ok === 2 && Learn.day('2026-12-08').n === 1 && Learn.day(todayKey(new Date(now + 43 * D))).n === 2 && Learn.day(todayKey(new Date(now + 43 * D))).ok === 1 && Learn.day('1999-01-01').n === 0, Learn.data.days);
one('答过的题都存下来了', JSON.parse(mem.learn).cards.a.n === 7 && JSON.parse(mem.learn).cards.b.b === 0);

/* ---------- 4. 一轮复习 ---------- */
Learn.start(['a', 'b', 'c']);
one('一轮复习从第一题开始', Learn.current() === 'a' && Learn.session.ids.length === 3);
one('答对了记一笔，同一题不能连答两次', Learn.answer(true, now).ok === 1 && Learn.answer(false, now) === null && Learn.session.last === true);
Learn.next();
one('答错了进「再练一遍」的名单', Learn.answer(false, now).no === 1 && Learn.session.wrong.join() === 'b');
Learn.next();
Learn.answer(true, now); Learn.next();
one('三题答完：current 为空', Learn.current() === null && Learn.session.at === 3 && Learn.session.ok === 2 && Learn.session.no === 1);
one('「再来一遍」只练错的', Learn.again() === true && Learn.session.ids.join() === 'b' && Learn.session.again === true);
Learn.answer(true, now); Learn.next();
one('错的都对了，再来一遍就没了', Learn.again() === false);
Learn.start([]);
one('空的队列不报错', Learn.current() === null && Learn.answer(true, now) === null);

/* ---------- 5. 坏掉的存储 ---------- */
mem = { learn: JSON.stringify({ v: 1, cards: { x: { b: 0, due: 123 }, y: null, z: { b: 0 }, w: 'junk', v: { b: 0, due: 5, n: 1 } }, days: null }) };
Learn.load();
one('队列里坏掉的条目直接丢掉，好的留着', Object.keys(Learn.data.cards).sort().join() === 'v,x' && Learn.data.days && typeof Learn.data.days === 'object', Object.keys(Learn.data.cards));
mem = { learn: '{broken' };
Learn.load();
one('存储整个坏了：从空的开始，不报错', Object.keys(Learn.data.cards).length === 0);
mem = { learn: JSON.stringify([1, 2, 3]) };
Learn.load();
one('存的不是对象：也当空的', Object.keys(Learn.data.cards).length === 0);
mem = {};
Learn.load();
one('关掉「片尾考一题」：on() 读设置', (() => { const g = new Function('store', 'Player', src + '\nreturn Learn;')(store, { settings: { quiz: false } }); return g.on() === false && Learn.on() === true; })());

console.log(`\n片尾考一题自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
