// 本机数据坏了的时候（乱码、类型不对、旧版本、坏掉几条、存不进去）、页面自检 ?selftest=1、「本机空间」。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// 每一种坏法都是：先把坏数据写进本机，再重新打开页面，看页面还活不活、有没有说一声、坏的那份留没留底、用起来正不正常。
// 太长，分几段跑（第 4 个参数 mode 选段）：1 / 1b / 1c 坏数据的各种情况（1 = 前 7 种）；2 地方满了；3 仓库满了；4 「本机空间」和每日更新；5 自检和收尾。all = 全部

// 页面从哪来：跑的人给的 ORIGIN；没给就用原来的写法
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://localhost.:8766');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], bad = [];
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) bad.push(name + (detail !== undefined ? '：' + detail : '')); };
const ev = (fn, arg) => tab.playwright.evaluate(fn, arg);
const until = async (fn, ms) => { const t0 = Date.now(); for (;;) { const v = await ev(fn); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(250); } };
// 页面里要等的事（异步的）：先让它跑起来，结果放在 window.__r，再在外面等。fn 只能用页面里的全局东西和 arg
const eva = async (fn, arg, ms = 12000) => {
  await ev(new Function('arg', 'window.__r = { done: false }; (' + fn.toString() + ')(arg).then((v) => { window.__r = { done: true, v }; }, (e) => { window.__r = { done: true, e: String((e && e.message) || e) }; });'), arg);
  const r = await until(() => window.__r.done, ms);
  if (!r) throw new Error('页面里的事等太久没结果');
  const res = await ev(() => window.__r);
  if (res.e) throw new Error(res.e);
  return res.v;
};
const load = async (q) => { await tab.goto(OR + '/?d9=' + Date.now() + (q ? '&' + q : '') + '#/'); await tab.playwright.waitForLoadState({ state: 'domcontentloaded' }); await sleep(2500); };
const alive = () => ev(() => !!(document.getElementById('start') && document.getElementById('btnStart') && document.querySelector('.slide')) && Data.list.length > 50 && typeof App === 'object' && typeof Player === 'object' && document.getElementById('btnStart').textContent.indexOf('开始刷') >= 0);
const start = async () => { await ev(() => document.getElementById('btnStart').click()); await sleep(1300); };
const toastNow = () => ev(() => document.getElementById('toast').textContent);
const toastSays = async (word, ms = 4000) => { const t = await until((w) => { const el = document.getElementById('toast'); return el.classList.contains('show') && (!w || el.textContent.indexOf(w) >= 0) ? el.textContent : ''; }, ms); return t; };
const like = () => ev(() => { document.querySelector('.slide[data-pos="active"] [data-act="like"]').click(); });
const wipe = async () => { await ev(() => localStorage.clear()); await eva(async () => { for (const [k] of await Room.list()) await IDB.del(k); return true; }); };
const M = mode || 'all', on = (m) => M === 'all' || M === m; // 选哪几段
try {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await load(); await wipe();
  // 第 3、4 段要一集自己的作品（成片不在本机）：没有就建一集
  const first = async () => { const id = await eva(async () => (Works.list[0] ? Works.list[0].id : '')); if (id) return id; return eva(async () => { const w = Works.create({ title: '测试论文', url: 'https://arxiv.org/abs/2401.00001' }); const ep = JSON.parse(JSON.stringify(Data.list.find((x) => x.source !== 'creator' && x.source !== 'pack') || Data.list[0])); ep.id = w.id; ep.title_zh = '留着的那一集'; w.ep = ep; Works.save(w); return w.id; }); };
  const RUN = { 1: [0, 7], '1b': [7, 14], '1c': [14, 99], all: [0, 99] };
  if (on('1') || M === '1b' || M === '1c') {
  await wipe();
  const first = async () => { const id = await eva(async () => (Works.list[0] ? Works.list[0].id : '')); if (!id) { const w = await eva(async () => { const w = Works.create({ title: '测试论文', url: 'https://arxiv.org/abs/2401.00001' }); const ep = JSON.parse(JSON.stringify(Data.list.find((x) => x.source !== 'creator' && x.source !== 'pack') || Data.list[0])); ep.id = w.id; ep.title_zh = '留着的那一集'; w.ep = ep; Works.save(w); return w.id; }); return w; } return id; };

  /* ---------- 1. 每一种坏法 ---------- */
  const good = '{"id":"w9","createdAt":1700000000000,"audio":null,"ep":{"title_zh":"好的那一集","scenes":[{"n":"第一镜","t":"hook"},{"n":"第二镜","t":"x"}]}}';
  const scen = [
    { name: '点赞过 存成乱码', set: { likes: '{不是 json' }, say: '点赞过', check: () => App.likes && !Object.keys(App.likes).length },
    { name: '稍后看 成了一段文字', set: { saved: '"只是一段文字"' }, say: '稍后看', check: () => Array.isArray(App.saved) && !App.saved.length },
    { name: '看过的记录 成了数字', set: { watched: '5' }, say: '看过的记录', check: () => !Object.keys(App.watched).length },
    { name: '观看设置 每个字段类型都不对', set: { settings: '{"rate":"很快","captions":"是的","mute":1,"dblLike":"no","quiz":"x"}' }, check: () => Player.settings.rate === 1 && Player.settings.captions === true && Player.settings.mute === false && Player.settings.dblLike === true && Player.settings.quiz === true, detail: () => JSON.stringify(Player.settings) },
    { name: '连续天数 字段类型不对', set: { streak: '{"days":"五","last":5}' }, check: () => App.streak.days === 0 && App.streak.last === '' && App.streak.mend === 0, detail: () => JSON.stringify(App.streak) },
    { name: '推荐记录 成了清单', set: { reco: '[1,2,3]' }, say: '推荐记录', check: () => Reco.data && Reco.data.stats && Reco.data.why && Reco.data.album && !Object.keys(Reco.data.stats).length },
    { name: '推荐记录 是旧版本存的（少两栏）', set: { reco: '{"stats":{"a1":{"max":0.5,"done":0,"skip":0,"at":1}},"nope":{}}' }, check: () => !!Reco.data.why && !!Reco.data.album && !!Reco.data.stats.a1 },
    { name: '作品清单 里坏了两条、好一条', set: { works: '[{"id":"w1"},{"id":123},' + good + ']' }, say: '里有 2 条数据不完整', check: () => Works.list.length === 1 && Works.list[0].id === 'w9' && Works.list[0].ep.title_zh === '好的那一集', keep: 'works' },
    { name: '作品清单 整份是乱码', set: { works: '{坏' }, say: '我的作品', check: () => Works.list.length === 0 },
    { name: '追更的星球 带了不该有的键', set: { follows: '{"c":true,"__proto__":{"polluted":1},"constructor":{"x":1},"nope":"yes"}' }, check: () => App.follows.c === true && !('x' in App.follows) && !('nope' in App.follows) && !Object.keys(App.follows).includes('constructor') && Object.getPrototypeOf(App.follows) === Object.prototype && ({}).polluted === undefined },
    { name: '搜过的词 里混了数字和空值', set: { qhist: '["注意力","5",7,null,"","Transformer"]' }, check: () => App.qHist.join(',') === '注意力,5,Transformer', detail: () => JSON.stringify(App.qHist) },
    { name: '文本模型的 Key 类型不对', set: { 'keys:llm': '{"provider":"openrouter","apiKey":123,"baseUrl":5,"model":true}' }, check: () => AI.cfg.apiKey === '' && AI.cfg.baseUrl === LLM_PRESETS.openrouter.base && AI.cfg.model === LLM_PRESETS.openrouter.model && AI.cfg.provider === 'openrouter', detail: () => JSON.stringify(AI.cfg) },
    { name: '文本模型的 Key 整份是乱码', set: { 'keys:llm': '{坏' }, say: '文本模型的 Key', check: () => AI.cfg.apiKey === '' && AI.cfg.provider === 'deepseek' },
    { name: '歌曲模型的 Key 成了文字', set: { 'keys:music': '"abc"' }, check: () => Music.cfg.provider === 'none' && Music.cfg.apiKey === '' },
    { name: '视频模型的 Key 成了清单', set: { 'keys:video': '[1]' }, check: () => Video.cfg.provider === (VIDEO_AGENT_URL ? 'agent' : 'dashscope') && Video.cfg.apiKey === '' && Video.cfg.baseUrl === '' },
    { name: '真人声的 Key 字段类型不对', set: { 'keys:voice': '{"on":"yes","speed":"快","apiKey":[]}' }, check: () => Voice.cfg.on === false && Voice.cfg.speed === 1 && Voice.cfg.apiKey === '' },
    { name: '署名 成了文字', set: { profile: '"张三"' }, check: () => Profile.name === '' },
    { name: '学习记录 有一张卡坏了', set: { learn: '{"v":1,"cards":{"a":{"due":"x","b":1},"b":{"due":5,"b":2}},"days":{}}' }, check: () => !('a' in Learn.data.cards) && !!Learn.data.cards.b, quiet: true },
    { name: '学习记录 整份是数字', set: { learn: '7' }, check: () => Learn.data && Learn.data.cards && !Object.keys(Learn.data.cards).length, quiet: true },
    { name: '推荐记录 里每一条都不像话', set: { reco: '{"stats":{"a1":5,"b1":{"max":"x"},"c1":{"max":0.5,"done":"是"}},"nope":{"d1":"昨天","e1":-3,"f1":1700000000000},"why":{"g1":7,"h1":""},"album":[1]}' }, check: () => Object.keys(Reco.data.stats).join(',') === 'c1' && Reco.data.stats.c1.done === 1 && Reco.data.stats.c1.at === 0 && Object.keys(Reco.data.nope).join(',') === 'f1' && !Object.keys(Reco.data.why).length && !Object.keys(Reco.data.album).length, quiet: true, detail: () => JSON.stringify(Reco.data) },
    { name: '稿子 是乱码', set: { 'studio-draft': '{也坏' }, say: '创作舱的稿子' },
    { name: '留底的那份自己也坏了', set: { bad: '{坏', likes: '{坏' }, check: () => JSON.parse(localStorage.getItem('cosmodog:bad')).some((b) => b.key === 'likes' && b.raw === '{坏') },
  ];
  const [a, b] = RUN[M];
  for (const sc of scen.slice(a, b)) {
    const keys = Object.keys(sc.set);
    await ev((o) => { localStorage.clear(); for (const k in o) localStorage.setItem('cosmodog:' + k, o[k]); }, sc.set);
    await load();
    ok(sc.name + '：页面照常打开', await alive(), await ev(() => document.querySelectorAll('.slide').length + ' 张 / ' + (typeof Data === 'object' && Data ? Data.list.length : '没有数据')));
    const said = await toastSays('读不出来');
    if (sc.say) ok(sc.name + '：说了一声', !!said && said.indexOf(sc.say) >= 0, said || (await toastNow()));
    if (sc.quiet) ok(sc.name + '：能自己修好的，不吵人', !said, said);
    if (sc.check) { let r = '', d = ''; try { r = await ev(sc.check); d = sc.detail ? await ev(sc.detail) : ''; } catch (e) { r = 'ERR ' + (e && e.message); } ok(sc.name + '：读出来的是正常的值', r === true, r === true ? d : String(r) + ' ' + d); }
    const kept = sc.say ? await ev((o) => { const had = JSON.parse(localStorage.getItem('cosmodog:bad') || '[]'); return o.keys.map((k) => [k, localStorage.getItem('cosmodog:' + k) === null, had.filter((b) => b && b.key === k).length]); }, { keys }) : [];
    for (const [k, gone, copies] of kept) {
      if (/^keys:/.test(k)) ok(sc.name + '：坏的正好是 Key，不留底（备份文件里不能有 Key）', copies === 0, copies); else ok(sc.name + '：原来那份留了底（' + k + '）', copies >= 1, copies);
      if (!sc.keep) ok(sc.name + '：坏的那份拿掉了，下次打开不再报（' + k + '）', gone, '还在');
      else ok(sc.name + '：这一栏没被当成整份坏掉', copies >= 1);
    }
    if (sc.keep) ok(sc.name + '：好的那几条马上写回去了，坏的不在了', await ev(() => { const w = JSON.parse(localStorage.getItem('cosmodog:works')); return w.length === 1 && w[0].id === 'w9'; }));
    // 用起来正不正常：开始刷、点赞，点赞存得进去
    await start();
    ok(sc.name + '：开始刷', await ev(() => !document.body.classList.contains('pre-start') && App.view === 'feed'));
    const l0 = await ev(() => App.isLiked(Player.ep().id));
    await like(); await sleep(350);
    ok(sc.name + '：点赞点得动、存进去了', (await ev(() => App.isLiked(Player.ep().id))) === !l0 && (await ev(() => { try { return typeof JSON.parse(localStorage.getItem('cosmodog:likes')) === 'object'; } catch (e) { return false; } })));
    await load(); // 再打开一次：同一份坏数据不再说第二遍
    const again = await toastSays('读不出来', 1300);
    ok(sc.name + '：再打开一次不重复报', !again, again);
  }
  out.push('坏数据的 ' + Math.min(b, scen.length) + ' 种情况里第 ' + (a + 1) + '～' + Math.min(b, scen.length) + ' 种过了一遍');

  }
  if (on('2')) {
  await wipe(); await load();
  /* ---------- 2. 浏览器不给存（地方满了） ---------- */
  await load();
  await start();
  await ev(() => { const o = Storage.prototype.setItem; window.__origSet = o; Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('cosmodog:') === 0) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return o.call(this, k, v); }; });
  const l1 = await ev(() => App.isLiked(Player.ep().id));
  await like(); await sleep(400);
  ok('地方满了：点赞在页面上还是点得动', (await ev(() => App.isLiked(Player.ep().id))) === !l1);
  const tf = await toastSays('地方不够');
  ok('地方满了：说了一声「没能存上」、指了路', !!tf && tf.indexOf('本机空间') >= 0, tf || (await toastNow()));
  ok('地方满了：页面记下了「存不上」', await ev(() => store.full === true && store.fullTold === true));
  await like(); await sleep(350); await like(); await sleep(2700); // 点赞自己会说话；等它说完，再看「地方不够」会不会又冒出来
  const tf2 = await toastSays('地方不够', 900);
  ok('地方满了：只说一次，不刷屏', !tf2, tf2);
  ok('地方满了：搜索记录存不上也不崩', await ev(() => { App.rememberQuery(); return true; }));
  // 作品清单大到存不下（封面图是清单里最大的一块）：先不存封面图，也要把清单存上
  const big = await eva(async () => {
    const orig = window.__origSet; // 回到浏览器原来那一份，再换成「太大了才不让存」
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('cosmodog:') === 0 && String(v).length > 60000) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
    const w = Works.create({ title: '测试论文', url: 'https://arxiv.org/abs/2401.00001' });
    const ep = JSON.parse(JSON.stringify(Data.list.find((x) => x.source !== 'creator' && x.source !== 'pack') || Data.list[0]));
    ep.id = w.id; ep.title_zh = '封面很大的那一集';
    w.ep = ep;
    await IDB.set('vblob', new Blob(['x'.repeat(2000)], { type: 'video/mp4' }));
    w.video = { local: true, key: 'vblob', seconds: 3, mime: 'video/mp4', poster: 'data:image/jpeg;base64,' + 'A'.repeat(120000), provider: 'test' }; // 封面图是清单里最大的一块
    const savedOk = Works.save(w);
    const stored = JSON.parse(localStorage.getItem('cosmodog:works') || '[]');
    return { savedOk, n: stored.length, posterLen: stored[0] && stored[0].video ? stored[0].video.poster.length : -1, noPoster: Works.noPoster, tidy: localStorage.getItem('cosmodog:tidy'), toast: document.getElementById('toast').textContent, id: w.id };
  });
  ok('清单太大：第二次（不带封面图）存上了，作品没丢', big.savedOk === true && big.n === 1 && big.posterLen === 0, JSON.stringify(big));
  ok('清单太大：记住了「以后不存封面图」', big.noPoster === true && big.tidy === 'true');
  ok('清单太大：说清楚了以后不存封面图', big.toast.indexOf('封面图') >= 0, big.toast);
  await load(); // 重新打开：不再存封面图这件事还在
  const after = await eva(async () => ({ noPoster: Works.noPoster, n: Works.list.length, poster: Works.list[0] ? Works.list[0].video.poster : 'x', id: Works.list[0] && Works.list[0].id }));
  ok('重新打开：还在「不存封面图」的模式，作品还在', after.noPoster === true && after.n === 1 && after.poster === '', JSON.stringify(after));
  // 清单是真的怎么都存不下：交回去「没存上」，创作舱会说
  const no = await eva(async () => {
    const orig = window.__origSet;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('cosmodog:works') === 0) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
    const r = Works.persist();
    Storage.prototype.setItem = orig;
    return { r, full: store.full };
  });
  ok('怎么都存不下：老实交回去「没存上」，清单还是原来那份', no.r === false && no.full === true, JSON.stringify(no));
  const still = await ev(() => JSON.parse(localStorage.getItem('cosmodog:works')).length);
  ok('怎么都存不下：原来存着的那份没被弄坏', still === 1, still);
  await ev(() => { Storage.prototype.setItem = window.__origSet; });

  }
  if (on('3')) {
  /* ---------- 3. 放成片、配音的那个仓库满了 ---------- */
  await wipe(); await load(); const after = { id: await first() };
  const blobs = await eva(async (id) => {
    const b = (s) => new Blob([s], { type: 'text/plain' });
    await IDB.set('prep:zzjunk1', b('x'.repeat(4000))); await IDB.set('video:zzjunk2', b('x'.repeat(4000))); await IDB.set('song:zzjunk3', b('x'.repeat(4000))); // 早就用不着的（编号已经不在作品清单里）
    await IDB.set('prep:' + id + ':c1', b('x'.repeat(4000))); await IDB.set('song:' + id, b('x'.repeat(4000))); // 还在用的
    const u = await Room.usage();
    return { junk: u.junk, prepLive: u.prepLive, song: u.song, songs: u.songs, videos: u.videos, prepDone: u.prepDone };
  }, after.id);
  ok('「本机空间」算得出：用不着的 3 份、还在用的算对', blobs.junk === 12000 && blobs.prepLive === 4000 && blobs.song === 4000 && blobs.songs === 1 && blobs.videos === 0 && blobs.prepDone === 0, JSON.stringify(blobs));
  const resc = await eva(async (id) => {
    const orig = IDB.run; let first = true, calls = 0;
    IDB.run = function (mode, fn) { calls++; if (first && mode === 'readwrite') { first = false; const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; return Promise.reject(e); } return orig.call(this, mode, fn); };
    let err = '';
    try { await IDB.set('song:' + id, new Blob(['y'.repeat(5000)])); } catch (e) { err = String(e && e.message || e); }
    IDB.run = orig;
    return { err, calls, keys: (await Room.list()).map((x) => x[0]).sort(), toast: document.getElementById('toast').textContent };
  }, after.id);
  ok('仓库满了：先把用不着的清掉，再存一次，存上了', !resc.err && resc.calls === 6 && resc.keys.join(',') === 'prep:' + after.id + ':c1,song:' + after.id, JSON.stringify(resc));
  ok('仓库满了：说了一声清了什么', resc.toast.indexOf('清掉了 3 份') >= 0 && resc.toast.indexOf('这次存上了') >= 0, resc.toast);
  const u2 = await eva(async () => { const u = await Room.usage(); return { junk: u.junk, song: u.song, songs: u.songs }; });
  ok('清完以后再算：没有用不着的了，新存的那份在', u2.junk === 0 && u2.song === 5000 && u2.songs === 1, JSON.stringify(u2));
  const resc2 = await eva(async () => { // 仓库满了、可是没有能清的：把错原样交回去（调用的人知道没存上），不乱删
    const orig = IDB.run; let first = true;
    IDB.run = function (mode, fn) { if (first && mode === 'readwrite') { first = false; const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; return Promise.reject(e); } return orig.call(this, mode, fn); };
    let err = '';
    try { await IDB.set('song:zznew', new Blob(['z'])); } catch (e) { err = e.name; }
    IDB.run = orig;
    return { err, keys: (await Room.list()).map((x) => x[0]).sort() };
  });
  ok('仓库满了、没有能清的：错误交回去，别的没动', resc2.err === 'QuotaExceededError' && resc2.keys.join(',') === resc.keys.join(','), JSON.stringify(resc2));

  }
  if (on('4')) {
  /* ---------- 4. 「本机空间」面板 ---------- */
  await wipe(); await load();
  const after = { id: await first() };
  await eva(async (id) => { const b = () => new Blob(['x'.repeat(4000)]); await IDB.set('song:' + id, b()); await IDB.set('prep:' + id + ':c1', b()); return true; }, after.id);
  await load();
  await start();
  await ev(() => App.showView('me'));
  const ru = await until(() => { const el = document.getElementById('roomUse'); return el && /成片|没存什么/.test(el.textContent) ? el.textContent : ''; }, 6000);
  ok('「我的」里有一行「本机空间」，写着存了什么', !!ru && ru.indexOf('歌曲 1 首') >= 0 && ru.indexOf('中间文件') >= 0, ru);
  await ev(() => document.querySelector('[data-room-open]').click());
  await sleep(1000);
  ok('点「看看」：面板开了，名字是「本机空间」', await ev(() => App.sheetMode === 'room' && !document.getElementById('sheet').hidden && document.querySelector('#sheet .sheet-panel').getAttribute('aria-label') === '本机空间'));
  ok('面板里：标题、每一类多大、能清的两样', await ev(() => { const b = document.getElementById('sheetBody').textContent; return b.indexOf('这台设备上存了什么') >= 0 && b.indexOf('歌曲') >= 0 && b.indexOf('中间文件') >= 0 && b.indexOf('早就用不着的文件') >= 0 && b.indexOf('出好片那几集的中间文件') >= 0; }), await ev(() => document.getElementById('sheetBody').textContent.slice(0, 160)));
  ok('面板里：焦点在面板里，面板外的隔开了', await ev(() => document.getElementById('sheet').contains(document.activeElement) && document.getElementById('topbar').inert), await ev(() => document.activeElement && document.activeElement.outerHTML.slice(0, 80)));
  ok('面板里：没有用不着的、没出好片的，两个都是灰的', await ev(() => document.querySelector('#sheetBody [data-room="junk"]').disabled === true && document.querySelector('#sheetBody [data-room="prep"]').disabled === true));
  await ev(() => document.querySelector('#sheetBody [data-room="junk"]').click());
  await sleep(500);
  ok('灰的点不动：面板还开着、不崩', await ev(() => App.sheetMode === 'room' && !document.getElementById('sheet').hidden));
  await ev(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  await sleep(400);
  ok('Esc 关面板，焦点回到「看看」', await ev(() => document.getElementById('sheet').hidden && document.activeElement === document.querySelector('[data-room-open]')), await ev(() => document.activeElement && (document.activeElement.id || document.activeElement.className)));
  // 清掉用不着的（这次面板里真有可清的）
  await eva(async (id) => { const b = () => new Blob(['x'.repeat(3000)]); await IDB.set('video:zzjunk9', b()); await IDB.set('song:zzjunk8', b()); await IDB.set('prep:' + id + ':c2', b()); return true; }, after.id);
  await ev(() => document.querySelector('[data-room-open]').click());
  await sleep(1000);
  ok('有用得着清的：「清掉用不着的」能点了', await ev(() => document.querySelector('#sheetBody [data-room="junk"]').disabled === false && document.getElementById('sheetBody').textContent.indexOf('6 KB') >= 0), await ev(() => document.getElementById('sheetBody').textContent.slice(-160)));
  await ev(() => document.querySelector('#sheetBody [data-room="junk"]').click());
  const t5 = await toastSays('清掉了');
  ok('点清掉：清了、说了', !!t5, t5 || (await toastNow()));
  await sleep(900);
  const left = await eva(async () => (await Room.list()).map((x) => x[0]).sort().join(','));
  ok('清掉的只是用不着的，还在用的没动', left === 'prep:' + after.id + ':c1,prep:' + after.id + ':c2,song:' + after.id, left);
  ok('清完面板自己重算、变灰', await ev(() => App.sheetMode === 'room' && !document.getElementById('sheet').hidden && document.querySelector('#sheetBody [data-room="junk"]').disabled === true));
  await ev(() => App.closeSheet());
  await sleep(300);
  // 开屏页还盖着的时候也能开：开屏页隔开，关了放回来
  await load();
  await ev(() => App.openRoom());
  await sleep(1200);
  ok('开屏页上开「本机空间」：开屏页也隔开了', await ev(() => !document.getElementById('sheet').hidden && document.getElementById('start').inert && document.getElementById('sheet').contains(document.activeElement)));
  await ev(() => App.closeSheet());
  await sleep(300);
  ok('关了以后开屏页放回来了', await ev(() => document.getElementById('sheet').hidden && !document.getElementById('start').inert));

  /* ---------- 5. 每日更新：坏包不拖累别的 ---------- */
  const pk = await eva(async () => {
    const orig = window.fetch;
    window.fetch = async (u) => {
      const s = String(u);
      if (s.indexOf('packs/index.json') >= 0) return new Response(JSON.stringify({ packs: ['2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01'] }), { status: 200 });
      if (s.indexOf('2026-12-03') >= 0) return new Response('{不是一份能读的包', { status: 200 });
      if (s.indexOf('2026-12-02') >= 0) return new Response(JSON.stringify({ format: '别的格式' }), { status: 200 });
      if (s.indexOf('2026-12-01') >= 0) {
        const base = Data.list.find((x) => x.source !== 'creator' && x.source !== 'pack') || Data.list[0], cp = () => JSON.parse(JSON.stringify(base));
        const a = cp(); a.id = 'pk-bad-1'; a.scenes = []; const b = cp(); b.id = 'pk-bad-2'; b.tags = '不是清单'; const c = cp(); c.id = 'pk-bad-3'; c.lyrics = { lines: [['只有半句']], lineSecs: 3 };
        const g = cp(); g.id = 'pk-good-1';
        return new Response(JSON.stringify({ format: 'cosmodog-pack', date: '2026-12-01', episodes: [a, b, c, null, g] }), { status: 200 });
      }
      return new Response('', { status: 404 });
    };
    let list; try { list = await Packs.load(); } finally { window.fetch = orig; }
    return { list: list.map((p) => p.date + ':' + p.episodes.map((e) => e.id).join('+')), skipped: Packs.skipped, broken: Packs.broken };
  });
  ok('每日更新：打不开的两天跳过、不完整的四集先不放，好的照常', pk.broken === 2 && pk.skipped === 4 && pk.list.join(' | ') === '2026-12-01:pk-good-1', JSON.stringify(pk));
  const net = await eva(async () => { const orig = window.fetch; window.fetch = async () => { throw new TypeError('Failed to fetch'); }; let list; try { list = await Packs.load(); } finally { window.fetch = orig; } return { list: list.length, skipped: Packs.skipped, broken: Packs.broken }; });
  ok('每日更新：没网不算坏包、也不吵人', net.list === 0 && net.skipped === 0 && net.broken === 0, JSON.stringify(net));

  }
  if (on('5')) {
  await wipe();
  /* ---------- 6. 页面自检 ?selftest=1 ---------- */
  await wipe();
  await load('selftest=1');
  const has = await until(() => (window.__selftest ? 'y' : ''), 25000);
  const st = has ? await ev(() => window.__selftest) : null;
  ok('网址带 ?selftest=1：自己检查了一遍', !!st && st.n >= 20, st ? st.n + ' 项' : 'window.__selftest 没出现');
  if (st) { ok('自检全部通过', st.ok === true, st.fails.map((f) => f.name + (f.detail != null ? '：' + JSON.stringify(f.detail) : '')).join(' / ')); out.push('自检 ' + st.n + ' 项，' + st.ms + ' 毫秒'); }
  await load();
  ok('平时（网址不带参数）不跑自检、也不加载那一段程序', await ev(() => typeof window.__selftest === 'undefined' && !Array.from(document.scripts).some((s) => /selftest\.js/.test(s.src))));

  /* ---------- 7. 收尾：清干净 ---------- */
  await wipe();
  await load();
  ok('清完以后一切照常', await alive());
  }
} catch (e) {
  bad.push('跑到一半出错：' + String(e && e.stack || e).slice(0, 700));
}
const RESULT = { n, bad, out };
nodeRepl.write(JSON.stringify(RESULT));
