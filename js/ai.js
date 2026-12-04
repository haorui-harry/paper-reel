/* ============================================================
 * PaperReel · AI 接口（OpenAI 兼容的 chat/completions，浏览器直连）
 * ------------------------------------------------------------
 * Key 只保存在浏览器 localStorage，不上报任何服务器。
 * 与 daily-paper-reader 一样采用「纯前端直连大模型」的架构。
 * ============================================================ */
const AI = {
  cfg: Object.assign({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash', apiKey: '', temperature: 0.7 }, store.get('ai', {})),
  busy: false,
  presets: {
    deepseek: { label: 'DeepSeek（推荐）', baseUrl: 'https://api.deepseek.com', models: ['deepseek-flash', 'deepseek-v4-pro'], note: '与 daily-paper-reader 同款；便宜、支持 JSON 输出，浏览器可直连' },
    zhipu: { label: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', models: ['glm-5.4-flash', 'glm-5.4'], note: '国产备选；若浏览器跨域被拦，请换 DeepSeek 或自建代理' },
    dashscope: { label: '通义千问 · 百炼', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['qwen3.8-flash', 'qwen-plus'], note: '阿里云百炼兼容模式' },
    siliconflow: { label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', models: ['deepseek-ai/DeepSeek-V4.1-Flash', 'zai-org/GLM-5.3-Flash'], note: '聚合平台，一个 Key 用多家模型' },
    custom: { label: '自定义（OpenAI 兼容）', baseUrl: '', models: [], note: '任何兼容 /chat/completions 的服务' },
  },

  save(patch) { this.cfg = Object.assign(this.cfg, patch); store.set('ai', this.cfg); },
  ready() { return !!(this.cfg.apiKey && this.cfg.baseUrl && this.cfg.model); },

  async chat(messages, { json = true, onToken, signal } = {}) {
    const body = { model: this.cfg.model, messages, temperature: this.cfg.temperature, stream: !!onToken };
    if (json) body.response_format = { type: 'json_object' };
    const r = await fetch(this.cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey },
      body: JSON.stringify(body),
    });
    if (!r.ok) { let msg = 'HTTP ' + r.status; try { const e = await r.json(); msg = (e.error && e.error.message) || e.message || msg; } catch (e) { /* ignore */ } throw new Error(msg); }
    if (!onToken) {
      const data = await r.json();
      return ((data.choices || [])[0].message || {}).content || '';
    }
    // 流式
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '', out = '';
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split('\n'); buf = parts.pop();
      for (const p of parts) {
        const line = p.trim(); if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim(); if (payload === '[DONE]') continue;
        try { const delta = JSON.parse(payload).choices[0].delta.content || ''; out += delta; onToken && onToken(out); } catch (e) { /* ignore */ }
      }
    }
    return out;
  },

  async test() {
    const t0 = performance.now();
    const txt = await this.chat([{ role: 'user', content: '只回复 JSON：{"ok":true}' }], { json: true });
    if (!/ok/.test(txt)) throw new Error('返回异常：' + txt.slice(0, 80));
    return Math.round(performance.now() - t0);
  },

  /* ---------- 脚本生成 ---------- */
  schemaText() {
    return `场景类型（t）与画面参数（v）：
{"t":"hook","n":"解说","v":{"kicker":"EP01 · 专辑名","lines":["第一行大字","第二行，可用**强调**"],"sub":"2017 · 机构","badges":["标签1","标签2"]}}
{"t":"compare","n":"解说","v":{"left":{"label":"以前","icon":"🐢","items":["要点","要点"]},"right":{"label":"现在","icon":"⚡","items":["要点","要点"]}}}
{"t":"flow","n":"解说","v":{"nodes":["步骤A","步骤B","步骤C"],"note":"一句话说明(可省略)"}}
{"t":"loop","n":"解说","v":{"nodes":["节点A","节点B","节点C"],"note":"可省略"}}
{"t":"chain","n":"解说","v":{"nodes":["A","B","C","D"],"label":"2017 → 今天(可省略)"}}
{"t":"bullets","n":"解说","v":{"items":[{"icon":"🔍","title":"小标题","desc":"一句话"}],"note":"可省略"}}
{"t":"counter","n":"解说","v":{"value":28.4,"decimals":1,"unit":"BLEU","label":"指标名","sub":"补充说明"}}
{"t":"takeaway","n":"解说","v":{"label":"划重点","text":"金句，支持**强调**和\\\\n换行","sub":"补充"}}
{"t":"figure","n":"解说","v":{"caption":"图注"}}   （仅当论文提供了 figures 时可用）
{"t":"outro","n":"结尾 + 预告下一集","v":{}}
输出：{"scenes":[...]}，7~9 个场景，第一个必须是 hook，最后一个必须是 outro，至少含 1 个 counter 或 compare。`;
  },

  async script(paper, { onToken, signal } = {}) {
    const info = {
      title_zh: paper.title_zh, title_en: paper.title_en, year: paper.year, venue: paper.venue, arxiv: paper.arxiv,
      evidence: paper.evidence, tldr: paper.tldr, motivation: paper.motivation, method: paper.method, result: paper.result, conclusion: paper.conclusion,
      abstract: paper.abstract, tags: paper.tags, has_figures: !!(paper.figures && paper.figures.length),
      long_summary: paper.longSummary ? String(paper.longSummary).slice(0, 3500) : undefined,
    };
    const system = `你是一位顶级短视频编导，擅长把 AI 论文讲成普通人愿意一口气刷完的竖屏短视频（60~90 秒）。
风格要求：
1. 像抖音里的高质量科普：前 3 秒必须抓人（反差、提问、惊人数字）；有类比、有小故事；口语化短句；拒绝讲课腔和「首先/其次/综上所述」。
2. 只依据给出的论文信息，不得编造数字和结论；推断性的话要克制。专业术语第一次出现时用一句大白话解释。
3. 全片解说合计 320~420 个汉字；每个场景的解说 35~70 字，适合朗读，少用英文缩写和符号。
4. 若给出了 long_summary（精读长文），优先从中取实验数字、对比基线和局限，让解说更具体；所有数字都必须能在论文信息里找到。
5. 只输出 JSON，不要 Markdown 代码块，不要任何解释。`;
    const user = `请为下面的论文写一集短视频脚本。\n\n${this.schemaText()}\n\n论文信息（JSON）：\n${JSON.stringify(info, null, 1)}\n\n参考示例（第一集的风格，不要照抄内容）：\n${JSON.stringify({ scenes: Data.list[0].scenes.slice(0, 4) }, null, 0).slice(0, 2200)}`;
    let raw = await this.chat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, onToken, signal });
    const data = extractJSON(raw);
    if (!data || !Array.isArray(data.scenes)) throw new Error('模型没有返回可解析的脚本 JSON');
    return this.normalize(data.scenes, paper);
  },

  /** 清洗模型输出，保证渲染器不炸 */
  normalize(scenes, paper) {
    const allowed = ['hook', 'compare', 'flow', 'loop', 'chain', 'bullets', 'counter', 'takeaway', 'figure', 'quad', 'outro', 'attention', 'bars', 'curve', 'noise'];
    const out = [];
    (scenes || []).forEach((s) => {
      if (!s || typeof s.n !== 'string' || !s.n.trim()) return;
      const t = allowed.includes(s.t) ? s.t : 'bullets';
      const v = Object.assign({}, s.v || {});
      if (t === 'figure' && !(paper.figures && paper.figures.length)) return;
      if (t === 'figure') v.src = paper.figures[0].url;
      if (t === 'bullets' && !Array.isArray(v.items)) v.items = [{ icon: '📌', title: '要点', desc: '' }];
      if (t === 'flow' || t === 'loop' || t === 'chain') v.nodes = Array.isArray(v.nodes) ? v.nodes.map((n) => (typeof n === 'string' ? n : (n && n.text) || '')).filter(Boolean) : ['A', 'B', 'C'];
      if (t === 'counter') { v.value = Number(v.value) || 0; v.decimals = Number(v.decimals) || 0; }
      if (t === 'hook') { v.lines = (Array.isArray(v.lines) ? v.lines : ['这篇论文']).slice(0, 3); }
      out.push({ t, n: s.n.trim().slice(0, 160), v });
    });
    if (!out.length || out[0].t !== 'hook') out.unshift(S('hook', `今天刷到一篇论文，${paper.title_zh || paper.title_en || ''}。`, { kicker: 'AI 生成', lines: [paper.title_zh || paper.title_en || '这篇论文'] }));
    if (out[out.length - 1].t !== 'outro') out.push(S('outro', '上滑，继续刷下一篇。', { teaser: null }));
    return out;
  },

  async lyrics(paper, { onToken, signal } = {}) {
    const system = `你是一位写歌词很牛的音乐人。把一篇论文写成一首 60 秒左右的中文「论文说唱 / 流行歌」：押韵、口语、有记忆点，副歌一句就能记住论文的核心思想。只依据论文信息，不编数字。只输出 JSON。`;
    const user = `输出格式：{"title":"歌名","style":"Lo-fi 说唱 · 88 BPM","lines":[["第一行","第二行"],["第三行","第四行"],...]}
要求：6 段，每段 2 行，每行 10~16 个汉字，偶数行押韵。\n\n论文信息：\n${JSON.stringify({ title: paper.title_zh || paper.title_en, tldr: paper.tldr, motivation: paper.motivation, method: paper.method, result: paper.result, conclusion: paper.conclusion, abstract: paper.abstract }, null, 0)}`;
    const raw = await this.chat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, onToken, signal });
    const d = extractJSON(raw);
    if (!d || !Array.isArray(d.lines)) throw new Error('模型没有返回可解析的歌词');
    return { title: d.title || (paper.title_zh || '论文之歌'), style: d.style || 'Lo-fi 说唱 · 88 BPM', lineSecs: 3.6, lines: d.lines.map((p) => (Array.isArray(p) ? p.map(String) : [String(p), ''])).slice(0, 7) };
  },

  /** 只给摘要、没有速览字段时，先补写 DPR 风格的速览四宫格 */
  async refine(paper, { onToken, signal } = {}) {
    const system = '你是论文速读助手。根据摘要，用中文输出 JSON：{"title_zh":"中文标题","evidence":"一句话推荐理由(25字内)","tldr":"80字内中文总结","motivation":"要解决什么问题(一句)","method":"核心做法(一句)","result":"主要结果(一句,含关键数字)","conclusion":"结论/意义(一句)"}。不编造数字。';
    const raw = await this.chat([{ role: 'system', content: system }, { role: 'user', content: `标题：${paper.title_en}\n作者：${(paper.org || '')}\n摘要：${paper.abstract}` }], { json: true, onToken, signal });
    const d = extractJSON(raw);
    if (!d) throw new Error('模型没有返回可解析的速览 JSON');
    return d;
  },
};
