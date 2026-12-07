/* ============================================================
 * 宇宙狗 · 页面自检
 * ------------------------------------------------------------
 * 网址带上 ?selftest=1 才会加载、才会跑（平时不占首屏）。
 * 在页面里把该通的都过一遍：数据读得出来、每一集画得出来、术语都对得上、
 * 面板开得开关得上、本机的存储读写得进。
 * 结果放在 window.__selftest，也在控制台打一份。
 * ============================================================ */
const Selftest = {
  async run() {
    const t0 = performance.now(), fails = [];
    let n = 0;
    const none = (arr) => Array.isArray(arr) && arr.length === 0; // 「一个都没有」才算过（空清单本身是真值）
    const ok = (name, cond, detail) => { n++; if (!cond) fails.push({ name, detail: detail === undefined ? null : detail }); return !!cond; };
    const group = async (title, fn) => { try { await fn(); } catch (e) { ok(title, false, String(e && e.message || e)); } };

    await group('数据', async () => {
      const list = Data.list;
      ok('一集都读得出来', Array.isArray(list) && list.length > 0, list.length);
      const ids = new Set();
      let dup = [], noAlbum = [], badScene = [], badSong = [], notFound = [];
      for (const ep of list) {
        if (!ep || typeof ep.id !== 'string') { badScene.push('(没有编号)'); continue; }
        if (ids.has(ep.id)) dup.push(ep.id);
        ids.add(ep.id);
        if (Data.byId(ep.id) !== ep) notFound.push(ep.id);
        if (!Data.album(ep.album)) noAlbum.push(ep.id);
        if (!(typeof ep.title_zh === 'string' && ep.title_zh && Array.isArray(ep.scenes) && ep.scenes.length && ep.scenes.every((s) => s && typeof s.t === 'string' && typeof s.n === 'string'))) badScene.push(ep.id);
        const L = ep.lyrics;
        if (L != null && !(Array.isArray(L.lines) && L.lines.length && L.lines.every((pair) => Array.isArray(pair) && pair.length === 2) && isFinite(L.lineSecs) && L.lineSecs > 0)) badSong.push(ep.id);
      }
      ok('没有重复的编号', none(dup), dup); ok('每一集都归在一颗存在的星球上', none(noAlbum), noAlbum);
      ok('每一集按编号都找得到', none(notFound), notFound);
      ok('每一集的标题、分镜都齐', none(badScene), badScene); ok('带歌的每一集，歌词都是齐的', none(badSong), badSong);
    });

    await group('渲染', async () => {
      const bad = [], noTitle = [];
      const plain = (s) => String(s || '').replace(/[*#`]/g, '');
      for (const [i, ep] of Data.list.entries()) {
        try {
          const el = Player.buildSlide(ep, i);
          const ttl = el.querySelector('.ttl');
          if (!(ttl && el.querySelector('.captions .cap.cur') && el.querySelector('.prog') && el.querySelector('.rail'))) bad.push(ep.id);
          else if (ttl.textContent.indexOf(plain(ep.title_zh)) < 0) noTitle.push(ep.id);
        } catch (e) { bad.push(ep.id + '：' + (e && e.message || e)); }
      }
      ok('每一集都画得出来（' + Data.list.length + ' 集）', none(bad), bad.slice(0, 5));
      ok('画出来的标题就是这一集的标题', none(noTitle), noTitle.slice(0, 5));
    });

    await group('术语', async () => {
      const missing = new Set();
      let linked = 0;
      for (const ep of Data.list) {
        const html = Glossary.link(ep.scenes.map((s) => s.n).join(' '));
        for (const m of html.matchAll(/data-term="([^"]+)"/g)) { linked++; if (!Glossary.byId.has(m[1])) missing.add(m[1]); }
        Glossary.in([ep.title_zh, ep.title_en].join(' '));
      }
      ok('解说里的术语都对得上词表', missing.size === 0, [...missing].slice(0, 8));
      ok('解说里认得出术语（' + linked + ' 处）', linked > 0, linked);
      const see = [];
      for (const t of Glossary.byId.values()) for (const id of t.see || []) if (!Glossary.byId.has(id)) see.push(t.id + ' → ' + id);
      ok('「相关术语」指到的词都在', none(see), see.slice(0, 8));
    });

    await group('本机存储', async () => {
      const key = '__selftest', FULL = 'cosmodog:' + key, BAD = 'cosmodog:bad';
      const keepBad = localStorage.getItem(BAD), keepN = store.bad.length;
      try {
        ok('写得进、读得出', store.set(key, { a: 1, b: 'x' }) && store.get(key, null).a === 1);
        localStorage.setItem(FULL, '{不是 json');
        const d = store.get(key, { a: 0 });
        ok('存成乱码的：读回默认值，并且记下来（页面打开完会说一声）', d.a === 0 && store.bad.length === keepN + 1 && store.name(key).length > 0);
        localStorage.setItem(FULL, '"只是一段文字"');
        ok('该是清单却成了文字的：读回默认值', Array.isArray(store.get(key, [])) && store.get(key, []).length === 0);
        localStorage.setItem(FULL, '{"rate":"很快","captions":"是的","mute":1}');
        const s = store.get(key, { rate: 1, captions: true, mute: false });
        ok('字段类型不对的：换回默认值', s.rate === 1 && s.captions === true && s.mute === false, JSON.stringify(s));
        let idb = '';
        try { const b = new Blob(['宇宙狗'], { type: 'text/plain' }); await IDB.set('selftest', b); const got = await IDB.get('selftest'); idb = got && got.size === b.size ? 'ok' : '读回来的不对'; await IDB.del('selftest'); } catch (e) { idb = String(e && e.message || e); }
        ok('成片、配音放的那个仓库打得开、写得进', idb === 'ok', idb);
        ok('「本机空间」算得出来', typeof Room !== 'undefined' && typeof (await Room.usage()).junk === 'number');
      } finally {
        try { localStorage.removeItem(FULL); if (keepBad == null) localStorage.removeItem(BAD); else localStorage.setItem(BAD, keepBad); } catch (e) { /* 擦不干净就算了 */ }
        store.bad.length = keepN;
      }
    });

    await group('面板', async () => {
      const ep = Data.list.find((x) => x.source !== 'creator') || Data.list[0], pre = document.body.classList.contains('pre-start');
      const modes = [['detail', () => App.openSheet(ep)], ['script', () => App.openScript(ep)], ['terms', () => App.openTerms()], ['about', () => App.openAbout()], ['help', () => App.openHelp()]];
      for (const [mode, open] of modes) {
        try {
          open();
          await new Promise((r) => setTimeout(r, 60));
          const panel = document.querySelector('#sheet .sheet-panel');
          ok('面板「' + mode + '」开得了：看得见、有名字、焦点在里面、面板外的东西隔开了', !$('#sheet').hidden && App.sheetMode === mode && !!panel.getAttribute('aria-label') && document.querySelector('#sheet').contains(document.activeElement) && $('#start').inert && $('#topbar').inert, document.activeElement && document.activeElement.id);
          App.closeSheet();
          ok('面板「' + mode + '」关得上，后面的东西放回来了' + (pre ? '（开屏页还盖着：顶栏照旧隔开）' : ''), $('#sheet').hidden && !$('#start').inert && $('#topbar').inert === pre, $('#topbar').inert);
        } catch (e) { ok('面板「' + mode + '」', false, String(e && e.message || e)); try { App.closeSheet(); } catch (e2) { /* 关不上也没办法 */ } }
      }
    });

    await group('设置和备份', async () => {
      ok('语速在 0.5～2 倍之间', Player.settings.rate >= 0.5 && Player.settings.rate <= 2, Player.settings.rate);
      let b = '';
      try { if (typeof Backup === 'undefined' || typeof Backup.build !== 'function') b = '没有备份功能'; else { const o = await Backup.build(); if (!o || typeof o !== 'object') b = '备份是空的'; } } catch (e) { b = String(e && e.message || e); }
      ok('备份做得出来', b === '', b);
      let noKey = '';
      try { const o = await Backup.build(), kept = JSON.parse((o.data && o.data.bad) || '[]'); if (Object.keys(o.data).some((k) => k.indexOf('keys:') === 0) || kept.some((x) => /^keys:/.test(String(x && x.key)))) noKey = '备份里带着 Key'; } catch (e) { noKey = String(e && e.message || e); }
      ok('备份文件里不带 Key（留底的那一串里也不带）', noKey === '', noKey);
    });

    const res = { ok: !fails.length, n, fails, ms: Math.round(performance.now() - t0), eps: Data.list.length, at: new Date().toISOString() };
    window.__selftest = res;
    for (const f of fails) console.error('宇宙狗 自检 ✗ ' + f.name + (f.detail ? '：' + JSON.stringify(f.detail) : ''));
    console.log('宇宙狗 自检 ' + (res.ok ? '通过' : '没通过') + '：' + n + ' 项，' + (fails.length ? fails.length + ' 项没过，' : '') + res.ms + ' 毫秒（' + res.eps + ' 集）。结果在 window.__selftest');
    return res;
  },
};
