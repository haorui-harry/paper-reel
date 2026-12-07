// 一键生成的回归（接在全量回归之后跑：同一个标签页、同一份假服务、Worker 顶替的 requestAnimationFrame 还在）
const out = { steps: [], errors: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const step = async (name, fn, ms = 700) => {
  let r;
  try { r = await tab.playwright.evaluate(fn); } catch (e) { out.steps.push([name, 'EVAL-ERROR ' + e.message]); return null; }
  await sleep(ms);
  out.steps.push([name, r]);
  return r;
};
const waitUntil = async (name, fn, done, maxMs, tick = 1000) => {
  const t0 = Date.now(); let r = null;
  for (;;) { try { r = await tab.playwright.evaluate(fn); } catch (e) { out.steps.push([name, 'EVAL-ERROR ' + e.message]); return null; } if (done(r) || Date.now() - t0 > maxMs) break; await sleep(tick); }
  out.steps.push([name, r]); return r;
};
await tab.playwright.evaluate(() => {
  window.__errs = window.__errs || [];
  Studio.edit(Works.list[0].id);
  Studio.draft.video = null; Studio.prep = null;
  Studio.draft.stamps = Object.assign({}, Studio.draft.stamps, { script: Studio.stampScript(), video: '' }); // 讲解和论文是对得上的，只差成片
  Prep.clear(Studio.draft.id).then(() => Studio.renderAll());
});
await sleep(900);
await step('auto: before', () => ({ plan: Studio.plan(false), cta: document.querySelector('.st-gen [data-act="auto"]').textContent.trim(), sub: document.querySelector('.st-auto-sub').textContent }), 200);
await tab.playwright.evaluate(() => { document.querySelector('.st-gen [data-act="auto"]').click(); });
await sleep(900);
await step('auto: running', () => ({ on: Studio.auto && Studio.auto.on, step: Studio.auto && Studio.auto.step, busyClass: document.body.classList.contains('studio-busy'), stopBtn: !!document.querySelector('[data-act="auto-stop"]'), title: document.title, sub: document.querySelector('.st-auto-sub').textContent }), 200);
await waitUntil('auto: started', () => ({ on: Studio.auto && Studio.auto.on }), (r) => r && r.on === true, 20000, 300); // 先等它真的开始：没开始的时候 Studio.auto 是空的，不能当成「已经结束了」
const auto1 = await waitUntil('auto: run', () => ({ on: Studio.auto && Studio.auto.on, step: Studio.auto && Studio.auto.step, done: Studio.auto && Studio.auto.done, video: !!(Studio.draft.video && Studio.draft.video.url), works: Works.list.length }), (r) => r && !r.on, 60000, 1500);
await step('auto: finished', () => ({ plan: Studio.plan(false), row: document.querySelector('.st-gen-row').textContent, steps: [...document.querySelectorAll('.st-stp')].map((s) => s.className.replace('st-stp ', '')), status: document.getElementById('stStatusAuto').textContent, title: document.title, doneBtns: !!document.querySelector('.st-done-act'), focusDisabled: document.querySelector('.st-gen [data-act="auto"]').disabled }), 200);
await step('auto: edit abstract', () => { const el = document.querySelector('[data-f="paper.abstract"]'); el.focus(); el.value += ' One more sentence.'; el.dispatchEvent(new Event('input', { bubbles: true })); return 1; }, 900);
await step('auto: stale', () => ({ plan: Studio.plan(false), stale: !!document.querySelector('.st-stale'), sub: document.querySelector('.st-auto-sub').textContent, cta: document.querySelector('.st-gen [data-act="auto"]').textContent.trim(), focusKept: document.activeElement === document.querySelector('[data-f="paper.abstract"]') }), 200);
await step('auto: stale plan is what the button says', () => ({ plan: Studio.plan(false), cta: document.querySelector('.st-gen [data-act="auto"]').textContent.trim() }), 100);
await tab.playwright.evaluate(() => { document.querySelector('.st-gen [data-act="auto"]').click(); });
await waitUntil('auto: stop wait', () => ({ on: Studio.auto && Studio.auto.on, step: Studio.auto && Studio.auto.step }), (r) => r && r.on && r.step === 'video', 20000, 300);
await tab.playwright.evaluate(() => { const b = document.querySelector('[data-act="auto-stop"]'); if (b) b.click(); });
await waitUntil('auto: stopped', () => ({ on: Studio.auto && Studio.auto.on, stopped: Studio.auto && Studio.auto.stopped, plan: Studio.plan(false), status: document.getElementById('stStatusAuto').textContent, busy: Studio.busy.video }), (r) => r && !r.on, 8000, 400);
await step('auto: stopped state', () => ({ row: document.querySelector('.st-gen-row').textContent.trim(), title: document.title, busyClass: document.body.classList.contains('studio-busy'), why: Studio.plan(false).why }), 200);
await tab.playwright.evaluate(() => { document.querySelector('.st-gen [data-act="auto"]').click(); });
await waitUntil('auto: resume started', () => ({ on: Studio.auto && Studio.auto.on }), (r) => r && r.on === true, 20000, 300);
// 接着做完的路上，讲解重写过：存进星球之前有要当心的会停下来问一句（质量关）。照全量回归的做法选「继续」，记下问了几次
const gates = [];
for (let i = 0; i < 80; i++) {
  const g = await tab.playwright.evaluate(() => ({ gate: Studio.gate, text: (document.querySelector('#stGate') || {}).innerText || '', go: !!document.querySelector('#stGate [data-act="qa-go"]'), on: Studio.auto ? Studio.auto.on : null, video: !!(Studio.draft.video && Studio.draft.video.url) }));
  if (g.gate === 'qa' && g.go) { gates.push(g.text.replace(/\s+/g, ' ').slice(0, 160)); await tab.playwright.evaluate(() => document.querySelector('#stGate [data-act="qa-go"]').click()); await sleep(700); continue; }
  if (g.gate === 'sample' && !!(await tab.playwright.evaluate(() => !!document.querySelector('#stGate [data-act="gate-skip"]')))) { gates.push('样片'); await tab.playwright.evaluate(() => document.querySelector('#stGate [data-act="gate-skip"]').click()); await sleep(700); continue; }
  if (!g.gate && g.on === false) break;
  await sleep(1000);
}
out.steps.push(['auto: resume gates', gates]);
const resumed = await waitUntil('auto: resume', () => ({ on: Studio.auto && Studio.auto.on, done: Studio.auto && Studio.auto.done, video: !!(Studio.draft.video && Studio.draft.video.url), works: Works.list.length, gate: Studio.gate, qaAuto: !!Studio.qaAuto, hasGen: !!document.querySelector('.st-gen [data-act="auto"]') }), (r) => r && !r.on && !r.gate, 60000, 1500);
await step('auto: fresh again', async () => ({ plan: Studio.plan(false), row: document.querySelector('.st-gen-row').textContent.trim(), title: document.title, prepKeys: await IDB.run('readonly', (s) => s.getAllKeys()).then((k) => (k || []).filter((x) => String(x).indexOf('prep:') === 0).length) }), 200);
await step('auto: force redo offered', () => ({ force: !!document.querySelector('[data-act="auto-force"]'), disabled: document.querySelector('.st-gen [data-act="auto"]').disabled }), 100);
out.errors = await tab.playwright.evaluate(() => (window.__errs || []).slice());
return out;
