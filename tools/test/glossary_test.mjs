#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 术语表的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 *   1. 词条本身没毛病：编号不重复、该有的都有、「相关术语」指得到、分组都对
 *   2. 查词：一段话里能把术语找出来，长的写法优先，英文不夹在别的单词里
 *   3. 变成网页：该转义的转义，术语包成按钮，不嵌套
 *   4. 「讲到它的集」和搜索框的联想
 *   5. 官方的集里，术语能覆盖到什么程度
 *
 *       node tools/test/glossary_test.mjs
 * ============================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };

const G = new Function(readFileSync(join(ROOT, 'js/glossary.js'), 'utf8') + '\nreturn { TERMS, TERM_GROUPS, Glossary };')();
const { TERMS, TERM_GROUPS, Glossary } = G;
const ids = (list) => list.map((t) => t.id).join();

/* ---------- 1. 词条本身 ---------- */
const dup = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
one('术语编号不重复', dup(TERMS.map((t) => t.id)).length === 0, dup(TERMS.map((t) => t.id)));
one('每一条都有：分组、中文、英文、写法、一句话、展开讲讲', TERMS.every((t) => t.g && t.t && t.en && t.a && t.a.length && t.s && t.d), TERMS.filter((t) => !(t.g && t.t && t.en && t.a && t.a.length && t.s && t.d)).map((t) => t.id));
const groups = new Set(TERM_GROUPS.map((g) => g[0]));
one('每一条的分组都在九个分组里', TERMS.every((t) => groups.has(t.g)), TERMS.filter((t) => !groups.has(t.g)).map((t) => t.id));
one('九个分组都不是空的', TERM_GROUPS.every((g) => TERMS.some((t) => t.g === g[0])), TERM_GROUPS.filter((g) => !TERMS.some((t) => t.g === g[0])));
const known = new Set(TERMS.map((t) => t.id));
one('「相关术语」指的都是有的术语，而且不指自己', TERMS.every((t) => t.see.every((s) => known.has(s) && s !== t.id)), TERMS.flatMap((t) => t.see.filter((s) => !known.has(s) || s === t.id)));
const aliases = TERMS.flatMap((t) => t.a.map((a) => [a.toLowerCase(), t.id]));
const clash = Object.entries(aliases.reduce((m, [a, id]) => { (m[a] = m[a] || new Set()).add(id); return m; }, {})).filter(([, s]) => s.size > 1);
one('同一个写法不会指到两个术语', clash.length === 0, clash);
one('一条里的写法不重复', TERMS.every((t) => dup(t.a.map((a) => a.toLowerCase())).length === 0), TERMS.filter((t) => dup(t.a.map((a) => a.toLowerCase())).length));
one('一句话够短（40 字以内），展开讲讲够长（30 字以上）', TERMS.every((t) => t.s.length <= 40 && t.d.length >= 30), TERMS.filter((t) => !(t.s.length <= 40 && t.d.length >= 30)).map((t) => [t.id, t.s.length, t.d.length]));
one('写法里没有首尾空格', TERMS.every((t) => t.a.every((a) => a === a.trim())), TERMS.flatMap((t) => t.a.filter((a) => a !== a.trim())));

/* ---------- 2. 查词 ---------- */
one('「注意力机制」是一整个术语，不会被拆成「注意力」再加两个字', ids(Glossary.in('这一篇讲的是注意力机制')) === 'attention');
one('一句话里有几个术语就找出几个，按出现先后', ids(Glossary.in('用强化学习训练出来的大语言模型，参数量很大')) === 'rl,llm,params', Glossary.in('用强化学习训练出来的大语言模型，参数量很大'));
one('英文不分大小写：transformer / Transformer 都认', ids(Glossary.in('TRANSFORMER 和 transformer')) === 'transformer');
one('英文不能夹在别的单词里：storage 里的 rag 不算', Glossary.in('storage and coverage').length === 0, Glossary.in('storage and coverage'));
one('英文复数也算：LLMs', ids(Glossary.in('LLMs are everywhere')) === 'llm', Glossary.in('LLMs are everywhere'));
one('ChatGPT 算 GPT，GPT-4 也算', ids(Glossary.in('ChatGPT 和 GPT-4')) === 'gpt');
one('长写法优先：人类反馈强化学习 → RLHF，不是普通的强化学习', ids(Glossary.in('靠人类反馈强化学习')) === 'rlhf');
one('同样两个字，搭配不同意思不同：推理加速是「运行模型」，推理模型是「动脑子」', ids(Glossary.in('推理加速')) === 'speed' && ids(Glossary.in('推理模型')) === 'reasoning');
one('上下文学习是少样本，不是上下文窗口', ids(Glossary.in('上下文学习')) === 'few-shot');
one('多模态大模型 → 视觉语言模型；大模型 → 大语言模型', ids(Glossary.in('多模态大模型')) === 'vlm' && ids(Glossary.in('一个大模型')) === 'llm');
one('生成式智能体 → 模拟小镇；智能体 → 智能体', ids(Glossary.in('生成式智能体')) === 'town' && ids(Glossary.in('一个智能体')) === 'agent');
one('同一个术语出现两次只算一次', ids(Glossary.in('注意力，还是注意力，注意力机制')) === 'attention');
one('没有术语的话返回空', Glossary.in('今天天气不错，适合出去走走。').length === 0);
one('英文写法带空格也能对上：knowledge distillation', ids(Glossary.in('knowledge   distillation')) === 'distillation', Glossary.in('knowledge   distillation'));
one('正则里的特殊符号不会出事', (() => { try { Glossary.in('a.b (c) [d] *e* +f+ ?g? ^h^ $i$ |j| \\k'); return true; } catch (e) { return false; } })());

/* ---------- 3. 变成网页 ---------- */
const html = Glossary.link('先讲 <注意力> & "Transformer"');
one('网页里尖括号、引号都转义了（术语前后的 < > 也一样）', html.startsWith('先讲 &lt;<button') && html.includes('&gt; &amp; &quot;<button') && html.endsWith('&quot;') && !html.includes('<注意力>'), html);
one('网页里的术语是按钮，带着术语编号', /<button type="button" class="term" data-term="attention">/.test(html) && /data-term="transformer"/.test(html), html);
one('按钮里没有再套按钮（不嵌套）', !/<button[^>]*>[^<]*<button/.test(html), html);
one('没有术语时就是转义后的原文', Glossary.link('今天天气不错 <好>') === '今天天气不错 &lt;好&gt;');
const all = Glossary.link(TERMS.map((t) => t.t).join('、'));
one('所有术语的中文叫法连成一段，也都能各自找出来', (all.match(/class="term"/g) || []).length === TERMS.length, [TERMS.filter((t) => !Glossary.in(all).some((x) => x.id === t.id)).map((t) => t.t), TERMS.length]);

/* ---------- 4. 讲到它的集、搜索联想 ---------- */
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(readFileSync(join(ROOT, 'js/data.js'), 'utf8'), ctx);
for (const f of readdirSync(join(ROOT, 'js/episodes'))) vm.runInContext(readFileSync(join(ROOT, 'js/episodes', f), 'utf8'), ctx);
vm.runInContext('globalThis.__o = EPISODES;', ctx);
const eps = ctx.__o;
const att = Glossary.eps('attention', eps);
const hasAtt = (ep) => (ep.tags || []).some((x) => ['attention', '注意力', '自注意力'].includes(String(x).toLowerCase())), ti = att.findIndex((e) => e.id === 'transformer');
one('「注意力」讲到的集：标签里就有这个词的排在前面（transformer 那集的标签里有 attention）', ti >= 0 && att.slice(0, ti + 1).every(hasAtt), att.map((e) => e.id + (hasAtt(e) ? '*' : '')).slice(0, 12));
one('「推理」按前后文分家：一步步推理是动脑子，推理更便宜是运行模型', ids(Glossary.in('让它一步步推理再回答')) === 'reasoning' && ids(Glossary.in('模型小了四倍，推理更便宜')) === 'speed', [Glossary.in('让它一步步推理再回答'), Glossary.in('模型小了四倍，推理更便宜')]);
one('RL 两个字母单独出现才算（夹在单词里不算）', ids(Glossary.in('用 RL 来练')) === 'rl' && Glossary.in('WORLD').length === 0);
one('每集只出现一次', new Set(att.map((e) => e.id)).size === att.length);
one('找不到的术语返回空数组', (() => { const save = Glossary.byId.get('nothing'); Glossary.byId.set('nothing', { id: 'nothing', a: ['zzzzqqq'], t: 'x', en: 'x' }); Glossary.build(); const r = Glossary.eps('nothing', eps); Glossary.byId.delete('nothing'); Glossary.build(); Glossary._eps.clear(); return Array.isArray(r) && r.length === 0; })());
one('搜索框敲 rlhf，第一个就是它', Glossary.look('rlhf')[0].id === 'rlhf', Glossary.look('rlhf').map((t) => t.id));
one('搜索框敲「注意」，第一个是注意力机制', Glossary.look('注意')[0].id === 'attention', Glossary.look('注意').map((t) => t.id));
one('搜一个不是术语的词：空', Glossary.look('zzzzqqq').length === 0);
one('空字符串、空格：空', Glossary.look('').length === 0 && Glossary.look('   ').length === 0);
one('联想最多给三个', Glossary.look('学习').length <= 3, Glossary.look('学习').map((t) => t.id));
one('分组名查得到、查不到的分组给空串', Glossary.group('basic') === '基础概念' && Glossary.group('nope') === '');

/* ---------- 5. 官方的集覆盖到什么程度 ---------- */
Glossary.build(); Glossary._eps.clear();
const t0 = Date.now();
const per = eps.map((ep) => Glossary.in([ep.title_zh, ep.title_en].concat(ep.tags || []).concat(ep.scenes.map((s) => s.n)).join(' ')));
const ms = Date.now() - t0;
const withTerm = per.filter((l) => l.length).length, avg = per.reduce((s, l) => s + l.length, 0) / eps.length;
console.log(`  官方 ${eps.length} 集：${withTerm} 集的标题 / 标签 / 解说里能点到术语，平均每集 ${avg.toFixed(1)} 个；全部扫一遍 ${ms} 毫秒`);
one('绝大多数集都至少能点到一个术语', withTerm >= eps.length * 0.9, [withTerm, eps.length]);
one('没有哪一集冒出离谱多的术语（标题和 500 字解说里不超过 25 个）', per.every((l) => l.length <= 25), per.map((l, i) => [eps[i].id, l.length]).filter((x) => x[1] > 25));
one('全部扫一遍要不了多久（半秒以内）', ms < 500, ms);
const tagSet = new Set(eps.flatMap((ep) => ep.tags || []));
const un = [...tagSet].filter((tg) => !Glossary.in(tg).length);
console.log(`  还没有对应词条的标签（${un.length}/${tagSet.size}）：${un.slice(0, 40).join(' ')}${un.length > 40 ? ' …' : ''}`);
const used = new Set(per.flat().map((t) => t.id));
console.log(`  ${TERMS.length} 个词条里，官方剧集用到 ${used.size} 个；暂时没被任何一集用到的：${TERMS.filter((t) => !used.has(t.id)).map((t) => t.t).slice(0, 30).join('、')}${TERMS.length - used.size > 30 ? ' …' : ''}`);

console.log(`\n术语表自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
