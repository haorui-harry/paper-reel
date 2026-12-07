#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 为你推荐的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 *   1. 说了「不感兴趣」并且给了原因以后，推荐里真的跟着变：
 *      这一篇不再推、这个方向先不追、太难 / 太浅的同话题往后放
 *   2. 恢复以后回到原样
 *   3. 旧版本存下来的记录（没有原因、没有星球）照样能读
 *   4. 推荐理由、连刷某颗星球时的顺序
 *
 *       node tools/test/reco_test.mjs
 * ============================================================ */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };

const E = (id, album, tags, score = 8.5) => ({ id, album, ep: Number(id.slice(1)), tags, score, likes: 1000, title_zh: id, year: 2023 });
const list = [E('a1', 'a', ['attention', 'transformer'], 9.2), E('a2', 'a', ['attention', 'nlp']), E('a3', 'a', ['transformer']), E('b1', 'b', ['gan', 'diffusion'], 9.4), E('b2', 'b', ['diffusion']), E('b3', 'b', ['gan', 'vision']), E('c1', 'c', ['rl']), E('c2', 'c', ['rl', 'robot'])];
const ALBUMS = { a: { id: 'a', title: '星球甲' }, b: { id: 'b', title: '星球乙' }, c: { id: 'c', title: '星球丙' } };
const Data = { list, byId: (id) => list.find((e) => e.id === id) || null, episodesOf: (a) => list.filter((e) => e.album === a) };
let mem = {};
const store = { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); return true; } };
const App = { likes: {}, saved: [], follows: {}, isFollowed: (a) => !!App.follows[a] };
const { Reco } = new Function('store', 'Data', 'ALBUMS', 'App', readFileSync(join(ROOT, 'js/reco.js'), 'utf8') + '\nreturn { Reco };')(store, Data, ALBUMS, App);
const by = Object.fromEntries(list.map((e) => [e.id, e]));
const fin = (ids, p) => ids.map((id) => Reco.score(by[id], p));

/* ---------- 1. 不感兴趣 + 原因 ---------- */
Reco.load();
let p = Reco.profile();
const base = Object.fromEntries(list.map((e) => [e.id, Reco.score(e, p)]));
one('一开始每一集都在推荐里', Object.values(base).every(Number.isFinite), base);
one('推荐理由：没去过的星球', Reco.why(by.c1) === '还没来过的星球', Reco.why(by.c1));

Reco.nopeWhy(by.a1, 'one');
p = Reco.profile();
one('「这一篇不想看」：只有这一篇不再推', Reco.score(by.a1, p) === -Infinity && list.filter((e) => e.id !== 'a1').every((e) => Number.isFinite(Reco.score(e, p))));
one('原因记下来了', Reco.data.why.a1 === 'one' && Reco.WHY.one[0] === '这一篇不想看');
one('推荐里确实没有它了', !Reco.build({}).includes(by.a1));
one('恢复以后回来', (() => { Reco.undo('a1'); p = Reco.profile(); return Number.isFinite(Reco.score(by.a1, p)) && Reco.data.why.a1 === undefined; })());

Reco.nopeWhy(by.a1, 'album');
p = Reco.profile();
one('「这个方向先不追」：这颗星球的集都不推了，别的星球照旧', fin(['a1', 'a2', 'a3'], p).every((v) => v === -Infinity) && fin(['b1', 'c1'], p).every(Number.isFinite), fin(['a1', 'a2', 'a3', 'b1', 'c1'], p));
one('星球记下来了', Reco.data.album.a > 0);
Reco.nopeWhy(by.a3, 'one');
Reco.undo('a1');
one('星球里还有别的集被屏蔽着，不会把整颗星球提前放出来（本来也没被别的集挡住）', Reco.data.album.a === undefined && Reco.score(by.a3, Reco.profile()) === -Infinity);
Reco.undo('a3');

const p0 = Reco.profile(), s0 = (id) => Reco.score(by[id], p0);
Reco.nopeWhy(by.a2, 'hard');
p = Reco.profile();
one('「太难了」：同话题的集往后挪了很多，不同话题的不动', Math.abs((s0('a1') - Reco.score(by.a1, p)) - 1.6) < 1e-9 && s0('a3') === Reco.score(by.a3, p) && s0('b1') === Reco.score(by.b1, p), [s0('a1') - Reco.score(by.a1, p), s0('a3') - Reco.score(by.a3, p)]);
one('哪几个话题被记成「太难」', p.hard.attention === 1 && p.hard.nlp === 1 && !p.hard.gan, p.hard);
Reco.undo('a2');
one('恢复以后分数回到原样', (() => { const q = Reco.profile(); return Object.keys(base).every((id) => Math.abs(base[id] - Reco.score(by[id], q)) < 1e-9); })());

Reco.nopeWhy(by.b1, 'easy');
p = Reco.profile();
one('「太浅了」：同话题的集稍微往后挪一点', Math.abs((s0('b3') - Reco.score(by.b3, p)) - 0.7) < 1e-9 && Math.abs((s0('b2') - Reco.score(by.b2, p)) - 0.7) < 1e-9 && s0('c1') === Reco.score(by.c1, p));
Reco.undo('b1');

/* ---------- 2. 旧记录、坏记录 ---------- */
mem = { reco: JSON.stringify({ stats: { a1: { max: 0.5, done: 0, skip: 0, at: 1 } }, nope: { b2: 5 } }) };
Reco.load();
one('旧版本存下来的记录（没有原因那一栏）照样能读', Reco.data.why && Reco.data.album && Reco.score(by.b2, Reco.profile()) === -Infinity);
one('看了一半的集：推荐理由说「上次看了一半」，而且排在没看过的前面', Reco.why(by.a1) === '上次看了一半' && Reco.score(by.a1, Reco.profile()) > Reco.score(by.a3, Reco.profile()));
App.follows.c = true;
one('追更的星球：推荐理由跟着变', Reco.why(by.c1) === '你追更的星球');
App.follows = {};
mem = {};
Reco.load();

/* ---------- 3. 时间线 ---------- */
const t1 = Reco.build({ focus: 'a', seed: by.a2 });
one('连刷某颗星球：从点开的那一集起按集数往下，刷完接别的，开头几集垫在最后', t1.slice(0, 5).map((e) => e.id).join() === 'a2,a3,b1,b2,b3' || (t1[0].id === 'a2' && t1[1].id === 'a3' && t1[t1.length - 1].id === 'a1' && t1.length === list.length), t1.map((e) => e.id).join());
Reco.nopeWhy(by.b2, 'one');
const t2 = Reco.build({});
one('为你推荐里没有屏蔽掉的那一集，别的都在', !t2.includes(by.b2) && t2.length === list.length - 1 && new Set(t2.map((e) => e.id)).size === list.length - 1);
one('同一颗星球开头不连着出现（甲星球的集不会挤在一起）', (() => { const idx = t2.map((e, i) => (e.album === 'a' ? i : -1)).filter((x) => x >= 0); return !(idx.length >= 2 && idx[1] === idx[0] + 1); })(), t2.map((e) => e.id).join());
Reco.reset();
one('清空以后回到最开始', Object.keys(Reco.data.nope).length === 0 && Object.keys(Reco.data.why).length === 0 && Object.keys(Reco.data.album).length === 0 && Reco.build({}).length === list.length);

console.log(`\n为你推荐自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
