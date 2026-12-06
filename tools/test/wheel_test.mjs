#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 刷刷页「上滑 / 下滑看下一篇」的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 * 触控板、鼠标滚轮的事件只有页面里才有，这里用假的顶替，专看判断对不对：
 *   1. 触控板一划：头几个事件很小、越划越大、手指离开后还有一段惯性 —— 要翻一页，而且只翻一页
 *   2. 手碰一下、来回划：不翻
 *   3. 惯性还没走完又划了一下：两下翻两页
 *   4. 鼠标滚轮（按像素 / 行 / 页报的）、左右划、旁边的列表、最后一集、翻页后的那一下锁
 *   5. 鼠标按着拖、点「上滑看下一篇」、手机右边两个圆按钮的状态
 * 真实的手势（触控板、触屏）是在页面里人工验的；这里只管逻辑。
 *
 *       node tools/test/wheel_test.mjs
 * ============================================================ */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) bad++; };

// 假的时钟：翻页后的那一下锁看的是 performance.now()，每个事件来之前把它拨到事件自己的时间
let clock = 0;
const endcard = { style: {}, hidden: true };
const btnPrev = { disabled: false }, btnNext = { disabled: false };
const $ = (sel) => (sel.includes('data-dir="prev"') ? btnPrev : sel.includes('data-dir="next"') ? btnNext : endcard);
class El { constructor(inList) { this.inList = !!inList; this.scrollHeight = 500; this.clientHeight = 100; } closest(sel) { return this.inList && sel.includes('dock-list') ? this : null; } }
const Player = new Function('store', 'performance', 'Element', '$', 'clamp', 'lerp', readFileSync(join(ROOT, 'js/player.js'), 'utf8') + '\nreturn Player;')(
  { get: (k, d) => d, set() {} }, { now: () => clock }, El, $,
  (v, a, b) => Math.min(b, Math.max(a, v)), (a, b, t) => a + (b - a) * t,
);

const log = [];
Player.eps = Array.from({ length: 10 }, () => ({}));
Player.goTo = function (i) { this.idx = i; log.push(i); };
Player.enterEnd = function () { this.atEnd = true; log.push('end'); };
Player.leaveEnd = function () { this.atEnd = false; log.push('leave'); };
Player.toggle = () => log.push('toggle');
Player.like = () => log.push('like');
Player.stage = { clientHeight: 700, setPointerCapture() {}, classList: { add() {}, remove() {} } };
Player.els = new Map();
/** 回到「第 6 集、刚打开」的样子 */
const reset = (idx = 5) => {
  Player.idx = idx; Player.atEnd = false; Player.lock = 0; Player.drag = null;
  Player.wheel = { at: 0, sum: 0, done: false, flip: 0, prev: 0, rise: 0 };
  log.length = 0; clock = 0;
  clearTimeout(Player.tapTimer); Player.tapTimer = 0; Player.tapAt = 0; // 「点一下」要等 300 毫秒看是不是双击：每项测试开头把上一项留的计时器撤掉
};
const plain = new El(false); // 手指 / 鼠标正压在手机画面上
/** 来一个滚轮 / 触控板事件；返回「刷刷页管了没有」 */
const wheel = (t, dy, o = {}) => { clock = t; return Player.onWheel({ deltaY: dy, deltaX: o.dx || 0, deltaMode: o.mode || 0, timeStamp: o.noStamp ? 0 : t, target: o.target || plain, wheelDeltaY: o.wheelDeltaY || 0 }); };
/** 触控板一划：头几个事件很小，很快涨到峰值；手指离开后惯性按比例一点点衰减 */
const track = (peak, n, decay) => { const a = [2, 5, 11, 22, 41, 68, 96, 118, peak]; let v = peak; for (let k = 0; k < n; k++) { v *= decay; a.push(v); } return a; };
const play = (deltas, t0, gap, o) => deltas.map((d, i) => wheel(t0 + i * gap, d, o));
const flips = () => log.filter((x) => x !== 'toggle' && x !== 'like');

/* ---------- 1. 触控板一划 ---------- */
reset();
let r = play(track(125, 60, 0.9), 1000, 16);
one('触控板用力一划（69 个事件，带惯性）：只翻一页', flips().join() === '6', log);
one('这一划里每个事件都被刷刷页管了（页面不跟着滚）', r.every(Boolean));

reset(); play(track(260, 90, 0.965), 1000, 16);
one('用尽全力一划、惯性又长又猛：还是只翻一页', flips().join() === '6', log.filter((x) => x !== 'toggle').length);

reset(); play(Array(40).fill(8), 1000, 16);
one('触控板慢慢推：翻一页', flips().join() === '6', log);

reset(); play(Array(30).fill(3), 1000, 16);
one('很轻的慢推（一共 90 像素）：翻一页', flips().join() === '6', log);

reset(); play([1, 2, 3, 2, 1, 0.5], 1000, 16);
one('手碰了一下触控板（不到 40 像素）：不翻', log.length === 0, log);

reset(); play([15, 20, -18, -22, 14, 18, -12, -16, 8, 10, -6], 1000, 16);
one('来回划了几下、每一段都不够：不翻', log.length === 0, log);
reset(); play([15, 20, -18, -22, 14, 18, -12, -16, 8, 10, -6, 30, 28, 26], 1000, 16);
one('来回划了很久，最后往下划够了：翻一页', flips().join() === '6', log);

reset(); play(track(125, 60, 0.9).map((d) => -d), 1000, 16);
one('反着划（手指往下）：回上一篇', flips().join() === '4', log);

reset(); r = play(track(125, 60, 0.9), 1000, 16);
wheel(3000, 120); // 隔了 2 秒再滚一格：新手势
one('隔一会儿再来一下：算新的一次', flips().join() === '6,7', log);

/* ---------- 2. 惯性还没走完又划了一下 ---------- */
/** 两划叠在一起时触控板报的样子：每个节拍只报一个数 = 上一下的惯性 + 这一下新划的 */
const overlap = (peak1, n1, decay1, startTick, ramp2, n2, decay2) => {
  const out = [], ramp1 = [2, 5, 11, 22, 41, 68, 96, 118, peak1];
  for (let k = 0; k <= startTick + ramp2.length + n2; k++) {
    const m1 = k < ramp1.length ? ramp1[k] : k - 8 <= n1 ? peak1 * Math.pow(decay1, k - 8) : 0;
    const j = k - startTick, last = ramp2[ramp2.length - 1];
    const m2 = j < 0 ? 0 : j < ramp2.length ? ramp2[j] : j - ramp2.length < n2 ? last * Math.pow(decay2, j - ramp2.length + 1) : 0;
    out.push([1000 + k * 16, Math.round((m1 + m2) * 100) / 100]);
  }
  return out;
};
const RAMP = [2, 5, 11, 22, 41, 68, 96, 118];
reset(); overlap(125, 70, 0.9, 32, RAMP.concat(110), 40, 0.9).forEach(([t, d]) => wheel(t, d));
one('惯性走到一半（约半秒后）又划了一下：两下翻两页', flips().join() === '6,7', log);
reset(); overlap(125, 70, 0.9, 68, [2, 6, 14, 28, 46, 60, 52, 38, 22, 12, 6, 3], 0, 1).forEach(([t, d]) => wheel(t, d));
one('惯性尾巴里很轻地再划一下：也认，两下翻两页', flips().join() === '6,7', log);
reset(); overlap(60, 110, 0.97, 31, [2, 5, 11, 22, 30, 26, 18, 10, 5, 2], 0, 1).forEach(([t, d]) => wheel(t, d));
one('惯性又长又猛、衰减很慢的时候，很轻地再划一下：认，两下翻两页', flips().join() === '6,7', log);
reset(); overlap(125, 70, 0.9, 20, RAMP.concat(110), 40, 0.9).forEach(([t, d]) => wheel(t, d));
one('翻页动画还没走完（320 毫秒后）就又划了一下：这一下先不接，只翻一页', flips().join() === '6', log);
reset(); play([120, 118, 121, 119, 122, 117, 120, 118, 60, 30, 12, 5, 2, 1], 1000, 16);
one('惯性里的小抖动（忽大忽小几个像素）：不会被当成又划了一下', flips().join() === '6', log);
reset(); play(track(260, 140, 0.96), 1000, 16);
one('最猛的一划、惯性拖了两秒多：只翻一页', flips().join() === '6', log);
reset(); play([50, 80, 120, 160, 200, 240, 260, 250, 230, 200, 160, 110, 70, 40, 20, 10, 5], 1000, 16);
one('手指一直按着触控板划、越划越快、然后松手：只翻一页', flips().join() === '6', log);
reset(); play(Array.from({ length: 60 }, (_, i) => 40 + i), 1000, 16);
one('按着匀速推了将近一秒就松手：只翻一页（要再翻，抬手再推一下）', flips().join() === '6', log);
reset(); play(Array.from({ length: 190 }, (_, i) => 40 + i), 1000, 16); // 一直按着、一直推，越推越快，推了 3 秒
one('手指一直按着、慢慢越推越快地推了 3 秒：只翻一页（只有「惯性里又划了一下」那种猛地加速才另算一下）', flips().join() === '6', flips());
reset(); play(Array.from({ length: 190 }, (_, i) => 200), 1000, 16); // 一直按着、推得又快又匀，推了 3 秒（和拖得很长的惯性一个样子）
one('手指一直按着、又快又匀地推了 3 秒：只翻一页（它和很长的惯性分不开，宁可少翻也不跳集）', flips().join() === '6', flips());
reset(); play(track(400, 200, 0.985), 1000, 16); // 离谱猛的一划：惯性每个节拍 400 像素起、衰减极慢、拖三秒多
one('离谱猛的一划、惯性又大又长（三秒多）：还是只翻一页', flips().join() === '6', flips());
reset(); play(Array.from({ length: 190 }, (_, i) => 12), 1000, 16); // 一直按着，但推得很慢
one('手指一直按着、推得很慢（每个节拍 12 像素）：只翻一页', flips().join() === '6', log);

/* ---------- 3. 鼠标滚轮 ---------- */
reset(); r = [wheel(1000, 120)];
one('鼠标滚轮一格：翻一页', flips().join() === '6' && r[0] === true, log);
reset(); play([120, 120], 1000, 40);
one('40 毫秒内连着两格：只翻一页', flips().join() === '6', log);
reset(); play([120, 120, 120], 1000, 500);
one('慢慢滚三格（每格隔 500 毫秒）：翻三页', flips().join() === '6,7,8', log);
reset(); play([120, 120, 120], 1000, 300);
one('滚得快一点（每格隔 300 毫秒）：翻页动画还没走完的那一格不接，翻两页', flips().join() === '6,7', log);
reset(); play([33.33, 33.33], 1000, 30);
one('一格只报 33 像素的鼠标（系统设成一次一行）：滚两格翻一页', flips().join() === '6', log);
reset(); r = [wheel(1000, 3, { mode: 1 })];
one('按「行」报滚动量的鼠标一格（3 行）：翻一页', flips().join() === '6' && r[0] === true, log);
reset(); r = [wheel(1000, 1, { mode: 2 })];
one('按「页」报的（一页）：翻一页', flips().join() === '6', log);
reset(); r = [wheel(1000, 0, { wheelDeltaY: -360 })];
one('deltaY 报 0、只有 wheelDeltaY 有数的浏览器：照样翻', flips().join() === '6', log);
reset(); r = [wheel(1000, 0, { dx: 80 }), wheel(1030, 0, { dx: 60 })];
one('触控板左右划（浏览器的前进 / 后退）：不翻、也不拦', log.length === 0 && r.every((x) => x === false), [log, r]);
reset(); r = [wheel(1000, 120, { target: new El(true) })];
one('鼠标正好停在旁边一个自己能滚的列表上：留给它滚，不翻页', log.length === 0 && r[0] === false, [log, r]);
reset(); r = [wheel(1000, 120, { target: new El(false) })];
one('旁边的列表不长、滚不动：照样翻页', flips().join() === '6' && r[0] === true, [log, r]);
reset(); play([120, 120, 120, 120], 1000, 50);
one('滚轮一格一格连着滚（每格 50 毫秒）：只翻一页', flips().join() === '6', log);

/* ---------- 4. 第一集 / 最后一集 / 翻页后的那一下锁 ---------- */
reset(0); play(track(125, 60, 0.9).map((d) => -d), 1000, 16);
one('第一集往上滑（回上一篇）：停在最前面，不报错', flips().join() === '' && Player.idx === 0, log);
reset(9); r = [wheel(1000, 120)];
one('最后一集往下：到刷完卡片（集数不变）', Player.atEnd === true && log.join() === 'end', log);
r = [wheel(2000, -120)];
one('刷完卡片往上：回到最后一集', Player.atEnd === false && log.join() === 'end,leave' && Player.idx === 9, log);
r = [wheel(3000, 120)];
one('刷完卡片上再往下：还是刷完卡片', Player.atEnd === true && log.join() === 'end,leave,end', log);
reset(); play(track(125, 60, 0.9), 1000, 16);
r = [wheel(1200, 120)]; // 翻页后 200 毫秒内又来一大下：翻页动画还没走完，不接
one('翻页动画没走完（420 毫秒内）又来一下：先不接', flips().join() === '6', log);
reset(); play([120, 120, 120, 120, 120], 1000, 100);
one('每 100 毫秒滚一格、连滚 5 格：翻页动画没走完的那几下不接，只翻一页', flips().join() === '6', log);
reset(); r = [wheel(1000, 120, { noStamp: true })];
one('事件没带时间（极老的浏览器）：按现在的时间算，照样翻', flips().join() === '6' && r[0] === true, log);

/* ---------- 5. 鼠标按着拖 ---------- */
const pe = (type, y, target = plain, extra = {}) => ({ type, pointerType: 'mouse', button: 0, pointerId: 1, clientX: 400, clientY: y, target, ...extra });
reset(); clock = 1000; Player.onDown(pe('pointerdown', 500));
for (let k = 1; k <= 10; k++) { clock = 1000 + k * 15; Player.onMove(pe('pointermove', 500 - k * 20)); }
clock = 1170; Player.onUp(pe('pointerup', 300));
one('按住鼠标往上拖 200 像素：下一篇', flips().join() === '6' && Player.drag === null, log);
reset(); clock = 1000; Player.onDown(pe('pointerdown', 300));
for (let k = 1; k <= 10; k++) { clock = 1000 + k * 15; Player.onMove(pe('pointermove', 300 + k * 20)); }
clock = 1170; Player.onUp(pe('pointerup', 500));
one('按住鼠标往下拖：上一篇', flips().join() === '4', log);
reset(); clock = 1000; Player.onDown(pe('pointerdown', 500));
clock = 1040; Player.onMove(pe('pointermove', 506)); clock = 1060; Player.onMove(pe('pointermove', 503));
clock = 1200; Player.onUp(pe('pointerup', 503));
one('手指只是抖了一下（不到 10 像素）：算点一下，不翻页', flips().length === 0 && !!Player.tapTimer, log);
reset(); clock = 1000; Player.onDown(pe('pointerdown', 500));
clock = 1200; Player.onMove(pe('pointermove', 470)); clock = 1600; Player.onUp(pe('pointerup', 470));
one('拖了 30 像素但很慢、也没拖过门槛：松手回弹，不翻页', flips().length === 0, log);
reset(); clock = 1000; const arrowsBtn = Object.assign(new El(false), { dataset: {} }); arrowsBtn.closest = (sel) => (sel.includes('.stage-arrows') ? arrowsBtn : null);
Player.onDown(pe('pointerdown', 400, arrowsBtn));
one('按在手机右边的圆按钮上：不算拖动（按钮自己接点击）', Player.drag === null);
reset(); clock = 1000; Player.onDown(pe('pointerdown', 400, plain, { pointerType: 'mouse', button: 2 }));
one('按的是鼠标右键：不算', Player.drag === null);

/* ---------- 6. 点「上滑看下一篇」 / 右边两个圆按钮 ---------- */
reset(); const hint = { dataset: { act: 'next' } };
Player.handleTap({ clientX: 10, clientY: 10 }, hint, null);
one('点一下「上滑看下一篇」：下一篇（不会被当成暂停）', flips().join() === '6' && !Player.tapTimer, log);
reset(); clock = 1000; Player.handleTap({ clientX: 10, clientY: 10 }, null, null);
one('点手机别的地方：还是暂停 / 继续', !!Player.tapTimer, log);
reset(0); Player.syncArrows();
const s0 = btnPrev.disabled === true && btnNext.disabled === false;
Player.idx = 3; Player.syncArrows();
const s1 = btnPrev.disabled === false && btnNext.disabled === false;
Player.atEnd = true; Player.syncArrows();
const s2 = btnPrev.disabled === false && btnNext.disabled === true;
Player.atEnd = false; Player.idx = 0; Player.syncArrows();
const s3 = btnPrev.disabled === true && btnNext.disabled === false;
one('右边两个圆按钮：第一集没有「上一篇」，刷完卡片上没有「下一篇」，其余都在', s0 && s1 && s2 && s3, [s0, s1, s2, s3]);
reset(); btnNext.dataset = { dir: 'next' }; btnPrev.dataset = { dir: 'prev' };
Player.goTo = function (i) { this.idx = i; log.push(i); };
Player.next(); const n1 = Player.idx === 6; clock += 500; Player.prev(); const n2 = Player.idx === 5;
one('圆按钮走的 next / prev：翻页后的那一下锁也管用', n1 && n2, [n1, n2, Player.idx]);

console.log(`\n上滑自测${bad ? `有 ${bad} 项没通过` : '全部通过'}。`);
process.exitCode = bad ? 1 : 0;
