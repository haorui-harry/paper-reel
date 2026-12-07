#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 带走卡与引用的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 *   1. 折行：每行不超宽、英文单词不硬拆、放不下加省略号
 *   2. 每一集的卡片排版都在格子里
 *   3. BibTeX：字段齐、括号配对、特殊字符转义、编号不带版本号
 *   4. Markdown：标题、四格、链接都在
 *
 *       node tools/test/card_test.mjs
 * ============================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 320)}`); if (!ok) bad++; };

const ctx = { console }; vm.createContext(ctx);
vm.runInContext(readFileSync(join(ROOT, 'js/data.js'), 'utf8'), ctx);
for (const f of readdirSync(join(ROOT, 'js/episodes'))) vm.runInContext(readFileSync(join(ROOT, 'js/episodes', f), 'utf8'), ctx);
vm.runInContext('globalThis.__o = { EPISODES, ALBUMS, Data };', ctx);
const { EPISODES: eps0, ALBUMS, Data } = ctx.__o;
const eps = eps0.concat(JSON.parse(readFileSync(join(ROOT, 'data/packs/2026-12-04.json'), 'utf8')).episodes);
const paperUrl = (ep) => (ep.arxiv ? 'https://arxiv.org/abs/' + ep.arxiv : ep.url || 'https://arxiv.org/');
const fmtDur = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0');
const { Cite, TakeCard } = new Function('paperUrl', 'fmtDur', 'Data', 'ALBUMS', readFileSync(join(ROOT, 'js/card.js'), 'utf8') + '\nreturn { Cite, TakeCard };')(paperUrl, fmtDur, Data, ALBUMS);
const T = TakeCard;

/* ---------- 1. 折行 ---------- */
const w = (s) => T.width(s);
const HUNG = /[，。、；：！？）)%]$/, fits = (x, m) => w(x) <= m + 1e-6 || (w(x) <= m + 1 && HUNG.test(x)); // 行尾挂了一个标点的，允许多出一格
one('每行都不超宽（行尾挂了一个标点的允许多出一格）', T.wrap('注意力机制让模型处理一个词的时候先看一遍整句话，判断该多关注谁', 12).every((l) => w(l) <= 12 + 1e-6), T.wrap('注意力机制让模型处理一个词的时候先看一遍整句话，判断该多关注谁', 12));
one('英文按词折行，不把单词拆开', T.wrap('Attention Is All You Need and everything after that', 11).every((l) => /^[A-Za-z ]*$/.test(l)) && T.wrap('Attention Is All You Need and everything after that', 11).join(' ') === 'Attention Is All You Need and everything after that', T.wrap('Attention Is All You Need and everything after that', 11));
one('行首不留空格', T.wrap('第一行  第二行    第三行', 5).every((l) => !/^\s/.test(l)), T.wrap('第一行  第二行    第三行', 5));
one('换行符照用', T.wrap('上一行\n下一行', 20).join('|') === '上一行|下一行');
one('只留前几行，最后一行带省略号', T.wrap('一二三四五六七八九十一二三四五六七八九十', 4, 2).join('|') === '一二三四|五六七…', T.wrap('一二三四五六七八九十一二三四五六七八九十', 4, 2));
one('行数没超就不加省略号', T.wrap('一二三四五六七八', 4, 3).join('|') === '一二三四|五六七八');
one('一个比一行还长的英文词：硬切开', T.wrap('supercalifragilisticexpialidocious', 6).join('') === 'supercalifragilisticexpialidocious' && T.wrap('supercalifragilisticexpialidocious', 6).every((l) => w(l) <= 6 + 1e-6));
one('空文字给一行空的', T.wrap('', 10).length === 1 && T.wrap('', 10)[0] === '');
one('全角标点算一格、英文算半格多一点', Math.abs(T.width('中') - 1) < 1e-9 && Math.abs(T.width('ab') - 1.12) < 1e-9);

/* ---------- 2. 排版 ---------- */
const lays = eps.map((ep) => [ep, T.layout(ep)]);
one('每一集的标题最多三行、每行放得下', lays.every(([, l]) => l.title.length >= 1 && l.title.length <= 3 && l.title.every((x) => fits(x, 12))), lays.filter(([, l]) => !(l.title.length <= 3 && l.title.every((x) => w(x) <= 12))).map(([e]) => e.id));
one('标题不留孤零零的一两个字（13 亿参数，赢过 1750 亿）', T.layout(eps.find((e) => e.id === 'instructgpt')).title.join('|') === '13 亿参数，赢过|1750 亿', T.layout(eps.find((e) => e.id === 'instructgpt')).title);
one('一句话同理：不让最后一行只剩「分。」', (() => { const l = T.layout(eps.find((e) => e.id === 'instructgpt')); return l.ev.length === 2 && T.width(l.ev[1]) > 4 && l.ev.join('') === eps.find((e) => e.id === 'instructgpt').evidence; })(), T.layout(eps.find((e) => e.id === 'instructgpt')).ev);
{
  const sq = (x) => x.replace(/\s+/g, ''), keys = ['motivation', 'method', 'result', 'conclusion'], bad = [];
  for (const [e, l] of lays) {
    const blocks = [[e.title_zh, l.title, 12], [e.evidence, l.ev, 20], ...l.quad.map((q, i) => [e[keys[i]], q.lines, Math.floor(394 / l.fs)])]; // [原文, 排好的几行, 每行最多几格]
    for (const [txt, ls, m] of blocks) {
      const got = ls.join(''), cut = got.endsWith('…'), body = sq(cut ? got.slice(0, -1) : got), want = sq(txt); // 空格可以有出入（折行的时候去掉行首行尾的空格），别的字不能多也不能少
      if (want.slice(0, body.length) !== body || (!cut && body !== want)) bad.push(e.id + ' 改了字');
      if (!ls.every((x) => fits(x, m))) bad.push(e.id + ' 超宽');
    }
  }
  one('排匀不改字、不丢行、不超宽', bad.length === 0, bad.slice(0, 5));
}
one('一句话最多三行、每行放得下', lays.every(([, l]) => l.ev.length <= 3 && l.ev.every((x) => fits(x, 20))));
one('四格每格最多八行、每行放得下、四格都在', lays.every(([, l]) => l.quad.length === 4 && l.quad.every((q) => q.lines.length >= 1 && q.lines.length <= 8 && q.lines.every((x) => fits(x, 11)))));
one('四格的字是放得下的最大一档：再大一号就放不下', (() => {
  const all = T.FS, keep = T.FS;
  try {
    return lays.every(([, l]) => {
      const k = all.indexOf(l.fs);
      if (k <= 0) return l.fit || k === 0;
      T.FS = all.slice(0, k); // 只让它挑比现在更大的字号
      const bigger = T.layout(eps[lays.findIndex(([, x]) => x === l)]).fit;
      return bigger === false;
    });
  } finally { T.FS = keep; }
})(), lays.filter(([, l]) => !l.fit).length);
one('每一格都装得下自己的话，两排格子正好铺到底部留白', lays.every(([, l]) => l.fit && l.quad.every((q, i) => l.head + q.lines.length * l.lh + T.FOOT <= l.rowH[Math.floor(i / 2)] + 1e-6) && Math.abs(l.top + l.rowH[0] + l.gap + l.rowH[1] - (T.H - 150)) < 1e-6), lays.filter(([, l]) => !(l.fit && Math.abs(l.top + l.rowH[0] + l.gap + l.rowH[1] - (T.H - 150)) < 1e-6)).map(([e]) => e.id).slice(0, 6));
one('四格的行数不白算：字大的时候行就多，字小的时候行就少', (() => {
  const ep = eps.find((e) => e.motivation.length > 60), a = T.layout(ep), keep = T.FS;
  try { T.FS = [34]; const b = T.layout(ep); return a.fs >= 34 && (a.fs === 34 || a.quad[0].lines.length >= b.quad[0].lines.length) && (a.fs === 34 || a.lh > b.lh); } finally { T.FS = keep; }
})());
one('标点不落在行首，左括号左引号不留在行尾', lays.every(([, l]) => [...l.title, ...l.ev, ...l.quad.flatMap((q) => q.lines)].every((x) => !/^[，。、；：！？）)」』”’]/.test(x) && !/[（(「『“‘]$/.test(x))), lays.flatMap(([e, l]) => [...l.title, ...l.ev, ...l.quad.flatMap((q) => q.lines)].filter((x) => /^[，。、；：！？）)」』”’]/.test(x)).map((x) => e.id + ' ' + x)).slice(0, 6));
one('逗号句号跟着前一个字走', (() => { const r = T.wrap('模型比 BERT 小 40%、快 40%', 11); return r.every((x) => !/^[，。、；：]/.test(x)); })(), T.wrap('模型比 BERT 小 40%、快 40%', 11));
one('连着的两个标点（」，）也跟着前一个字，不落在行首、不超宽', (() => { const r = T.wrap('他说「更大」不等于「更划算」，参数和数据要一起长，不能只加模型', 11); return r.every((x) => !/^[，。、；：！？」]/.test(x) && w(x) <= 11 + 1e-6) && r.join('') === '他说「更大」不等于「更划算」，参数和数据要一起长，不能只加模型'; })(), T.wrap('他说「更大」不等于「更划算」，参数和数据要一起长，不能只加模型', 11));
one('左引号跟着后面的字走，不会单独留在一行末尾', T.wrap('他说的是「投机执行」这件事，处理器里的', 7).every((x) => !/[「『“‘（]$/.test(x)), T.wrap('他说的是「投机执行」这件事，处理器里的', 7));
one('放不下的才加省略号：原文短的没有省略号', lays.filter(([e]) => e.motivation.length <= 50).every(([, l]) => !/…$/.test(l.quad[0].lines[l.quad[0].lines.length - 1])), lays.filter(([e]) => e.motivation.length <= 50).filter(([, l]) => /…$/.test(l.quad[0].lines[l.quad[0].lines.length - 1])).map(([e]) => e.id));
const runs = [];
for (let i = 0; i < 5; i++) { const t0 = Date.now(); eps.forEach((ep) => T.layout(ep)); runs.push(Date.now() - t0); } // 机器正忙的那一轮不算：看最快的一轮
one('全部排一遍很快（五十毫秒以内）', Math.min(...runs) < 50, runs);

/* ---------- 3. BibTeX ---------- */
const tr = eps.find((e) => e.id === 'transformer'), bib = Cite.bib(tr);
one('有 arXiv 编号的：按预印本写，字段齐', /^@article\{transformer,/.test(bib) && /title\s+= \{Attention Is All You Need\}/.test(bib) && /eprint\s+= \{1706\.03762\}/.test(bib) && /archivePrefix = \{arXiv\}/.test(bib) && /url\s+= \{https:\/\/arxiv\.org\/abs\/1706\.03762\}/.test(bib), bib);
one('作者用 and 连，「等」写成 and others', /author\s+= \{[^}]* and others\}/.test(bib) && !/等/.test(bib), bib.split('\n')[2]);
one('编号里的版本号去掉', Cite.bib({ id: 'x', title_zh: '甲', arxiv: '2304.03442v2' }).includes('eprint        = {2304.03442}'));
const own = Cite.bib({ id: 'wm2abc', title_zh: '我的作品', title_en: 'My Work', authors: '张三, 李四', year: 2026, url: 'https://example.com/paper', scenes: [{ n: '一'.repeat(440) }] });
one('自己做的作品：按零散资料写，带链接和讲解时长', /^@misc\{wm2abc,/.test(own) && /howpublished = \{https:\/\/example\.com\/paper\}/.test(own) && /author\s+= \{张三 and 李四\}/.test(own) && /101 秒讲解/.test(own), own);
const noUrl = Cite.bib({ id: 'nourl', title_zh: '甲', scenes: [{ n: '字' }] });
one('没有链接就不写链接那一行', !/howpublished/.test(noUrl) && /^@misc\{nourl,/.test(noUrl), noUrl);
const esc = Cite.bib({ id: 'a.b:c', title_en: 'A {B} \\ C & D', arxiv: '1234.56789' });
one('BibTeX 里的特殊字符转义、编号里的标点去掉', /title\s+= \{A \\{B\\} \\\\ C & D\}/.test(esc) && /^@article\{abc,/.test(esc), esc);
one('作者只有「等」：不写作者那一行', !/author/.test(Cite.bib({ id: 'x1', title_zh: '甲', authors: '等', arxiv: '1.1' })));
const bal = (s) => { let n = 0; for (const ch of s) { if (ch === '{') n++; else if (ch === '}') n--; if (n < 0) return false; } return n === 0; };
one('全部剧集的 BibTeX 括号都配对、键不重复', eps.every((e) => bal(Cite.bib(e))) && new Set(eps.map((e) => Cite.bib(e).split('\n')[0])).size === eps.length, eps.filter((e) => !bal(Cite.bib(e))).map((e) => e.id));

/* ---------- 4. Markdown ---------- */
const md = Cite.md(tr, 'https://example.com/#/ep/transformer');
one('Markdown：标题、一句话、四格、两个链接', md.startsWith('**注意力即一切**') && md.includes(tr.evidence) && ['- 要解决什么：', '- 怎么做的：', '- 效果怎样：', '- 意味着什么：'].every((x) => md.includes(x)) && md.includes('读原文：https://arxiv.org/abs/1706.03762') && md.includes('秒看懂：https://example.com/#/ep/transformer'), md.slice(0, 200));
one('不给链接就不写「看懂」', !/看懂/.test(Cite.md(tr)));
one('空的内容不报错', Cite.md({ id: 'x', title_zh: '甲', scenes: [{ n: '字' }] }).startsWith('**甲**'), Cite.md({ id: 'x', title_zh: '甲', scenes: [{ n: '字' }] }));

console.log(`\n带走卡与引用自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
