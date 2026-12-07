/* ============================================================
 * 宇宙狗 · 创作能力：Key、文本模型、视频生成模型、歌曲生成、作品仓库
 * ------------------------------------------------------------
 * 纯前端直连：Key 只保存在这台设备的浏览器里，请求由浏览器直接
 * 发给你选择的服务商，不经过本站，也不经过任何第三方服务器。
 * 视频也一样：一镜一段画面直接向视频模型要（阿里云百炼、硅基流动），
 * 在浏览器里拼成一条（js/compose.js）。站长另外部署了视频 agent 的话，
 * 也可以交给它出片（见下面 Video 上的说明）。
 * 生成的歌曲音频存在浏览器 IndexedDB 里（localStorage 放不下）。
 * ============================================================ */

/** 本脚本的地址：动态加载 pdf.js 时按它来算相对路径 */
const CREATOR_SRC = (document.currentScript && document.currentScript.src) || location.href;

/** 「我的星球」：用户自己做的集都在这颗星球上 */
const MINE_ALBUM = {
  id: 'mine', title: '我的星球', sub: '自己做的论文短视频', blurb: '在创作舱里把一篇论文做成一条视频：宇宙狗帮你写讲解、出片，还可以生成一首真歌。',
  color: '#FF6FA8', color2: '#FFB3D1', ink: '#fff', planet: ['#FFD9E8', '#FF5C9A', '#4A0A2A'],
};

/* ---------- IndexedDB 键值仓库 ---------- */
const IDB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      let q;
      try { q = indexedDB.open('cosmodog', 1); } catch (e) { rej(e); return; }
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  },
  async run(mode, fn) {
    this.db = this.db || await this.open();
    return new Promise((res, rej) => {
      const t = this.db.transaction('kv', mode), r = fn(t.objectStore('kv'));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('浏览器的地方不够，存不进去'));
    });
  },
  /** 存不进去、是因为浏览器的地方不够：先把早就用不着的清掉（删掉的作品、不要了的稿子留下的文件），再存一次 */
  async set(k, v) {
    try { return await this.run('readwrite', (s) => s.put(v, k)); }
    catch (e) {
      const why = String((e && e.name) || '') + ' ' + String((e && e.message) || '');
      if (typeof Room === 'undefined' || !/quota|地方不够/i.test(why)) throw e;
      const freed = await Room.sweep();
      if (!freed.n) throw e;
      const r = await this.run('readwrite', (s) => s.put(v, k));
      if (typeof toast === 'function') toast('浏览器的地方不够了：清掉了 ' + freed.n + ' 份早就用不着的文件（' + Room.mb(freed.bytes) + '），这次存上了', 5000);
      return r;
    }
  },
  get(k) { return this.run('readonly', (s) => s.get(k)); },
  del(k) { return this.run('readwrite', (s) => s.delete(k)); },
};

/** 从一段成片里截一张封面图（和出片时截的是同一种画法）。截不出来就给空的 */
function posterFrom(blob) {
  return new Promise((res) => {
    let done = false, url = '';
    const fin = (p) => { if (done) return; done = true; if (url) URL.revokeObjectURL(url); res(p || ''); };
    try {
      const v = document.createElement('video');
      url = URL.createObjectURL(blob);
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = () => { try { fin(thumb(v)); } catch (e) { fin(''); } };
      v.onerror = () => fin('');
      v.src = url;
      setTimeout(() => fin(''), 8000);
    } catch (e) { fin(''); }
  });
}

/** 本机上存着的文件（浏览器的仓库里）各有多大、是谁的。
 *  钥匙的样子：prep:<编号>、prep:<编号>:c3 / :v3（第 3 镜的画面 / 配音）、video:<编号>、song:<编号>、song-pending:<编号> */
const Room = {
  KEY: /^(prep|video|song|song-pending):([a-z0-9]+)/,
  mb(n) { return n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; },
  gb(n) { return (n / 1073741824).toFixed(n >= 10737418240 ? 0 : 1) + ' GB'; },
  /** [钥匙, 字节数]。只数大小，不把文件整个读出来 */
  async list() {
    const out = [];
    try {
      await IDB.run('readonly', (s) => {
        const q = s.openCursor();
        q.onsuccess = (e) => { const c = e.target.result; if (!c) return; const v = c.value; out.push([String(c.key), v == null ? 0 : typeof v === 'object' && typeof v.size === 'number' ? v.size : String(JSON.stringify(v)).length * 2]); c.continue(); };
      });
    } catch (e) { /* 仓库打不开就当什么都没存 */ }
    return out;
  },
  /** 还在的作品、还在的稿子的编号：这些的文件不能当垃圾 */
  live() {
    const ids = new Set(Works.list.map((w) => w.id));
    const d = store.get('studio-draft', null);
    if (d && typeof d === 'object' && typeof d.id === 'string') ids.add(d.id);
    return ids;
  },
  /** 早就用不着的：删掉的作品、不要了的稿子留下的文件。清了没有任何影响 */
  async sweep() {
    const live = this.live(), junk = (await this.list()).filter(([k]) => { const m = this.KEY.exec(k); return !!m && !live.has(m[2]); });
    for (const [k] of junk) { try { await IDB.del(k); } catch (e) { /* 删不掉就算了 */ } }
    return { n: junk.length, bytes: junk.reduce((s, x) => s + x[1], 0) };
  },
  /** 各类各占多大。doneIds：已经出好片、成片存在本机的那几集（它们的中间文件是可以清的） */
  async usage() {
    const live = this.live(), u = { junk: 0, prepDone: 0, prepLive: 0, video: 0, song: 0, videos: 0, songs: 0, doneIds: [] };
    for (const [k, n] of await this.list()) {
      const m = this.KEY.exec(k);
      if (!m) continue;
      if (!live.has(m[2])) { u.junk += n; continue; }
      if (m[1] === 'video') { u.video += n; u.videos++; }
      else if (m[1] === 'song') { u.song += n; u.songs++; }
      else { const w = Works.get(m[2]); if (w && w.video && w.video.local) { u.prepDone += n; if (!u.doneIds.includes(m[2])) u.doneIds.push(m[2]); } else u.prepLive += n; }
    }
    return u;
  },
  /** 把出好片那几集的中间文件清掉（成片不动）。返回清掉多少字节 */
  async dropPrep(ids) {
    let bytes = 0;
    for (const id of ids) {
      const mine = (await this.list()).filter(([k]) => { const m = this.KEY.exec(k); return !!m && m[1] === 'prep' && m[2] === id; });
      if (!mine.length) continue;
      bytes += mine.reduce((s, x) => s + x[1], 0);
      try { await Prep.clear(id); } catch (e) { /* 删不掉就算了 */ }
    }
    return bytes;
  },
};

/* ---------- 各家服务商的官网和「获取 API Key」的页面 ----------
 * 地址都是各家官方文档指向的那个（2026 年 12 月逐个核对过）。Key 设置里用它给用户指路。 */
const KEY_SITES = {
  deepseek: { name: 'DeepSeek 开放平台', site: 'https://platform.deepseek.com/', keyUrl: 'https://platform.deepseek.com/api_keys' },
  dashscope: { name: '阿里云百炼控制台', site: 'https://www.aliyun.com/product/bailian', keyUrl: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key' },
  siliconflow: { name: '硅基流动', site: 'https://siliconflow.cn/', keyUrl: 'https://cloud.siliconflow.cn/account/ak' },
  openrouter: { name: 'OpenRouter', site: 'https://openrouter.ai/', keyUrl: 'https://openrouter.ai/keys' },
  mureka: { name: 'Mureka 开放平台', site: 'https://platform.mureka.cn/', keyUrl: 'https://platform.mureka.cn/' }, // 没有单独的 Key 页面：登录后在 Dashboard 的「API Keys」标签页
  elevenlabs: { name: 'ElevenLabs', site: 'https://elevenlabs.io/', keyUrl: 'https://elevenlabs.io/app/settings/api-keys' },
  openai: { name: 'OpenAI 平台', site: 'https://platform.openai.com/', keyUrl: 'https://platform.openai.com/api-keys' },
};

/** 「去官网获取 Key」的链接：这家有官网地址才显示 */
function keySiteLink(preset, text = '还没有 Key？去官网获取') {
  if (!preset || !preset.keys || !preset.keys.keyUrl) return '';
  return `<a class="ks-get" href="${esc(preset.keys.keyUrl)}" target="_blank" rel="noopener noreferrer">${icon('external', 13)}${esc(text)}</a>`;
}

/* ---------- 文本模型（OpenAI 兼容的 /chat/completions） ---------- */
const LLM_PRESETS = {
  deepseek: { label: 'DeepSeek', keys: KEY_SITES.deepseek, base: 'https://api.deepseek.com', model: 'deepseek-flash', json: true, note: '便宜、稳定，浏览器可以直连' },
  dashscope: { label: '通义千问 · 百炼', keys: KEY_SITES.dashscope, base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen3.8-flash', json: true, note: '阿里云百炼的兼容模式' },
  siliconflow: { label: '硅基流动', keys: KEY_SITES.siliconflow, base: 'https://api.siliconflow.cn/v1', model: 'deepseek-ai/DeepSeek-V4.1-Flash', json: true, note: '聚合平台，一个 Key 可以用多家开源模型' },
  openrouter: { label: 'OpenRouter', keys: KEY_SITES.openrouter, base: 'https://openrouter.ai/api/v1', model: '', json: false, note: '聚合海外各家模型，填你在 OpenRouter 上选的模型名' },
  custom: { label: '自定义', base: '', model: '', json: false, note: '任何兼容 /chat/completions 的服务（OpenAI、自建网关……），需要支持浏览器跨域' },
};

const AI = {
  cfg: (() => { // 读的时候核对：服务商、地址、模型、Key 都该是文字；地址、模型缺的（老版本存的、或者类型不对被换掉的）按这家服务商的默认补上
    const c = store.get('keys:llm', { provider: 'deepseek', baseUrl: '', model: '', apiKey: '' }), p = LLM_PRESETS[c.provider];
    if (p) { if (!c.baseUrl) c.baseUrl = p.base; if (!c.model) c.model = p.model; }
    return c;
  })(),

  save(patch) { this.cfg = Object.assign(this.cfg, patch); store.set('keys:llm', this.cfg); },
  ready() { return !!(this.cfg.apiKey && this.cfg.baseUrl && this.cfg.model); },

  async chat(messages, { json = true, onToken, signal } = {}) {
    const base = String(this.cfg.baseUrl || '').replace(/\/+$/, '');
    const send = async (withFormat) => {
      const body = { model: this.cfg.model, messages, temperature: .7, stream: !!onToken };
      if (json && withFormat && !['openrouter', 'custom'].includes(this.cfg.provider)) body.response_format = { type: 'json_object' };
      // 一边写一边出的：等它开口等 2 分钟；整段写完才回的：等 5 分钟。再久就是卡住了
      return fetchT(base + '/chat/completions', {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey },
        body: JSON.stringify(body),
      }, onToken ? 120000 : 300000);
    };
    let r = await send(true);
    // 个别模型不认 response_format：去掉重试一次
    if (!r.ok && (r.status === 400 || r.status === 422) && json && !['openrouter', 'custom'].includes(this.cfg.provider)) r = await send(false);
    if (!r.ok) await httpFail(r);
    if (!onToken) {
      const data = await r.json();
      return ((data.choices || [])[0].message || {}).content || '';
    }
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = '', out = '', stall = 0;
    // 服务商卡住了（90 秒一个字都不吐）：别干等，按出错处理
    const readOnce = () => Promise.race([reader.read(), new Promise((_, rej) => { stall = setTimeout(() => rej(new Error('服务商 90 秒没有回话，先断开了。稍后再试一次')), 90000); })]).finally(() => clearTimeout(stall));
    for (;;) {
      let chunk;
      try { chunk = await readOnce(); } catch (e) { if (signal && signal.aborted) throw abortErr(); try { reader.cancel(); } catch (x) { /* 已经断了 */ } throw e; }
      const { done, value } = chunk;
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split('\n');
      buf = parts.pop();
      for (const p of parts) {
        const line = p.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try { out += JSON.parse(payload).choices[0].delta.content || ''; if (onToken) onToken(out); } catch (e) { /* 半包，忽略 */ }
      }
    }
    return out;
  },

  /**
   * Key 体检：用尽可能小的请求问一次模型（一句话、不带任何采样设置，服务商就算挑参数也挑不出毛病），
   * 没通过的话说清楚是哪一项不对。返回 { ok, kind, text, hint }，不抛错（除非是用户点了取消）
   */
  async check() {
    const t0 = performance.now(), base = String(this.cfg.baseUrl || '').replace(/\/+$/, '');
    const form = (!(this.cfg.apiKey || '').trim() ? '还没填 Key' : '') || badUrl(this.cfg.baseUrl) || (!(this.cfg.model || '').trim() ? '还没填模型名' : '');
    if (form) return { ok: false, kind: 'form', text: form, hint: '' };
    let r, d = null, raw = '';
    try {
      r = await fetchT(base + '/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey.trim() },
        body: JSON.stringify({ model: this.cfg.model, messages: [{ role: 'user', content: '你好，请只回复一个字：好' }] }),
      }, 20000);
      raw = await r.text();
      try { d = JSON.parse(raw); } catch (e) { /* 不是 JSON：按状态码和原文说 */ }
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      return Object.assign({ ok: false }, diagnoseFail({ error: e, base }));
    }
    if (!r.ok || (d && d.error) || (d && d.code && !d.choices)) { // 有的网关回 200，把错误写在返回里
      const g = diagnoseFail({ status: r.status, body: d || raw, model: this.cfg.model, base });
      if (g.kind === 'model') g.hint += await this.modelHint(base); // 能列出这个 Key 能用的模型：顺手告诉人有哪些
      return Object.assign({ ok: false, status: r.status }, g);
    }
    if (!d || !Array.isArray(d.choices)) return { ok: false, kind: 'unknown', text: '连上了，但返回的内容不像一次正常的回话', hint: '这个地址可能不是兼容 /chat/completions 的接口，核对一下接口地址' };
    return { ok: true, kind: 'ok', text: '连接成功 · 模型 ' + this.cfg.model + ' 回话了 · ' + Math.round(performance.now() - t0) + ' ms', hint: '' };
  },
  /** 列得出这个 Key 能用的模型：挑几个给用户看（列不出来就算了，不影响体检） */
  async modelHint(base) {
    try {
      const r = await fetchT(String(base || this.cfg.baseUrl).replace(/\/+$/, '') + '/models', { headers: { Authorization: 'Bearer ' + this.cfg.apiKey.trim() } }, 8000);
      if (!r.ok) return '';
      const d = await r.json(), names = (d.data || d.models || []).map((m) => (typeof m === 'string' ? m : m && (m.id || m.name))).filter(Boolean);
      return names.length ? '。这个 Key 能用的模型里有：' + names.slice(0, 5).join('、') + (names.length > 5 ? ' 等' : '') : '';
    } catch (e) { return ''; }
  },
  /** 老的调用方式：只要一句话（Key 设置里现在用 check，能看到是哪一项不对） */
  async test() {
    const r = await this.check();
    if (!r.ok) throw Object.assign(new Error(r.text), { diag: r, status: r.status });
    return r.text;
  },

  /** 再写几个开场白（出片前挑开场用）。模型写不出来、写得太少，就拿这一集自己的四句话拼几个补上 */
  async hooks(paper, ep, { signal } = {}) {
    const cur = (ep.scenes || [])[0] || {}, local = Export.hookLocal(ep, cur), list = [];
    let by = 'local';
    try {
      const raw = await this.chat([{ role: 'system', content: '你是一位顶级短视频编导，最会写前 3 秒的开场白。只输出 JSON，不要 Markdown 代码块，不要任何解释。' }, { role: 'user', content: `这一集讲的是《${ep.title_zh}》，现在的开场白：${String(cur.n || '').replace(/[*#`]/g, '')}
要解决什么：${ep.motivation || ''}
怎么做：${ep.method || ''}
结果：${ep.result || ''}
一句话：${ep.conclusion || ''}
论文摘要：${String(paper.abstract || '').slice(0, 1500)}

请再写 3 个不一样的开场白：每个是一段 35~60 个汉字的解说（口语化短句，前 3 秒抓人：反差、提问或者惊人的数字），配 1~3 句大字（lines，每句不超过 14 个字，可以用 **强调**）。数字只能用上面给的内容里有的，不要编。
输出格式：{"hooks":[{"n":"开场解说","lines":["大字","大句"]}, …]}` }], { json: true, signal });
      const d = extractJSON(raw);
      for (const x of (d && Array.isArray(d.hooks) ? d.hooks : [])) {
        const h = Export.hookFix(x, ep);
        if (h && !list.some((y) => y.n === h.n)) list.push(h);
        if (list.length >= 3) break;
      }
    } catch (e) { if (e && e.name === 'AbortError') throw e; }
    if (list.length >= 3) by = 'model';
    else { if (list.length) by = 'mix'; for (const h of local) if (list.length < 3 && !list.some((y) => y.n === h.n)) list.push(h); }
    return { list, by };
  },

  /** 让模型写发布文案（三个备选标题、一段简介、一组话题标签）。写不出来就抛错，调用方退回本地写的那份 */
  async copy(paper, ep, { signal } = {}) {
    const raw = await this.chat([{ role: 'system', content: '你是一位很懂短视频的发布文案策划：标题有钩子但不标题党，不编数字。只输出 JSON，不要 Markdown 代码块，不要任何解释。' }, { role: 'user', content: `给下面这条「论文讲解短视频」写发布文案。
标题：${ep.title_zh}
一句话：${ep.evidence || ''}
要解决什么：${ep.motivation || ''}
怎么做：${ep.method || ''}
结果：${ep.result || ''}
一句话总结：${ep.conclusion || ''}
已有标签：${(ep.tags || []).join('、')}
论文：${paper.title || ''}${/^\d{4}\.\d{4,5}(v\d+)?$/.test(String(paper.arxiv || '')) ? '（https://arxiv.org/abs/' + paper.arxiv + '）' : ''}

输出格式：{"titles":["备选标题 1","备选标题 2","备选标题 3"],"desc":"一段简介，80~150 字，先说结论，最后一行放论文链接","tags":["标签","标签"]}
要求：每个标题不超过 30 个字，三个走不同的路子（提问、反差、结论）；标签 5~8 个，不带 #；数字只能用上面给的。` }], { json: true, signal });
    const d = extractJSON(raw);
    if (!d || (!Array.isArray(d.titles) && !d.desc)) throw new Error('模型没有写出能用的文案');
    return Export.copyFix(d, ep, paper);
  },

  /* ---------- 讲解脚本 ---------- */
  schemaText() {
    return `每一镜的画面类型（t）和画面参数（v）只能用下面这些：
{"t":"hook","n":"解说","v":{"lines":["第一行大字","第二行，可用**强调**"],"sub":"年份 · 机构","badges":["标签"]}}
{"t":"compare","n":"解说","v":{"left":{"label":"以前","items":["要点","要点"]},"right":{"label":"现在","items":["要点","要点"]}}}
{"t":"flow","n":"解说","v":{"nodes":["第一步","第二步","第三步"],"note":"一句话说明"}}
{"t":"loop","n":"解说","v":{"nodes":["节点A","节点B","节点C"]}}
{"t":"chain","n":"解说","v":{"nodes":["A","B","C","D"],"label":"一句话说明"}}
{"t":"bullets","n":"解说","v":{"items":[{"icon":"🔍","title":"小标题","desc":"一句话"},{"icon":"📈","title":"小标题","desc":"一句话"}],"note":"一句话说明"}}
{"t":"counter","n":"解说","v":{"value":28.4,"decimals":1,"unit":"%","label":"指标名","pre":"一句话铺垫","sub":"补充说明"}}
{"t":"takeaway","n":"解说","v":{"label":"划重点","text":"金句，支持**强调**","sub":"补充"}}
{"t":"quad","n":"解说","v":{"label":"速览","show":2,"cards":[{"k":"要解决什么","t":"一句话"},{"k":"怎么做","t":"一句话"},{"k":"效果","t":"一句话"},{"k":"意味着什么","t":"一句话"}]}}
{"t":"outro","n":"结尾一句话","v":{}}`;
  },

  async script(paper, { onToken, signal } = {}) {
    const info = {
      title: paper.title, authors: paper.authors, year: paper.year, venue: paper.venue, arxiv: paper.arxiv,
      abstract: paper.abstract || undefined,
      fulltext: paper.text ? String(paper.text).slice(0, 14000) : undefined, // 上传 PDF 时才有：正文开头约一万四千字
    };
    const system = `你是一位顶级短视频编导，擅长把论文讲成普通人愿意一口气刷完的竖屏短视频（60~90 秒）。
1. 前 3 秒必须抓人：反差、提问或惊人数字；有类比、有小故事；口语化短句；不要「首先 / 其次 / 综上所述」这类讲课腔。
2. 只依据给出的论文内容，不得编造数字和结论；专业术语第一次出现时用一句大白话解释。
3. 全片解说合计 320~420 个汉字；每一镜的解说 35~70 字，适合朗读。
4. 只输出 JSON，不要 Markdown 代码块，不要任何解释。`;
    const user = `请为下面的论文写一集短视频脚本。

${this.schemaText()}

输出格式：{"title_zh":"中文标题（12 字内）","title_en":"英文原标题","tags":["2~3 个中文或英文标签"],"evidence":"一句话推荐理由（25 字内）","quad":{"motivation":"要解决什么（一句）","method":"核心做法（一句）","result":"主要结果，带关键数字（一句）","conclusion":"结论或意义（一句）"},"scenes":[...]}
要求：scenes 共 7~9 镜，第一镜必须是 hook，最后一镜必须是 outro，中间至少有 1 个 counter 或 compare；给出 fulltext 时，优先从里面取实验数字、对比基线和局限。

论文信息（JSON）：
${JSON.stringify(info, null, 1)}`;
    const raw = await this.chat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, onToken, signal });
    let d = extractJSON(raw);
    if (!d || !Array.isArray(d.scenes)) { // 输出写到一半断了（字数到了上限）：把已经写完整的镜头捞出来，别整份扔掉
      const rest = salvageArray(raw, 'scenes').filter((s) => s && typeof s.n === 'string' && s.n.trim());
      if (rest.length >= 3) d = Object.assign(headOf(raw), { scenes: rest });
    }
    if (!d || !Array.isArray(d.scenes)) throw new Error('模型没有返回能解析的脚本，换一个模型再试');
    return this.normalize(d, paper);
  },

  /** 清洗模型输出：缺的字段补上，保证播放器不会渲染出错 */
  normalize(d, paper) {
    const quad = Object.assign({ motivation: '', method: '', result: '', conclusion: '' }, d.quad || {});
    const cards = [['要解决什么', quad.motivation], ['怎么做', quad.method], ['效果怎样', quad.result], ['意味着什么', quad.conclusion]].filter((c) => c[1]);
    const allowed = ['hook', 'compare', 'flow', 'loop', 'chain', 'bullets', 'counter', 'takeaway', 'quad', 'outro'];
    const out = [];
    (d.scenes || []).forEach((s) => {
      if (!s || typeof s.n !== 'string' || !s.n.trim()) return;
      let t = allowed.includes(s.t) ? s.t : 'bullets';
      const v = Object.assign({}, s.v || {});
      if (t === 'hook') v.lines = (Array.isArray(v.lines) && v.lines.length ? v.lines : [d.title_zh || paper.title || '这篇论文']).map(String).slice(0, 3);
      if (t === 'hook' && v.badges != null && !Array.isArray(v.badges)) v.badges = String(v.badges).split(/[,，、#\s]+/).filter(Boolean).slice(0, 4); // 模型把标签写成了一句话：拆开
      if (t === 'compare') {
        ['left', 'right'].forEach((k) => { v[k] = Object.assign({ label: '', items: [] }, v[k] || {}); v[k].items = (Array.isArray(v[k].items) ? v[k].items : []).map(String).filter(Boolean).slice(0, 4); });
        if (!v.left.items.length && !v.right.items.length) t = 'bullets';
      }
      if (t === 'flow' || t === 'loop' || t === 'chain') v.nodes = (Array.isArray(v.nodes) ? v.nodes : []).map((n) => String(typeof n === 'string' ? n : (n && n.text) || '')).filter(Boolean).slice(0, 6);
      if ((t === 'flow' || t === 'loop' || t === 'chain') && !v.nodes.length) v.nodes = ['提出问题', '核心做法', '实验结果'];
      if (t === 'bullets' && !Array.isArray(v.items)) v.items = [];
      if (t === 'bullets' && !v.items.length) v.items = cards.slice(0, 3).map((c, i) => ({ icon: ['🎯', '🛠️', '📈'][i] || '📌', title: c[0], desc: c[1] }));
      if (t === 'counter') {
        v.value = Number(v.value);
        if (!isFinite(v.value)) t = 'takeaway';
        else { v.decimals = Math.min(4, Math.max(0, Number(v.decimals) || 0)); v.unit = v.unit == null ? '' : String(v.unit); }
      }
      if (t === 'takeaway') { v.text = String(v.text || quad.conclusion || ''); }
      if (t === 'quad') { v.cards = Array.isArray(v.cards) && v.cards.length ? v.cards.slice(0, 4).map((c) => ({ k: String((c && c.k) || ''), t: String((c && c.t) || '') })) : cards.map((c) => ({ k: c[0], t: c[1] })); v.show = Math.min(v.cards.length, Number(v.show) || v.cards.length); }
      if (t === 'outro') { out.push(S('outro', s.n.trim().slice(0, 90), { teaser: null })); return; }
      out.push(S(t, s.n.trim().slice(0, 150), v));
    });
    const title = d.title_zh || paper.title || '这篇论文';
    if (!out.length || out[0].t !== 'hook') out.unshift(S('hook', `今天刷到一篇论文，${title}。`, { lines: [title] }));
    if (out[out.length - 1].t !== 'outro') out.push(S('outro', '上滑，继续刷下一篇。', { teaser: null }));
    return {
      title_zh: String(title).slice(0, 30), title_en: String(d.title_en || paper.title || '').slice(0, 160),
      tags: (Array.isArray(d.tags) ? d.tags : []).map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean).slice(0, 3),
      evidence: String(d.evidence || '').slice(0, 40),
      motivation: String(quad.motivation || '').slice(0, 80), method: String(quad.method || '').slice(0, 80), result: String(quad.result || '').slice(0, 80), conclusion: String(quad.conclusion || '').slice(0, 80),
      scenes: out.slice(0, 12),
    };
  },

  /* ---------- 歌词 ---------- */
  /** music：这一首要做成什么样（可以不给，让模型自己定）——
   *  { name, style, bpm, beat, mood } 是选定的音乐风格；{ template: { title, lines } } 是套用的已有歌曲：照它的段落和每行字数填词 */
  async lyrics(paper, ep, { onToken, signal, music } = {}) {
    const m = music || {}, tpl = m.template && Array.isArray(m.template.lines) && m.template.lines.length ? m.template : null;
    const system = tpl
      ? `你是一位填词很牛的音乐人。给你一首现成的歌和一篇论文：照着这首歌的骨架（段数、每段几行、每一行的字数）填上讲这篇论文的新词，套着原来的节奏就能唱。押韵、口语、有记忆点，副歌一句就能记住论文的核心思想。只依据论文信息，不编数字。只输出 JSON。`
      : `你是一位写歌词很牛的音乐人。把一篇论文写成一首 60 秒左右的中文「论文歌」：押韵、口语、有记忆点，副歌一句就能记住论文的核心思想。只依据论文信息，不编数字。只输出 JSON。`;
    let extra = '';
    if (tpl) {
      const rows = tpl.lines.map((p) => p.map((ln) => `${ln}（${lineWidth(ln)} 字）`).join('\n')).join('\n\n');
      extra = `\n这次是「填词」：段数、每段几行、每一行的字数都要和原歌一样（每行最多差 1 个字）。只借它的骨架，不要抄原句。style 写「${m.name || m.style}」，bpm 写 ${m.bpm}，beat 写 "${m.beat}"。\n\n原歌《${m.template.title}》：\n${rows}`;
    } else if (m.name) {
      extra = `\n曲风定好了：style 写「${m.style}」，bpm 写 ${m.bpm}，beat 写 "${m.beat}"。歌词的语气：${m.mood}。`;
    }
    const user = `输出格式：{"title":"歌名（2~6 个字）","style":"曲风中文名，例如 Lo-fi 说唱","bpm":88,"beat":"rap","lines":[["第一行","第二行"],["第三行","第四行"],...]}
要求：5~6 段，每段 2 行，每行 8~14 个汉字，偶数行押韵；beat 只能是 rap、lofi、trap、house 之一（说唱选 rap，抒情流行选 lofi，鼓点很重的暗黑风选 trap，适合跳舞的四拍子选 house）；bpm 是 76~124 的整数。
${extra}
论文信息：
${JSON.stringify({ title: ep.title_zh, evidence: ep.evidence, quad: { motivation: ep.motivation, method: ep.method, result: ep.result, conclusion: ep.conclusion }, abstract: paper.abstract || undefined }, null, 0)}`;
    const raw = await this.chat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, onToken, signal });
    let d = extractJSON(raw);
    if (!d || !Array.isArray(d.lines)) {
      const rest = salvageArray(raw, 'lines').filter((p) => Array.isArray(p) && p.length);
      if (rest.length >= 2) d = Object.assign(headOf(raw, 'lines'), { lines: rest });
    }
    if (!d || !Array.isArray(d.lines)) throw new Error('模型没有返回能解析的歌词，换一个模型再试');
    return this.normalizeLyrics(d, ep, tpl ? { template: tpl, style: m.style, bpm: m.bpm, beat: m.beat } : m.name ? m : null);
  },
  /** 清洗模型输出。want 是选定的音乐风格，或者照着填词的那首原歌：有的话，曲风、速度、伴奏型以它为准 */
  normalizeLyrics(d, ep, want) {
    const BEATS = ['rap', 'lofi', 'trap', 'house'];
    const tpl = want && want.template && Array.isArray(want.template.lines) ? want.template.lines : null;
    const room = (s, w) => clipLine(s, Math.min(20, w + 1)); // 照原歌填词：每行最多比原歌多一个字
    let lines = d.lines.map((p) => (Array.isArray(p) ? p : [p]));
    lines = (tpl
      ? lines.slice(0, tpl.length).map((p, i) => [room(p[0], lineWidth(tpl[i][0])), room(p[1], lineWidth(tpl[i][1]))])
      : lines.map((p) => [clipLine(p[0]), clipLine(p[1])])).filter((p) => p[0] || p[1]);
    if (tpl) { while (lines.length < tpl.length) lines.push(lines[0] ? lines[0].slice() : [ep.title_zh, '']); } // 少写了段落：拿第一段补上
    else lines = lines.slice(0, 6);
    if (!lines.length) lines.push(['今天刷到一篇论文', ep.title_zh]);
    const w = want || {};
    const style = String(w.style || d.style || 'Lo-fi 说唱').slice(0, 24);
    const beat = BEATS.includes(w.beat) ? w.beat : BEATS.includes(d.beat) ? d.beat : /说唱|rap|嘻哈/i.test(style) ? 'rap' : 'lofi';
    const bpm = Math.min(124, Math.max(76, Math.round(Number(w.bpm) || Number(d.bpm) || { rap: 88, lofi: 84, trap: 96, house: 124 }[beat])));
    return { title: String(d.title || ep.title_zh || '论文之歌').slice(0, 12), style: style.replace(/\s*·\s*\d+\s*BPM/i, ''), bpm, beat, lineSecs: { rap: 3.4, lofi: 3.5, trap: 3.2, house: 2.9 }[beat], lines };
  },
};

/** 一行歌词有多宽：中文算 1，英文、数字、空格算半个（clipLine 用的是同一把尺子） */
function lineWidth(s) {
  let w = 0;
  for (const ch of String(s || '').trim()) w += ch.charCodeAt(0) > 0x2E7F ? 1 : .5;
  return w;
}

/** 歌词一行最多 20 个字的宽度：中文算 1，英文、数字、空格算半个 */
function clipLine(s, max = 20) {
  let w = 0, out = '';
  for (const ch of String(s || '').trim()) { w += ch.charCodeAt(0) > 0x2E7F ? 1 : 0.5; if (w > max) break; out += ch; }
  return out;
}

/* ---------- 歌曲生成（可选） ---------- */
const MUSIC_PRESETS = {
  mureka: { label: 'Mureka（国内）', keys: KEY_SITES.mureka, base: 'https://api.mureka.cn', model: 'auto', note: '按歌词生成整首歌，自带每句歌词的时间戳；按首计费' },
  elevenlabs: { label: 'ElevenLabs Music（海外）', keys: KEY_SITES.elevenlabs, base: 'https://api.elevenlabs.io', model: 'music_v2', note: '直接返回音频文件；歌词时间需要手动对齐' },
  custom: { label: '自定义接口', base: '', model: '', note: '你自己的网关：POST {prompt, lyrics, title}，返回音频文件，或返回带 audio_url 的 JSON' },
};

/** 把歌词排成服务商要的格式：[Verse] / [Chorus] 段落标签 + 逐行歌词 */
function songLyricsText(lines) {
  return lines.map((pair, i) => {
    const last = i === lines.length - 1;
    const tag = i === 2 || i === 4 ? 'Chorus' : last && lines.length > 3 ? 'Outro' : 'Verse ' + (i + 1);
    return '[' + tag + ']\n' + pair.filter(Boolean).join('\n');
  }).join('\n\n');
}

/** 服务商回的状态码，能说明白的直接说 */
const STATUS_TEXT = { 400: '服务商不认这个请求', 401: 'Key 不对', 402: '余额不足', 403: '这个 Key 没有权限', 404: '接口地址不对，找不到这个接口', 408: '服务商超时了', 413: '发给服务商的内容太长了', 415: '服务商不认这个请求的格式', 422: '服务商不认这个请求', 429: '请求太频繁，或额度用完了', 451: '内容没通过服务商的审核', 500: '服务商出了点问题', 501: '服务商不支持这个功能', 502: '服务商的网关出了问题', 503: '服务商太忙了', 504: '服务商超时了' };
/** 服务商的原话多半是英文：认得出来的换成一句中文，后面括号里留原话方便对照；认不出的照抄（截短）。空的就是空 */
function sayRaw(raw) {
  const s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const t = s.slice(0, 90);
  const hit = [
    [/(invalid|incorrect|expired|missing|illegal|非法|无效|过期|错误)[^。"]{0,40}(key|token|密钥)|(key|token|密钥)[^。"]{0,40}(invalid|incorrect|expired|无效|过期|错误)|unauthori[sz]ed/i, 'Key 不对或过期了'],
    [/insufficient|余额|arrear|quota|额度|credit|balance/i, '余额不足或额度用完了'],
    [/model[^."]{0,40}(not found|not exist|does not exist|unknown|不存在|未找到|无效)|(没有|无)[^."]{0,8}模型/i, '没有这个模型（模型名填对了么）'],
    [/rate.?limit|too many|throttl|频繁|限流|并发|overload|繁忙|排队/i, '请求太频繁，或同时在跑的任务太多了'],
    [/(content|safety)[^."]{0,30}(filter|policy|moderation|risk)|违规|敏感|审核|blocked by/i, '内容没通过服务商的审核'],
    [/timed? ?out|timeout|超时/i, '服务商超时了'],
    [/context.?length|max.{0,12}tokens|too long|token.{0,8}limit|过长/i, '发给服务商的内容太长了'],
    [/permission|forbidden|access denied|无权限|没有权限/i, '这个 Key 没有权限'],
    [/not found|404/i, '接口地址不对，找不到这个接口'],
  ].find((k) => k[0].test(s));
  return hit ? hit[1] + (t && t !== hit[1] ? '（' + t + '）' : '') : t;
}
/** 一次失败的请求说成人话：服务商给了原话先翻原话，没给就按状态码说 */
function sayHttp(status, raw) {
  const by = sayRaw(raw);
  return by || ((STATUS_TEXT[status] || (status >= 500 ? '服务商出了点问题' : '服务商没有接受这次请求')) + '（HTTP ' + status + '）');
}
/** 一个错误说成人话：断网、被浏览器拦下这类，浏览器给的是英文原话 */
function sayErr(e, fallback = '网络不通') {
  const m = String(e && e.message ? e.message : '').trim();
  if (!m) return fallback;
  if (/Failed to fetch|NetworkError|Load failed|Network request failed|ERR_NETWORK|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS|aborted/i.test(m)) return '连不上服务商。看看网络；也可能是这家服务商不允许网页直接连它（跨域），那就要走代理';
  if (/QuotaExceeded|quota/i.test(m)) return '浏览器的地方不够了，存不进去';
  return m;
}
function abortErr() { const e = new Error('已取消'); e.name = 'AbortError'; return e; }
/** 带超时的请求：ms 毫秒还没回话就按「没等到」处理（网络卡住了，别干等）。外面给的 signal 照样管用它 */
async function fetchT(url, opt = {}, ms = 40000) {
  const c = new AbortController(), outer = opt.signal, off = () => c.abort();
  if (outer) { if (outer.aborted) throw abortErr(); outer.addEventListener('abort', off); }
  const tm = setTimeout(off, ms);
  try { return await fetch(url, Object.assign({}, opt, { signal: c.signal })); }
  catch (e) {
    if (outer && outer.aborted) throw abortErr();
    throw new Error(/abort/i.test(String(e && e.name)) ? '等了 ' + Math.round(ms / 1000) + ' 秒服务商没有回话' : String((e && e.message) || '网络不通'));
  } finally { clearTimeout(tm); if (outer) outer.removeEventListener('abort', off); }
}
/** 模型的输出写到一半断了（字数到了上限）：把 "key" 这个数组里已经写完整的元素捞出来，总比整份扔掉强 */
function salvageArray(raw, key) {
  const s = String(raw || ''), at = s.indexOf('"' + key + '"');
  if (at < 0) return [];
  const open = s.indexOf('[', at);
  if (open < 0) return [];
  const out = [], stack = [];
  let inStr = false, esc = false, start = -1;
  for (let i = open + 1; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if (c === '{' || c === '[') { if (!stack.length) start = i; stack.push(c); continue; }
    if (c !== '}' && c !== ']') continue;
    if (!stack.length) break; // 这个数组到头了
    stack.pop();
    if (!stack.length && start >= 0) { try { out.push(JSON.parse(s.slice(start, i + 1))); } catch (e) { /* 这个元素没写完，不要 */ } start = -1; }
  }
  return out;
}
/** 输出断在中间的时候，数组前面那一段（标题、标签、四句话）多半是完整的：单独解析出来 */
function headOf(raw, key = 'scenes') {
  const s = String(raw || ''), a = s.indexOf('{'), b = s.indexOf('"' + key + '"');
  if (a < 0 || b < a) return {};
  try { return JSON.parse(s.slice(a, b).replace(/,\s*$/, '') + '}') || {}; } catch (e) { return {}; }
}
/** 把一次失败的请求变成一句人话 */
async function httpFail(r) {
  let raw = '';
  try { const e = await r.json(); raw = (e.error && (e.error.message || e.error)) || (e.detail && (e.detail.message || e.detail)) || e.message || ''; } catch (e) { /* 不是 JSON：只按状态码说 */ }
  const e = new Error(sayHttp(r.status, raw).slice(0, 220));
  e.status = r.status; e.raw = String(raw).slice(0, 200); // 带上状态码：调用方好分辨「等一下再试」和「不会再好」
  throw e;
}

/* ---------- Key 体检：把服务商的报错翻译成一句人话，再说清是哪一项不对 ---------- */
/** 接口地址写得像不像话：返回一句提醒（没问题就是空） */
function badUrl(base) {
  const s = String(base || '').trim();
  if (!s) return '还没填接口地址';
  if (!/^https?:\/\//i.test(s)) return '接口地址要以 http:// 或 https:// 开头';
  if (/[\s\u4e00-\u9fa5]/.test(s)) return '接口地址里有空格或者中文，复制的时候可能带上了别的东西';
  return '';
}
/** 各家的报错长得不一样：OpenAI 是 error.message + code，百炼是 code + message，硅基流动是 code + message + data，有的干脆是一行字。把里面的原话凑成一句 */
function errText(body) {
  if (body == null) return '';
  if (typeof body === 'string') return body;
  try {
    const e = body.error && typeof body.error === 'object' ? body.error : {};
    return [e.message, e.code, body.message, body.msg, body.code, body.status, body.base_resp && body.base_resp.status_msg, body.detail && (body.detail.message || body.detail)].filter(Boolean).map(String).join(' ');
  } catch (x) { return String(body); }
}
/** 归到哪一类、怎么说、怎么办 */
const DIAG = {
  key: ['Key 不对（或者过期了、被停用了）', '去服务商的控制台把 Key 重新复制一遍（前后别带空格），或者换一个新的'],
  balance: ['余额不够（或者免费额度用完了）', '去服务商的控制台充点值，或者等免费额度刷新'],
  model: ['没有这个模型', '到服务商的模型列表里核对一下模型名，注意大小写和斜杠'],
  busy: ['请求太频繁，或者同时在跑的任务太多了', '等一会儿再试；同时开着的生成任务太多也会这样'],
  content: ['内容没通过服务商的审核', '把内容换一种说法再试'],
  permission: ['这个 Key 没有权限', '可能要在服务商的控制台里开通这个模型，或者把 IP 加进白名单'],
  region: ['服务商不让从现在所在的地区或网络访问', '换一个网络再试；有的服务商要看 Key 归哪个地区'],
  format: ['服务商不认这个请求里的某个参数', '多半是这个模型不支持某项设置。创作舱会自动去掉不支持的参数重试，一般不影响出片'],
  server: ['服务商那边出了问题', '不是你的问题，过几分钟再试'],
  url: ['接口地址不对', '对照服务商的文档再抄一遍接口地址（要带 https://）；自定义接口还要允许网页跨域访问'],
  net: ['连不上服务商', '看看网络；换一个网络再试'],
  unknown: ['服务商没有接受这次请求', '把括号里的原话拿去搜一下，或者问问服务商'],
};
/** 先看原话里的关键词（各家状态码不统一，原话更靠得住）。顺序有讲究：限流先于余额（百炼的限流错误里带着 quota 这个词） */
const DIAG_RULES = [
  ['key', /invalid[ _-]?(api[ _-]?)?key|incorrect (api[ _-]?)?key|api[_ -]?key[^."]{0,40}(invalid|expired|incorrect|wrong|not (valid|found|provided|active))|invalidapikey|invalid[_ ]token|unauthori[sz]ed|authentication|auth_error|no auth credentials|not logged in|密钥|令牌无效|key\s*(不对|错误|无效|有误|缺失)|无效的?key|未提供?key/i],
  ['format', /context.?length|max.{0,12}tokens|too long|token.{0,8}limit|过长|请求的内容太大/i],
  ['model', /model[^."]{0,60}(not found|not exist|does not exist|unknown|not available|invalid|is not supported|disabled|is not enabled)|no such model|model_not_found|模型(不?(存在|可用|开放|开通|支持)|无效|未找到)|无权.{0,8}(模型|使用)|does not have access to (this|the) model|没有这个模型/i],
  ['busy', /rate.?limit|too many|throttl|频繁|限流|并发|overload|繁忙|排队|concurrency|try again later|稍后(再)?(试|重试)/i],
  ['balance', /insufficient[ _]?(balance|quota|credits?|funds)|余额|欠费|arrear|billing|quota|额度|credit|balance|top ?up|充值|out of (credit|money)|payment|欠款/i],
  ['content', /(content|safety|data|risk)[^."]{0,30}(filter|policy|moderation|risk|inspection)|违规|敏感|审核|blocked by|risky/i],
  ['region', /unsupported_country|country, region|not available in your (country|region)|ip[^."]{0,30}(whitelist|not (allowed|in)|forbidden)|白名单|地区/i],
  ['permission', /permission|forbidden|access denied|无权限|没有权限|not allowed|未开通|not authorized/i],
  ['format', /invalid (request |parameter|argument)|unrecognized|unsupported parameter|extra fields|not permitted|is required|required parameter|参数|max_tokens|temperature|response_format/i],
  ['url', /cannot (post|get)|no route|invalid url|unknown url|not found (page|resource)|<!doctype|<html|接口不存在/i],
];
/** 光有状态码的时候按状态码说 */
const DIAG_STATUS = { 400: 'format', 401: 'key', 402: 'balance', 403: 'permission', 404: 'url', 405: 'url', 408: 'server', 413: 'format', 415: 'format', 422: 'format', 429: 'busy', 500: 'server', 501: 'server', 502: 'server', 503: 'server', 504: 'server', 529: 'busy' };
/**
 * 一次失败归成一类，翻成一句人话，再给一句怎么办。纯函数，不发请求。
 * status：服务商回的状态码（没回就不给）；body：返回的内容（对象、字符串都行）；error：没拿到回应时的那个错误（断网、超时、跨域被拦）；model：填的模型名
 * 返回 { kind, text, hint }。kind：key | url | net | model | balance | busy | content | permission | region | format | server | unknown
 */
function diagnoseFail({ status, body, error, model, base } = {}) {
  const s = String(errText(body)).replace(/\s+/g, ' ').trim(), raw = s.slice(0, 110);
  if (error && !(status >= 100)) { // 连回应都没拿到：浏览器只肯说「连不上」，地址写错、断网、跨域被拦都是这一句，所以几种可能都说上
    const bad = base ? badUrl(base) : '', why = /Failed to fetch|NetworkError|Load failed|Network request failed/i.test(String(error.message || '')) ? '网络不通，或者浏览器拦下了这次请求' : String(error.message || '').slice(0, 60) || '网络不通';
    return { kind: 'url', text: bad ? '接口地址写得不对：' + bad : '连不上这个接口地址（' + why + '）', hint: '先核对接口地址有没有写错（要带 https://）；网络不通、或者这家服务商不允许网页直接访问（跨域），也会是这样', raw: '' };
  }
  let kind0 = (DIAG_RULES.find(([, re]) => re.test(s)) || [])[0] || DIAG_STATUS[status] || (status >= 500 ? 'server' : '');
  if (status >= 500 && kind0 === 'url') kind0 = 'server'; // 网关坏了回的是一张网页：是服务商那边出了问题，不是地址填错了
  const kind = DIAG[kind0] ? kind0 : 'unknown', d = DIAG[kind];
  let text = d[0];
  if (kind === 'model' && model) text = '没有「' + model + '」这个模型（或者它不对这个 Key 开放）';
  if (kind === 'url' && status === 404 && !raw) text = '接口地址不对：这个地址下没有这个接口（404）';
  if (kind === 'unknown' && status) text += '（HTTP ' + status + '）';
  if (raw && !text.includes(raw)) text += '（' + raw + '）';
  return { kind, text, hint: d[1], raw, status };
}

const Music = {
  cfg: store.get('keys:music', { provider: 'none', baseUrl: '', model: '', apiKey: '' }),
  pend: store.get('music:pending', null) || null, // 上一首提交出去、还没拿到手的任务（比如上次等太久先停了）

  save(patch) { this.cfg = Object.assign(this.cfg, patch); store.set('keys:music', this.cfg); },
  /** 歌词和提示词没变、半小时以内：接着等上次那一首，不重新花钱 */
  takePending(stamp) { const p = this.pend; return p && stamp && p.stamp === stamp && p.id && Date.now() - (p.at || 0) < 30 * 60e3 ? p : null; },
  keepPending(stamp, id) { this.pend = id ? { stamp, id, at: Date.now() } : (this.pend && this.pend.stamp === stamp ? null : this.pend); store.set('music:pending', this.pend); },
  ready() { return this.cfg.provider !== 'none' && !!(this.cfg.apiKey && this.cfg.baseUrl); },

  async fail(r) {
    try { await httpFail(r); } catch (e) { if (r.status === 403) e.message += '（也可能是余额不足）'; throw e; }
  },
  base() { return String(this.cfg.baseUrl || '').replace(/\/+$/, ''); },
  auth(extra) { return Object.assign({ Authorization: 'Bearer ' + this.cfg.apiKey }, extra || {}); },

  /** Key 体检（都不花钱：查一下账户）。返回 { ok, kind, text, hint }，说清楚是 Key、地址、余额哪一项不对 */
  async check() {
    const t0 = performance.now(), p = this.cfg.provider, ms = () => Math.round(performance.now() - t0) + ' ms';
    const form = (!(this.cfg.apiKey || '').trim() ? '还没填 Key' : '') || (this.base() ? badUrl(this.base()) : !this.cfg.baseUrl ? '还没填接口地址' : '');
    if (form) return { ok: false, kind: 'form', text: form, hint: '' };
    try {
      if (p === 'mureka') {
        const r = await fetchT(this.base() + '/v1/account/billing', { headers: this.auth() }, 15000);
        if (!r.ok) await httpFail(r);
        const d = await r.json(), bal = Number(d.balance || 0);
        if (!(bal > 0)) return { ok: false, kind: 'balance', text: '地址和 Key 都通了，可是账户余额是 0：生成歌曲之前要先充值', hint: DIAG.balance[1] };
        return { ok: true, kind: 'ok', text: '连接成功 · 余额 ' + bal.toLocaleString('zh-CN') + ' · ' + ms(), hint: '' };
      }
      if (p === 'elevenlabs') {
        const r = await fetchT(this.base() + '/v1/user', { headers: this.auth({ 'xi-api-key': this.cfg.apiKey }) }, 15000);
        if (!r.ok) await httpFail(r);
        const d = await r.json();
        return { ok: true, kind: 'ok', text: '连接成功 · ' + ((d.subscription && d.subscription.tier) || '已认证') + ' · ' + ms(), hint: '' };
      }
      return { ok: true, kind: 'ok', text: '已保存。自定义接口在第一次生成歌曲时才会真正用到。', hint: '' };
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      return Object.assign({ ok: false }, diagnoseFail({ status: e && e.status, body: e && e.raw, error: e.status ? null : e, base: this.base() }));
    }
  },
  /** 老的调用方式：只要一句话 */
  async test() {
    const r = await this.check();
    if (!r.ok) throw Object.assign(new Error(r.text), { diag: r, status: r.status });
    return r.text;
  },

  /** 生成一首歌；onStatus 用来显示进度 */
  async generate({ title, lines, style, bpm, beat, gender, seconds, onStatus, signal }) {
    const lyrics = songLyricsText(lines);
    const tag = { rap: 'chinese hip-hop rap', lofi: 'chinese pop, lo-fi, chill', trap: 'chinese trap, dark 808', house: 'chinese house, four on the floor' }[beat] || 'chinese pop';
    const voice = gender === 'male' ? ', male vocal' : gender === 'female' ? ', female vocal' : '';
    const prompt = `${tag}, ${bpm} bpm, mandarin chinese vocals${voice}, ${style}`.slice(0, 1000);
    const say = (s) => { if (onStatus) onStatus(s); };
    const stamp = JSON.stringify([this.cfg.provider, this.base(), lyrics, prompt]);
    if (this.cfg.provider === 'mureka') return this.mureka({ lyrics, prompt, gender, onStatus: say, signal, stamp });
    if (this.cfg.provider === 'elevenlabs') return this.elevenlabs({ lyrics, prompt, seconds, onStatus: say, signal });
    return this.custom({ lyrics, prompt, title, seconds, onStatus: say, signal });
  },

  async mureka({ lyrics, prompt, gender, onStatus, signal, stamp }) {
    let task = this.takePending(stamp);
    if (!task) {
      const r = await fetchT(this.base() + '/v1/song/generate', { method: 'POST', signal, headers: this.auth({ 'Content-Type': 'application/json' }), body: JSON.stringify({ lyrics, model: this.cfg.model || 'auto', prompt, n: 1, gender: gender || undefined }) }, 60000);
      if (!r.ok) await this.fail(r);
      task = await r.json();
      if (!task.id) throw new Error(sayRaw(task.error && task.error.message) || '服务商没有返回任务号');
      this.keepPending(stamp, task.id); // 任务号马上记下来：这会儿页面关了、或者等太久先停了，回来还能接着等这一首
    } else onStatus('接着等上次提交的那一首…');
    const t0 = performance.now();
    let misses = 0;
    for (;;) {
      onStatus('作曲中，通常要 1~3 分钟…');
      await sleep(4000);
      if (signal && signal.aborted) throw abortErr();
      let d = null;
      try {
        const q = await fetchT(this.base() + '/v1/song/query/' + encodeURIComponent(task.id), { headers: this.auth(), signal }, 30000);
        if (!q.ok) await this.fail(q);
        d = await q.json();
      } catch (e) { // 网络抖了两下：接着问，歌在服务商那边照做、钱已经花了。Key、余额这类等下去也不会好的，马上停
        if (e && e.name === 'AbortError') throw e;
        if (++misses >= 5 || (e.status && e.status < 500 && e.status !== 429 && e.status !== 408)) throw e;
        continue;
      }
      misses = 0;
      if (d.status === 'succeeded') {
        this.keepPending(stamp, '');
        const song = (d.choices || [])[0];
        if (!song || !song.url) throw new Error('生成结束了，但没有拿到音频');
        let blob = null;
        try { const a = await fetchT(song.url, { signal }, 120000); if (a.ok) blob = await a.blob(); } catch (e) { if (e && e.name === 'AbortError') throw e; blob = null; }
        return {
          blob, remoteUrl: song.url, expires: Date.now() + 29 * 864e5, duration: (Number(song.duration) || 0) / 1000,
          sections: (song.lyrics_sections || []).map((s) => ({ start: s.start || 0, end: s.end || 0, lines: (s.lines || []).map((l) => ({ start: l.start || 0, end: l.end || 0, text: l.text || '' })) })).filter((s) => s.lines.length),
        };
      }
      if (['failed', 'timeouted', 'cancelled'].includes(d.status)) { this.keepPending(stamp, ''); throw new Error(sayRaw(d.failed_reason) || '生成失败（' + d.status + '）'); }
      if (performance.now() - t0 > 9 * 60e3) throw new Error('等了 9 分钟还没好，先不等了。歌多半还在服务商那边做：过一会儿再点一次「生成歌曲」，会接着等这一首，不重新花钱');
    }
  },

  async elevenlabs({ lyrics, prompt, seconds, onStatus, signal }) {
    onStatus('作曲中，通常要 1~2 分钟…');
    const r = await fetch(this.base() + '/v1/music?output_format=mp3_44100_128', {
      method: 'POST', signal, headers: this.auth({ 'xi-api-key': this.cfg.apiKey, 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prompt: prompt + '\n\nLyrics:\n' + lyrics, music_length_ms: Math.round((seconds || 75) * 1000), model_id: this.cfg.model || 'music_v2' }),
    });
    if (!r.ok) await this.fail(r);
    const blob = await r.blob();
    if (!blob.size) throw new Error('没有收到音频');
    return { blob, remoteUrl: '', duration: await audioDuration(blob), sections: [] };
  },

  /** 自定义网关：返回音频文件，或 JSON 里带音频地址 */
  async custom({ lyrics, prompt, title, seconds, onStatus, signal }) {
    onStatus('请求自定义接口…');
    const r = await fetch(this.base(), { method: 'POST', signal, headers: this.auth({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prompt, lyrics, title, duration: seconds || 75 }) });
    if (!r.ok) await this.fail(r);
    const type = r.headers.get('content-type') || '';
    if (/audio|octet-stream/i.test(type)) { const blob = await r.blob(); return { blob, remoteUrl: '', duration: await audioDuration(blob), sections: [] }; }
    const d = await r.json();
    const url = pickAudioUrl(d);
    if (!url) throw new Error('接口返回里没有找到音频地址（audio_url / url）');
    const a = await fetch(url);
    if (!a.ok) throw new Error('音频地址拉不下来（HTTP ' + a.status + '），可能是跨域限制');
    const blob = await a.blob();
    return { blob, remoteUrl: '', duration: await audioDuration(blob), sections: (d.sections || d.lyrics_sections || []) };
  },
};

/** 从各种常见的返回结构里找音频地址 */
function pickAudioUrl(d) {
  const c = [d && (d.audio_url || d.audio || d.url), d && d.data && (d.data.audio_url || d.data.url), d && d.output && (Array.isArray(d.output) ? d.output[d.output.length - 1] : d.output.url), d && d.result && d.result.url];
  const hit = c.find((x) => typeof x === 'string' && /^https?:/.test(x));
  return hit || null;
}

/** 读一段音频的时长（秒） */
function audioDuration(blob) {
  return new Promise((res) => {
    const a = document.createElement('audio'), url = URL.createObjectURL(blob);
    let done = false;
    const fin = (v) => { if (done) return; done = true; a.removeAttribute('src'); URL.revokeObjectURL(url); res(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => fin(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => fin(0);
    a.src = url;
    setTimeout(() => fin(0), 6000);
  });
}

/* ---------- 视频生成模型：一镜一段画面，在本机拼成一条 ---------- */
/* 两种接法都在这里：
 *   直连（阿里云百炼、硅基流动）：浏览器直接调视频模型，不需要任何服务器。流程是——
 *     文本模型写好每一镜的画面提示词 → 给解说配音 → 一镜一段提交给视频模型 → 把短片取回来
 *     → Composer 在本机把画面、字幕、解说录成一条视频。用户只要文本模型和视频模型两个 Key。
 *   站点视频服务：站长部署的 agent 按约定出片（tools/SCHEMA.md 第 7 节），页面只管提交、轮询、取片。
 * Key 只保存在这台设备的浏览器里，请求由浏览器直接发给所选服务商。 */
const VIDEO_AGENT_URL = ''; // 部署了视频 agent 的话，在这里填它的地址（如 https://video.你的域名）；填了之后默认走它

const VIDEO_PRESETS = {
  dashscope: { label: '阿里云百炼 · 通义万相', short: '百炼', keys: KEY_SITES.dashscope, base: 'https://dashscope.aliyuncs.com', model: 'wan2.7-t2v', direct: 'dashscope',
    note: '和文本模型里的「通义千问 · 百炼」是同一个 Key，配音也用它。最新的万相可以按解说的长短出 2～15 秒。' },
  siliconflow: { label: '硅基流动 · MiniMax', short: '硅基流动', keys: KEY_SITES.siliconflow, base: 'https://api.siliconflow.cn', model: 'MiniMaxAI/MiniMax-H3', direct: 'siliconflow',
    note: '一个 Key 能用文本、语音、视频。每段画面 5～15 秒，按秒计费；生成的短片地址只留一小会儿，页面会马上取回来。' },
  agent: { label: VIDEO_AGENT_URL ? '站点视频服务' : '自定义视频接口', short: VIDEO_AGENT_URL ? '站点服务' : '自定义', base: VIDEO_AGENT_URL, model: '', direct: '',
    note: VIDEO_AGENT_URL ? '出片通常要几分钟，按视频服务商的计费标准收费。' : '接入按约定出片的视频接口：填它的地址和 Key（约定见 tools/SCHEMA.md 第 7 节）。' },
};

/* ---------- 备料的暂存 ----------
 * 直连视频模型出一集：配音、每一镜的画面、提交出去的任务号，都是花了钱的。
 * 做到一半页面关了、浏览器崩了：这些东西只放在内存里就全丢了，回来得重新花一遍。
 * 所以一边备料一边往本机存一份（IndexedDB，按这一集的 id 存）；回来按同一份讲解、同一个风格
 * 再做一次，已经出来的直接拿来用，接着往下做。 */
const Prep = {
  pre: 'prep:',
  /** 这一集的料（上次的；没有就新开一份，一边做一边往里记）。讲解或风格换过了（对不上号）：旧的清掉，重新开始 */
  async load(id, stamp) {
    if (!id) return null;
    try {
      let m = await IDB.get(this.pre + id);
      if (m && (!Array.isArray(m.jobs) || m.stamp !== stamp)) { await this.clear(id); m = null; }
      m = m || { stamp, at: Date.now(), jobs: [] };
      return {
        id, jobs: m.jobs,
        /** 第 idx[k] 镜的任务信息换成 jobs[k]，整份存盘 */
        save: (idx, jobs) => { idx.forEach((i, k) => { m.jobs[i] = jobs[k]; }); m.at = Date.now(); return IDB.set(this.pre + id, m).catch(() => {}); },
      };
    } catch (e) { return null; }
  },
  /** 本机有没有这一集做到一半留下的东西（一件都没有就是没有） */
  has(id, stamp) { return this.load(id, stamp).then((c) => !!(c && c.jobs.some((j) => j && j.id))).catch(() => false); },
  put(id, kind, i, blob) { return IDB.set(this.pre + id + ':' + kind + i, blob).catch(() => {}); }, // kind：v 配音 / c 画面
  /**
   * 换了开场白、换了画面风格：时间戳跟着变了，可还有些料能接着用（配好的音、样片那一镜的画面）。
   * 把旧时间戳下的料改挂到新时间戳上，顺带改一改任务单（patch）。料已经不在了就返回 false
   */
  async restamp(id, stamp, patch) {
    try {
      const m = await IDB.get(this.pre + id);
      if (!m || !Array.isArray(m.jobs)) return false;
      m.stamp = stamp; m.at = Date.now();
      if (patch) patch(m);
      await IDB.set(this.pre + id, m);
      return true;
    } catch (e) { return false; }
  },
  /**
   * 存进「我的星球」时会把分镜重新整理一遍，整理前后写出来不一样：整理前对得上号的料，改挂到整理后的样子上。
   * 不这样，之后只换个比例重录，也认不出上次的画面和配音，得重新生成（多花钱）。整理前就对不上号的、镜数变了的，不动
   */
  async refit(id, from, to, n) {
    if (!id || from === to) return false;
    try {
      const m = await IDB.get(this.pre + id);
      if (!m || !Array.isArray(m.jobs) || m.stamp !== from) return false;
      if (m.jobs.length !== n) { await this.clear(id); return false; } // 镜的数目变了（没解说的镜被去掉了）：料和镜对不上号，只能不要
      m.stamp = to;
      await IDB.set(this.pre + id, m);
      return true;
    } catch (e) { return false; }
  },
  async get(id, kind, i) { try { return (await IDB.get(this.pre + id + ':' + kind + i)) || null; } catch (e) { return null; } },
  del(id, kind, i) { return IDB.del(this.pre + id + ':' + kind + i).catch(() => {}); },
  /** 这一集的料用完了、不要了 */
  async clear(id) {
    try {
      const m = await IDB.get(this.pre + id), n = m && Array.isArray(m.jobs) ? m.jobs.length : 12;
      await IDB.del(this.pre + id);
      for (let i = 0; i < n; i++) { await Prep.del(id, 'v', i); await Prep.del(id, 'c', i); }
    } catch (e) { /* 读不出来就没办法了 */ }
  },
  /** 别的稿子留下的料：超过两天就不要了（占地方），只剩零碎文件的也清掉 */
  async sweep(keep) {
    try {
      const keys = (await IDB.run('readonly', (s) => s.getAllKeys())) || [], groups = {};
      keys.forEach((k) => { const m = /^prep:([^:]+)(?::(.*))?$/.exec(String(k)); if (m && m[1] !== keep) (groups[m[1]] = groups[m[1]] || []).push(String(k)); });
      for (const id of Object.keys(groups)) {
        const m = await IDB.get(this.pre + id);
        if (m && m.at && Date.now() - m.at < 48 * 3600e3) continue;
        (groups[id] || []).forEach((k) => IDB.del(k).catch(() => {}));
      }
    } catch (e) { /* 没有就算了 */ }
  },
};

const Video = {
  cfg: (() => { // 老版本存过「视频 agent、地址是空的」：等于没配过，换成现在的默认
    const def = VIDEO_AGENT_URL ? 'agent' : 'dashscope';
    const s = store.get('keys:video', { provider: def, baseUrl: '', model: '', apiKey: '' });
    if (s.provider === 'agent' && !s.baseUrl && !s.apiKey) s.provider = def;
    return Object.assign({ provider: def, baseUrl: '', model: '', apiKey: '' }, s);
  })(),

  P() { return VIDEO_PRESETS[this.cfg.provider] || VIDEO_PRESETS.agent; },
  save(patch) { this.cfg = Object.assign(this.cfg, patch); store.set('keys:video', this.cfg); },
  ready() { return !!(this.cfg.apiKey && this.root()); },
  /** 接口地址的根：写不写结尾的 /v1、/api、/api/v1 都行（后面各家自己拼路径） */
  root() { return String(this.cfg.baseUrl || this.P().base || '').replace(/\/+$/, '').replace(/\/(api\/v1|compatible-mode\/v1|v1|api)$/, ''); },
  model() { return String(this.cfg.model || this.P().model || '').trim(); },
  /** 直连的是哪一家（dashscope / siliconflow）；走站点视频服务的是空 */
  direct() { return this.P().direct; },
  auth(extra) { return Object.assign({ Authorization: 'Bearer ' + this.cfg.apiKey }, extra || {}); },
  abs(u) { return /^https?:\/\//.test(u) ? u : this.root() + (u.startsWith('/') ? '' : '/') + u; },

  /**
   * Key 体检（都不花钱）。返回 { ok, kind, text, hint }，说清楚是 Key、接口地址、余额哪一项不对。
   * 模型名对不对要到真出片的时候才知道（提交一段画面就要花钱），这里只提醒
   */
  async check() {
    const t0 = performance.now(), ms = () => ' · ' + Math.round(performance.now() - t0) + ' ms', root = this.root(), model = this.model();
    const form = (!(this.cfg.apiKey || '').trim() ? '还没填 Key' : '') || (root ? badUrl(root) : this.direct() ? '' : '还没填接口地址');
    if (form) return { ok: false, kind: 'form', text: form, hint: '' };
    const modelNote = () => (model && this.direct() === 'dashscope' && !/^wan/i.test(model) ? '。提醒：模型名一般以 wan 开头（比如 wan2.7-t2v），核对一下「' + model + '」；它能不能用，要到出片的时候才知道' : '');
    try {
      if (this.direct() === 'dashscope') { // 拿一个不存在的任务号去问：Key 不对回 401，否则说明地址和 Key 都通了
        const r = await fetchT(root + '/api/v1/tasks/cosmodog-test', { headers: this.auth() }, 15000);
        if (r.status === 401 || r.status === 403) await httpFail(r);
        if (r.status === 404) { // 查一个不存在的任务号：接口老老实实回「找不到这个任务」→ 地址和 Key 都通了；回的是一张网页、或者什么都没有 → 这个地址下没有这个接口
          const d = await r.json().catch(() => null);
          if (!(d && (d.code || d.message || d.request_id))) return { ok: false, kind: 'url', text: '地址通了，但没有 /api/v1/tasks 这个接口：接口地址填得对吗？', hint: '阿里云百炼的接口地址是 https://dashscope.aliyuncs.com' };
          return { ok: true, kind: 'ok', text: '连接成功（拿一个不存在的任务号试了试，它认得这个接口）· 模型 ' + model + ms() + modelNote(), hint: '' };
        }
        return { ok: true, kind: 'ok', text: '连接成功 · 模型 ' + model + ms() + modelNote(), hint: '' };
      }
      if (this.direct() === 'siliconflow') {
        const r = await fetchT(root + '/v1/user/info', { headers: this.auth() }, 15000);
        if (!r.ok) await httpFail(r);
        let bal = NaN;
        try { bal = Number(((await r.json()).data || {}).balance); } catch (e) { /* 不是 JSON 就不显示余额 */ }
        if (isFinite(bal) && bal <= 0) return { ok: false, kind: 'balance', text: '地址和 Key 都通了，可是余额是 0：出片之前要先充值', hint: DIAG.balance[1] };
        return { ok: true, kind: 'ok', text: '连接成功 · 模型 ' + model + (isFinite(bal) ? ' · 余额 ' + bal.toFixed(2) : '') + ms() + (isFinite(bal) && bal < 1 ? '。提醒：余额不到 1 元，可能不够出一集' : ''), hint: '' };
      }
      if (!root) return { ok: true, kind: 'ok', text: '已保存。第一次生成视频的时候才会真正用到。', hint: '' };
      const r = await fetchT(root + '/v1/models', { headers: this.auth() }, 15000);
      if (r.status === 404 || r.status === 405) return { ok: true, kind: 'ok', text: '地址通了（它没有 /v1/models，生成的时候才用到 Key）' + ms(), hint: '' };
      if (!r.ok) await httpFail(r);
      let names = [];
      try { const d = await r.json(); names = (d.data || d.models || []).map((m) => (typeof m === 'string' ? m : m.id || m.name)).filter(Boolean); } catch (e) { /* 不是 JSON */ }
      const lost = model && names.length && !names.includes(model) ? '。提醒：它列出的模型里没有「' + model + '」，核对一下模型名（有 ' + names.slice(0, 4).join('、') + (names.length > 4 ? ' 等' : '') + '）' : '';
      return { ok: true, kind: 'ok', text: '连接成功' + (names.length ? ' · ' + names.slice(0, 4).join('、') : '') + ms() + lost, hint: '' };
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      return Object.assign({ ok: false }, diagnoseFail({ status: e && e.status, body: e && e.raw, error: e.status ? null : e, model, base: root }));
    }
  },
  /** 老的调用方式：只要一句话 */
  async test() {
    const r = await this.check();
    if (!r.ok) throw Object.assign(new Error(r.text), { diag: r, status: r.status });
    return r.text;
  },

  /* ===== 直连的视频模型 ===== */
  /** 万相各代的参数不一样：2.7 起用 resolution + ratio，2.6 能选时长，2.5 只能 5 或 10 秒，更早的固定 5 秒 */
  wanParams(model, want) {
    const m = String(model).match(/wan(\d)\.(\d)/), a = m ? Number(m[1]) : 2, b = m ? Number(m[2]) : 6;
    if (a > 2 || b >= 7) return { resolution: '720P', ratio: '9:16', duration: clamp(Math.round(want), 2, 15) };
    if (b === 6) return { size: '720*1280', duration: clamp(Math.round(want), 2, 15) };
    if (b === 5) return { size: '720*1280', duration: want > 5.5 ? 10 : 5 };
    return { size: /2\.1/.test(model) ? '720*1280' : '480*832' };
  },

  /** 提交一段画面，返回任务号。want：想要几秒 */
  async submitClip(prompt, want, signal) {
    const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey }, model = this.model();
    if (this.direct() === 'dashscope') {
      const r = await fetch(this.root() + '/api/v1/services/aigc/video-generation/video-synthesis', {
        method: 'POST', signal, headers: Object.assign({ 'X-DashScope-Async': 'enable' }, headers),
        body: JSON.stringify({ model, input: { prompt, negative_prompt: '文字, 字幕, 水印, logo, 低质量, 模糊, 变形' }, parameters: this.wanParams(model, want) }),
      });
      if (!r.ok) await httpFail(r);
      const d = await r.json();
      if (d && d.code && !d.output) throw new Error(sayRaw(d.message || d.code) || '服务商没有返回任务号');
      if (!(d.output && d.output.task_id)) throw new Error(sayRaw(d.message) || '服务商没有返回任务号');
      return String(d.output.task_id);
    }
    if (this.direct() === 'siliconflow') { // 硅基流动现在是 MiniMax 的视频模型：时长 5～15 秒，按秒计费
      const r = await fetch(this.root() + '/v1/video/submit', { method: 'POST', signal, headers,
        body: JSON.stringify({ model, prompt, duration: clamp(Math.round(want), 5, 15), resolution: '768p', ratio: '9:16' }) });
      if (!r.ok) await httpFail(r);
      const d = await r.json();
      const id = d.requestId || (d.data && d.data.taskId);
      if (!id) throw new Error(sayRaw(d.message) || '服务商没有返回任务号');
      return String(id);
    }
    throw new Error('这一项不是能直连的视频模型');
  },

  /** 问一段画面做到哪了：{ state: queued | running | done | failed, url?, error? } */
  async pollClip(id, signal) {
    if (this.direct() === 'dashscope') {
      const r = await fetch(this.root() + '/api/v1/tasks/' + encodeURIComponent(id), { headers: this.auth(), signal });
      if (!r.ok) await httpFail(r);
      const o = (await r.json()).output || {}, st = String(o.task_status || '').toUpperCase();
      if (st === 'SUCCEEDED') return o.video_url ? { state: 'done', url: this.abs(o.video_url) } : { state: 'failed', error: '任务结束了，但没有拿到画面' };
      if (['FAILED', 'CANCELED', 'UNKNOWN'].includes(st)) return { state: 'failed', error: sayRaw(o.message || o.code) || '任务' + st };
      return { state: st === 'RUNNING' ? 'running' : 'queued' };
    }
    const r = await fetch(this.root() + '/v1/video/status', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey }, body: JSON.stringify({ requestId: id }) });
    if (!r.ok) await httpFail(r);
    const d = await r.json(), v = d && typeof d.data === 'object' && d.data ? d.data : d || {};
    const st = String(v.status || '').toLowerCase(), vid = v.results && v.results.videos, first = Array.isArray(vid) ? vid[0] : null;
    if (st === 'succeed') {
      const url = (first && (first.url || first)) || v.videoUrl || '';
      return url ? { state: 'done', url: this.abs(String(url)) } : { state: 'failed', error: '任务结束了，但没有拿到画面' };
    }
    if (st === 'failed') return { state: 'failed', error: sayRaw(v.reason || d.message) || '生成失败' };
    return { state: st === 'inprogress' ? 'running' : 'queued' };
  },

  /**
   * 一集的画面：逐镜提交，一起等。最多允许两镜失败（合成时用星空顶上）。
   * 服务商多半限制同时跑几个任务：提交被拒就等一会儿再提，前面的做完就腾出位置了。
   * jobs：上一次做到一半时每一镜的任务号（页面关掉了，回来接着等，不重复提交、不重复花钱）；
   * onSave：任务号和进度一有变化就交出来（拿去存盘）。返回每一镜 { id, url }，没出来的那镜是 null
   */
  async clips(prompts, wants, { onProgress, onStatus, signal, jobs: saved, onSave } = {}) {
    const jobs = prompts.map((prompt, i) => {
      const s = saved && saved[i], back = !!(s && s.id && s.prompt === prompt); // back：上次提交过的，这次接着等
      return { i, prompt, want: wants[i], id: back ? s.id : '', state: back && (s.state === 'done' || s.state === 'running') ? s.state : 'wait', url: back ? s.url || '' : '', error: '', tries: 0, next: 0, back };
    });
    const save = () => { if (onSave) onSave(jobs.map((j) => ({ prompt: j.prompt, want: j.want, id: j.id, state: j.state, url: j.url }))); };
    const urls = () => jobs.map((j) => (j.state === 'done' ? j.url : '')); // 已经出来的画面地址：没做完也要给用户留个入口，钱已经花了
    /** 上次提交的那一镜，服务商那边查不到了（过期了、被清掉了）：这一镜重新提交 */
    const resubmit = (j) => { j.back = false; j.id = ''; j.state = 'wait'; j.url = ''; save(); };
    const t0 = performance.now(), say = () => { if (onStatus) onStatus('生成画面 · ' + jobs.filter((j) => j.state === 'done').length + '/' + jobs.length + ' 镜'); };
    for (;;) {
      for (const j of jobs) { // 还没提交的先提交
        if (j.id || Date.now() < j.next) continue;
        try { j.id = await this.submitClip(j.prompt, j.want, signal); j.state = 'queued'; j.back = false; save(); }
        catch (e) {
          if (e && e.name === 'AbortError') throw e;
          const msg = sayErr(e);
          if (++j.tries < 8 && (e.status === 429 || e.status === 503 || /频繁|429|limit|并发|繁忙|排队|过载|overload/i.test(msg))) { j.next = Date.now() + 6000 * j.tries; continue; }
          j.state = 'failed'; j.error = '第 ' + (j.i + 1) + ' 镜提交不上去：' + msg;
        }
      }
      let changed = false;
      for (const j of jobs) { // 问一圈进度
        if (!j.id || j.state === 'done' || j.state === 'failed') continue;
        try {
          const r = await this.pollClip(j.id, signal);
          if (r.state === 'done') { j.state = 'done'; j.url = r.url; changed = true; }
          else if (r.state === 'failed') {
            if (j.back) { resubmit(j); continue; } // 上次提交的那一镜没成：重新提交一次
            j.state = 'failed'; j.error = '第 ' + (j.i + 1) + ' 镜：' + (r.error || '服务商没有说明原因');
          } else { if (j.state !== r.state) changed = true; j.state = r.state; }
        } catch (e) {
          if (e && e.name === 'AbortError') throw e;
          if (/连不上|没有回话/.test(String(e && e.message))) { // 网络抖了一下：下一轮再问（问太多次都不通再算失败）
            j.miss = (j.miss || 0) + 1;
            if (j.miss >= 8) { j.state = 'failed'; j.error = '第 ' + (j.i + 1) + ' 镜：一直问不到进度（' + sayErr(e) + '）'; }
            continue;
          }
          if (/Key 不对|没有权限|余额不足|找不到|404/.test(String(e && e.message))) { // Key、余额、任务号的问题不会自己好；网络抖动下一轮再问
            if (j.back) { resubmit(j); continue; }
            j.state = 'failed'; j.error = '第 ' + (j.i + 1) + ' 镜：' + (e && e.message);
          }
        }
      }
      if (changed) save();
      const over = jobs.filter((j) => j.state === 'done' || j.state === 'failed').length;
      if (onProgress) onProgress(over / jobs.length);
      say();
      if (over === jobs.length) break;
      if (performance.now() - t0 > 15 * 60e3) throw Object.assign(new Error('等了 15 分钟还有画面没出来，稍后再试'), { clips: urls(), wait: true });
      await sleep(6000);
    }
    const bad = jobs.filter((j) => j.state === 'failed');
    if (bad.length > 2 || !jobs.some((j) => j.state === 'done')) throw Object.assign(new Error('有 ' + bad.length + ' 镜的画面没生成出来：' + (bad[0].error || '服务商没有说明原因')), { clips: urls() });
    return jobs.map((j) => (j.state === 'done' ? { id: j.id, url: j.url } : null));
 },

  /** 把生成的短片取回来存成本机文件；服务商不许跨域读取的话拿到 null */
  async grab(url, signal) {
    try { const r = await fetch(url, { signal }); return r.ok ? r.blob() : null; } catch (e) { if (e && e.name === 'AbortError') throw e; return null; }
  },

  /* ===== 给这一集写画面提示词、配音 ===== */
  /** 这一镜要念的话（去掉强调用的星号） */
  speech(sc) { return String(sc.n || '').replace(/[*#`]/g, '').trim(); },

  /** 让文本模型把每一镜写成给视频生成模型看的画面提示词；写不出来就用大白话顶上 */
  async shotPrompts(ep, style, signal) {
    const pick = { hook: (v) => (v.lines || []).join(' / '), compare: (v) => [v.left && v.left.label, v.right && v.right.label].filter(Boolean).join(' 对比 '),
      counter: (v) => [v.pre, v.label, v.sub].filter(Boolean).join('，'), bullets: (v) => (v.items || []).map((it) => it.title).join('、'),
      flow: (v) => (v.nodes || []).map((n) => (typeof n === 'string' ? n : n.text)).join(' → '), loop: (v) => (v.nodes || []).join(' ⇄ '), chain: (v) => (v.nodes || []).join(' → '),
      takeaway: (v) => v.text || '', quad: (v) => (v.cards || []).map((c) => c.k).join('、'), bars: (v) => (v.bars || []).map((b) => b.label).join('、') };
    const scenes = ep.scenes.map((sc, i) => { let gist = ''; try { gist = (pick[sc.t] || (() => ''))(sc.v || {}); } catch (e) { /* 画面参数缺了就只给解说 */ } return { i, t: sc.t, 讲的是: sc.n, 要点: gist }; });
    const system = `【宇宙狗 · 分镜画面】你是一位给 AI 视频生成模型写画面提示词的导演，要把一篇论文的短视频分镜逐镜写成画面提示词。
1. 每一镜一条，中文，60～120 个字，说清：主体、在做什么、环境、光线、镜头怎么动。
2. 画面是写意的影像：抽象概念用比喻和意象表达（比如「注意力」画成许多束光汇聚到一处）。画面里不能出现任何文字、字母、数字、图表、字幕、logo、水印，也不要真人明星的脸。
3. 竖屏 9:16，主体放在画面中上部（下三分之一要留给字幕）；电影感；全片的色调和质感保持一致。
4. 「讲的是」只用来理解这一镜的内容，不要把它抄进画面。
5. 只输出 JSON，不要 Markdown 代码块。`;
    const user = `风格：${style || '深色、克制、有科技感，按论文主题发挥'}\n标题：${ep.title_zh}\n分镜：${JSON.stringify(scenes)}\n\n输出格式：{"shots":["第 1 镜的画面提示词","第 2 镜的画面提示词","…"]}，条数要和分镜一样多。`;
    let out = null;
    try {
      const d = extractJSON(await AI.chat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, signal }));
      const arr = d && (d.shots || d.prompts);
      if (Array.isArray(arr) && arr.length >= ep.scenes.length && arr.slice(0, ep.scenes.length).every((p) => typeof p === 'string' && p.trim())) out = arr.slice(0, ep.scenes.length).map((p) => p.trim());
    } catch (e) { if (e && e.name === 'AbortError') throw e; }
    return ep.scenes.map((sc, i) => String(out ? out[i] : `电影感写意空镜，竖屏构图，主体在画面中上部，${style || '深色、克制、有科技感'}，缓慢推近。${this.speech(sc).replace(/[0-9０-９.,%]+/g, '').slice(0, 40)}`).slice(0, 600));
  },

  /** 解说的声音从哪儿来：先看「真人声解说」里配好的；没配的话，文本模型是硅基流动、百炼、OpenAI 的，同一个 Key 就能配音 */
  narrationSource() {
    if (typeof Voice !== 'undefined' && Voice.use()) return { kind: 'openai', base: Voice.cfg.baseUrl, key: Voice.cfg.apiKey, model: Voice.cfg.model, voice: Voice.cfg.voice, extra: Voice.cfg.provider === 'siliconflow' ? { stream: false } : {} };
    if (!AI.ready()) return null;
    const p = AI.cfg.provider, base = String(AI.cfg.baseUrl || '');
    if (p === 'siliconflow' || /siliconflow\./.test(base)) return { kind: 'openai', base, key: AI.cfg.apiKey, model: 'FunAudioLLM/CosyVoice2-0.5B', voice: 'FunAudioLLM/CosyVoice2-0.5B:anna', extra: { stream: false } };
    if (p === 'dashscope' || /dashscope\./.test(base)) return { kind: 'dashscope', base: base.replace(/\/compatible-mode\/v1.*$/, ''), key: AI.cfg.apiKey, model: 'qwen3-tts-flash', voice: 'Cherry' };
    if (/api\.openai\.com/.test(base)) return { kind: 'openai', base, key: AI.cfg.apiKey, model: 'gpt-4o-mini-tts', voice: 'nova' };
    return null;
  },

  /** 解说可以挑的声音：按配音从哪儿来给几个候选（要先能配音才有；点「试听」才真的去合成，只念样片那一镜的一句话） */
  voices() {
    const s = this.narrationSource();
    if (!s) return [];
    if (typeof Voice !== 'undefined' && Voice.use()) return [{ id: s.voice, name: '「真人声解说」里选好的声音' }];
    if (s.kind === 'dashscope') return [['Cherry', '女声'], ['Serena', '女声'], ['Ethan', '男声'], ['Chelsie', '女声']].map(([id, name]) => ({ id, name: name + ' · ' + id }));
    if (/CosyVoice/.test(String(s.model))) return [['anna', '女声'], ['bella', '女声'], ['claire', '女声'], ['alex', '男声'], ['benjamin', '男声']].map(([v, name]) => ({ id: String(s.model) + ':' + v, name: name + ' ' + v + ' · CosyVoice' }));
    if (/api\.openai\.com/.test(String(s.base))) return [['nova', '女声'], ['shimmer', '女声'], ['alloy', '中性'], ['echo', '男声'], ['onyx', '男声，低沉']].map(([id, name]) => ({ id, name: name + ' · ' + id }));
    return s.voice ? [{ id: s.voice, name: '默认声音' }] : [];
  },

  /** 一段解说的声音文件。voice：换成别的声音（出片前挑声音用；不给就用默认的） */
  async narration(text, signal, voice) {
    const s = Object.assign({}, this.narrationSource(), voice ? { voice } : {});
    if (!s) throw new Error('配音要一个能语音合成的 Key：文本模型选「硅基流动」或「通义千问 · 百炼」（同一个 Key 就能配音），或者在「我的 → 观看设置」里配「真人声解说」');
    const base = String(s.base).replace(/\/+$/, '');
    if (s.kind === 'dashscope') {
      // 开着 SSE 要：声音直接以 base64 随回应回来，不用再去别的域名取文件
      const r = await fetch(base + '/api/v1/services/audio/tts/SpeechSynthesizer', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.key, 'X-DashScope-SSE': 'enable' }, body: JSON.stringify({ model: s.model, input: { text, voice: s.voice, format: 'mp3' } }) });
      if (!r.ok) await httpFail(r);
      const raw = await r.text();
      let b64 = '', direct = null;
      for (const line of raw.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        try {
          const o = JSON.parse(line.slice(5).trim()), a = o && o.output && o.output.audio;
          if (o && o.code && o.code !== '0') throw new Error(o.message || o.code);
          if (a && a.data) b64 += a.data; else if (a && a.url) direct = a.url;
        } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
      }
      if (!b64 && direct) { const q = await fetch(direct, { signal }); if (!q.ok) throw new Error('配音文件取不回来（HTTP ' + q.status + '）'); return q.blob(); }
      if (!b64) throw new Error('配音服务没有返回声音');
      const bin = atob(b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Blob([u8], { type: 'audio/mpeg' });
    }
    const r = await fetch(base + '/audio/speech', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.key }, body: JSON.stringify(Object.assign({ model: s.model, input: text, voice: s.voice, response_format: 'mp3' }, s.extra || {})) });
    if (!r.ok) await httpFail(r);
    const blob = await r.blob();
    if (!blob.size || /json|text/.test(blob.type)) throw new Error('配音服务没有返回声音文件');
    return blob;
  },

  /* ===== 整条管线 ===== */
  /** 料不齐（只许用本机的料、可其中有一样已经不在了）：老实说，别偷偷花钱重新生成 */
  NOT_HERE: '上次生成的画面或配音已经不在这台设备上了，没法只重录。点「重新生成视频」会重新生成（按视频模型的计费标准收费）',
  /**
   * 备料：写画面提示词、配音、生成每一镜的画面。onStage(一句话)、onProgress(0~1) 画进度用。
   * 合成失败（比如录的时候页面被切到后台）可以拿它直接再录一次，不用重新生成。
   * cache：{ id, stamp }——备料的同时往本机存一份（见 Prep）。做到一半关了页面，回来按同一个 id 再做：
   * 上次的配音、已经出来的画面直接用，提交出去的任务接着等，只补没做完的那几镜。
   * voice：解说用哪个声音；only：只做这几镜（出片前看样片。样片那一镜也记进料里，全量生成时直接用，不重复生成）；
   * freeze：只许用本机已有的料，一段新的都不生成（换个比例、配乐重录一遍时用，不花钱），料不齐就报错
   */
  async prepare({ ep, style, onStage, onProgress, signal, cache, voice, only, freeze }) {
    const say = (s) => { if (onStage) onStage(s); }, pct = (p) => { if (onProgress) onProgress(p); };
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const n = ep.scenes.length, all = Array.from({ length: n }, (_, i) => i), pick = only && only.length ? all.filter((i) => only.includes(i)) : all, part = pick.length < n; // part：只做几镜（样片）
    const shots = ep.scenes.map((sc) => ({ sc, prompt: '', audio: null, blob: null, dur: 0 }));
    const C = cache && cache.id ? await Prep.load(cache.id, cache.stamp) : null, key = C && C.id; // C：这一集上次的料（没有就是 null）
    try {
      const same = !!(C && C.jobs.length === n), job = (i) => (same ? C.jobs[i] : null) || {};
      let prompts = same ? C.jobs.map((j) => (j && j.prompt) || '') : [];
      if (!prompts.length || prompts.some((x) => !x)) {
        let fresh = [];
        if (!freeze) { say('写每一镜的画面提示词…'); pct(0.03); fresh = await this.shotPrompts(ep, style, signal); }
        prompts = all.map((_, i) => prompts[i] || (job(i).state === 'done' && job(i).prompt ? job(i).prompt : fresh[i] || '')); // 已经出过画面的那一镜：画面是照当时的提示词做的，沿用它的
        if (C && !freeze) C.save(all, prompts.map((prompt, i) => (job(i).id ? job(i) : { prompt, want: 0, id: '', state: 'wait', url: '' }))); // 提示词先记下来：这会儿关了页面，回来不用重写
      }
      say('给解说配音…'); pct(0.08);
      for (const i of pick) {
        const sc = ep.scenes[i], text = this.speech(sc);
        let audio = null;
        if (text) {
          try {
            let blob = C ? await Prep.get(key, 'v', i) : null; // 上次的配音还在：不用再要一遍
            const decode = async (b) => { try { return await ac.decodeAudioData(await b.arrayBuffer()); } catch (e) { return null; } };
            audio = blob ? await decode(blob) : null;
            if (!audio) {
              if (C && blob) Prep.del(key, 'v', i);
              if (freeze) throw Object.assign(new Error(this.NOT_HERE), { notHere: true }); // 只许重录、料却不在了：原话照说，别包成「配音没出来」
              blob = await this.narration(text, signal, voice);
              if (C) Prep.put(key, 'v', i, blob);
              audio = await decode(blob);
            }
            if (!audio) throw new Error('声音文件解不出来');
          } catch (e) { if (e && (e.name === 'AbortError' || e.notHere)) throw e; throw new Error('配音没出来：' + (e && e.message ? e.message : '网络不通')); }
        }
        // 这一镜多长：有声音按声音算，没声音按字数估（每秒 4.4 个字）
        shots[i].audio = audio; shots[i].prompt = prompts[i] || '';
        shots[i].dur = Composer.shotDur(audio ? audio.duration : 0, text);
        pct(0.08 + 0.07 * (i + 1) / n);
      }
      for (const i of all) if (!pick.includes(i)) { const text = this.speech(ep.scenes[i]); shots[i].prompt = prompts[i] || ''; shots[i].dur = Composer.shotDur(0, text); } // 样片只做一镜：其余的时长先按字数估
      if (same) for (const i of pick) if (job(i).state === 'done') shots[i].blob = await Prep.get(key, 'c', i); // 上次取回来的画面还在：这一镜不用再生成
      if (freeze && (!shots.some((s) => s.blob) || pick.some((i) => job(i).state === 'done' && !shots[i].blob))) throw new Error(this.NOT_HERE);
      const durs = shots.map((s) => Math.ceil(s.dur)), before = same ? C.jobs.map((j) => j && j.id) : []; // before：这次动手之前每一镜的任务号
      const doneUrls = () => shots.map((s, i) => (s.blob || (C && job(i).state === 'done' ? job(i).url : ''))); // 已经出来的画面地址（取回来的、没取回来的都算）
      try {
      for (let round = 0; round < 2 && !freeze; round++) {
        const idx = all.filter((i) => !shots[i].blob && pick.includes(i));
        if (!idx.length) break;
        const left = idx.length, from = 0.15 + 0.6 * (n - left) / n;
        say(round ? '有 ' + left + ' 镜的短片过期了，重新生成…' : (part ? '做样片，' : left < n ? '接着生成剩下的画面，' : '交给视频模型，') + '一共 ' + left + ' 段画面…');
        const got = await this.clips(idx.map((i) => prompts[i]), idx.map((i) => durs[i]), {
          signal, onStatus: say, onProgress: (p) => pct(from + 0.6 * p * left / n),
          jobs: !round && same ? idx.map((i) => C.jobs[i]) : null, // 第一轮：接着等上次提交出去的任务
          onSave: C ? (list) => C.save(idx, list) : null,
        });
        say('把画面取回来…'); pct(from + 0.6 * left / n);
        let expired = 0;
        for (let k = 0; k < got.length; k++) {
          const i = idx[k];
          if (!got[k]) continue;
          shots[i].blob = await this.grab(got[k].url, signal);
          if (shots[i].blob) { if (C) Prep.put(key, 'c', i, shots[i].blob); }
          else if (!round && before[i] && before[i] === got[k].id) expired++; // 还是上次那个任务：任务号查得到，短片地址却过期了。这一镜重新提交
        }
        if (!expired) break;
      }
      } catch (e) { throw Object.assign(e, { clips: doneUrls() }); } // 没做完、取消了：已经出来的画面地址也带走
      const gotAll = shots.filter((s) => s.blob).length;
      if (!gotAll) { const e = new Error('画面生成了，但这家服务商不允许网页读取短片（跨域限制），没法在这里合成。换一家视频模型试试'); e.clips = doneUrls(); throw e; }
      if (gotAll < n && !part) say('有 ' + (n - gotAll) + ' 镜的画面取不回来，合成时用星空顶上');
      return { shots, title: ep.title_zh, provider: this.cfg.provider, model: this.model(), clips: doneUrls(), voice: voice || '' };
    } finally { ac.close().catch(() => {}); }
  },

  /**
   * 出片前看样片：只做第 i 镜。用现在选的画面风格做一段（这一段记进料里，全量生成时直接用，不重复花钱），
   * 再用另一种风格（alt.prompt）做一段对比（只是给用户看的，不进料）。altWant：对比那一段要几秒
   */
  async sample({ ep, style, alt, cache, voice, i, signal, onStage, onProgress }) {
    const prep = await this.prepare({ ep, style, cache, voice, only: [i], signal, onStage, onProgress });
    const c = await Prep.load(cache.id, cache.stamp), job = c && c.jobs[i], s = prep.shots[i];
    if (!s.blob || !job || !job.id) throw new Error('样片这一镜没有生成出来');
    const out = { i, audio: s.audio, want: Math.ceil(s.dur), blob: s.blob, url: URL.createObjectURL(s.blob), prompt: s.prompt, id: job.id, remote: job.url, other: null };
    if (alt && alt.prompt && alt.prompt !== style) { // 对比那一段没做出来不算失败：主样片已经好了
      try { out.other = await this.sampleAlt({ ep, alt: alt.prompt, i, want: out.want, signal, onStatus: onStage }); } catch (e) { if (e && e.name === 'AbortError') throw e; out.otherErr = sayErr(e); }
    }
    return out;
  },
  /** 样片的另一段：同一条解说，换一种画面风格 */
  async sampleAlt({ ep, alt, i, want, signal, onStatus, onProgress }) {
    const say = (s) => { if (onStatus) onStatus(s); };
    say('再用另一种风格做一段对比…');
    const prompts = await this.shotPrompts(ep, alt, signal);
    const got = await this.clips([prompts[i] || ''], [want], { signal, onStatus: say, onProgress });
    const blob = got[0] ? await this.grab(got[0].url, signal) : null;
    if (!blob) throw new Error('对比的那一段没取回来');
    return { blob, url: URL.createObjectURL(blob), prompt: prompts[i], want, id: got[0].id, remote: got[0].url };
  },

  /** 合成：把备好的画面、字幕、解说录成一条。canvas 给一块画布，或者给一个函数（到这一步才调用，把画布放进页面）。ratio / bed / loud / mp4 见 Composer.run */
  async compose(prep, { canvas, onStage, onProgress, signal, ratio, bed, loud, mp4 }) {
    const say = (s) => { if (onStage) onStage(s); }, pct = (p) => { if (onProgress) onProgress(p); };
    if (!Composer.supported()) throw new Error('这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试');
    const shots = prep.shots, urls = [], ctx = new (window.AudioContext || window.webkitAudioContext)();
    shots.forEach((s) => { if (!s.blob) return; const u = URL.createObjectURL(s.blob); urls.push(u); s.video = Object.assign(document.createElement('video'), { src: u, muted: true, loop: true, playsInline: true, preload: 'auto' }); });
    try {
      const secs = shots.reduce((a, s) => a + s.dur, 0) + Composer.PRE + Composer.TAIL;
      say('把画面、字幕和解说录成一条视频，要 ' + fmtDur(secs) + '。请让这个页面留在前台'); pct(0.82);
      if (document.hidden) { // 人不在（切到别的标签页、别的软件）：等回来再录。现在就开录，页面一帧都画不出来，白录一遍
        say('画面和配音都备好了。回到这个页面，就开始录成一条视频…');
        await new Promise((res, rej) => {
          const off = () => done(Object.assign(new Error('已取消'), { name: 'AbortError' })), on = () => { if (!document.hidden) done(); };
          const done = (e) => { document.removeEventListener('visibilitychange', on); if (signal) signal.removeEventListener('abort', off); if (e) rej(e); else res(); };
          document.addEventListener('visibilitychange', on);
          if (signal) { signal.addEventListener('abort', off); if (signal.aborted) return off(); }
        });
        say('接着录：把画面、字幕和解说录成一条视频，要 ' + fmtDur(secs));
      }
      const cv = typeof canvas === 'function' ? canvas() : canvas;
      if (!cv) throw new Error('页面没准备好');
      let poster = '';
      const blob = await Composer.run({ shots, title: prep.title, canvas: cv, ctx, signal, ratio, bed, loud, mp4, onProgress: (p) => { if (!poster && p > .02) poster = thumb(cv); pct(0.82 + 0.18 * p); } });
      return { blob, seconds: secs, mime: blob.type, model: prep.model, provider: prep.provider, poster, timeline: Composer.timeline(shots), ratio: Composer.layout(ratio).ratio };
    } finally { urls.forEach((u) => URL.revokeObjectURL(u)); shots.forEach((s) => { s.video = null; }); ctx.close().catch(() => {}); }
  },

  /** 直连视频模型，出一集：prepare + compose。reuse：这次页面打开期间备好的料；cache：上一次页面打开时备好的料（见 Prep）；freeze：只用本机已有的料重录一遍 */
  async make({ ep, style, canvas, reuse, cache, onPrepared, onStage, onProgress, signal, voice, ratio, bed, loud, mp4, freeze }) {
    let prep = reuse && reuse.shots && reuse.shots.length === ep.scenes.length ? reuse : null;
    if (!prep) { prep = await this.prepare({ ep, style, onStage, onProgress, signal, cache, voice, freeze }); if (onPrepared) onPrepared(prep); }
    return this.compose(prep, { canvas, onStage, onProgress, signal, ratio, bed, loud, mp4 });
  },

  /* ===== 站点视频服务：提交 → 轮询 → 取片 ===== */
  /** 发给视频 agent 的内容：一份能直接读的文字版（prompt），加一份结构化的（论文 + 写好的一集） */
  payload(paper, ep, style) {
    const pick = (o, ks) => ks.reduce((a, k) => { if (o[k] != null && o[k] !== '') a[k] = o[k]; return a; }, {});
    return {
      model: this.model() || undefined,
      prompt: [ep.title_zh].concat(ep.scenes.map((s) => String(s.n || '').trim()).filter(Boolean)).join('\n'),
      seconds: Math.round(Data.estSeconds(ep)),
      size: '720x1280',
      cosmodog: {
        format: 'cosmodog-video', version: 1, style: String(style || ''),
        paper: Object.assign(pick(paper, ['title', 'authors', 'year', 'venue', 'arxiv', 'abstract']), paper.text ? { fulltext: String(paper.text) } : {}),
        episode: pick(ep, ['id', 'title_zh', 'title_en', 'arxiv', 'url', 'year', 'venue', 'authors', 'tags', 'evidence', 'motivation', 'method', 'result', 'conclusion', 'scenes', 'lyrics']),
      },
    };
  },

  /** 提交一个成片任务，然后盯着它到做完。onSubmit(id)：任务号一拿到就回调；onStatus、onProgress 画进度用 */
  async generate({ paper, ep, style, onSubmit, onStatus, onProgress, signal }) {
    if (onStatus) onStatus('提交给视频模型…');
    // 文本模型的 Key 也带上：agent 要配音、写分镜提示词的话，用的是同一个
    const llm = AI.ready() ? { 'X-Cosmodog-LLM-Key': AI.cfg.apiKey, 'X-Cosmodog-LLM-Base': AI.cfg.baseUrl, 'X-Cosmodog-LLM-Model': AI.cfg.model } : {};
    const r = await fetch(this.root() + '/v1/videos', { method: 'POST', signal, headers: this.auth({ 'Content-Type': 'application/json' }, llm), body: JSON.stringify(this.payload(paper, ep, style)) });
    if (!r.ok) await httpFail(r);
    const d = await r.json().catch(() => ({}));
    const id = d.id || d.task_id || d.video_id || (d.data && d.data.id) || '';
    if (!id) throw new Error('接口没有返回任务号（id）');
    if (onSubmit) onSubmit(String(id));
    return this.watch(String(id), { onStatus, onProgress, signal });
  },

  /** 盯着一个任务，直到成片或者失败。网络抖了几下不算失败（任务在服务商那边照做，钱已经花了）；任务确认没了、失败了才丢任务号 */
  async watch(id, { onStatus, onProgress, signal } = {}) {
    const t0 = performance.now(), say = (s) => { if (onStatus && s && s !== say.last) { say.last = s; onStatus(s); } };
    let wait = 4000, misses = 0;
    for (;;) {
      let d = null;
      try {
        const q = await fetchT(this.root() + '/v1/videos/' + encodeURIComponent(id), { headers: this.auth(), signal }, 40000);
        if (q.status === 404) throw Object.assign(new Error('服务商那边找不到这个任务了（多半是过期了）'), { gone: true });
        if (!q.ok) await httpFail(q);
        d = await q.json();
      } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        if (e && (e.gone || [401, 402, 403].includes(e.status))) throw e;
        if (++misses >= 5) throw e;
        await sleep(wait); wait = Math.min(12000, wait * 1.15);
        continue;
      }
      misses = 0;
      const v = d && typeof d.data === 'object' && d.data ? d.data : d || {};
      const st = String(v.status || '').toLowerCase(), num = Number(v.progress);
      if (onProgress && v.progress != null && isFinite(num)) onProgress(clamp(num > 1 ? num / 100 : num, 0, 1));
      say(v.stage || v.message || '');
      if (['completed', 'succeeded', 'success', 'done', 'finished'].includes(st)) {
        const url = v.video_url || v.url || v.content_url || '/v1/videos/' + encodeURIComponent(id) + '/content';
        return { id, url: this.abs(String(url)), poster: v.poster_url || v.poster ? this.abs(String(v.poster_url || v.poster)) : '', seconds: Number(v.seconds || v.duration) || 0, expiresAt: v.expires_at || v.expires || '', remote: true, at: Date.now(), model: this.cfg.model || '' };
      }
      if (['failed', 'error', 'cancelled', 'canceled'].includes(st)) throw Object.assign(new Error(sayRaw(v.error && (v.error.message || v.error)) || '视频没生成出来'), { gone: true });
      if (signal && signal.aborted) throw abortErr();
      if (performance.now() - t0 > 20 * 60e3) throw new Error('等了 20 分钟还没好，稍后再回来看看');
      if (!say.last) say('排队中…');
      await sleep(wait);
      wait = Math.min(12000, wait * 1.15);
    }
  },
};


/* ---------- 作品仓库：我做的每一集 ---------- */
const Works = {
  list: [],
  noPoster: store.get('tidy', false) === true, // 浏览器给作品清单的地方不够过一次：清单里不再存封面图（成片还在，封面随时能从成片里重新截一张）
  gone: [], // 这次打开页面之后删掉的：别的窗口里还留着的话，存盘时不要再带回来

  /** 启动时读出本机保存的作品，并把音频、成片从 IndexedDB 取回来。Promise 存在 ready 上：创作舱等它完成了再重画一次（文件取回来要比页面晚一点） */
  init() { return (this.ready = this.load()); },
  async load() {
    const all = store.get('works', []);
    this.list = (Array.isArray(all) ? all : []).filter(Works.ok).map((w) => Object.assign({ audio: null }, w, { ep: Object.assign({}, w.ep) }));
    if (Array.isArray(all) && this.list.length !== all.length) { store.quarantine('works', all, [], all.length - this.list.length); this.persist(); } // 有几条不是完整的一集：留个底（做备份时会带上），只读能用的那几条，并且马上把能用的写回去
    this.sync();
    for (const w of this.list) await this.hydrate(w);
  },
  /** 存着的一条像不像一集：编号、什么时候做的、标题、分镜（每一镜都有解说词）都得在 */
  ok(w) {
    return !!(w && typeof w === 'object' && typeof w.id === 'string' && w.id && typeof w.createdAt === 'number' && isFinite(w.createdAt)
      && w.ep && typeof w.ep === 'object' && typeof w.ep.title_zh === 'string' && Array.isArray(w.ep.scenes) && w.ep.scenes.length > 0 && w.ep.scenes.every((x) => x && typeof x === 'object' && typeof x.n === 'string'));
  },

  /** 把这一集存在本机的歌曲、成片取回来，变成能播的地址 */
  async hydrate(w) {
    if (w.audio && w.audio.key) {
      try {
        const blob = await IDB.get(w.audio.key);
        if (blob) w.ep.audio = { url: URL.createObjectURL(blob), duration: w.audio.duration, sections: w.audio.sections || [], provider: w.audio.provider };
        else if (w.audio.remoteUrl) w.ep.audio = { url: w.audio.remoteUrl, duration: w.audio.duration, sections: w.audio.sections || [], provider: w.audio.provider, remote: true };
      } catch (e) { /* 读不出音频：这一集照常讲解，歌曲版退回念白 */ }
    }
    const v = w.video;
    if (!v || !v.local || !v.key) return;
    try { const blob = await IDB.get(v.key); if (blob) { v.url = URL.createObjectURL(blob); if (!v.poster) this.reposter(w, v, blob); } else w.video = null; } catch (e) { /* 读不出就当没有成片 */ }
  },

  /** 作品进入播放列表：归到「我的星球」，和官方的集一样参与推荐 */
  sync() {
    const mine = this.list.filter((w) => w.ep && Array.isArray(w.ep.scenes) && w.ep.scenes.length).sort((a, b) => a.createdAt - b.createdAt);
    mine.forEach((w, i) => { w.ep.album = 'mine'; w.ep.ep = i + 1; w.ep.source = 'creator'; });
    Data.setWorks(mine.map((w) => w.ep));
  },

  /** 清单里没存封面图（地方不够时先不存的）：从成片里重新截一张，只放在内存里给人看 */
  reposter(w, v, blob) { posterFrom(blob).then((p) => { if (p && this.list.includes(w)) v.poster = p; }).catch(() => {}); },

  /** 存盘，返回有没有存上（浏览器的地方满了会存不上）。别的窗口里新存进来的作品也带上：两边各存各的，不互相盖 */
  persist() {
    const disk = store.get('works', []);
    if (Array.isArray(disk)) disk.forEach((w) => {
      if (!w || !w.id || !w.ep || !Array.isArray(w.ep.scenes) || this.gone.includes(w.id) || this.list.some((x) => x.id === w.id)) return;
      const add = Object.assign({ audio: null }, w, { ep: Object.assign({}, w.ep) });
      this.list.push(add); this.hydrate(add);
    });
    const pack = () => this.list.map((w) => Object.assign({}, w, { ep: Object.assign({}, w.ep, { audio: undefined }), video: packVideo(w.video, this.noPoster) }));
    let ok = store.set('works', pack(), true);
    if (!ok && !this.noPoster) { // 浏览器给清单的地方不够：先不存封面图（清单里最大的一块、又是最不要紧的：成片还在，随时能重新截）
      this.noPoster = true; store.set('tidy', true, true);
      ok = store.set('works', pack(), true);
      if (ok) toast('浏览器给作品清单的地方不够了：以后清单里不存封面图，封面从成片里重新截。想彻底宽裕一点，到「我的 → 本机空间」清一清', 7000);
    }
    if (!ok) store.sayFull();
    return ok;
  },
  get(id) { return this.list.find((w) => w.id === id) || null; },

  create(paper) {
    const w = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), createdAt: Date.now(), updatedAt: Date.now(), paper, audio: null, ep: null };
    this.list.push(w);
    return w;
  },
  save(w) { w.updatedAt = Date.now(); if (!this.list.includes(w)) this.list.push(w); const ok = this.persist(); this.sync(); return ok; },

  async setAudio(w, a) {
    const key = 'song:' + w.id;
    w.audio = { key, provider: a.provider, duration: a.duration, sections: a.sections || [], remoteUrl: a.remoteUrl || '', savedAt: Date.now() };
    if (a.blob) { await IDB.set(key, a.blob); w.ep.audio = { url: URL.createObjectURL(a.blob), duration: a.duration, sections: a.sections || [], provider: a.provider }; }
    else w.ep.audio = { url: a.remoteUrl, duration: a.duration, sections: a.sections || [], provider: a.provider, remote: true };
    this.save(w);
  },
  async clearAudio(w) {
    if (w.audio && w.audio.key) { try { await IDB.del(w.audio.key); } catch (e) { /* 没有就没有 */ } }
    w.audio = null; delete w.ep.audio; this.save(w);
  },

  /** 把合成的成片存进本机：文件放 IndexedDB，作品上只记钥匙、时长和一张缩略图 */
  async setVideo(w, blob, meta) {
    const key = 'video:' + w.id;
    await IDB.set(key, blob);
    w.video = Object.assign({ local: true, key, url: URL.createObjectURL(blob), at: Date.now() }, meta || {});
    this.save(w);
  },
  async clearVideo(w) {
    if (w.video && w.video.key) { try { await IDB.del(w.video.key); } catch (e) { /* 没有就没有 */ } }
    w.video = null; this.save(w);
  },

  async remove(id) {
    const w = this.get(id);
    this.gone.push(id);
    for (const k of ['video:' + id, 'song:' + id, 'song-pending:' + id]) { try { await IDB.del(k); } catch (e) { /* 没有就没有 */ } } // 连同没来得及挂到作品上的零碎文件
    if (w) [w.ep && w.ep.audio && w.ep.audio.url, w.video && w.video.url].forEach((u) => { if (u && u.indexOf('blob:') === 0) URL.revokeObjectURL(u); });
    try { await Prep.clear(id); } catch (e) { /* 没有就没有 */ }
    this.list = this.list.filter((x) => x.id !== id);
    this.persist(); this.sync();
  },

  /** 导出成一个 JSON 文件；音频如果存在本机，就一起带上；成片视频只带在线的地址（本机合成的文件太大，不带） */
  async exportJSON(w) {
    const out = { format: 'cosmodog-work', version: 1, title: w.ep.title_zh, paper: w.paper, ep: Object.assign({}, w.ep, { audio: undefined, album: undefined, ep: undefined }), audio: null, video: cleanVideo(w.video) };
    if (w.audio && w.audio.key) {
      try {
        const blob = await IDB.get(w.audio.key);
        if (blob) out.audio = { type: blob.type, data: await blobToDataURL(blob), duration: w.audio.duration, sections: w.audio.sections, provider: w.audio.provider };
      } catch (e) { out.audio = null; }
    } else if (w.audio && w.audio.remoteUrl) out.audio = { url: w.audio.remoteUrl, duration: w.audio.duration, sections: w.audio.sections, provider: w.audio.provider };
    downloadFile(JSON.stringify(out), (w.ep.title_zh || '作品') + '.cosmodog.json', 'application/json');
    if (w.video && w.video.local && typeof toast === 'function') toast('已导出。本机合成的成片视频不带在文件里，想留着请另外「下载成片」', 4200);
  },

  /** 导入别人分享的作品文件 */
  async importJSON(file) { return this.importObj(extractJSON(await file.text())); },
  /** 导入一个作品对象（文件或分享链接里解出来的） */
  async importObj(d) {
    if (!d || d.format !== 'cosmodog-work' || !d.ep || !Array.isArray(d.ep.scenes)) throw new Error('这不是宇宙狗的作品文件');
    const w = this.create(d.paper || {});
    const src = d.ep, L = src.lyrics;
    // 顺手清洗一遍：别人（或老版本）做的文件里格式不一定对，直接拿去画会出错
    const ok = AI.normalize({ title_zh: src.title_zh, title_en: src.title_en, tags: src.tags, evidence: src.evidence, quad: { motivation: src.motivation, method: src.method, result: src.result, conclusion: src.conclusion }, scenes: Array.isArray(src.scenes) ? src.scenes : [] }, d.paper || {});
    const txt = (v, n) => String(v == null ? '' : v).slice(0, n), num = (v, d) => (isFinite(Number(v)) ? Number(v) : d);
    w.ep = Object.assign({}, ok, { // 只挑认得的字段、都改成该有的类型：分享链接是别人写的，里面什么都可能有
      id: w.id, album: 'mine', source: 'creator',
      arxiv: (txt(src.arxiv, 40).match(/^\s*(\d{4}\.\d{4,5})(v\d+)?\s*$/) || ['', ''])[1], authors: txt(src.authors, 300), org: txt(src.org, 120), venue: txt(src.venue, 80), year: txt(src.year, 12),
      url: /^https?:\/\//i.test(String(src.url || '')) ? txt(src.url, 500) : '',
      likes: Math.max(0, Math.floor(num(src.likes, 0))), by: d.by ? String(d.by).slice(0, 16) : txt(src.by, 16),
      title_zh: txt(src.title_zh || ok.title_zh || '导入的作品', 40),
      lyrics: L && Array.isArray(L.lines) && L.lines.length && L.lines.every((p) => Array.isArray(p) && p.length)
        ? { title: txt(L.title, 12), style: txt(L.style, 24), bpm: Math.min(124, Math.max(76, Math.round(num(L.bpm, 88)))), beat: ['rap', 'lofi', 'trap', 'house'].includes(L.beat) ? L.beat : 'lofi', lineSecs: num(L.lineSecs, 3.4), lines: L.lines.slice(0, 8).map((p) => p.slice(0, 2).map((x) => String(x || '').slice(0, 40))) }
        : null,
    });
    if (d.by) { w.shared = true; w.ep.by = String(d.by).slice(0, 16); } // 别人分享来的：记下作者
    if (cleanVideo(d.video)) w.video = cleanVideo(d.video);
    if (d.audio && d.audio.data) {
      const blob = await (await fetch(d.audio.data)).blob();
      await this.setAudio(w, { blob, provider: d.audio.provider || 'import', duration: d.audio.duration || 0, sections: d.audio.sections || [] });
    } else if (d.audio && /^https?:/.test(d.audio.url || '')) {
      await this.setAudio(w, { blob: null, remoteUrl: d.audio.url, provider: d.audio.provider || 'import', duration: d.audio.duration || 0, sections: d.audio.sections || [] });
    } else this.save(w);
    return w;
  },
};

function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}
/** 作品上的成片视频，存进 localStorage 的样子：本机合成的只记钥匙和时长（文件在 IndexedDB，地址每次打开页面重新生成）；在线的只记地址 */
function packVideo(v, noPoster) {
  if (!v) return null;
  // timeline：每一镜的真实起止（导出字幕、取封面要用）；ratio：画面比例；rec：录的时候的设置（比例、配乐、音量统一、格式），改了就能只重录、不重新生成画面
  if (v.local) return { local: true, key: String(v.key), seconds: Number(v.seconds) || 0, mime: String(v.mime || ''), model: String(v.model || ''), provider: String(v.provider || ''), poster: !noPoster && typeof v.poster === 'string' ? v.poster : '', at: Number(v.at) || 0,
    timeline: v.timeline && Array.isArray(v.timeline.shots) ? { v: 1, total: Number(v.timeline.total) || 0, shots: v.timeline.shots.map((s) => ({ t: String(s.t || ''), n: String(s.n || ''), dur: Number(s.dur) || 0, say: Number(s.say) || 0, voice: s.voice ? 1 : 0 })) } : null,
    ratio: String(v.ratio || '9:16'), rec: typeof v.rec === 'string' ? v.rec : '' };
  return cleanVideo(v);
}
/** 在线的成片：地址是完整的 http(s) 链接才算数（文件在服务商那边，这里只记地址和时长）。本机合成的不走这里：分享链接和导出文件带不下 */
function cleanVideo(v) {
  if (!v || v.local || !/^https?:\/\//.test(v.url || '')) return null;
  return { url: String(v.url), poster: /^https?:\/\//.test(v.poster || '') ? String(v.poster) : '', seconds: Number(v.seconds) || 0, expiresAt: v.expiresAt || '', at: Number(v.at) || 0, model: String(v.model || '') };
}
/** 把一块画布缩小成缩略图（成片的封面用）。横屏、方形的成片，缩略图跟着它的形状走，不压扁 */
function thumb(cv, w = 180, h = 320) {
  const k = cv.width && cv.height ? cv.width / cv.height : 9 / 16;
  if (k > 1.2) h = Math.round(w / k); else if (k >= 1) w = h = 260; else w = Math.round(h * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(cv, 0, 0, w, h);
  try { return c.toDataURL('image/jpeg', .8); } catch (e) { return ''; }
}
function downloadFile(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

/* ---------- 读论文 PDF（pdf.js 只在上传时才加载） ---------- */
const PDF = {
  lib: null,
  async text(file) {
    if (!this.lib) {
      const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', CREATOR_SRC).href;
      this.lib = pdfjs;
    }
    const pdf = await this.lib.getDocument({ data: await file.arrayBuffer() }).promise;
    let out = '';
    const n = Math.min(pdf.numPages, 12);
    for (let i = 1; i <= n && out.length < 16000; i++) {
      const tc = await (await pdf.getPage(i)).getTextContent();
      out += tc.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('') + '\n\n';
    }
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  },
};

/* ---------- 创作者昵称 ---------- */
const Profile = {
  get name() { return String((store.get('profile', {}) || {}).name || '').trim().slice(0, 16); },
  set name(v) { store.set('profile', { name: String(v || '').trim().slice(0, 16) }); },
};
/* ---------- 备份与恢复：这台设备上的全部记录 ---------- */
const Backup = {
  /** 点赞、稍后看、追更、看过的记录、设置、Key、做的作品（带音频），装进一个文件 */
  async build() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf('cosmodog:') === 0 && k.indexOf('cosmodog:keys:') !== 0) data[k.slice(9)] = localStorage.getItem(k); } // Key 不进备份文件
    try { if (data.bad) data.bad = JSON.stringify(JSON.parse(data.bad).filter((b) => b && !/^keys:/.test(String(b.key)))); } catch (e) { data.bad = '[]'; } // 留底的那一串里，坏的正好是 Key 的那几份也不带
    const works = [];
    for (const w of Works.list) {
      const out = { format: 'cosmodog-work', version: 1, by: w.shared && w.ep.by ? w.ep.by : '', title: w.ep.title_zh, paper: w.paper, ep: Object.assign({}, w.ep, { audio: undefined, album: undefined, ep: undefined }), audio: null, video: cleanVideo(w.video) };
      if (w.audio && w.audio.key) {
        try { const blob = await IDB.get(w.audio.key); if (blob) out.audio = { type: blob.type, data: await blobToDataURL(blob), duration: w.audio.duration, sections: w.audio.sections, provider: w.audio.provider }; } catch (e) { out.audio = null; }
      } else if (w.audio && w.audio.remoteUrl) out.audio = { url: w.audio.remoteUrl, duration: w.audio.duration, sections: w.audio.sections, provider: w.audio.provider };
      works.push(out);
    }
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return { format: 'cosmodog-backup', version: 1, at: d.toISOString(), name: `宇宙狗备份-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.cosmodog.json`, data, works };
  },
  async save() { const b = await this.build(); downloadFile(JSON.stringify(b), b.name, 'application/json'); return b; },
  /** 用备份文件覆盖这台设备上现在的记录；返回恢复了多少集作品 */
  async restore(file) {
    const d = extractJSON(await file.text());
    if (!d || d.format !== 'cosmodog-backup' || !d.data) throw new Error('这不是宇宙狗的备份文件');
    for (const w of Works.list.slice()) await Works.remove(w.id); // 连同存在本机的歌曲音频一起清掉
    let n = 0;
    for (const entry of d.works || []) { try { await Works.importObj(entry); n++; } catch (e) { /* 坏掉的一条跳过 */ } }
    for (const k of Object.keys(d.data)) { if (k === 'works') continue; try { localStorage.setItem('cosmodog:' + k, d.data[k]); } catch (e) { /* ignore */ } }
    return n;
  },
};

/** 这一集的署名：自己做的写「我」，别人分享来的写对方的昵称，官方的写「宇宙狗」 */
function whoName(ep) {
  if (!ep || ep.source !== 'creator') return '宇宙狗';
  const w = typeof Works !== 'undefined' ? Works.get(ep.id) : null;
  return w && w.shared && ep.by ? ep.by : '我';
}
/** 论文原文链接：有 arXiv 用 arXiv，没有就用剧集上自带的 url */
function paperUrl(ep) { return ep.arxiv ? arxivAbsUrl(ep.arxiv) : (/^https?:\/\//i.test(String(ep.url || '')) ? String(ep.url) : 'https://arxiv.org/'); } // 作品里带的链接只认 http(s)：别的协议（javascript: 之类）一律不用

/* ---------- 分享作品：把作品（不含存在本机的音频）压进一条链接 ---------- */
const Shares = {
  MAX: 9000, // 再长就容易被聊天软件截断
  b64(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(str) { const b = atob(String(str).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); },
  async gzip(text) {
    if (typeof CompressionStream === 'undefined') return null;
    try { const st = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip')); return new Uint8Array(await new Response(st).arrayBuffer()); } catch (e) { return null; }
  },
  async gunzip(bytes) {
    if (typeof DecompressionStream === 'undefined') return null;
    try { const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')); return await new Response(st).text(); } catch (e) { return null; }
  },
  /** 把作品编进链接；返回 null 表示太大，得改用导出文件 */
  async pack(w) {
    const e = w.ep;
    const out = { format: 'cosmodog-work', version: 1, by: w.shared && e.by ? e.by : Profile.name || '', title: e.title_zh, paper: w.paper, // 转发别人的作品：保留原作者的署名
      ep: Object.assign({}, e, { id: undefined, audio: undefined, album: undefined, ep: undefined, source: undefined }),
      audio: w.audio && w.audio.remoteUrl && !w.audio.key ? { url: w.audio.remoteUrl, duration: w.audio.duration, sections: w.audio.sections, provider: w.audio.provider } : null,
      video: cleanVideo(w.video) };
    const json = JSON.stringify(out, (k, v) => (v === undefined ? undefined : v));
    const zipped = await this.gzip(json);
    const payload = this.b64(zipped || new TextEncoder().encode(json));
    return payload.length > this.MAX ? null : payload + (zipped ? '.' : '');
  },
  async unpack(str) {
    const zipped = /\.$/.test(str);
    const bytes = this.unb64(zipped ? str.slice(0, -1) : str);
    const text = (zipped && (await this.gunzip(bytes))) || new TextDecoder().decode(bytes);
    const d = extractJSON(text);
    if (!d || d.format !== 'cosmodog-work' || !d.ep || !Array.isArray(d.ep.scenes)) throw new Error('这条链接里的作品读不出来');
    return d;
  },
  /** 打开别人分享来的作品链接：导进「我的星球」，然后直接播 */
  async open(payload) {
    let w;
    try { w = await Works.importObj(await this.unpack(payload)); }
    catch (e) { toast(e && e.message ? e.message : '这条分享链接读不出来'); return false; }
    if (typeof App === 'undefined') return true;
    App.refreshEpisodes();
    App.startFeed({ seed: w.ep });
    toast(`已收下 ${w.ep.by ? '「' + w.ep.by + '」' : ''}的作品，存进了「我的星球」`);
    return true;
  },
};
