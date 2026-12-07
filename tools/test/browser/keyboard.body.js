// 只用键盘把流程走一遍，加上面板的焦点、Esc、焦点回去、读屏念字幕、双击点赞的开关、快捷键的守卫。body of async (tab, fs, browser, mode)
// 按键是用脚本送进页面的（不靠自动化工具能不能送真按键）。
// 脚本送的按键没有浏览器自己的「默认动作」，所以在页面里替它做两样：Tab 把焦点挪到下一个能停的地方；回车、空格按原生按钮。
// 所以这里验的是这个应用自己的那部分：哪些地方能停焦点、快捷键、守卫、面板里的焦点、Esc、焦点回去。浏览器自己挪焦点那一步没有验到。

// 页面从哪来：跑的人给的 ORIGIN；没给就用原来的写法
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://localhost.:8766');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], bad = [];
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) bad.push(name + (detail !== undefined ? '：' + detail : '')); };
const ev = (fn, arg) => tab.playwright.evaluate(fn, arg);
const press = async (...keys) => { for (const k of keys) { await ev((o) => window.__press(o.k, o.shift), typeof k === 'string' ? { k } : { k: k[1], shift: true }); await sleep(110); } };
const active = () => ev(() => { const a = document.activeElement; if (!a) return 'null'; return (a.id ? '#' + a.id : a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className.trim() ? '.' + a.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (a.dataset && a.dataset.act ? '[act=' + a.dataset.act + ']' : ''); });
const isOn = (sel) => ev((s) => !!(document.activeElement && document.activeElement.matches && document.activeElement.matches(s)), sel);
// 一直「按 Tab」，直到焦点停在 sel 上；返回按了几下（-1 = 按了 max 下也没到）
const tabTo = async (sel, max = 70) => { for (let k = 0; k <= max; k++) { if (await isOn(sel)) return k; await press('Tab'); } return -1; };
const until = async (fn, ms) => { const t0 = Date.now(); for (;;) { const v = await ev(fn); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(250); } };
// 这个标签页现在不出帧（面板没在显示它）：入场动画会停在第一帧，「开始刷」一直是透明的。量之前先把有限的动画直接掰到画完的样子
const settle = async (wait) => { await sleep(wait || 150); await ev(() => { for (const an of document.getAnimations()) { const t = an.effect && an.effect.getComputedTiming(); if (an.playState === 'running' && t && t.iterations !== Infinity) { try { an.finish(); } catch (e) { /* 没法掰的就算了 */ } } } }); await sleep(60); };
const INSTALL = () => {
  window.__focusables = () => [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(canFocus); // 「停得上焦点」用的是页面自己那一条规矩
  window.__press = (key, shift) => {
    const t = document.activeElement || document.body;
    const notCancelled = t.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: !!shift, bubbles: true, cancelable: true }));
    if (key === 'Tab' && notCancelled) { // 浏览器的默认动作：焦点挪到下一个（Shift 按着就是上一个）；到了头绕回来
      const F = window.__focusables(), i = F.indexOf(document.activeElement), nx = F.length ? F[(i + (shift ? -1 : 1) + F.length) % F.length] : null;
      if (nx) nx.focus();
    } else if ((key === 'Enter' || key === ' ') && notCancelled && t.matches && t.matches('button, a[href], summary')) t.click(); // 原生按钮：回车、空格就是点它一下
    t.dispatchEvent(new KeyboardEvent('keyup', { key, shiftKey: !!shift, bubbles: true }));
  };
};
try {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await tab.goto(OR + '/?day8=' + Date.now() + '#/');
  await tab.playwright.waitForLoadState({ state: 'domcontentloaded' });
  await sleep(2200);
  await settle(400);
  await ev(INSTALL);
  // 1. 开屏页：按 Tab 焦点落在开屏页里（别的地方都隔开了）
  await press('Tab');
  ok('开屏页上按 Tab，焦点落在开屏页里', await ev(() => !!document.activeElement.closest('#start')), await active());
  ok('开屏页上别的地方隔开了（键盘走不进去）', await ev(() => document.getElementById('topbar').inert && document.getElementById('feed').inert));
  const k1 = await tabTo('#btnStart');
  ok('只按 Tab 就能走到「开始刷」', k1 >= 0, k1);
  await press('Enter');
  await sleep(1500); await settle();
  ok('回车开始刷', await ev(() => !document.body.classList.contains('pre-start') && App.view === 'feed'));
  out.push('Tab 走到「开始刷」按了 ' + k1 + ' 下');
  // 2. 刷刷页上的快捷键
  const idx0 = await ev(() => Player.idx);
  await press('ArrowDown'); await sleep(1100);
  ok('↓ 下一篇', (await ev(() => Player.idx)) === idx0 + 1, await ev(() => Player.idx));
  await press('ArrowUp'); await sleep(1100);
  ok('↑ 上一篇', (await ev(() => Player.idx)) === idx0);
  const liked = () => ev(() => App.isLiked(Player.ep().id)), saved = () => ev(() => App.isSaved(Player.ep().id));
  const l0 = await liked();
  await press('l'); ok('L 点赞', (await liked()) === !l0);
  await press('l'); ok('再按 L 取消点赞', (await liked()) === l0);
  const s0 = await saved();
  await press('s'); ok('S 稍后看', (await saved()) === !s0);
  await press('s'); ok('再按 S 取消', (await saved()) === s0);
  const m0 = await ev(() => Player.settings.mute);
  await press('m'); ok('M 关声音', (await ev(() => Player.settings.mute)) === !m0);
  await press('m'); ok('再按 M 开声音', (await ev(() => Player.settings.mute)) === m0);
  const p0 = await ev(() => Player.playing);
  await press(' ');
  ok('空格暂停/继续', (await ev(() => Player.playing)) !== p0);
  await press(' '); await sleep(200);
  ok('再按空格，回到原来的样子', (await ev(() => Player.playing)) === p0);
  await press('/'); await sleep(300);
  ok('/ 去搜索框', await isOn('#q'), await active());
  const li0 = await ev(() => Object.keys(App.likes).length), ep0 = await ev(() => Player.ep().id);
  await press('l', 's', 't', 'm', 'f', '?');
  ok('焦点在输入框里：l、s、t、m、f、? 都不触发', (await ev(() => Object.keys(App.likes).length)) === li0 && (await ev(() => Player.ep().id)) === ep0 && (await ev(() => $('#sheet').hidden && $('#keySheet').hidden && !Player.settings.mute)));
  ok('/ 去的是星球页上的搜索框（搜索在那儿）', (await ev(() => App.view)) === 'planets');
  await ev(() => { document.activeElement.blur(); App.showView('feed'); }); await sleep(900); await settle();
  // 焦点在按钮上按空格 = 按那个按钮，不是暂停
  await ev(() => { document.activeElement.blur(); const b = document.querySelector('.slide[data-pos="active"] .act.like'); b.focus(); });
  const pb = await ev(() => Player.playing), lb = await liked();
  await press(' '); await sleep(200);
  ok('焦点在点赞按钮上按空格：是点赞，不是暂停', (await liked()) !== lb && (await ev(() => Player.playing)) === pb, '点赞 ' + lb + ' → ' + (await liked()) + '；播放 ' + pb + ' → ' + (await ev(() => Player.playing)));
  // 3. 标题：Tab 走到它，回车打开详情（标题不是原生按钮，得应用自己响应回车）
  await ev(() => document.activeElement.blur());
  const k3 = await tabTo('.slide[data-pos="active"] .ttl[data-act="detail"]');
  ok('只按 Tab 能走到标题', k3 >= 0, k3);
  out.push('Tab 走到标题按了 ' + k3 + ' 下');
  await press('Enter'); await sleep(600);
  const sheetOpen = await ev(() => ({ open: !$('#sheet').hidden, a: document.activeElement && document.activeElement.id, label: document.querySelector('#sheet .sheet-panel').getAttribute('aria-label'), mode: App.sheetMode, top: $('#topbar').inert, tabs: document.querySelector('.tabbar').inert, me: document.getElementById('me').inert }));
  ok('标题上回车打开详情', sheetOpen.open && sheetOpen.mode === 'detail', JSON.stringify(sheetOpen));
  ok('焦点进了面板（落在关闭按钮上）', sheetOpen.a === 'sheetX', sheetOpen.a);
  ok('面板念得出是哪一篇的详情', /^论文详情：.+/.test(sheetOpen.label || ''), sheetOpen.label);
  ok('面板后面的界面隔开了', sheetOpen.top && sheetOpen.tabs && sheetOpen.me, JSON.stringify([sheetOpen.top, sheetOpen.tabs, sheetOpen.me]));
  // 焦点困在面板里：一直按 Tab，按到头再按就回到第一个；Shift+Tab 从第一个回到最后一个
  const F = await ev(() => window.__focusables().filter((el) => el.closest('#sheet .sheet-panel')).map((el) => (el.dataset ? Object.values(el.dataset).join(',') : '') + '|' + el.textContent.trim().slice(0, 12)));
  let inside = true;
  for (let k = 1; k < F.length; k++) { await press('Tab'); if (!(await ev(() => document.querySelector('#sheet .sheet-panel').contains(document.activeElement)))) inside = false; }
  ok('面板里 Tab 走了 ' + F.length + ' 个能停焦点的地方，焦点一直在面板里', inside && F.length >= 4, F.length);
  const lastA = await active();
  await press('Tab');
  ok('到最后一个再按 Tab，回到第一个', await isOn('#sheetX'), '最后一个是 ' + lastA + '，再按 Tab 到了 ' + (await active()));
  await ev(() => { const d = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className).split(/\s+/)[0]) + (el.dataset.act ? '[' + el.dataset.act + ']' : ''); window.__trap = null; const orig = window.__origTrap = App.trapTab; window.__items = [...document.querySelectorAll('#sheet button, #sheet [href], #sheet input, #sheet select, #sheet textarea, #sheet [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && !el.closest('[hidden]') && el.getClientRects().length).map(d); App.trapTab = function (e, box) { window.__trap = { shift: e.shiftKey, a: d(document.activeElement), first: d(window.__items[0] ? document.querySelector('#sheetX') : null), n: window.__items.length }; const r = orig.call(this, e, box); window.__trap.after = d(document.activeElement); window.__trap.cancelled = e.defaultPrevented; return r; }; });
  await press(['Shift', 'Tab']);
  await ev(() => { App.trapTab = window.__origTrap; });
  out.push('Shift+Tab 时：' + JSON.stringify(await ev(() => window.__trap)));
  ok('第一个上按 Shift+Tab，到最后一个', (await active()) === lastA, await active());
  await press('Escape'); await sleep(400);
  ok('Esc 关面板', await ev(() => $('#sheet').hidden));
  ok('关掉以后焦点回到标题上', await isOn('.slide[data-pos="active"] .ttl[data-act="detail"]'), await active());
  // 4. 文稿、快捷键表、术语
  await press('t'); await sleep(600);
  ok('T 打开文稿', await ev(() => !$('#sheet').hidden && App.sheetMode === 'script' && document.querySelector('#sheet .sheet-panel').getAttribute('aria-label') === '文稿'), await ev(() => App.sheetMode + ' ' + document.querySelector('#sheet .sheet-panel').getAttribute('aria-label')));
  await press('Escape'); await sleep(300);
  await press('?'); await sleep(600);
  ok('? 打开快捷键表', await ev(() => !$('#sheet').hidden && App.sheetMode === 'help' && document.querySelector('#sheet .sheet-panel').getAttribute('aria-label') === '键盘快捷键'), await active());
  ok('快捷键表里有键帽', (await ev(() => document.querySelectorAll('#sheet kbd').length)) >= 14, await ev(() => document.querySelectorAll('#sheet kbd').length));
  ok('快捷键表里的字不小于 14（看得清）', (await ev(() => parseFloat(getComputedStyle(document.querySelector('#sheet .key-list')).fontSize))) >= 14);
  await press('Escape'); await sleep(300);
  await press('Enter'); await sleep(500);
  ok('焦点还在标题上：回车又打开详情', await ev(() => !$('#sheet').hidden && App.sheetMode === 'detail'));
  const k5 = await tabTo('#sheet .term-chip');
  ok('面板里只按 Tab 能走到术语', k5 >= 0, k5);
  await press('Enter'); await sleep(500);
  ok('术语上回车：换成术语面板，念的是「术语」', await ev(() => App.sheetMode === 'term' && document.querySelector('#sheet .sheet-panel').getAttribute('aria-label') === '术语'), await ev(() => App.sheetMode));
  await press('Escape'); await sleep(400);
  ok('Esc 以后焦点还是回到标题', await isOn('.slide[data-pos="active"] .ttl[data-act="detail"]'), await active());
  // 「我的」里也能按 Tab 走到那张表，回车打开
  await ev(() => { document.activeElement.blur(); App.showView('me'); }); await sleep(900); await settle();
  const k6 = await tabTo('[data-keyhelp]');
  ok('「我的」里只按 Tab 能走到「键盘快捷键 · 看看」', k6 >= 0, k6);
  await press('Enter'); await sleep(500);
  ok('回车打开快捷键表', await ev(() => !$('#sheet').hidden && App.sheetMode === 'help'), await ev(() => App.sheetMode));
  await ev(() => App.renderMe()); await sleep(200); // 面板开着的时候这一页自己重画了（系统的声音列表晚到了就会这样）
  await press('Escape'); await sleep(300);
  ok('关掉以后焦点回到「看看」上（哪怕这一页中途重画过）', await isOn('[data-keyhelp]'), await active());
  await ev(() => App.renderMe()); await sleep(200);
  ok('「我的」自己重画（比如声音列表晚到了），停在上面的焦点不掉', await isOn('[data-keyhelp]'), await active());
  await ev(() => App.showView('feed')); await sleep(900); await settle();
  // 创作舱里「填 Key」的面板：焦点进去、Esc 关、焦点回到打开它的那个按钮上（关面板的时候创作舱会重画，按钮是新的，也得接回去）
  await ev(() => { document.activeElement.blur(); App.showView('studio'); }); await sleep(2600); await settle();
  { const r = await ev(() => { const b = document.querySelector('#studio [data-act="keys"]'); if (!b) return { noBtn: true }; b.focus(); b.click(); return { focused: document.activeElement === b }; });
    ok('创作舱里有打开「Key 设置」的按钮', !r.noBtn, JSON.stringify(r));
    if (!r.noBtn) {
      await sleep(400);
      ok('Key 面板打开，焦点落在它的关闭按钮上', await isOn('#keySheetX'), await active());
      ok('Key 面板后面的界面隔开了', await ev(() => document.getElementById('studio').inert && $('#topbar').inert));
      await press('Tab'); await press('Tab');
      ok('Key 面板里按 Tab，焦点留在面板里', await ev(() => document.getElementById('keySheet').contains(document.activeElement)), await active());
      await press('Escape'); await sleep(500);
      ok('Esc 关掉 Key 面板', await ev(() => $('#keySheet').hidden));
      ok('焦点回到「Key」那个按钮上（创作舱重画过，也接得回去）', await isOn('#studio [data-act="keys"]'), await active());
    }
  }
  await ev(() => App.showView('feed')); await sleep(900); await settle();
  // 5. 守卫：按住不放、输入法打字中、带 ⌘/Ctrl、可编辑的输入区——都不算快捷键
  const g = await ev(() => { const before = Object.keys(App.likes).length, i = Player.idx, fake = (o) => App.onKey(Object.assign({ target: document.body, preventDefault() {} }, o)); fake({ key: 'l', repeat: true }); const a = Object.keys(App.likes).length === before; fake({ key: 'l', isComposing: true }); const b = Object.keys(App.likes).length === before; fake({ key: 'l', ctrlKey: true }); const c = Object.keys(App.likes).length === before; fake({ key: 'ArrowDown', repeat: true }); const d = Player.idx === i; const ce = document.createElement('div'); ce.contentEditable = 'true'; document.body.appendChild(ce); ce.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true })); const e = Object.keys(App.likes).length === before; ce.remove(); const sl = document.createElement('div'); sl.tabIndex = 0; sl.setAttribute('role', 'slider'); document.body.appendChild(sl); sl.focus(); sl.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true })); const f = Object.keys(App.likes).length === before; sl.blur(); sl.remove(); return { a, b, c, d, e, f }; });
  ok('按住不放不连着点赞', g.a); ok('输入法打字中不抢', g.b); ok('带 Ctrl 的不抢', g.c); ok('按住 ↓ 不连翻', g.d); ok('可编辑的输入区里不抢', g.e); ok('焦点在滑块上不抢', g.f);
  // 6. 读屏软件念的那一句
  await ev(() => { if (!Player.playing) Player.toggle(); });
  let t1 = await until(() => (document.getElementById('srCap') || {}).textContent || '', 7000);
  if (t1 && t1.length >= 4) {
    ok('解说走到一句，念的那一句跟着有字了', true, t1);
    let t2 = null; for (const t0b = Date.now(); Date.now() - t0b < 12000 && !t2;) { const t = await ev(() => (document.getElementById('srCap') || {}).textContent || ''); if (t && t !== t1) t2 = t; else await sleep(250); }
    ok('下一句来了，念的那一句跟着换', !!(t2 && t2 !== t1), t1 + ' → ' + t2);
    out.push('念的两句：「' + t1.slice(0, 18) + '…」→「' + (t2 || '').slice(0, 18) + '…」');
    await ev(() => Player.applySettings({ captions: false }));
    const t3 = await until(() => ((document.getElementById('srCap') || {}).textContent === '' ? '空' : ''), 12000); // 换到下一句的时候才会清掉：等一等
    ok('关掉字幕，就不念了', t3 === '空', await ev(() => (document.getElementById('srCap') || {}).textContent));
    await ev(() => Player.applySettings({ captions: true }));
    out.push('（这一段是解说自己往前走的时候量的）');
  } else {
    // 这个标签页现在不出帧，解说不一定往前走：直接让播放器画第一句、第二句，看念的那一句跟不跟着换
    const r = await ev(() => { const i = Player.idx, rt = Player.rt.get(i), el = document.getElementById('srCap'); if (!rt || !rt.phrases || rt.phrases.length < 2) return null; rt.pi = -1; Player.renderCaptions(i, 0, true); const a = el.textContent; Player.renderCaptions(i, 1, true); const b = el.textContent; Player.applySettings({ captions: false }); rt.pi = -1; Player.renderCaptions(i, 2, true); const c = el.textContent; Player.applySettings({ captions: true }); return { a, b, c, p0: rt.phrases[0].t, p1: rt.phrases[1].t, p2: rt.phrases[2] ? rt.phrases[2].t : '' }; });
    ok('换一句解说，念的那一句跟着换成这一句', !!r && r.a === r.p0 && r.b === r.p1 && r.b !== r.a, JSON.stringify(r));
    ok('关掉字幕就不念了', !!r && r.c === '', r && r.c);
    if (r) out.push('（这一段是直接让播放器换句量的；解说自己往前走的那条路，这个标签页现在量不了）念的：「' + r.p0.slice(0, 16) + '…」→「' + r.p1.slice(0, 16) + '…」');
  }
  // 7. 双击点赞的开关
  ok('「双击点赞」默认是开的', await ev(() => Player.settings.dblLike !== false));
  await ev(() => App.showView('me')); await sleep(900); await settle();
  const sw = await ev(() => { const b = document.querySelector('.switch[data-set="dblLike"]'); if (!b) return null; const r = { before: b.getAttribute('aria-checked'), row: b.closest('.set-row').textContent.trim().slice(0, 24) }; b.click(); r.after = (document.querySelector('.switch[data-set="dblLike"]') || b).getAttribute('aria-checked'); return r; });
  ok('设置里有「双击点赞」的开关', !!sw, JSON.stringify(sw));
  ok('点一下就关上了', !!sw && sw.before === 'true' && sw.after === 'false' && (await ev(() => Player.settings.dblLike)) === false, JSON.stringify(sw));
  if (sw) out.push('开关那一行写着：' + sw.row);
  await ev(() => App.showView('feed')); await sleep(900); await settle();
  const tap = () => ev(() => { const st = document.querySelector('#stage'), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 260, clientY: 300, button: 0 }; st.dispatchEvent(new PointerEvent('pointerdown', o)); st.dispatchEvent(new PointerEvent('pointerup', o)); return Player.playing; });
  await ev(() => { if (!Player.playing) Player.toggle(); }); await sleep(400);
  const pa = await ev(() => Player.playing);
  const rightAway = await tap();
  ok('关掉以后：点一下画面立刻暂停（不用等）', rightAway !== pa, pa + ' → ' + rightAway);
  await ev(() => { if (!Player.playing) Player.toggle(); }); await sleep(400);
  await ev(() => Player.applySettings({ dblLike: true }));
  await ev(() => App.setLike(Player.ep().id, false)); await sleep(200);
  const pb2 = await ev(() => Player.playing), li2 = await liked();
  const waited = await tap();
  ok('开着的时候：点一下先等一下（看有没有第二下）', waited === pb2, pb2 + ' → ' + waited);
  await tap();
  ok('快速点两下：是点赞，暂停那一下收回去了', (await liked()) !== li2 && (await ev(() => Player.playing)) === pb2, '点赞 ' + li2 + ' → ' + (await liked()) + '；播放 ' + pb2 + ' → ' + (await ev(() => Player.playing)));
  await sleep(500);
  ok('点完过一会儿，播放状态没变', (await ev(() => Player.playing)) === pb2);
} catch (e) { bad.push('ERR ' + (e && e.stack || e)); }
out.push('检查了 ' + n + ' 项，没通过 ' + bad.length + ' 项');
for (const b of bad) out.push('  ✗ ' + b);
out.push('RESULT ' + JSON.stringify({ n, bad: bad.length }));
return out.join('\n');
