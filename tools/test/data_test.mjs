#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 本机数据的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 * 页面在这台设备上存的东西（点赞、稍后看、设置、作品清单……）可能存成乱码、
 * 类型不对、是老版本存的样子。这里验的是读和写的时候怎么兜住：
 *   1. 读：整份读不出来的 → 用默认的、留个底、记下来（页面会说一声）、把坏的拿掉
 *   2. 读：字段类型不对的 → 换回默认值；老版本缺的字段 → 补上；不认识的字段 → 不动
 *   3. 写：浏览器不给存（地方满了）→ 老实交回去「没存上」，说一声，只说一次
 *   4. 每日更新：数据不完整的集先不放，打不开的包跳过，没网不算坏包
 *   5. 为你推荐的记录：每一条都核对，不像话的丢掉
 *   6. 作品清单：每一条像不像一集
 *
 *       node tools/test/data_test.mjs
 * ============================================================ */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };

/** 假的浏览器存储：一张表。full(k, v)：这一次 set 要不要交回「地方满了」 */
function fakeStorage(full) {
  const m = new Map();
  return {
    m,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (full && full(k, String(v))) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
const toasts = [], toastEl = { textContent: '', _t: 0, classList: { add() {}, remove() {} } };
const document = { querySelector: () => toastEl, querySelectorAll: () => [], getElementById: () => toastEl, createElement: () => ({ style: {} }), head: { appendChild() {} }, body: {} };
/** 把 util.js 跑起来（toast 换成记在 toasts 里） */
const boot = (ls) => {
  const src = readFileSync(join(ROOT, 'js/util.js'), 'utf8');
  return new Function('localStorage', 'document', 'setTimeout', 'clearTimeout', src + '\nreturn { store, shapeOK, mend, mapOf };')(ls, document, (fn, ms) => { toasts.push([toastEl.textContent, ms]); return 1; }, () => {});
};

/* ---------- 1. 整份读不出来 ---------- */
{
  const ls = fakeStorage(), { store } = boot(ls);
  const d = { rate: 1 };
  one('没存过的：交回默认的那一份', store.get('nothing', d) === d);
  ls.setItem('cosmodog:likes', '{不是 json');
  one('存成乱码的：读回默认值', JSON.stringify(store.get('likes', {})) === '{}');
  one('存成乱码的：记下来了，名字说得出口', store.bad.length === 1 && store.bad[0].key === 'likes' && store.name('likes') === '点赞过');
  one('存成乱码的：坏的那份拿掉了（下次打开不再报）', ls.getItem('cosmodog:likes') === null);
  const kept = JSON.parse(ls.getItem('cosmodog:bad'));
  one('存成乱码的：原来那份留了底', kept.length === 1 && kept[0].key === 'likes' && kept[0].raw === '{不是 json');
  ls.setItem('cosmodog:likes', '{不是 json'); // 又坏了一次、内容一样
  store.get('likes', {}); store.get('likes', {});
  one('同一份反复读、反复坏：只记一次，底也只留一份', store.bad.length === 1 && JSON.parse(ls.getItem('cosmodog:bad')).length === 1);
  ls.setItem('cosmodog:saved', '"只是一段文字"');
  one('该是清单却成了文字的：读回默认值、留底', JSON.stringify(store.get('saved', [])) === '[]' && JSON.parse(ls.getItem('cosmodog:bad'))[0].key === 'saved');
  ls.setItem('cosmodog:follows', '[1,2]');
  ls.setItem('cosmodog:watched', '5');
  one('该是字典却成了清单、数字的：读回默认值', JSON.stringify(store.get('follows', {})) === '{}' && JSON.stringify(store.get('watched', {})) === '{}');
  ls.setItem('cosmodog:reco', 'null');
  one('存着 null：当成没有，用默认的，不算坏', store.get('reco', { stats: 1 }).stats === 1 && !store.bad.some((b) => b.key === 'reco'));
  ls.setItem('cosmodog:draft', '{"any":"shape"}');
  one('调用的人自己核对的（默认值是 null）：读出什么交回什么，不当作坏', store.get('draft', null).any === 'shape' && !store.bad.some((b) => b.key === 'draft'));
  ls.setItem('cosmodog:draft2', '{坏');
  one('调用的人自己核对的、可是整份读不出来：照样记下来', store.get('draft2', null) === null && store.bad.some((b) => b.key === 'draft2') && store.name('draft2') === '本机数据');
  ls.setItem('cosmodog:qhist', '["坏');
  ls.setItem('cosmodog:settings', '["坏');
  ls.setItem('cosmodog:streak', '["坏');
  ls.setItem('cosmodog:learn', '["坏');
  ls.setItem('cosmodog:profile', '["坏');
  ls.setItem('cosmodog:bad', '{留底自己坏了');
  ls.setItem('cosmodog:works', '["坏');
  ['qhist', 'settings', 'streak', 'learn', 'profile', 'works'].forEach((k) => store.get(k, []));
  one('留底最多 5 份：新的在前', JSON.parse(ls.getItem('cosmodog:bad')).length === 5 && JSON.parse(ls.getItem('cosmodog:bad'))[0].key === 'works');
  one('留底的那份自己坏了：重新留，不崩', JSON.parse(ls.getItem('cosmodog:bad')).map((b) => b.key).join() === 'works,profile,learn,streak,settings');
  one('坏数据再多，每一项都记得下来（一项一次）、名字都说得出口', store.bad.length >= 10 && store.bad.length === new Set(store.bad.map((b) => b.key)).size && store.bad.every((b) => typeof store.name(b.key) === 'string' && store.name(b.key).length > 0), store.bad.map((b) => b.key));
  ls.setItem('cosmodog:keys:llm', '{"apiKey":"sk-不该留底","x":');
  const dk = store.get('keys:llm', { apiKey: '' });
  one('坏的正好是 Key 的那一份：照样说一声、换成空的，可是不留底（备份里不能有 Key）', dk.apiKey === '' && store.bad.some((b) => b.key === 'keys:llm') && !JSON.parse(ls.getItem('cosmodog:bad')).some((b) => b.key === 'keys:llm') && ls.getItem('cosmodog:bad').indexOf('不该留底') < 0);
  const JARGON = /localStorage|JSON|IndexedDB|IDB|storage|object|array|undefined|null|store/i;
  one('每一项的名字都是给人看的，不带程序里的词', Object.keys(store.NAMES).every((k) => !JARGON.test(store.NAMES[k])), Object.values(store.NAMES).filter((x) => JARGON.test(x)));
  one('留底太长也存得下：每份最多留 20 万字', (() => { ls.setItem('cosmodog:big', '{' + 'x'.repeat(300000)); const { store: s2 } = boot(ls); s2.get('big', {}); const b = JSON.parse(ls.getItem('cosmodog:bad'))[0]; return b.key === 'big' && b.raw.length === 200000; })());
}

/* ---------- 2. 字段类型不对、老版本 ---------- */
{
  const ls = fakeStorage(), { store, shapeOK, mend, mapOf } = boot(ls);
  ls.setItem('cosmodog:settings', '{"rate":"很快","captions":"是的","mute":1,"bgm":0,"quiz":"x"}');
  const s = store.get('settings', { rate: 1, captions: true, bgm: true, autoplay: true, quiz: true, mute: false, voiceURI: null });
  one('字段类型不对的：换回默认值', s.rate === 1 && s.captions === true && s.bgm === true && s.quiz === true && s.mute === false, s);
  one('老版本没有的字段：补上默认值', s.autoplay === true && s.voiceURI === null, s);
  one('类型不对、但不是整份坏掉：不算坏数据、不说', store.bad.length === 0);
  ls.setItem('cosmodog:streak', '{"days":"五","last":5,"extra":"留着"}');
  const st = store.get('streak', { days: 0, last: '', mend: 0, clean: 0 });
  one('连续天数：类型不对的换回、缺的补上、不认识的不动', st.days === 0 && st.last === '' && st.mend === 0 && st.clean === 0 && st.extra === '留着', st);
  ls.setItem('cosmodog:voice', '{"on":"yes","speed":"快","apiKey":[]}');
  const v = store.get('voice', { on: false, speed: 1, apiKey: '' });
  one('数组的字段换回空文字、文字换回数字、文字换回开关', v.on === false && v.speed === 1 && v.apiKey === '', v);
  one('嵌套的：那一块坏了整块换回默认值', mend({ a: 5 }, { a: { x: 1 } }).a.x === 1);
  one('嵌套的：只修里面不对的字段', (() => { const o = mend({ a: { x: '坏', y: 2 } }, { a: { x: 1, y: 1 } }); return o.a.x === 1 && o.a.y === 2; })());
  one('嵌套的：补上、换回的那一份是另抄的，默认值不会被改掉', (() => { const d = { a: { x: 1 } }, o = mend({ a: null }, d); o.a.x = 9; const o2 = mend({}, d); o2.a.x = 8; return d.a.x === 1; })());
  one('存着 null 的字段：留着 null', mend({ a: null }, { a: 1 }).a === null && shapeOK(null, 1));
  ls.setItem('cosmodog:saved', '[1,"a"]');
  one('清单默认值：存着清单就行，里面的由用的人核对', JSON.stringify(store.get('saved', [])) === '[1,"a"]');
  const mp = mapOf(JSON.parse('{"a":true,"b":false,"__proto__":{"polluted":1},"constructor":1,"c":1}'), (x) => x === true);
  one('「编号 → 值」的表：只留对得上的，__proto__ 和 constructor 不进来', mp.a === true && !('b' in mp) && !('c' in mp) && !Object.keys(mp).includes('constructor') && Object.getPrototypeOf(mp) === Object.prototype && ({}).polluted === undefined, mp);
  one('「编号 → 值」的表：存的不是字典（文字、数字、空）→ 空表', ['"x"', '5', 'null'].every((x) => Object.keys(mapOf(JSON.parse(x), () => true)).length === 0) && Object.keys(mapOf(null, () => true)).length === 0);
}

/* ---------- 3. 写：浏览器不给存 ---------- */
{
  toasts.length = 0;
  const ls = fakeStorage((k, v) => v.length > 1000), { store } = boot(ls);
  one('写得进：交回「存上了」', store.set('likes', { a: true }) === true && ls.getItem('cosmodog:likes') === '{"a":true}');
  one('太大存不下：交回「没存上」，记下「存不上」', store.set('big', { x: 'y'.repeat(2000) }) === false && store.full === true);
  one('太大存不下：说一声，指了路', toasts.length === 1 && /地方不够/.test(toasts[0][0]) && /本机空间/.test(toasts[0][0]), toasts);
  store.set('big', { x: 'z'.repeat(2000) }); store.set('big2', { x: 'z'.repeat(2000) });
  one('说一次就够，不刷屏', toasts.length === 1);
  one('quiet：这一份存不上由调用的人自己说', store.set('works', { x: 'w'.repeat(2000) }, true) === false && toasts.length === 1);
  toasts.length = 0;
  const ls2 = fakeStorage((k, v) => v.length > 1000), st2 = boot(ls2).store;
  st2.set('works', { x: 'y'.repeat(2000) }, true);
  one('调用的人自己说：sayFull（也只说一次）', (st2.sayFull(), toasts.length === 1) && (st2.sayFull(), toasts.length === 1));
  const ls3 = fakeStorage(), st3 = boot(ls3).store;
  one('读的时候浏览器不给读（被禁了）：交回默认值，不崩', (() => { ls3.getItem = () => { throw new Error('blocked'); }; return JSON.stringify(st3.get('likes', {})) === '{}' && st3.bad.length === 0; })());
}

/* ---------- 4. 每日更新 ---------- */
{
  const E = (id, over = {}) => Object.assign({ id, title_zh: '第' + id + '集', album: 'today', scenes: [{ t: 'hook', n: '开头' }, { t: 'say', n: '中间' }, { t: 'outro', n: '结尾' }], tags: ['a'] }, over);
  const added = [], ALBUMS = { today: {} }, EPISODES = [];
  /** 把 packs.js 跑起来：取文件换成从 net 里拿 */
  const bootPacks = () => {
    const src = readFileSync(join(ROOT, 'js/packs.js'), 'utf8');
    const state = { files: {}, index: [], asked: [] }, out = { state, out: [] }; // asked：实际去取了哪几个包
    const fetch = async (u) => {
      if (/index\.json$/.test(u)) return new Response(JSON.stringify({ packs: state.index }), { status: 200 });
      const name = u.split('/').pop();
      state.asked.push(name);
      const f = state.files[name];
      if (f === undefined) return new Response('', { status: 404 });
      if (f instanceof Error) throw f;
      if (f instanceof Response) return f;
      return new Response(f, { status: 200 });
    };
    const P = new Function('fetch', 'document', 'EPISODES', 'ALBUMS', 'addEpisodes', src + '\nreturn { Packs };')(fetch, { baseURI: 'https://example.com/app/' }, EPISODES, ALBUMS, (l) => { added.push(...l); EPISODES.push(...l); }).Packs;
    const load = P.load.bind(P);
    out.load = async (files, index) => { Object.assign(state, { files, index, asked: [] }); out.out = await load(); return out; };
    for (const k of ['skipped', 'broken']) Object.defineProperty(out, k, { get: () => P[k] });
    out.ok = P.ok.bind(P);
    out.P = P;
    return out;
  };
  const packs = bootPacks(), okd = (e) => packs.ok(e);
  one('像一集的：放行', okd(E('p1')));
  one('开头不是 hook、结尾不是 outro、镜头不够：不放', !okd(E('p1', { scenes: [{ t: 'say', n: 'a' }, { t: 'outro', n: 'b' }, { t: 'x', n: 'c' }] })) && !okd(E('p1', { scenes: [{ t: 'hook', n: 'a' }, { t: 'say', n: 'b' }, { t: 'x', n: 'c' }] })) && !okd(E('p1', { scenes: [{ t: 'hook', n: 'a' }, { t: 'outro', n: 'b' }] })));
  one('没有标题、没有编号、不是对象：不放', !okd(E('')) && !okd(E('p1', { title_zh: '' })) && !okd(null) && !okd('x'));
  one('有一镜没有解说词：不放', !okd(E('p1', { scenes: [{ t: 'hook', n: 'a' }, { t: 'say' }, { t: 'outro', n: 'c' }] })));
  one('带歌的：歌词不齐（半句、没有每句几秒、是空的）不放；齐的照常', !okd(E('p1', { lyrics: { lines: [['只有半句']], lineSecs: 3 } })) && !okd(E('p1', { lyrics: { lines: [['a', 'b']] } })) && !okd(E('p1', { lyrics: { lines: [], lineSecs: 3 } })) && okd(E('p1', { lyrics: { lines: [['a', 'b'], ['c', 'd']], lineSecs: 3 } })));
  one('标签不是清单、里面不是文字：不放；没有标签、空清单：照常', !okd(E('p1', { tags: 'a' })) && !okd(E('p1', { tags: ['a', 5] })) && okd(E('p1')) && okd(E('p1', { tags: [] })));
  const good = (eps, date = '2026-12-01') => JSON.stringify({ format: 'cosmodog-pack', date, episodes: eps });
  let r = await packs.load({ '2026-12-01.json': good([E('g1'), E('b1', { scenes: [] }), null]) }, ['2026-12-01', '2026-12-03', '2026-12-02', 'bad-date']);
  one('一包里有坏集：坏的不放、数着；好的照常', r.skipped === 2 && r.broken === 0 && r.out.length === 1 && r.out[0].episodes.map((e) => e.id).join() === 'g1', r.out.map((p) => p.episodes.map((e) => e.id)));
  one('日期不像日期的：不取', !r.state.asked.includes('bad-date.json'));
  r = await packs.load({ '2026-12-01.json': '{不是 json', '2026-12-02.json': JSON.stringify({ format: '别的' }), '2026-12-03.json': good([E('g3'), E('b2', { tags: 5 })], '2026-12-03') }, ['2026-12-01', '2026-12-02', '2026-12-03']);
  one('打不开的包（不是能读的、格式不对）：跳过、数着', r.broken === 2 && r.skipped === 1 && r.out.length === 1 && r.out[0].date === '2026-12-03');
  r = await packs.load({}, ['2026-12-01', '2026-12-02']);
  one('取不回来（404）：不算坏包、也不吵人', r.broken === 0 && r.skipped === 0 && r.out.length === 0);
  r = await packs.load({ '2026-12-01.json': new TypeError('Failed to fetch') }, ['2026-12-01']);
  one('没网：不算坏包、也不吵人', r.broken === 0 && r.skipped === 0 && r.out.length === 0);
  r = await packs.load({ '2026-12-01.json': new Response('', { status: 500 }) }, ['2026-12-01']);
  one('服务器出错（500）：不算坏包', r.broken === 0 && r.out.length === 0);
  r = await packs.load({ '2026-12-01.json': good([E('b1', { scenes: [] })]) }, ['2026-12-01']);
  one('一包全是坏集：这一包算空的、不进来', r.out.length === 0 && r.skipped === 1);
  r = await packs.load({ '2026-12-01.json': JSON.stringify({ format: 'cosmodog-pack', episodes: [E('g1')] }) }, ['2026-12-01']);
  one('包里没写日期：用文件名上的', r.out.length === 1 && r.out[0].date === '2026-12-01');
  await packs.load({ '2026-12-01.json': good([E('g1')]) }, Array.from({ length: 30 }, (_, i) => '2026-01-' + String((i % 28) + 1).padStart(2, '0')));
  one('每次数完都从头数，不累加', r.skipped === 0 && packs.skipped === 0 && packs.broken === 0, [r.skipped, packs.skipped, packs.broken]);
  const P2 = bootPacks();
  await P2.load({ '2026-01-01.json': good([E('g1')], '2026-01-01') }, ['2026-12-31', '2026-12-30', '2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26', '2026-12-25', '2026-01-01', '2026-01-02']);
  one('清单上 9 天：只取写在前面的 7 天', P2.state.index.length === 9 && P2.state.asked.length === 7 && P2.state.asked[6] === '2026-12-25.json');
  const n1 = packs.P.apply([{ date: '2026-12-03', episodes: [E('g1'), E('g2')] }, { date: '2026-12-02', episodes: [E('g1'), E('g3')] }]);
  one('合进星球：同一集只认先来的', n1 === 3 && added.map((e) => e.id).join() === 'g1,g2,g3' && added[0].album === 'today' && added[0].source === 'pack' && added[0].submitted === '2026-12-03' && /12 月 3 日/.test(ALBUMS.today.sub), added.map((e) => e.id));
  one('合进星球：和已有的集重名的也不进来', packs.P.apply([{ date: '2026-12-03', episodes: [E('g1')] }]) === 0);
}

/* ---------- 5. 为你推荐的记录 ---------- */
{
  const mem = {};
  const store = { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); return true; } };
  const list = [{ id: 'c1', album: 'a', tags: ['t'], score: 8 }];
  const Data = { list, byId: (id) => list.find((e) => e.id === id) || null };
  const { Reco } = new Function('store', 'Data', 'App', readFileSync(join(ROOT, 'js/reco.js'), 'utf8') + '\nreturn { Reco };')(store, Data, { likes: {}, saved: [], follows: {} });
  mem.reco = JSON.stringify({ stats: { a1: 5, b1: { max: 'x' }, c1: { max: 0.5, done: '是', skip: 2, at: '昨天' } }, nope: { d1: '昨天', e1: -3, f1: 1700000000000 }, why: { g1: 7, h1: '', i1: 'hard' }, album: [1] });
  Reco.load();
  one('每一条都核对：不像话的丢掉，像话的修好', Object.keys(Reco.data.stats).join() === 'c1' && Reco.data.stats.c1.done === 1 && Reco.data.stats.c1.skip === 1 && Reco.data.stats.c1.at === 0 && Reco.data.stats.c1.max === 0.5, Reco.data);
  one('不感兴趣的时间、原因：只留是时间的、是文字的', Object.keys(Reco.data.nope).join() === 'f1' && Object.keys(Reco.data.why).join() === 'i1' && !Object.keys(Reco.data.album).length);
  mem.reco = JSON.stringify({ stats: { c1: { max: 7 } }, nope: {}, why: {}, album: {} });
  Reco.load();
  one('看到哪里超出 0~1：夹回来', Reco.data.stats.c1.max === 1);
  mem.reco = '[1,2,3]';
  Reco.load();
  one('整份是清单：四块都是空的，不崩', ['stats', 'nope', 'why', 'album'].every((k) => !Object.keys(Reco.data[k]).length));
  one('读成空的以后照常能记', (Reco.note(Data.byId('c1'), 0.5), Reco.data.stats.c1.max === 0.5 && typeof JSON.parse(mem.reco).stats.c1.at === 'number'));
}

/* ---------- 6. 作品清单 ---------- */
{
  const src = readFileSync(join(ROOT, 'js/creator.js'), 'utf8');
  const m = src.match(/\n  ok\(w\) \{([\s\S]*?)\n  \},\n/);
  const ok = new Function('w', m[1]);
  const W = (over) => Object.assign(true, { id: 'w1', createdAt: 1700000000000, ep: { title_zh: '标题', scenes: [{ n: '1' }] } }, over);
  one('像一集的：算', ok(W()) && ok(W({ audio: null, paper: { title: 'x' } })));
  one('没有编号、编号是数字、没有做的时间、标题是数字、没有分镜：不算', !ok(W({ id: '' })) && !ok(W({ id: 12 })) && !ok(W({ createdAt: '昨天' })) && !ok(W({ ep: { title_zh: 5, scenes: [{ n: '1' }] } })) && !ok(W({ ep: { title_zh: 't', scenes: [] } })) && !ok(null) && !ok('x') && !ok([W()]));
  one('有一镜没有解说词：不算', !ok(W({ ep: { title_zh: 't', scenes: [{ n: '1' }, { t: 'say' }] } })));
}

process.exitCode = bad ? 1 : 0;
console.log(bad ? `\n本机数据的自测有 ${bad} 项没通过。` : '\n本机数据的自测全部通过。');
