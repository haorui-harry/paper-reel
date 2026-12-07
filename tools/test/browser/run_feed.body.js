// 全量回归的跑法：先跑 feed_regression.body.js，再和基线（baseline-feed.json）逐项对照。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// mode：不带 = 1280×800 跑一遍、和基线对照；'save' = 1280×800 跑一遍、存成新基线（改了东西、确认过每一处不同都是应该的之后才这么做）；
//       '390x844' = 换一个窗口大小跑一遍、和那个大小的基线对照；'390x844save' = 存成那个大小的基线
// 每次跑都不一样的值（作品的编号、假服务的任务号、成片的大小和时长、测试的毫秒）先抹平再对；「为你推荐」的顺序本来就是随机的：那一步只比别的
// 基线和跑它的浏览器、机器有关：换了一个环境，先跑一次看看哪些不一样，确认都是应该的，再 save 成这个环境的基线
const body = fs.readFileSync(KIT + 'feed_regression.body.js', 'utf8');
const lines = [], bad = [];
let n = 0, res = null;
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://127.0.0.1:8766');
const vp = /^(\d+)x(\d+)(save)?$/.exec(mode) || [0, 1280, 800, mode === 'save'], W = Number(vp[1]), H = Number(vp[2]), SAVE = !!vp[3];
const bname = W === 1280 && H === 800 ? 'baseline-feed.json' : 'baseline-feed-' + W + 'x' + H + '.json'; // 每个窗口大小一份基线
const old = fs.existsSync(KIT + bname) ? JSON.parse(fs.readFileSync(KIT + bname, 'utf8')) : null;
const base = { old: old || { steps: [] }, save: SAVE ? KIT + bname : '', had: !!old, name: bname };
await tab.setViewportSize({ width: W, height: H }); // 窗口大小先定下来：左栏放几颗星球是按窗口高度算的，不定死的话结果会跟着上一次测试留下来的大小变
await tab.goto(OR + '/?warm=' + Date.now()); // 先空跑一次：让重新生成过的离线缓存接管这个页面，接下去量的才是现在的代码
await tab.playwright.waitForLoadState({ state: 'domcontentloaded' });
await new Promise((r) => setTimeout(r, 3000));
try {
  res = await new Function('tab', 'fs', 'browser', 'KIT', 'ORIGIN', 'return (async () => {' + body + '\n})()')(tab, fs, browser, KIT, ORIGIN);
} catch (e) {
  lines.push('CALL-ERROR ' + (e && e.stack || e)); bad.push('跑全量回归的时候出错了');
}
if (res) {
  lines.push('errors: ' + JSON.stringify(res.errors));
  if (res.errors && res.errors.length) { n++; bad.push('页面报错 ' + res.errors.length + ' 条'); }
  if (base.save) { fs.writeFileSync(base.save, JSON.stringify(res)); lines.push('saved ' + base.save); } // 给了路径就把这次的结果存下来当新基线（对照用的还是 base.old）
  if (!base.had && !SAVE) lines.push('这个窗口大小（' + W + '×' + H + '）还没有基线：先看一眼下面每一步的结果对不对，都对的话用 ' + W + 'x' + H + 'save 存一份');
  const bs = {};
  for (const s of base.old.steps) bs[s[0]] = s[1];
  const loose = { 'for-you + replay': (x) => { const c = JSON.parse(JSON.stringify(x)); delete c.reasons; if (c.afterReplay) delete c.afterReplay.cur; return c; } };
  const sorted = (x) => Array.isArray(x) ? x.map(sorted) : (x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x); // 字段按名字排好再比：有的工具交回来的结果字段顺序不一样，不是真的变了
  const norm = (name, x) => JSON.stringify(sorted(loose[name] && x && typeof x === 'object' ? loose[name](x) : x)).replace(/wm[a-z0-9]{10,}/g, 'ID').replace(/vid_\d+/g, 'vid_N').replace(/"size":\d+/g, '"size":N').replace(/"dur":"[\d.]+"/g, '"dur":"N"').replace(/\d+ ms/g, 'N ms');
  let same = 0;
  for (const st of res.steps) {
    const name = st[0], now = st[1], was = bs[name];
    n++;
    if (was === undefined) { lines.push('NEW  ' + name + '：' + norm(name, now).slice(0, 160)); continue; }
    if (norm(name, was) === norm(name, now)) { same++; continue; }
    if (!SAVE) bad.push('和基线不一样：' + name);
    lines.push('DIFF ' + name);
    lines.push('   base: ' + norm(name, was).slice(0, 300));
    lines.push('   now:  ' + norm(name, now).slice(0, 300));
  }
  for (const st of res.steps) if (typeof st[1] === 'string' && st[1].indexOf('EVAL-ERROR') === 0) { n++; bad.push('这一步在页面里出错了：' + st[0]); }
  lines.push('窗口 ' + W + '×' + H + '，' + bname + '：steps ' + res.steps.length + ' (baseline ' + base.old.steps.length + '), identical ' + same);
  lines.push('final ' + JSON.stringify(res.final).slice(0, 700));
}
return { n, bad, out: lines };
