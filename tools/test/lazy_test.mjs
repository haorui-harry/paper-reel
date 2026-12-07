#!/usr/bin/env node
/* ============================================================
 * 宇宙狗 · 用到才加载的那一块（创作舱）的自测（不联网、不开浏览器）
 * ------------------------------------------------------------
 *   1. 按顺序加载、同时叫几次只加载一遍、加载过了就不再加载
 *   2. 中途没加载成：下一次再试，已经加载成功的那几个不重来
 *   3. 定帧的小工具：动画直接落到画完的样子
 *
 *       node tools/test/lazy_test.mjs
 * ============================================================ */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const one = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + JSON.stringify(detail).slice(0, 320)}`); if (!ok) bad++; };
const tick = () => new Promise((r) => setTimeout(r, 5));

/** 假的页面：appendChild 把脚本记下来，下一个节拍告诉它成功还是失败。fail：这个文件头几次加载不成（之后网络好了） */
const page = (fail = {}) => {
  const left = Object.assign({}, fail), added = [];
  const document = { createElement: () => ({}), head: { appendChild: (s) => { added.push(s.src); setTimeout(() => (left[s.src]-- > 0 ? s.onerror(new Error('网络')) : s.onload()), 0); } } };
  const src = readFileSync(join(ROOT, 'js/util.js'), 'utf8');
  const { Lazy, settleAnims } = new Function('document', src + '\nreturn { Lazy, settleAnims };')(document);
  return { Lazy, settleAnims, added };
};
const STUDIO = ['js/compose.js', 'js/export.js', 'js/studio.js'];
const outcome = (p) => p.then(() => 'ok', (e) => 'err:' + e.message);

/* ---------- 1. 顺序、只加载一遍 ---------- */
{
  const { Lazy, added } = page();
  const p1 = Lazy.studio(), p2 = Lazy.studio();
  one('还没加载的时候：不算「有了」', Lazy.has('studio') === false);
  const r = await Promise.all([outcome(p1), outcome(p2)]);
  one('同时叫两次：都等着同一回加载，三个文件各只加了一次、顺序是合成 → 导出 → 页面', r.join() === 'ok,ok' && added.join() === STUDIO.join(), { r, added });
  one('加载过了：算「有了」，再叫也不会再加文件', Lazy.has('studio') === true && (await outcome(Lazy.studio())) === 'ok' && added.length === 3, added);
  one('index.html 里不再带着这三个脚本（不然等于白延后）', !/<script src="js\/(compose|export|studio)\.js">/.test(readFileSync(join(ROOT, 'index.html'), 'utf8')));
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8'), order = ['js/creator.js', 'js/voice.js', 'js/render.js', 'js/app.js', 'js/depth.js'].map((f) => html.indexOf('src="' + f + '"'));
  one('留在首屏的脚本顺序没乱', order.every((i) => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]), order);
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  one('离线缓存里照旧预存着这三份（装过一次之后，进创作舱不用等）', STUDIO.every((f) => sw.includes('"' + f + '"')) && readFileSync(join(ROOT, 'tools/release.mjs'), 'utf8').includes("f.endsWith('.js')"));
}
{
  const { Lazy, added } = page();
  const a = Lazy.load('a', ['x.js']), b = Lazy.load('b', ['y.js']);
  one('两组互不影响', (await outcome(a)) === 'ok' && (await outcome(b)) === 'ok' && Lazy.has('a') && Lazy.has('b') && added.join() === 'x.js,y.js', added);
}

/* ---------- 2. 没加载成 ---------- */
{
  const { Lazy, added } = page({ 'js/export.js': 1 });
  const first = await outcome(Lazy.studio());
  one('中间一个没加载成：这一组不算加载好，报的是哪一个文件', first === 'err:没加载出来：js/export.js' && Lazy.has('studio') === false, first);
  const second = await outcome(Lazy.studio());
  one('再试一次：只补没加载成的（合成那一份已经成功，不重来——同一个脚本跑两遍会报重复定义）', second === 'ok' && added.join() === ['js/compose.js', 'js/export.js', 'js/export.js', 'js/studio.js'].join(), added);
}
{
  const { Lazy, added } = page({ 'js/compose.js': 1 });
  const first = await outcome(Lazy.studio()), afterFirst = added.length;
  const second = await outcome(Lazy.studio());
  one('第一个就没加载成：后面的先不加（后面的要用到前面的）；再试一次从头来', first === 'err:没加载出来：js/compose.js' && afterFirst === 1 && second === 'ok' && added.length === 4, { first, afterFirst, added });
  one('加载好了以后 pending 里不留东西', Object.keys(Lazy.pending).length === 0 && Object.keys(Lazy.here).length === 3);
}

/* ---------- 3. 定帧 ---------- */
{
  const { settleAnims } = page();
  const calls = [], el = { style: { setProperty: (k, v) => calls.push(k + ':' + v) } }, el2 = { style: { setProperty: (k, v) => calls.push('2 ' + k + ':' + v) } };
  const anim = (target, last) => ({ effect: { target, getKeyframes: () => [{ opacity: '0', offset: 0, easing: 'ease-in' }, last] } });
  settleAnims({ getAnimations: () => [anim(el, { opacity: '0.5', transform: 'translateY(0px)', offset: 1, easing: 'linear', composite: 'replace' }), anim(el, { strokeDashoffset: '0', offset: 1 }), anim(el2, { opacity: '1', offset: 1 }), { effect: null }] });
  one('每一块画面上的动画都落到最后一帧的样子（只写样式，不写 offset / easing 这些不是样式的键）', calls.sort().join('|') === '2 opacity:1|opacity:0.5|strokeDashoffset:0|transform:translateY(0px)', calls);
  settleAnims({ getAnimations: () => [] });
  one('没有动画的时候什么都不动', calls.length === 4);
  const render = readFileSync(join(ROOT, 'js/render.js'), 'utf8'), studio = readFileSync(join(ROOT, 'js/studio.js'), 'utf8');
  one('播放器的定帧和创作舱的预览用的是同一个（播放器不等创作舱加载）', render.includes('settleAnims(slide);') && !render.includes('Studio.') && studio.includes('settle(root) { settleAnims(root); }'));
  const app = readFileSync(join(ROOT, 'js/app.js'), 'utf8');
  one('页面这边：进创作舱走 openStudio；没加载好不去碰 Studio；没加载出来有「再试一次」；页面闲下来会悄悄备好（省流量模式不备）', app.includes("if (v === 'studio') this.openStudio(after);") && app.includes("if (v !== 'studio' && Lazy.has('studio')) Studio.stopPreview();") && app.includes('data-x="studio-retry"') && app.includes('this.studioWake(); this.studioWarm();') && /navigator\.connection && navigator\.connection\.saveData/.test(app) && app.split('Studio.init();').length === 2);
}

console.log(bad ? `\n延后加载的自测有 ${bad} 项没通过。` : '延后加载的自测全部通过。');
process.exit(bad ? 1 : 0);
