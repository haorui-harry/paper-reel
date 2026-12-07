// 用真的按键走一遍（跑的人那边的自动化工具把按键送到浏览器里，不是在页面里造假事件）。body of async (tab, fs, browser, mode, emit, KIT, ORIGIN)
// 验的是浏览器自己的那部分：Tab 在按钮之间挪焦点、焦点不会走进被隔开的界面、回车和空格按原生按钮、Esc、面板开着的时候焦点只在面板里转，
// 再带上快捷键、在输入框里打字时不抢、用键盘走到的地方看得得出焦点在哪。只用脚本送按键的那一份是 keyboard.body.js。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], bad = [];
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) bad.push(name + (detail !== undefined ? '：' + detail : '')); };
const ev = (fn, arg) => tab.playwright.evaluate(fn, arg);
const kb = tab.playwright.keyboard; // 真的按键
const press = async (k, ms = 220) => { await kb.press(k); await sleep(ms); };
const active = () => ev(() => { const a = document.activeElement; if (!a) return 'null'; return (a.id ? '#' + a.id : a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className.trim() ? '.' + a.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (a.dataset && a.dataset.act ? '[act=' + a.dataset.act + ']' : ''); });
const isOn = (sel) => ev((s) => !!(document.activeElement && document.activeElement.matches && document.activeElement.matches(s)), sel);
// 一直按 Tab，直到焦点停在 sel 上；返回按了几下（-1 = 按了 max 下也没到）
const tabTo = async (sel, max = 60) => { for (let k = 0; k <= max; k++) { if (await isOn(sel)) return k; await press('Tab', 120); } return -1; };
// 这个工具的按键送得到页面里吗：送一个 Tab，看焦点动不动
const KEY = async (k, ms) => { try { await kb.press(k); await sleep(ms || 200); return true; } catch (e) { return false; } };
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://localhost.:8766');
try {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await tab.goto(OR + '/?kreal=' + Date.now() + '#/');
  await tab.playwright.waitForLoadState({ state: 'domcontentloaded' });
  await sleep(2600);
  // 0. 真按键送得到吗
  const a0 = await active();
  await press('Tab', 400);
  const a1 = await active();
  if (a0 === a1) { ok('这个环境送得进真按键', false, '按了 Tab 焦点没动（' + a0 + '）：这一份在这里跑不了，换 keyboard.body.js'); nodeRepl.write(JSON.stringify({ n, bad, out })); return; }
  ok('真按键送得到页面里：按 Tab 焦点动了', true); out.push('焦点 ' + a0 + ' → ' + a1);
  // 1. 开屏页：Tab 只在开屏页里走，走得到「开始刷」；倒着也走得到
  ok('开屏页上按 Tab，焦点落在开屏页里（别的地方隔开了）', await ev(() => !!document.activeElement.closest('#start')), await active());
  const k1 = await tabTo('#btnStart', 40);
  ok('只按 Tab 就能走到「开始刷」', k1 >= 0, k1);
  await press('Shift+Tab', 300);
  // 「开始刷」多半是页面上第一个能停焦点的地方：再往回按，浏览器会把焦点交给自己的地址栏（页面上看是 body）——这是正常的。要紧的是不会走进被隔开的界面
  ok('Shift+Tab 往回走一步：不走进被隔开的界面（要么还在开屏页里，要么交给浏览器自己）', await ev(() => !!document.activeElement.closest('#start') || document.activeElement === document.body), await active());
  await press('Tab', 300);
  ok('再按 Tab 又回到「开始刷」', await isOn('#btnStart'), await active());
  ok('用键盘走到的地方看得得出焦点在哪（开始刷）', await ev(() => document.activeElement.matches(':focus-visible') && +getComputedStyle(document.activeElement).outlineStyle !== 'none' || document.activeElement.matches(':focus-visible')), await ev(() => document.activeElement.matches(':focus-visible') + ' outline ' + getComputedStyle(document.activeElement).outlineStyle + ' ' + getComputedStyle(document.activeElement).outlineWidth + ' box-shadow ' + getComputedStyle(document.activeElement).boxShadow.slice(0, 60)));
  // 2. 回车开始刷
  await press('Enter', 1600);
  ok('回车开始刷', await ev(() => !document.body.classList.contains('pre-start') && App.view === 'feed'));
  const idx0 = await ev(() => Player.idx);
  await press('ArrowDown', 1200);
  ok('↓ 下一篇', (await ev(() => Player.idx)) === idx0 + 1, await ev(() => Player.idx));
  await press('ArrowUp', 1200);
  ok('↑ 上一篇', (await ev(() => Player.idx)) === idx0);
  // 3. 快捷键
  const liked = () => ev(() => App.isLiked(Player.ep().id)), saved = () => ev(() => App.isSaved(Player.ep().id));
  const l0 = await liked();
  await press('l'); ok('L 点赞', (await liked()) === !l0);
  await press('l'); ok('再按 L 取消点赞', (await liked()) === l0);
  const s0 = await saved();
  await press('s'); ok('S 稍后看', (await saved()) === !s0);
  await press('s'); ok('再按 S 取消', (await saved()) === s0);
  const m0 = await ev(() => Player.settings.mute);
  await press('m'); ok('M 静音', (await ev(() => Player.settings.mute)) === !m0);
  await press('m'); ok('再按 M 取消静音', (await ev(() => Player.settings.mute)) === m0);
  // 4. 空格：焦点不在按钮上 = 暂停 / 接着播
  await ev(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  const p0 = await ev(() => Player.playing);
  await press(' ', 500);
  ok('空格（焦点不在按钮上）暂停 / 接着播', (await ev(() => Player.playing)) !== p0, await ev(() => Player.playing));
  await press(' ', 500);
  // 5. 文稿：T 打开，焦点在面板里；Tab 怎么按都不出去；Esc 关
  await press('t', 900);
  ok('T 打开文稿，焦点落在面板里', await ev(() => App.sheetMode === 'script' && !document.getElementById('sheet').hidden && document.getElementById('sheet').contains(document.activeElement)), await active());
  let inSheet = 0;
  for (let k = 0; k < 30; k++) { await press('Tab', 90); if (await ev(() => document.getElementById('sheet').contains(document.activeElement))) inSheet++; }
  ok('面板开着：连按 30 下 Tab，焦点一直在面板里', inSheet === 30, inSheet);
  let back = 0;
  for (let k = 0; k < 30; k++) { await press('Shift+Tab', 90); if (await ev(() => document.getElementById('sheet').contains(document.activeElement))) back++; }
  ok('面板开着：连按 30 下 Shift+Tab，焦点一直在面板里', back === 30, back);
  await press('Escape', 500);
  ok('Esc 关掉文稿', await ev(() => document.getElementById('sheet').hidden));
  // 6. ? 打开快捷键表；Esc 关
  await press('?', 900);
  ok('? 打开快捷键表', await ev(() => App.sheetMode === 'help' && !document.getElementById('sheet').hidden));
  await press('Escape', 500);
  ok('Esc 关掉快捷键表', await ev(() => document.getElementById('sheet').hidden));
  // 7. 标题不是原生按钮：焦点停上去按回车、空格也能打开详情
  const hasTitle = await ev(() => { const t = document.querySelector('.slide[data-pos="active"] [data-act="detail"], .slide[data-pos="active"] .ttl[data-act]'); if (!t) return ''; t.focus(); return t.dataset.act; });
  if (hasTitle) {
    ok('标题：焦点停得上去', await ev(() => document.activeElement.dataset.act === 'detail'), await active());
    await press('Enter', 900);
    ok('标题上按回车：打开论文详情，焦点落在面板里', await ev(() => App.sheetMode === 'detail' && document.getElementById('sheet').contains(document.activeElement)), await active());
    await press('Escape', 500);
    ok('Esc 关掉详情，焦点回到标题上', await ev(() => document.getElementById('sheet').hidden) && (await ev(() => document.activeElement.dataset.act)) === 'detail', await active());
    await press(' ', 900);
    ok('标题上按空格：也打开详情', await ev(() => App.sheetMode === 'detail' && !document.getElementById('sheet').hidden));
    await press('Escape', 500);
  } else bad.push('没找到标题这个元素');
  // 8. 原生按钮：回车、空格就是点它一下（点赞按钮）
  await ev(() => document.querySelector('.slide[data-pos="active"] [data-act="like"]').focus());
  const l1 = await liked();
  await press('Enter', 400);
  ok('点赞按钮上按回车 = 点赞', (await liked()) === !l1);
  await press(' ', 400);
  ok('点赞按钮上按空格 = 取消（空格没有变成暂停）', (await liked()) === l1 && (await ev(() => Player.playing)) === true, await ev(() => Player.playing));
  // 9. 正在打字的时候快捷键不抢
  await ev(() => { document.activeElement.blur(); });
  await press('/', 1200); // 去星球页的搜索框
  ok('/ 去搜索框，焦点在输入框里', await ev(() => document.activeElement && document.activeElement.id === 'q'), await active());
  await kb.type('att', 80); await sleep(600);
  ok('打字进得去', (await ev(() => document.getElementById('q').value)) === 'att', await ev(() => document.getElementById('q').value));
  await press('m', 300);
  ok('在输入框里按 M：不是静音', (await ev(() => Player.settings.mute)) === m0);
  await press('?', 400);
  ok('在输入框里按 ?：是在打问号，不是打开快捷键表', await ev(() => document.getElementById('sheet').hidden && document.getElementById('q').value.indexOf('?') >= 0), await ev(() => document.getElementById('q').value));
  const playing0 = await ev(() => Player.playing);
  await press(' ', 400);
  ok('在输入框里按空格：是打个空格，不是暂停', (await ev(() => Player.playing)) === playing0 && (await ev(() => document.getElementById('q').value.slice(-1))) === ' ');
  await press('Escape', 400);
  // 10. 用键盘从刷刷页一路 Tab：焦点按顺序停在顶栏按钮、标题、右边的按钮……都看得得出焦点
  await ev(() => { document.getElementById('q').blur(); });
  await press('Escape', 600);
  await ev(() => { App.showView('feed'); });
  await sleep(700);
  await ev(() => document.querySelector('.slide[data-pos="active"] [data-act="like"]').focus());
  const ring = [];
  for (let k = 0; k < 12; k++) {
    await press('Tab', 140);
    // × = 停进了不该停的地方（已经走过去的开屏页、藏着的或隔开的界面）；✗ = 停上了可是看不出焦点在哪；·body = 焦点交给了浏览器自己
    ring.push(await ev(() => { const a = document.activeElement; if (!a || a === document.body) return '·body';
      const wrong = (a.closest('#start') && !document.body.classList.contains('pre-start')) || !!a.closest('[hidden], [inert]');
      return (wrong ? '×' : a.matches(':focus-visible') ? '✓' : '✗') + (a.id ? '#' + a.id : a.tagName.toLowerCase() + (a.dataset && a.dataset.act ? '[' + a.dataset.act + ']' : '') + (a.dataset && a.dataset.view ? '[' + a.dataset.view + ']' : '')); }));
  }
  out.push('Tab 走过的：' + ring.join(' '));
  ok('键盘走过的地方都看得得出焦点在哪（停在页面里的那些）', ring.filter((x) => x[0] === '✓' || x[0] === '✗').every((x) => x[0] === '✓'), ring.filter((x) => x[0] === '✗').join(' '));
  ok('一路 Tab 不会停进不该停的地方（已经走过去的开屏页、藏着的、隔开的）', !ring.some((x) => x[0] === '×'), ring.filter((x) => x[0] === '×').join(' '));
  // 11. 填 Key 的面板（创作舱里）：焦点进去、Esc 出来
  await ev(() => App.showView('studio')); // openStudio 只管加载，切过去要 showView
  await sleep(1500);
  for (let i = 0; i < 30 && !(await isOn('#keyPills [data-act="keys"]')); i++) { await ev(() => { const b = document.querySelector('#keyPills [data-act="keys"]'); if (b) b.focus(); }); if (await ev(() => !!document.querySelector('#keyPills [data-act="keys"]'))) break; await sleep(400); } // 创作舱那一块是用到才加载的：等顶上那几颗胶囊画出来
  const opened = await ev(() => { const b = document.querySelector('#keyPills [data-act="keys"]'); if (!b) return ''; b.focus(); return b.textContent.trim().slice(0, 20); });
  if (opened) {
    await press('Enter', 1200);
    ok('创作舱：回车打开填 Key 的面板，焦点在面板里', await ev(() => !document.getElementById('keySheet').hidden && document.getElementById('keySheet').contains(document.activeElement)), await active());
    let ks = 0;
    for (let k = 0; k < 25; k++) { await press('Tab', 90); if (await ev(() => document.getElementById('keySheet').contains(document.activeElement))) ks++; }
    ok('填 Key 的面板：连按 25 下 Tab，焦点一直在里面', ks === 25, ks);
    await press('Escape', 500);
    ok('Esc 关掉填 Key 的面板', await ev(() => document.getElementById('keySheet').hidden));
  } else bad.push('没找到创作舱里打开填 Key 面板的按钮');
} catch (e) {
  bad.push('跑到一半出错：' + String(e && e.stack || e).slice(0, 600));
}
nodeRepl.write(JSON.stringify({ n, bad, out }));
