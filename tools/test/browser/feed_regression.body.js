// 全量回归：从第一次打开开始，把每个页面和主要操作走一遍，收集所有报错

// 页面从哪来：跑的人给的 ORIGIN；没给就用原来的写法
const OR = (typeof ORIGIN === 'string' && ORIGIN ? ORIGIN.replace(/\/+$/, '') : 'http://127.0.0.1:8766');

const out = { steps: [], errors: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const step = async (name, fn, ms = 700) => {
  let r;
  try { r = await tab.playwright.evaluate(fn); } catch (e) { out.steps.push([name, 'EVAL-ERROR ' + e.message]); return null; }
  await sleep(ms);
  out.steps.push([name, r]);
  return r;
};
const errs = async () => tab.playwright.evaluate(() => (window.__errs || []).slice());
await tab.goto(OR + "/?reg=" + Date.now());
await tab.playwright.waitForLoadState({ state: "domcontentloaded" });
await tab.playwright.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('cosmodog'); });
await tab.goto(OR + "/?reg=" + Date.now() + "#/");
await tab.playwright.waitForLoadState({ state: "domcontentloaded" });
await sleep(2500);
await tab.playwright.evaluate(() => {
  window.__errs = [];
  window.addEventListener('error', (e) => window.__errs.push('error: ' + (e.message || '') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
});
await step('fresh open', () => ({ eps: Data.list.length, albums: Object.keys(ALBUMS).length, cur: Player.ep().id, hash: location.hash, preStart: document.body.classList.contains('pre-start'), dock: [...document.querySelectorAll('#dockPlanets .dock-it')].map((x) => x.querySelector('.dock-t').textContent).join('|') }));
// 点「开始」
out.startTap = await tab.playwright.evaluate(() => { const b = document.querySelector('#btnStart'); if (!b) return 'no button'; b.click(); return 'clicked'; });
await sleep(2600);
await step('after start tap', () => ({ overlayHidden: document.querySelector('#start').classList.contains('hide'), preStart: document.body.classList.contains('pre-start'), blocked: Narrator.blocked, started: Player.started, playing: Player.playing, gestured: Narrator.gestured, mode: Narrator.cur && (Narrator.cur.u ? 'system' : 'timer'), hint: !document.querySelector('#soundHint').hidden }));
await step('next ×2', async () => { Player.next(); await new Promise((r) => setTimeout(r, 900)); Player.next(); await new Promise((r) => setTimeout(r, 900)); return { cur: Player.ep().id, idx: Player.idx, hash: location.hash }; }, 600);
await step('prev', async () => { Player.prev(); await new Promise((r) => setTimeout(r, 900)); return { cur: Player.ep().id, idx: Player.idx }; }, 600);
await step('like / save / follow', () => { Player.like(true); Player.save(); Player.follow(); return { liked: App.isLiked(Player.ep().id), saved: App.isSaved(Player.ep().id), followed: App.isFollowed(Player.ep().album) }; });
await step('pause / resume / seek', async () => { Player.toggle(); const p = Player.playing; await new Promise((r) => setTimeout(r, 500)); Player.toggle(); Player.seekTo(0.5); await new Promise((r) => setTimeout(r, 500)); return { pausedWas: !p, playing: Player.playing, scene: Player.rt.get(Player.idx).scene }; }, 600);
await step('detail sheet', async () => { App.openSheet(Player.ep()); await new Promise((r) => setTimeout(r, 200)); const t = document.querySelector('#sheetBody').innerText; const r = { open: !document.querySelector('#sheet').hidden, hasQuad: t.includes('四格看懂'), why: (document.querySelector('#sheetBody .sh-why') || {}).textContent }; App.closeSheet(); return r; });
await step('share sheet', async () => { App.openShare(Player.ep()); await new Promise((r) => setTimeout(r, 200)); const r = { mode: App.sheetMode, link: App.sheetLink, buttons: [...document.querySelectorAll('#sheetBody .share-b')].map((b) => b.textContent.trim()) }; App.closeSheet(); return r; });
await step('nope + undo', async () => { const ep = Data.list.find((e) => e.album !== 'mine' && e.id !== Player.ep().id); App.openSheet(ep); await new Promise((r) => setTimeout(r, 150)); document.querySelector('#sheetBody [data-x="nope"]').click(); await new Promise((r) => setTimeout(r, 150)); const a = !!Reco.data.nope[ep.id]; App.openSheet(ep); await new Promise((r) => setTimeout(r, 150)); document.querySelector('#sheetBody [data-x="nope"]').click(); await new Promise((r) => setTimeout(r, 150)); App.closeSheet(); return { nope: a, undone: !Reco.data.nope[ep.id] }; });
await step('song mode', async () => { Player.startSong(Player.idx); await new Promise((r) => setTimeout(r, 2500)); const r = { song: Player.songOn(), hash: location.hash }; Player.stopSong(Player.idx, true, true); await new Promise((r) => setTimeout(r, 800)); r.after = { song: Player.songOn(), playing: Player.playing }; return r; }, 400);
await step('planets view', async () => { App.showView('planets'); await new Promise((r) => setTimeout(r, 300)); const r = { hash: location.hash, cards: document.querySelectorAll('.pl-card').length, rows: document.querySelectorAll('.pl-ep').length }; document.querySelector('[data-more]') && document.querySelector('[data-more]').click(); r.rowsOpen = document.querySelectorAll('.pl-ep').length; r.cta = [...document.querySelectorAll('.pl-cta')].map((b) => b.textContent.trim()).slice(0, 12); return r; });
await step('search', async () => { App.query = 'lora'; App.renderPlanets(); await new Promise((r) => setTimeout(r, 200)); const r = { hits: document.querySelectorAll('#searchRes .pl-ep').length, header: (document.querySelector('#searchRes .sr-h') || {}).textContent }; App.query = ''; App.renderPlanets(); return r; });
await step('go planet from list', async () => { const b = document.querySelector('.pl-cta[data-id]'); b.click(); await new Promise((r) => setTimeout(r, 1200)); return { view: App.view, cur: Player.ep().id, hash: location.hash }; }, 400);
await step('songs view', async () => { App.showView('songs'); await new Promise((r) => setTimeout(r, 400)); const r = { hash: location.hash, tabs: document.querySelectorAll('#songTabs [data-tab]').length, rows: document.querySelectorAll('#songList .song-it').length, cards: document.querySelectorAll('.sd-card').length }; const t = document.querySelector('#songTabs [data-tab]:nth-child(2)'); t.click(); await new Promise((r) => setTimeout(r, 200)); r.rowsTab = document.querySelectorAll('#songList .song-it').length; return r; });
await step('open song from list', async () => { const b = document.querySelector('#songList .song-it[data-id]'); const id = b.dataset.id; b.click(); await new Promise((r) => setTimeout(r, 2200)); const r = { id, cur: Player.ep() && Player.ep().id, song: Player.songOn(), view: App.view, hash: location.hash }; Player.stopSong(Player.idx, true, true); return r; }, 300);
await step('me view', async () => { App.showView('me'); await new Promise((r) => setTimeout(r, 300)); const r = { hash: location.hash, rows: document.querySelectorAll('#meBody .set-row').length, cards: document.querySelectorAll('#meBody .card').length, text: document.querySelector('#meBody .profile .name').textContent }; return r; });
await step('settings toggles', async () => { const sw = document.querySelector('#meBody .switch[data-set="captions"]'); const before = sw.getAttribute('aria-checked'); sw.click(); await new Promise((r) => setTimeout(r, 100)); const after = Player.settings.captions; document.querySelector('#meBody .switch[data-set="captions"]').click(); await new Promise((r) => setTimeout(r, 100)); return { before, after, restored: Player.settings.captions }; });
await step('about sheet', async () => { document.querySelector('[data-about]').click(); await new Promise((r) => setTimeout(r, 200)); const r = { mode: App.sheetMode, open: !document.querySelector('#sheet').hidden, hasPrivacy: document.querySelector('#sheetBody').innerText.includes('隐私') }; App.closeSheet(); return r; });
await step('voice sheet', async () => { document.querySelector('[data-voice]').click(); await new Promise((r) => setTimeout(r, 200)); const r = { mode: App.sheetMode, fields: [...document.querySelectorAll('#sheetBody [data-v]')].map((x) => x.dataset.v).join(',') }; const sel = document.querySelector('#sheetBody select[data-v="provider"]'); sel.value = 'openai'; sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 200)); r.afterProvider = { provider: Voice.cfg.provider, base: Voice.cfg.baseUrl, model: Voice.cfg.model }; Voice.useProvider('siliconflow'); App.closeSheet(); return r; });
await step('backup build', async () => { const bk = await Backup.build(); return { fmt: bk.format, keys: Object.keys(bk.data).length, works: bk.works.length, noKey: !Object.keys(bk.data).some((k) => /^keys/.test(k)) }; });
await step('studio view', async () => { App.showView('studio'); await new Promise((r) => setTimeout(r, 600)); const r = { hash: location.hash, hasEditor: !!document.querySelector('#studioBody'), inputs: document.querySelectorAll('#studioBody [data-f]').length, hasAuthor: !!document.querySelector('#studioBody [data-profile="name"]'), text: (document.querySelector('#studioBody') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 160) }; return r; }, 400);
await step('studio sample', async () => { const b = document.querySelector('#studioBody [data-act="sample"]'); if (!b) return { noSample: true }; b.click(); await new Promise((r) => setTimeout(r, 800)); return { title: Studio.draft.ep.title_zh || Studio.draft.paper.title, scenes: Studio.draft.ep.scenes.length, keyNote: (document.querySelector('#studioBody') || {}).innerText.includes('Key') }; }, 400);
await step('studio save own work', async () => { const d = Studio.draft; const base = Data.byId('gan'); d.ep.scenes = JSON.parse(JSON.stringify(base.scenes)); d.ep.title_zh = '回归测试作品'; d.ep.lyrics = JSON.parse(JSON.stringify(base.lyrics)); d.paper = { title: base.title_en, arxiv: base.arxiv, year: base.year }; Studio.persist(); await new Promise((r) => setTimeout(r, 500)); return { works: Works.list.length, mine: Data.episodesOf('mine').length }; }, 400);
await step('play own work', async () => { const w = Works.list[0]; App.openEpisode(w.ep.id); await new Promise((r) => setTimeout(r, 1500)); const r = { cur: Player.ep().id, who: whoName(Player.ep()), hud: (document.querySelector('.slide[data-pos="active"] .hud .chip') || {}).textContent }; return r; }, 300);
await step('share own work', async () => { App.openShare(Player.ep()); await new Promise((r) => setTimeout(r, 200)); const r = { buttons: [...document.querySelectorAll('#sheetBody .share-b')].map((b) => b.textContent.trim()), link: App.sheetLink.slice(0, 40) }; App.closeSheet(); return r; });
await step('work link round trip', async () => { const w = Works.list[0]; const payload = await Shares.pack(w); const id = w.ep.id; await Works.remove(id); App.refreshEpisodes(); location.hash = '#/w/' + payload; await new Promise((r) => setTimeout(r, 1800)); const r = { imported: Works.list.length, cur: Player.ep().id, shared: Works.list[0] && Works.list[0].shared, hash: location.hash }; await Works.remove(Works.list[0].id); App.refreshEpisodes(); return r; }, 200);
await step('deep link ep', async () => { location.hash = '#/ep/cot'; await new Promise((r) => setTimeout(r, 1500)); return { cur: Player.ep().id, focus: Reco.focus }; }, 200);
await step('deep link album', async () => { location.hash = '#/a/reason'; await new Promise((r) => setTimeout(r, 1500)); return { focus: Reco.focus, first: Player.eps[0].id, cur: Player.ep().id, replay: document.querySelector('#btnReplay').textContent }; }, 200);
await step('for-you + replay', async () => { App.startFeed({}); await new Promise((r) => setTimeout(r, 1200)); const a = { focus: Reco.focus, replay: document.querySelector('#btnReplay').textContent, reasons: [...document.querySelectorAll('#nextList .next-it small')].map((x) => x.textContent).slice(0, 5) }; Player.goTo(Player.eps.length - 1, true); await new Promise((r) => setTimeout(r, 900)); Player.enterEnd(); await new Promise((r) => setTimeout(r, 300)); a.endVisible = !document.querySelector('#endcard').hidden; App.replay(); await new Promise((r) => setTimeout(r, 1500)); a.afterReplay = { playing: Player.playing, atEnd: Player.atEnd, cur: Player.ep().id }; return a; }, 200);
await step('end of feed + hash views', async () => { location.hash = '#/songs'; await new Promise((r) => setTimeout(r, 500)); const v1 = App.view; location.hash = '#/me'; await new Promise((r) => setTimeout(r, 500)); const v2 = App.view; history.back(); await new Promise((r) => setTimeout(r, 600)); return { v1, v2, back: App.view, hash: location.hash }; }, 200);

// ---- 创作舱出片（直连视频模型，用假服务）。有的环境里标签页不出帧（面板没在显示它）：录制靠 requestAnimationFrame 走，不出帧就录不完。
//      所以先试一试出一帧要多久；不出帧的话，用 Worker 定时器顶替 requestAnimationFrame 把录制跑完。出帧正常的环境不要顶替：那样反而会把页面拖死 ----
const waitUntil = async (name, fn, done, maxMs, tick = 1000) => {
  const t0 = Date.now(); let r = null;
  for (;;) { try { r = await tab.playwright.evaluate(fn); } catch (e) { out.steps.push([name, 'EVAL-ERROR ' + e.message]); return null; } if (done(r) || Date.now() - t0 > maxMs) break; await sleep(tick); }
  out.steps.push([name, r]); return r;
};
await tab.playwright.evaluate(() => { localStorage.setItem('cosmodog:keys:llm', JSON.stringify({ provider: 'siliconflow', baseUrl: 'http://127.0.0.1:8787/v1', model: 'mock', apiKey: 'test' })); localStorage.setItem('cosmodog:keys:video', JSON.stringify({ provider: 'dashscope', baseUrl: 'http://127.0.0.1:8788', model: 'wan2.7-t2v', apiKey: 'test-video-key' })); });
await tab.goto(OR + "/?reg=" + Date.now() + "#/studio");
await tab.playwright.waitForLoadState({ state: "domcontentloaded" });
await sleep(2500);
await tab.playwright.evaluate(() => new Promise((done) => {
  window.__errs = window.__errs || [];
  window.addEventListener('error', (e) => window.__errs.push('error: ' + (e.message || '') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  let begun = false, n = 0;
  const t0 = performance.now();
  const go = () => { if (begun) return; begun = true; document.querySelector('#studioBody [data-act="sample"]').click(); done(window.__rafHack ? '顶替了' : '出帧正常'); };
  const hack = () => { // 顶替：每 33 毫秒把排队的都叫一遍
    if (begun) return; window.__rafHack = true;
    const w = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(1), 33)"], { type: 'text/javascript' })));
    const q = [];
    window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
    w.onmessage = () => { const now = performance.now(); const c = q.splice(0); c.forEach((cb) => { try { cb(now); } catch (e) { /* 一帧里出的错不影响后面的 */ } }); };
    go();
  };
  const tick = () => { n++; if (n >= 3) go(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setTimeout(() => { if (n < 3) hack(); }, 1500);
}));
await sleep(800);
await step('video: pills + empty state', () => ({ pills: [...document.querySelectorAll('#keyPills .st-pill')].map((p) => p.textContent.trim()), empty: (document.querySelector('.st-vempty') || {}).textContent, cta: document.querySelector('#studioBody [data-act="gen-video"]').textContent }), 200);
await tab.playwright.evaluate(() => { document.querySelector('#studioBody [data-act="gen-video"]').click(); });
// 新用户第一次出画面：先停下来看样片；讲解里有论文里找不到出处的数字：出画面之前再问一次。回归里都选「继续」
const gates = [];
for (let i = 0; i < 14; i++) {
  await sleep(700);
  const g = await tab.playwright.evaluate(() => ({ gate: Studio.gate, video: !!Studio.draft.video, running: !!Studio.busy.video, skip: !!document.querySelector('#stGate [data-act="gate-skip"]'), go: !!document.querySelector('#stGate [data-act="qa-go"]') }));
  if (g.gate === 'sample' && g.skip) { gates.push('sample'); await tab.playwright.evaluate(() => { document.querySelector('#stGate [data-act="gate-skip"]').click(); }); continue; }
  if (g.gate === 'qa' && g.go) { gates.push('qa'); await tab.playwright.evaluate(() => { document.querySelector('#stGate [data-act="qa-go"]').click(); }); continue; }
  if (!g.gate && (g.running || g.video)) break;
}
await tab.playwright.evaluate('window.__gates = ' + JSON.stringify(gates));
await step('video: gates on the way', () => window.__gates, 100);
const v = await waitUntil('video: direct pipeline', () => ({ busy: Studio.busy.video, composing: Studio.composing, p: Studio.prog ? +Studio.prog.p.toFixed(2) : null, text: Studio.prog ? Studio.prog.text : null, status: Studio.status.video, type: Studio.statusType.video, scenes: Studio.draft.ep.scenes.length, video: Studio.draft.video ? { local: !!Studio.draft.video.local, seconds: Studio.draft.video.seconds, mime: Studio.draft.video.mime, model: Studio.draft.video.model, provider: Studio.draft.video.provider, poster: (Studio.draft.video.poster || '').slice(0, 22) } : null, el: !!document.querySelector('#stVideoEl'), btn: document.querySelector('#studioBody [data-act="gen-video"]').textContent }), (r) => r && !r.busy && !!r.video, 60000);
const vd = await step('video: player + duration', async () => { const m = document.createElement('video'); m.muted = true; m.preload = 'metadata'; m.src = Studio.draft.video.url; await new Promise((res) => { m.onloadedmetadata = res; setTimeout(res, 2500); }); return { dur: String(m.duration).slice(0, 8), w: m.videoWidth, h: m.videoHeight, size: await (await fetch(Studio.draft.video.url)).blob().then((b) => b.size), btns: [...document.querySelectorAll('.st-vbtns .st-mini')].map((b) => b.textContent.trim()), meta: (document.querySelector('.st-video .st-h small') || {}).textContent }; }, 300);
await step('video: save + works tag', async () => { document.querySelector('#studioBody [data-act="save"]').click(); await new Promise((r) => setTimeout(r, 500)); if (Studio.gate === 'qa') { document.querySelector('#stGate [data-act="qa-go"]').click(); await new Promise((r) => setTimeout(r, 700)); } const w = Works.list[0]; return { saved: !!w, local: !!w.video.local, storedHasUrl: 'url' in ((JSON.parse(localStorage.getItem('cosmodog:works'))[0] || {}).video || {}), tag: !!document.querySelector('.st-work.cur .st-tag.vid'), videoBtn: !!document.querySelector('.st-work [data-act="work-video"]'), status: Studio.status.save }; }, 200);
await step('video: key sheet (video tab)', async () => { Studio.openKeys('video'); await new Promise((r) => setTimeout(r, 250)); const r = { options: [...document.querySelectorAll('#keySheetBody select[data-key="provider"] option')].map((o) => o.textContent), rows: [...document.querySelectorAll('#keySheetBody .ks-row > span:first-child')].map((x) => x.textContent), lead: (document.querySelector('#keySheetBody .ks-lead') || {}).textContent.slice(0, 30) }; document.querySelector('#keySheetBody [data-act="ks-test"]').click(); await new Promise((r) => setTimeout(r, 1200)); r.test = (document.querySelector('#keySheetBody .ks-res') || {}).textContent; Studio.closeKeys(); return r; }, 200);
await step('video: switch to agent contract', async () => { Video.save({ provider: 'agent', baseUrl: 'http://127.0.0.1:8788', model: '', apiKey: 'test-video-key' }); Studio.renderAll(); await new Promise((r) => setTimeout(r, 200)); document.querySelector('#studioBody [data-act="gen-video"]').click(); return { direct: Video.direct(), pill: document.querySelector('#keyPills .st-pill:nth-child(2)').textContent.trim() }; }, 200);
const ag = await waitUntil('video: agent pipeline', () => ({ busy: Studio.busy.video, job: Studio.draft.videoJob ? Studio.draft.videoJob.id : null, status: Studio.status.video, video: Studio.draft.video ? { remote: !!Studio.draft.video.remote, url: Studio.draft.video.url, expires: !!Studio.draft.video.expiresAt } : null, src: (document.querySelector('#stVideoEl') || {}).src }), (r) => r && !r.busy && !!r.video, 40000, 600);
await step('video: download name (agent)', async () => { const a = HTMLAnchorElement.prototype.click, got = {}; HTMLAnchorElement.prototype.click = function () { got.name = this.download; got.href = this.href.slice(0, 10); HTMLAnchorElement.prototype.click = a; }; await Studio.downloadVideo(); return got; }, 200);
await step('video: agent video replaces local one → local file cleaned', () => new Promise((res) => { const id = Studio.draft.id, q = indexedDB.open('cosmodog', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { const db = q.result, r = db.transaction('kv').objectStore('kv').getKey('video:' + id); r.onsuccess = () => { db.close(); res({ idbKey: r.result === undefined ? 'gone' : 'still there' }); }; }; }));
await step('video: wrong key → clear error', async () => { Video.save({ provider: 'dashscope', apiKey: 'wrong-key' }); Studio.showVideo = false; Studio.renderAll(); await new Promise((r) => setTimeout(r, 200)); document.querySelector('#studioBody [data-act="gen-video"]').click(); return { started: !!Studio.busy.video }; }, 100);
await waitUntil('video: wrong key result', () => ({ busy: Studio.busy.video, status: Studio.status.video, type: Studio.statusType.video }), (r) => r && !r.busy && !!r.status, 20000, 500);
await step('video: restore key', () => { Video.save({ apiKey: 'test-video-key' }); return { ok: Video.ready() }; }, 100);

// 成片全屏：按钮在；真全屏被拒时退回页面内全屏（铺满窗口）；再点退出
await step('video: fullscreen on', () => { const b = document.querySelector('#studio .vp-fs'); if (!b) return 'NO-FS-BUTTON'; window.__rfs = Element.prototype.requestFullscreen; Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('stub')); }; b.click(); return { label: b.textContent }; }, 600);
await step('video: fullscreen state', () => { const p = document.getElementById('stVPhone'); const r = p.getBoundingClientRect(); return { vfs: Studio.vfs, open: p.matches(':popover-open'), full: Math.abs(Math.round(r.width) - innerWidth) <= 1 && Math.abs(Math.round(r.height) - innerHeight) <= 1, label: p.querySelector('.vp-fs').textContent }; }, 100);
await step('video: fullscreen off', () => { document.querySelector('#studio .vp-fs').click(); return 1; }, 600);
await step('video: fullscreen off state', () => { Element.prototype.requestFullscreen = window.__rfs; delete window.__rfs; const p = document.getElementById('stVPhone'); const r = p.getBoundingClientRect(); return { vfs: Studio.vfs, theater: document.body.classList.contains('vtheater'), small: Math.round(r.width) < innerWidth, label: p.querySelector('.vp-fs').textContent }; }, 100);

await sleep(800);
out.errors = await errs();
out.final = await tab.playwright.evaluate(() => ({ view: App.view, hash: location.hash, eps: Data.list.length }));
return out;
