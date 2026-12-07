/* ============================================================
 * 宇宙狗 · 出片之后：字幕文件、封面、发布包、出片前的质量关
 * ------------------------------------------------------------
 * 这里几乎都是纯函数：给文字和时间，吐出文件内容或者问题清单，不开浏览器也能自测
 * （tools/test/export_test.mjs）。界面（js/studio.js）只管调用，最后面那两个要浏览器的
 * （从成片里取一帧、存文件）除外。
 *   Export.cueRows / srt / vtt      字幕：每一镜的真实时间 → SRT / VTT
 *   Export.coverShot / coverAt      封面取哪一镜、第几秒
 *   Export.copyLocal / copyText     发布文案（三个备选标题、简介、话题标签）
 *   Export.zip / zipParts           只存不压的 zip（发布包用），不引第三方库
 *   Export.check                    出片前的四项检查（时长、字幕、配音、数字出处）
 *   Num                             数字核对：和 tools/lib/numcheck.py 是同一套规则，搬到了浏览器里
 * ============================================================ */
const Export = {
  /* ---------- 小工具 ---------- */
  /** 一个字有多宽：中文算 1，英文、数字、空格算半个（和创作舱里量歌词的尺子一样） */
  wide(s) { let w = 0; for (const ch of String(s || '')) w += ch.charCodeAt(0) > 0x2E7F ? 1 : .5; return w; },
  /** 念出来的那一部分有多长：不算标点和空格（字幕按它分时间） */
  spoken(s) { let w = 0; for (const ch of String(s || '')) if (!/[\s，。！？；：、,.!?;:“”"'‘’（）()《》〈〉…—\-~～·]/.test(ch)) w += ch.charCodeAt(0) > 0x2E7F ? 1 : .5; return w; },
  /** 一句话截到 n 个汉字宽：能在标点处断就在标点处断 */
  clip(s, n) {
    s = String(s || '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim();
    if (this.wide(s) <= n) return s;
    const head = s.slice(0, n), at = Math.max(head.lastIndexOf('，'), head.lastIndexOf('。'), head.lastIndexOf('；'), head.lastIndexOf('：'), head.lastIndexOf(','), head.lastIndexOf('？'));
    return at > n * .5 ? head.slice(0, at) : head.slice(0, n - 1) + '…';
  },
  /** 能当文件名的样子：去掉 \ / : * ? " < > | 和控制字符，收掉首尾的点和空格 */
  fileSafe(name) {
    const s = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().replace(/^[.\s]+|[.\s]+$/g, '');
    return s.slice(0, 60) || '宇宙狗';
  },

  /* ---------- 字幕文件 ---------- */
  W: 18, LINES: 2, // 一条字幕最多两行，一行大约 18 个汉字
  clean(text) { return String(text || '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim(); },
  /** 按标点切成一小段一小段：数字里的小数点、千分位不切；引号、括号跟着它前面那句走 */
  clauses(text) {
    const out = [];
    let cur = '';
    const CLOSE = '”’」』）)》〉', dig = (i) => i >= 0 && i < text.length && /[0-9]/.test(text[i]);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      cur += ch;
      if (!'，。！？；：,.!?;:、'.includes(ch)) continue;
      if ((ch === '.' || ch === ',') && dig(i - 1) && dig(i + 1)) continue;
      while (i + 1 < text.length && CLOSE.includes(text[i + 1])) cur += text[++i];
      out.push(cur);
      cur = '';
    }
    if (cur.trim()) out.push(cur);
    return out.filter((c) => c.trim());
  },
  /** 一小段太长（超过一行）：找个像断句的地方切开——空格，或者「的、了、把、被」这类虚词后面；下一行不从标点开头 */
  fit(c) {
    if (this.wide(c) <= this.W) return [c];
    const out = [];
    let s = c;
    while (this.wide(s) > this.W) {
      let n = 0, w = 0;
      while (n < s.length && w + this.wide(s[n]) <= this.W) { w += this.wide(s[n]); n++; }
      let cut = -1;
      for (let i = n - 1; i >= Math.max(1, Math.floor(n * .35)); i--) if (/[\s、，；：的了地和把被在是就也都与或]/.test(s[i - 1]) && !/^\s*[，。！？；：、,.!?;:”’」』）)0-9０-９]/.test(s.slice(i))) { cut = i; break; } // 下一行不从标点开头，也不从数字开头（「做到了 / 1%」读着别扭）
      if (cut < 0) { // 实在没有像断句的地方：硬切，但不切在数字、英文词的中间
        cut = n || 1;
        while (cut > 1 && /[0-9０-９A-Za-z.%％]/.test(s[cut - 1]) && /[0-9０-９A-Za-z.%％]/.test(s[cut])) cut--;
        while (cut > Math.max(1, n >> 1) && cut < s.length && /[0-9０-９]/.test(s[cut])) cut--; // 能挪的话，也别让下一行从数字开头
      }
      out.push(s.slice(0, cut).replace(/\s+$/, ''));
      s = s.slice(cut).replace(/^\s+/, '');
    }
    if (s) out.push(s);
    return out;
  },
  /** 排成一行一行：每行不超过 18 个汉字 */
  lines(text) {
    const out = [];
    let cur = '';
    for (const c of this.clauses(text)) for (const piece of this.fit(c)) {
      if (cur && this.wide(cur) + this.wide(piece) > this.W) { out.push(cur); cur = ''; }
      cur += piece;
    }
    if (cur.trim()) out.push(cur);
    return out.filter((l) => l.trim());
  },
  /**
   * 字幕条目。rows：时间表上每一镜 [{ i, t, text, voice: [开口, 说完] }]（Composer.rows 给的）。
   * 每条最多两行；一句话说完了、这一条也够满，下一句另起一条。一条占多久，按它念出来有几个字，在这一镜的解说时间里按比例分。
   * 时间精确到毫秒，从小到大、条与条之间不重叠，没有空条目
   */
  cueRows(rows) {
    const cues = [];
    const r3 = (v) => Math.round(v * 1000) / 1000;
    for (const r of rows || []) {
      const text = this.clean(r.text);
      if (!text || !r.voice || !(r.voice[1] > r.voice[0])) continue;
      const group = [];
      const mine = [];
      const flush = () => { if (group.length) { mine.push({ i: r.i, t: r.t, lines: group.slice(), text: group.join('\n') }); group.length = 0; } };
      for (const l of this.lines(text)) {
        if (group.length >= this.LINES) flush();
        group.push(l);
        if (/[。！？!?…][”’」』）)]*$/.test(l) && this.wide(group.join('')) >= this.W * .8) flush();
      }
      flush();
      const ws = mine.map((c) => this.spoken(c.text)), all = ws.reduce((a, b) => a + b, 0);
      if (!all) continue;
      let acc = 0;
      const span = r.voice[1] - r.voice[0];
      mine.forEach((c, k) => { const from = r.voice[0] + span * acc / all; acc += ws[k]; c.start = r3(from); c.end = r3(r.voice[0] + span * acc / all); cues.push(c); });
    }
    let prev = 0;
    return cues.filter((c) => { c.start = Math.max(c.start, prev); const ok = c.end > c.start && c.lines.join('').trim().length > 0; if (ok) prev = c.end; return ok; });
  },
  stamp(t, sep) {
    let ms = Math.min(359999999, Math.round(Math.max(0, t) * 1000));
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + sep + p(ms % 1000, 3);
  },
  /** SRT：开头带一个 UTF-8 记号，Windows 上的播放器才认得出中文 */
  srt(cues) { return '\ufeff' + cues.map((c, i) => (i + 1) + '\n' + this.stamp(c.start, ',') + ' --> ' + this.stamp(c.end, ',') + '\n' + c.lines.join('\n') + '\n').join('\n'); },
  vtt(cues) { return 'WEBVTT\n\n' + cues.map((c) => this.stamp(c.start, '.') + ' --> ' + this.stamp(c.end, '.') + '\n' + c.lines.join('\n') + '\n').join('\n'); },

  /* ---------- 封面 ---------- */
  /** 封面取哪一镜：人挑过的那一镜；没挑过就取「划重点」那一镜（金句）；再没有就第一镜 */
  coverShot(ep, marked) {
    const sc = (ep && ep.scenes) || [];
    if (Number.isInteger(marked) && marked >= 0 && marked < sc.length) return marked;
    const key = sc.findIndex((s) => s && s.t === 'takeaway');
    return key >= 0 ? key : 0;
  },
  /** 那一镜的第几秒：大数字要等它滚完（1.3 秒），别的等淡入结束（0.45 秒） */
  coverAt(rows, idx) {
    const r = (rows || [])[idx] || (rows || [])[0];
    if (!r) return .9;
    const want = r.t === 'counter' ? 1.5 : .9, top = Math.max(.5, r.dur - .3);
    return r.start + (want > top ? top : want < .5 ? .5 : want);
  },
  /** 样片做哪一镜：最值得先看的——有大数字的那镜，其次对比、金句；都挑不到就第一镜。没有解说的镜不算 */
  sampleShot(ep) {
    const sc = (ep && ep.scenes) || [], ok = (s) => s && String(s.n || '').replace(/[*#`]/g, '').trim(), rank = { counter: 0, compare: 1, bars: 1, takeaway: 2, quad: 2 };
    let best = -1, top = 9;
    sc.forEach((s, i) => { if (!ok(s)) return; const r = rank[s.t] != null ? rank[s.t] : s.t === 'hook' || s.t === 'outro' ? 8 : 5; if (r < top) { top = r; best = i; } });
    return best;
  },

  /* ---------- 发布文案 ---------- */
  TOPIC: [[/transformer|attention|注意力|语言模型|大模型|LLM|GPT|预训练|词元|token/i, '大模型'], [/agent|智能体|工具调用|规划|reAct/i, 'AI智能体'], [/diffusion|扩散|GAN|生成图|文生图|绘图|画画/i, 'AIGC'], [/强化学习|RLHF|奖励|对齐|alignment/i, '强化学习'], [/RAG|检索|记忆库|向量|embedding/i, 'RAG'], [/多模态|视觉|VLM|视频生成|语音|whisper/i, '多模态'], [/量化|蒸馏|剪枝|LoRA|推理优化|小模型|加速/i, '模型压缩'], [/微调|fine-?tun/i, '微调']],
  fixTags(list) {
    const out = [];
    for (const t of list || []) {
      const s = String(t || '').replace(/^#+/, '').replace(/\s+/g, '').slice(0, 12);
      if (s && /^[\p{L}\p{N}_-]+$/u.test(s) && !out.includes(s)) out.push(s);
    }
    return out.slice(0, 8);
  },
  /** 不用模型、本地就能写的文案：拿作品自己的标题、一句话、四格内容拼。三个备选标题各走一个路子 */
  copyLocal(ep, paper) {
    const p = paper || {}, f = (s) => String(s || '').replace(/[*#`]/g, '').trim(), hook = ((ep && ep.scenes) || [])[0] || {}, big = f(((hook.v || {}).lines || []).join('，'));
    const T = f(ep && ep.title_zh) || f(p.title) || '这篇论文', m = f(ep && ep.motivation), how = f(ep && ep.method), res = f(ep && ep.result), con = f(ep && ep.conclusion), ev = f(ep && ep.evidence);
    let titles = [
      T + (ev && ev !== T ? '｜' + ev : big && big !== T ? '｜' + big : ''),
      m ? T + '要解决什么？' + m : how ? T + '：' + how : T + '，一分钟讲明白',
      res ? '一分钟看懂：' + res : con ? '记住这一句：' + con : (f(p.title) || T) + '，一篇论文讲清楚',
    ].map((t) => this.clip(t, 30));
    [T + '，一分钟讲明白', (f(p.title) || T) + '，一篇论文讲清楚', T + '，看懂这篇论文'].forEach((fallback, i) => { if (i < titles.length && titles.indexOf(titles[i]) < i) titles[i] = this.clip(fallback, 30); }); // 撞车的标题换一个说法
    const lines = [T + '。'];
    if (m) lines.push('要解决什么：' + m);
    if (how) lines.push('怎么做：' + how);
    if (res) lines.push('结果：' + res);
    if (con) lines.push('一句话：' + con);
    const src = [f(p.title), f(p.venue), f(p.year)].filter(Boolean).join(' · ');
    if (src) lines.push('论文：' + src);
    if (/^\d{4}\.\d{4,5}(v\d+)?$/.test(String(p.arxiv || ''))) lines.push('https://arxiv.org/abs/' + p.arxiv);
    lines.push('视频由宇宙狗 · 论文串烧制作');
    const topic = this.TOPIC.filter(([re]) => re.test([T, m, how, res, con, f(p.title)].join(' '))).map(([, tag]) => tag);
    return { titles, desc: lines.join('\n'), tags: this.fixTags(((ep && ep.tags) || []).concat(topic, ['论文', 'AI', '宇宙狗'])), by: 'local' };
  },
  /** 模型写的文案收拾一下：不够三个标题拿本地的补上，标签去掉 #、去重 */
  copyFix(d, ep, paper) {
    const local = this.copyLocal(ep, paper), arr = (x) => (Array.isArray(x) ? x : typeof x === 'string' ? x.split(/\n/) : []).map((s) => String(s || '').trim()).filter(Boolean);
    const titles = arr(d && d.titles).map((t) => this.clip(t, 30)).filter(Boolean).slice(0, 3);
    while (titles.length < 3) titles.push(local.titles[titles.length]);
    const desc = String((d && d.desc) || '').trim().slice(0, 600) || local.desc;
    return { titles, desc, tags: this.fixTags(arr(d && d.tags).concat(local.tags)), by: 'model' };
  },
  /** 文案排成给人看、能直接贴的文本 */
  copyText(copy, info) {
    const x = info || {};
    return ['【标题（三选一）】', ...copy.titles.map((t, i) => (i + 1) + '. ' + t), '', '【简介】', copy.desc, '', '【话题标签】', copy.tags.map((t) => '#' + t).join(' '), '', '【发布包里有什么】',
      x.video ? '视频：' + x.video + (x.size ? '（' + x.size + '，' + x.length + '）' : '') : '', x.sub ? '字幕：' + x.sub + '（' + (x.est ? '时间是按字数估的' : '时间跟着解说走') + '，传到抖音、B 站、YouTube 可以当字幕用）' : '',
      x.cover ? '封面：' + x.cover + '（取的是第 ' + x.cover + ' 镜）' : ''].filter(Boolean).join('\n');
  },

  /* ---------- 开场文案（出片前挑开场用） ---------- */
  /** 一段开场的解说收拾一下：去掉强调用的星号，太短的不算；大字最多 3 句、每句不超过 14 个字 */
  hookFix(x, ep) {
    const n = String((x && x.n) || '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim();
    if (n.length < 12) return null;
    let lines = (Array.isArray(x && x.lines) ? x.lines : []).map((l) => String(l || '').replace(/[*#`]/g, '').trim()).filter(Boolean).slice(0, 3).map((l) => this.clip(l, 14));
    if (!lines.length) lines = [this.clip((ep && ep.title_zh) || '这篇论文', 14)];
    return { n: n.slice(0, 90), lines };
  },
  /** 不用模型：拿这一集自己的四句话拼三个开场（问题、结果、结论各走一个路子），不带进新的数字 */
  hookLocal(ep, cur) {
    const f = (s) => String(s || '').replace(/[*#`]/g, '').trim(), T = f(ep && ep.title_zh) || '这篇论文';
    return [[ep && ep.motivation, T + '要解决的问题：' + f(ep && ep.motivation), [T]], [ep && ep.result, '先说结论：' + f(ep && ep.result), ['先说结论']], [ep && ep.conclusion, '记住这一句：' + f(ep && ep.conclusion), ['记住这一句']]]
      .filter((h) => f(h[0])).map((h) => ({ n: h[1], lines: h[2] }));
  },

  /* ---------- zip：只存不压 ---------- */
  crcTable: (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })(),
  crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = this.crcTable[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  },
  /**
   * 打成一个 zip（文件原样放进去，不压缩：视频本来就压过了，再压也小不了多少，还慢）。
   * files：[{ name, data }]，data 是 Uint8Array / ArrayBuffer / 字符串（按 UTF-8 存，文件名也是 UTF-8）。
   * 返回一块一块的字节数组，拼起来就是 zip（给 new Blob() 正好不用再拷一遍）。
   * 超过 4 GB 抛错（tooBig）：zip 这个格式一个文件最多就那么大
   */
  zipParts(files, date = new Date()) {
    const parts = [], dir = [];
    let off = 0;
    const time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() >> 1) & 31), day = (((date.getFullYear() - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
    files.forEach((f) => {
      const data = f.data instanceof Uint8Array ? f.data : typeof f.data === 'string' ? new TextEncoder().encode(f.data) : new Uint8Array(f.data);
      const name = new TextEncoder().encode(String(f.name)), size = data.length;
      if (size > 0xFFFFFFFF || off + size > 0xFFFFFFFF) throw Object.assign(new Error('文件太大了，一个压缩包放不下'), { tooBig: true }); // 先看放不放得下，再去算校验值（4 GB 的校验值要算好一阵）
      const crc = this.crc32(data);
      const h = new Uint8Array(30 + name.length), v = new DataView(h.buffer);
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true); // 标志位 11：文件名是 UTF-8
      v.setUint16(10, time, true); v.setUint16(12, day, true); v.setUint32(14, crc, true); v.setUint32(18, size, true); v.setUint32(22, size, true); v.setUint16(26, name.length, true);
      h.set(name, 30);
      parts.push(h, data);
      const c = new Uint8Array(46 + name.length), cv = new DataView(c.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint16(12, time, true); cv.setUint16(14, day, true); cv.setUint32(16, crc, true); cv.setUint32(20, size, true); cv.setUint32(24, size, true); cv.setUint16(28, name.length, true); cv.setUint32(42, off, true);
      c.set(name, 46);
      dir.push(c);
      off += h.length + size;
    });
    const e = new Uint8Array(22), ev = new DataView(e.buffer), dirSize = dir.reduce((a, c) => a + c.length, 0);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, dirSize, true); ev.setUint32(16, off, true);
    return parts.concat(dir, [e]);
  },
  zip(files) {
    const p = this.zipParts(files), out = new Uint8Array(p.reduce((a, x) => a + x.length, 0));
    let at = 0;
    p.forEach((x) => { out.set(x, at); at += x.length; });
    return out;
  },

  /* ---------- 出片前的质量关 ---------- */
  /** 照合成时的排法估一估字幕每行有多宽（一个汉字算 1）：字幕是 42px 的字、一行最宽 620px，标点不落在行首 */
  wrapW(text, maxW = 620 / 42) {
    const out = [];
    String(text || '').replace(/\*\*/g, '').split(/\n/).forEach((para) => {
      let line = '', w = 0;
      for (const ch of para) {
        const cw = this.wide(ch);
        if (line && w + cw > maxW && !/[，。！？、；：」』））”’]/.test(ch)) { out.push(w); line = ch; w = cw; } else { line += ch; w += cw; }
      }
      out.push(w);
    });
    return out.filter((w, i, a) => w > 0 || !(i === 0 || i === a.length - 1));
  },
  whereName(path) {
    const m = /^scenes\/(\d+)(\/v)?/.exec(String(path || ''));
    if (m) return '第 ' + (Number(m[1]) + 1) + ' 镜' + (m[2] ? '的画面' : '');
    return { title_zh: '标题', evidence: '推荐理由', motivation: '「要解决什么」', method: '「怎么做」', result: '「结果」', conclusion: '「一句话」' }[path] || path;
  },
  fmt(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); },
  /**
   * 出片前的四项检查（只提示，不拦人）。返回 { items, bad, warn, need }，每项 { id, name, level: ok | warn | bad | skip, text, detail: [...] }。
   * ep、paper：这一集和论文；tl：成片的时间表（Composer.timeline 给的；没有就传 null）；rows：Composer.rows(tl)；
   * seconds：成片实际多长（没有就传 0，按时间表或者字数算）；real：这个时长是不是量出来的
   */
  check({ ep, paper, tl, rows, seconds, real }) {
    const items = [];
    const total = seconds > 0 ? seconds : tl ? tl.total : rows && rows.length ? rows[rows.length - 1].end + (typeof Composer !== 'undefined' && Composer.TAIL ? Composer.TAIL : 1.2) : 0, sec = Math.round(total);
    const good = sec >= 60 && sec <= 100;
    items.push({ id: 'duration', name: '时长', level: good ? 'ok' : 'warn', detail: [],
      text: good ? '成片 ' + this.fmt(sec) + '，在 60～100 秒里' : '成片 ' + this.fmt(sec) + (sec < 60 ? '，比 60 秒短：刚开头就完了，平台一般也不太推太短的' : '，超过 100 秒了：中间要是拖，容易被划走'),
      note: real ? '' : '（成片还没出来，这是按字数估的）' });
    const over = [];
    ((ep && ep.scenes) || []).forEach((sc, i) => { const bad = this.wrapW(sc && sc.n).filter((w) => w > 14); if (bad.length) over.push('第 ' + (i + 1) + ' 镜：' + bad.length + ' 行，最长一行约 ' + Math.round(Math.max(...bad)) + ' 个字'); });
    items.push({ id: 'subtitle', name: '字幕', level: over.length ? 'warn' : 'ok', text: over.length ? '有 ' + over.length + ' 处字幕行太满（超过 14 个字），贴到画面两边，平台上的按钮容易挡住' : '每条字幕都排在画面中间，不会太宽', detail: over });
    if (!tl) items.push({ id: 'voice', name: '配音', level: 'skip', text: '还没有成片，配音齐不齐要出片的时候才知道', detail: [] });
    else {
      const miss = (tl.shots || []).map((s, i) => (String(s.n || '').replace(/[*#`]/g, '').trim() && !s.voice ? '第 ' + (i + 1) + ' 镜' : '')).filter(Boolean);
      items.push({ id: 'voice', name: '配音', level: miss.length ? 'bad' : 'ok', text: miss.length ? '有 ' + miss.length + ' 镜的解说没有声音（只出字幕、没人念）' : '每一镜的解说都有声音', detail: miss });
    }
    const src = paper && [(paper.text || ''), (paper.abstract || '')].filter(Boolean).join('\n');
    if (!src) items.push({ id: 'numbers', name: '数字出处', level: 'skip', text: '手头没有论文原文，没法核对讲解里的数字', detail: [] });
    else {
      const r = Num.checkEpisode(ep, src, { year: (ep && ep.year) || (paper && paper.year) || 0 });
      const bad = r.rows.filter((x) => x.status === 'unsupported');
      const seen = new Map(); // 同一个说法在同一镜出现几次（「从 1% 做到了 1%」）：并成一条，写明几处
      bad.forEach((x) => { const k = this.whereName(x.where) + '的「' + x.text + '」'; seen.set(k, (seen.get(k) || 0) + 1); });
      items.push({ id: 'numbers', name: '数字出处', level: bad.length ? 'bad' : 'ok', detail: [...seen].map(([t, n]) => (n > 1 ? t + '（' + n + ' 处）' : t)), warns: r.warns.length,
        text: bad.length ? '讲解里有 ' + bad.length + ' 个数字说法，在论文原文里找不到出处：多半是模型自己编的，发出去之前最好核一下' : '讲解里的 ' + r.rows.filter((x) => x.status !== 'skipped').length + ' 个数字说法，都能在论文原文里找到出处' + (r.warns.length ? '（另有 ' + r.warns.length + ' 处「最强、首次」这类绝对化的说法，建议自己看一眼）' : '') });
    }
    const lvl = (k) => items.filter((x) => x.level === k).length;
    return { items, bad: lvl('bad'), warn: lvl('warn'), need: lvl('bad') + lvl('warn') > 0 };
  },

  /* ---------- 下面两个要浏览器 ---------- */
  /** 从成片里取第 at 秒那一帧，存成 JPG。取不了（视频接口不许网页读画面）就报错，不会给一张黑图 */
  async frame(src, at) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    if (!/^(blob:|data:)/.test(String(src))) v.crossOrigin = 'anonymous';
    const wait = (ev, ms) => new Promise((res, rej) => {
      const done = (e) => { clearTimeout(tm); v.onerror = null; if (e) rej(e); else res(); };
      const tm = setTimeout(() => done(new Error('成片读不出画面：等了太久')), ms);
      v.onerror = () => done(new Error('这条成片打不开（视频接口可能不允许网页读取它）'));
      v['on' + ev] = () => done();
    });
    try {
      v.src = src;
      await wait('loadedmetadata', 15000);
      v.currentTime = Math.max(0, Math.min(at, Math.max(0, (v.duration || at + 1) - .1)));
      await wait('seeked', 15000);
      if (v.requestVideoFrameCallback) await new Promise((res) => { const tm = setTimeout(res, 800); v.requestVideoFrameCallback(() => { clearTimeout(tm); res(); }); }); // 等这一帧真的画出来再截
      else await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 80)));
      const c = document.createElement('canvas');
      c.width = v.videoWidth || 720; c.height = v.videoHeight || 1280;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', .92));
      if (!blob) throw new Error('存不成图片');
      return blob;
    } catch (e) {
      throw new Error(/NotAllowed|Security|tainted/.test(String(e && e.message)) ? '视频接口不允许网页读取画面，取不了封面。可以先「下载成片」，再用播放器截一帧' : (e && e.message) || '取封面失败了');
    } finally { v.removeAttribute('src'); v.load(); }
  },
  /** 存一个文件到「下载」里 */
  save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  },
  saveText(text, name, type) { this.save(new Blob([text], { type: type || 'text/plain;charset=utf-8' }), name); },
};

/* ============================================================
 * 数字核对（搬自 tools/lib/numcheck.py，规则一条没改，两边改要一起改）
 * ------------------------------------------------------------
 * 把一集里出现的每一个数字说法找出来，逐个到论文原文里找出处，找不到的就是错误。
 * 认这些写法：阿拉伯数字（1,500 / 38.6% / 175B / 70 万）、汉字数字（三十二 / 一千 / 零点八三八）、分数比例（三分之一 / 一半 / 四成 / 十五倍）、
 * 约数（约 335 / 将近十万 / 超过三成）、时间（两天 / 三小时）、模糊数量词（几十 / 几百）。
 * 怎么算「找得到」：没修饰词的要求一模一样（或者原文按这一位的精度取整后正好是它）；「约 / 左右」相差不到 10%；「超过 / 不到」按方向和幅度。
 * 局限：只做字面核对。个位数在论文里几乎总会出现，查不出个位数写错的情况。
 * ============================================================ */
const Num = (() => {
  const APPROX = 'approx', OVER = 'over', UNDER = 'under', EXACT = 'exact', ATLEAST = 'atleast', ATMOST = 'atmost';
  const CN_DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const CN_SMALL = { 十: 10, 百: 100, 千: 1000 }, CN_BIG = { 万: 1e4, 亿: 1e8, 兆: 1e12 }; // 「万亿」在解析前换成「兆」
  const CN_CLASS = '零〇一二两三四五六七八九十百千万亿几', CN_SCALE = '十百千万亿';
  const TIME_CN = { 毫秒: .001, 秒: 1, 分钟: 60, 小时: 3600, 天: 86400, 周: 604800, 星期: 604800 };
  const TIME_EN = { ms: .001, millisecond: .001, sec: 1, s: 1, second: 1, min: 60, minute: 60, h: 3600, hr: 3600, hour: 3600, d: 86400, day: 86400, week: 604800, year: 31557600 }; // 「年」按 365.25 天算，只用来对「六年之后」这类说法
  const SCALE_EN = { k: 1e3, thousand: 1e3, hundred: 100, m: 1e6, million: 1e6, b: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 };
  const SCALE_CN_AR = { 百: 100, 千: 1e3, 万: 1e4, 十万: 1e5, 百万: 1e6, 千万: 1e7, 亿: 1e8, 万亿: 1e12 };
  const PRE = { approx: ['差不多', '大约', '将近', '接近', '近乎', '大致', '约', '近'], over: ['超过', '不止', '多达', '高达', '逾'], under: ['不到', '不足', '低于', '少于', '不满'], atleast: ['至少'], atmost: ['最多', '至多'] };
  // 不当数字用的说法：先换成等长的空位，免得「一致」「进一步」里的字被当成数
  const IDIOMS = ['一步一个脚印', '一步一步思考', '一步一步', '一五一十', '一刀两断', '一举两得', '一分为二', '独一无二', '数一数二', '略知一二', '一清二楚', '说一不二', '接二连三', '三三两两', '颠三倒四', '朝三暮四', '低三下四', '五花八门', '四平八稳', '四通八达', '五颜六色', '七上八下', '乱七八糟', '七嘴八舌', '九九归一', '十有八九', '十全十美', '百发百中', '千军万马', '千方百计', '万无一失', '成千上万', '千头万绪', '千篇一律', '一针见血', '一目了然', '一模一样', '一成不变', '一丝不苟', '一窍不通', '一知半解', '一如既往', '一点一滴', '一系列', '一部分', '一方面', '从零', '零样本', '一口气', '一句话', '两句', '两者', '前者', '两方', '两边', '两难', '二话不说', '一线', '一味', '一旁', '四周', '万分', '一起', '一致', '一直', '一样', '一些', '一定', '一般', '一旦', '一切', '一阵', '一同', '一边', '一场', '统一', '唯一', '第一', '进一步', '第一步', '第二步', '第三步', '同步', '逐步', '万一', '一半一半', '每天三分钟'];
  const CLAIM_WORDS = ['首次', '第一个', '首个', '首创', '唯一', '史上', '最强', '最快', '最大', '最多', '最低', '最高', '最小', '最差', '领先', '远超', '碾压', '完爆', '吊打', '甩开', '大幅', '显著'];
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RE_IDIOM = new RegExp(IDIOMS.slice().sort((a, b) => b.length - a.length).map(escRe).join('|') + '|一点点|一点(?!点|[零一二两三四五六七八九十百千万亿])|[一二两三四五六七八九十百千万亿数]+[百千万亿]级|十分(?!之一)|千万(?=[别不要])', 'g');
  const RE_FAN = /翻了?上?一番|翻了?上?一倍|翻一倍|翻番|翻倍/g;
  const RE_HALF = /一半/g;
  const RE_PRE = /(差不多|大约|将近|接近|近乎|大致|超过|不止|多达|高达|不到|不足|低于|少于|至少|最多|至多|不满|约|近|逾)[：:，,、\s]*$/;
  const AR_UNITS = ['个百分点', '％', '%', '万倍', '亿美元', '万美元', '美元', '万亿', '千万', '百万', '十万', '毫秒', '分钟', '小时', '星期', '亿', '万', '千', '百', '倍', '成', '年', '月', '周', '天', '秒', '个', '张', '块', '条', '位', '名', '种', '次', '步', '遍', '轮', '层', '级', '组', '套', '台', '项', '篇', '页', '行', '道', '人', '家', '字', '分', '[KMBT](?![A-Za-z])', '[x×](?![0-9])'];
  const RE_AR = new RegExp('(^|[^A-Za-z0-9.．])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(?:[eE]([+-]?\\d+))?[ ]?(' + AR_UNITS.join('|') + ')?(?![A-Za-z0-9])', 'g'); // 先认阿拉伯数字：「1000 万」「70 万亿」是一个数
  const CN_UNITS = ['万美元', '亿美元', '万倍', '美元', '毫秒', '分钟', '小时', '星期', '年', '月', '周', '天', '秒', '倍', '成', '个', '张', '块', '条', '位', '名', '种', '次', '步', '遍', '轮', '层', '级', '组', '套', '台', '项', '篇', '页', '行', '道', '人', '家', '字', '分'];
  const RE_CN = new RegExp('(百分之)?(?:([数上])(?=[' + CN_SCALE + ']))?([零〇一二两三四五六七八九十百千万亿几]+)(?:点([零一二三四五六七八九]+))?(?:分之([零〇一二两三四五六七八九十百千万亿]+))?(?:(' + CN_UNITS.join('|') + ')([一二三四五六七八九])?)?([多几余])?', 'g'); // 「九成七」= 97%
  const RE_DEC_SCALE = /^(万亿|百万|千万|十万|亿|万|千|百)(?![零一二两三四五六七八九十])/; // 「一点四万亿」「零点五万」
  const RE_TWO_DIGITS = /^[两二三四五六七八九]{2}$/; // 「两三倍」「三四个」
  const NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?';
  const TU = 'milliseconds?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|years?', SU = 'thousand|million|billion|trillion|hundred';
  const RE_S_DIGIT = new RegExp('(^|[^A-Za-z0-9.])(' + NUM + ')(?:[eE]([+-]?\\d+))?(?:[- ]?(%|[×xX*](?![0-9])|' + TU + '|' + SU + '|ms|sec|min|h|hr|d|times|fold|[KkMGTB](?![A-Za-z])|((?:[KkMmGgTt]?i?[Bb]|ms|px|fps|th|st|nd|rd|°C|FLOPs?|params?|ways?|bits?|layers?|dims?|heads?|tokens?|steps?|epochs?|shots?|classes|GPUs?|CPUs?|imgs?|examples?|bytes?|GHz|MHz|nm|dB|cm|mm|km|kg)\\b)))?(?![A-Za-z0-9])', 'gi');
  const RE_S_TIME_GAP = new RegExp('(^|[^A-Za-z0-9.])(' + NUM + ')(?:[ ]([A-Za-z0-9+\\-]{1,12})[ ]|[ ]?([Kk]|M|B|T|thousand|million|billion)[ ])(' + TU + ')\\b', 'gi'); // 「99,800 H200 hours」「50 GPU hours」：数和单位之间隔着一个词或一个数量级
  const RE_S_COMP_TIME = new RegExp('(^|[^A-Za-z0-9.])(' + NUM + ')[ ]([A-Za-z]{2,12})-(' + TU + ')\\b', 'gi'); // 「3,000 person-hours」
  const WORD_VAL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const W1 = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
  const RE_S_WORD = new RegExp('\\b(' + W1 + ')(?:[-\\s](one|two|three|four|five|six|seven|eight|nine))?(?:[-\\s]+(' + SU + '))?(?:[-\\s]+(' + TU + '))?(?:[-\\s]+(times|fold))?\\b', 'gi');
  const RE_S_TWICE = /\b(twice|double[sd]?|two-fold|2-fold)\b/gi, RE_S_HALF = /\b(?:half|halve[ds]?|1\/2)\b/gi, RE_S_FRAC = new RegExp('(^|[^A-Za-z0-9.])(\\d{1,4})\\s*/\\s*(\\d{1,4})(?![A-Za-z0-9])', 'g');
  const RE_S_POW = /(\d+(?:\.\d+)?)?\s*times\s*10\s*\^\s*\{?(-?\d+)\}?/g, RE_S_VAGUE = /\b(hundreds|thousands|millions|dozens|tens)\s+of\b/gi;
  const VAGUE = [[10, 100, ['tens', 'dozens']], [100, 1000, ['hundreds']], [1000, 10000, ['thousands']], [10000, 1e15, ['thousands', 'millions']]];
  const RE_S_RANGE = new RegExp('(^|[^A-Za-z0-9.])(' + NUM + ')\\s*[–—-]\\s?(' + NUM + ')(\\s?%|\\s?(?:times|fold|[×xX]))', 'g');
  const RE_S_ORDERS = /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+orders?\s+of\s+magnitude\b/gi;
  const RE_TOKEN = /[A-Za-z][A-Za-z0-9_+\-.]+|\d+(?:\.\d+)?/g;
  const TU_RE = new RegExp('\\b(' + TU + ')\\b', 'gi');

  /** 汉字整数：六十三 → 63，两千九百 → 2900，一千零五十 → 1050，十八万亿 → 1.8e13；二零二二 → 2022；口语里省掉单位的也算：三万二 = 32000 */
  function cnInt(s) {
    s = s.replace(/两/g, '二').replace(/〇/g, '零').replace(/万亿/g, '兆').replace(/几/g, '');
    const m = /^([一二三四五六七八九]?[百千万兆千]+)([一二三四五六七八九])$/.exec(s);
    if (m) { const last = m[1].slice(-1); return cnInt(m[1]) + Math.floor(CN_DIGITS[m[2]] * (CN_BIG[last] || CN_SMALL[last]) / 10); } // 「三万二」「一千五」：最后那个数是上一位的十分之一
    if (s.length >= 3 && !Array.from(s).some((c) => c in CN_SMALL || c in CN_BIG)) return Number(Array.from(s).map((c) => CN_DIGITS[c]).join('')); // 一个一个念出来的：二零二二
    let total = 0, section = 0, digit = 0;
    for (const ch of s) {
      if (ch in CN_DIGITS) digit = CN_DIGITS[ch];
      else if (ch in CN_SMALL) { section += (digit || 1) * CN_SMALL[ch]; digit = 0; }
      else if (ch in CN_BIG) { total = (total + section + digit) * CN_BIG[ch]; section = digit = 0; }
    }
    return total + section + digit;
  }
  /** 成语、虚词换成等长的空位，位置不变 */
  function mask(text) {
    const s = text.replace(RE_IDIOM, (m) => '\u3000'.repeat(m.length));
    return s.replace(/一半(多|以上)|过半/g, (m, more, at) => { // 「一半多」「一半以上」「过半」就是「五成多」；前面挨着数字的（「四分之一半」这种）不动
      if (more && at > 0 && '一二两三四五六七八九十'.includes(s[at - 1])) return m;
      return '五成多' + '\u3000'.repeat(Math.max(0, m.length - 3));
    });
  }
  /** 和 Python 的 %g 一个意思：最多 6 位有效数字，去掉末尾的 0 */
  function g6(v) { let s = Math.abs(v).toPrecision(6); if (/e/i.test(s)) s = s.split(/[eE]/)[0]; return s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); }
  const fmt = (v) => (Number.isInteger(v) ? String(v) : g6(v));
  const key = (v) => Number(Math.abs(v).toPrecision(7));
  /** 有效数字位数：100000 → 1，335 → 3，46 → 2，63.4 → 3 */
  function sigDigits(v) { const s = g6(v).replace('.', '').replace(/^0+/, ''); return Math.max(1, Number.isInteger(v) ? s.replace(/0+$/, '').length : s.length); }

  /** 解说或画面里的一个数字说法。raw 原话，value 值，kind 类型，start 位置，mod 修饰词；scaled：带了万 / 亿 / K / M / B 这样的单位；before：这个说法前面的几十个字 */
  function Mention(raw, value, kind, start, mod, num) { return { raw, value, kind, start, mod, num: num || '', ctx: '', scaled: false, before: '' }; }
  /** 数字前后的修饰词：约、超过、不到、左右、多 */
  function modOf(text, start, end) {
    const m = RE_PRE.exec(text.slice(Math.max(0, start - 6), start));
    if (m) for (const k in PRE) if (PRE[k].includes(m[1])) return k;
    const tail = text.slice(end, end + 3);
    if (/^\s*[多几余]/.test(tail)) return OVER; // 「7000 多个」
    if (/^\s*(左右|上下)/.test(tail)) return APPROX;
    return EXACT;
  }
  /** 几十 → (10, 100)，十几 → (10, 20)，数千 → (1000, 10000)，几个 → (3, 10)，两三倍 → (2, 4) */
  function vagueRange(num) {
    const core = Array.from(num).filter((c) => c !== '几' && CN_CLASS.includes(c)).join('');
    if (!core) return [3, 10];
    if (RE_TWO_DIGITS.test(core)) return [CN_DIGITS[core[0]], CN_DIGITS[core.slice(-1)] + 1];
    const base = cnInt(core);
    return num.endsWith('几') && base < 100 ? [base, base + 10] : [base, base * 10];
  }
  /** 2022 年、二零二二年是日期，不是时长 */
  const isYear = (num, unit, raw) => unit === '年' && (num >= 1900 || raw.includes('零'));

  /** 找出一段中文里的所有数字说法（按出现先后） */
  function mentions(text) {
    text = String(text || '').replace(/过半/g, '五成多'); // 「过半」就是「五成多」：先在原文里换掉。只换「蒙版」的话它比原来多一个字，后面的字全错一位，回头按位置到原文里取原话就取错了
    const masked = mask(text), out = [], taken = [];
    const free = (a, b) => !taken.some(([x, y]) => a < y && x < b);
    const add = (m, a, b) => { m.ctx = text.slice(Math.max(0, a - 40), b + 40); m.before = text.slice(Math.max(0, a - 40), a); out.push(m); };
    const halfMore = (kind, num, unit, end) => (kind === 'time' && masked[end] === '半' ? [num + (TIME_CN[unit] != null ? TIME_CN[unit] : TIME_EN.year) * .5, end + 1] : [num, end]); // 「3 天半」「一小时半」
    for (const m of masked.matchAll(RE_FAN)) { taken.push([m.index, m.index + m[0].length]); add(Mention(m[0], 2, 'times', m.index, EXACT), m.index, m.index + m[0].length); }
    for (const m of masked.matchAll(RE_HALF)) if (free(m.index, m.index + 2) && !(m.index > 0 && '一二两三四五六七八九十'.includes(masked[m.index - 1]))) { taken.push([m.index, m.index + 2]); add(Mention(m[0], .5, 'half', m.index, EXACT), m.index, m.index + 2); }
    for (const m of masked.matchAll(RE_AR)) {
      const s0 = m.index + m[1].length, mEnd = m.index + m[0].length;
      if (!free(s0, mEnd)) continue;
      taken.push([s0, mEnd]);
      let num = Number(m[2].replace(/,/g, '')), end = mEnd;
      if (m[3]) num *= Math.pow(10, Number(m[3]));
      const unit = m[4] || '', mod = modOf(masked, s0, mEnd);
      let kind;
      if (['%', '％', '个百分点'].includes(unit)) kind = 'percent';
      else if (['x', '×', '倍', '万倍'].includes(unit)) { kind = 'times'; num *= unit === '万倍' ? 1e4 : 1; }
      else if (unit === '成') { kind = 'cheng'; num *= 10; }
      else if (unit in TIME_CN || (unit === '年' && !isYear(num, unit, m[0]))) { kind = 'time'; num *= TIME_CN[unit] != null ? TIME_CN[unit] : TIME_EN.year; }
      else { kind = 'num'; num *= unit in SCALE_CN_AR ? SCALE_CN_AR[unit] : unit.length === 1 && 'KMBT'.includes(unit) ? SCALE_EN[unit.toLowerCase()] : 1; }
      [num, end] = halfMore(kind, num, unit, mEnd);
      if (end > mEnd) taken[taken.length - 1] = [s0, end];
      const mt = Mention(text.slice(s0, end).trim(), num, kind, s0, mod);
      mt.scaled = kind === 'num' && (unit in SCALE_CN_AR || (unit.length === 1 && 'KMBT'.includes(unit)));
      add(mt, s0, end);
    }
    for (const m of masked.matchAll(RE_CN)) {
      const s0 = m.index, mEnd = m.index + m[0].length, num = m[3];
      if (!free(s0, mEnd) || !num || (num.length === 1 && '万亿百千'.includes(num) && !m[2]) || (Array.from(num).every((c) => c === '零') && !(m[4] || m[1]))) continue; // 光一个「万」「亿」不算数；「从零」的「零」也不算
      taken.push([s0, mEnd]);
      let mod = modOf(masked, s0, mEnd);
      if (m[8]) mod = OVER;
      const unit = m[6] || '';
      if (num.includes('几') || m[2] || (unit.endsWith('倍') && RE_TWO_DIGITS.test(num))) { add(Mention(m[0], null, unit.endsWith('倍') ? 'vague-times' : 'vague', s0, mod, num), s0, mEnd); continue; } // 「几十倍」「两三倍」是个范围
      if (m[5]) { add(Mention(m[0], cnInt(m[5]) / cnInt(num), 'num', s0, mod), s0, mEnd); continue; }
      let v = cnInt(num), end = mEnd;
      if (m[4]) v = Number(Math.trunc(v) + '.' + Array.from(m[4]).map((c) => CN_DIGITS[c]).join(''));
      let kind;
      if (m[1]) kind = 'percent';
      else if (unit === '成') { kind = 'cheng'; v = v * 10 + (m[7] ? CN_DIGITS[m[7]] : 0); } // 「九成七」= 97
      else if (unit === '倍' || unit === '万倍') { kind = 'times'; v *= unit === '万倍' ? 1e4 : 1; }
      else if (unit in TIME_CN || (unit === '年' && !isYear(v, unit, num))) { kind = 'time'; v *= TIME_CN[unit] != null ? TIME_CN[unit] : TIME_EN.year; }
      else kind = 'num';
      let mEnd2 = mEnd;
      if (m[4]) { const m2 = RE_DEC_SCALE.exec(masked.slice(mEnd)); if (m2) { v *= SCALE_CN_AR[m2[1]]; mEnd2 = mEnd + m2[0].length; } }
      [v, end] = halfMore(kind, v, unit, mEnd2);
      if (end > mEnd) taken[taken.length - 1] = [s0, end];
      let raw = text.slice(s0, end).trim();
      if (raw.endsWith('以') && text.slice(s0, s0 + 4) === '一半以上') raw = '一半以上'; // 蒙版里它换成了「五成多」加一个空位，正则只认出前三个字；说法要写全（和 Python 版一样）
      const mt = Mention(raw, v, kind, s0, mod);
      mt.scaled = kind === 'num' && (unit in SCALE_CN_AR || (m[4] && mEnd2 > mEnd));
      add(mt, s0, end);
    }
    return out.sort((a, b) => a.start - b.start);
  }

  /* ---------- 论文原文 ---------- */
  /** 统一各种写法：负号、不停行空格、LaTeX 里转坏了的符号和千分位（ar5iv / arxiv 的 HTML 转出来常有） */
  function norm(text) {
    let t = String(text || '');
    for (const [a, b] of [['\u2212', '-'], ['\u2013', '-'], ['\u2014', '-'], ['\u00a0', ' '], ['\u00ad', ''], ['\\%', '%'], ['{,}', ','], ['\\,', ''], ['\\;', ' '], ['\\ ', ' '], ['\\times', ' times '], ['×', ' times '], ['\\sim', ' ~ '], ['\\approx', ' ~ '], ['\\gtrsim', ' ~ '], ['\\lesssim', ' ~ '], ['~', ' '], ['$', ' ']]) t = t.split(a).join(b);
    for (let k = 0; k < 3; k++) t = t.replace(/\\(?:text|mathrm|mathbf|mathit|textbf|textit|boldsymbol|operatorname)\{([^{}]*)\}/g, '$1');
    t = t.replace(/(\d)true(?=\d{3})/g, '$1,'); // 90true000 → 90,000
    t = t.replace(/([A-Za-z])(?=\d{1,2}(?![0-9A-Za-z]))/g, (m, ch, at) => (at > 0 && /e/i.test(ch) && /[0-9]/.test(t[at - 1])) ? m : m + ' '); // 「35MB4」：脚注编号贴在单位后面（1e3 这样的科学计数法不动）
    return t.replace(/[ \t\r\f\v]+/g, ' ');
  }
  /** 论文原文（纯文本）和里面所有的数 */
  function Source(text, extra) {
    const s = { text: norm(text), plain: [], percent: [], times: [], time: [], by: {}, half: false, vague: {}, units: {} };
    const add = (v, kind, raw, ctx) => { const n = { value: v, kind, raw, ctx }; (kind === 'percent' ? s.percent : kind === 'times' ? s.times : kind === 'time' ? s.time : s.plain).push(n); if (kind === 'num') (s.by[key(v)] = s.by[key(v)] || []).push(n); return n; };
    const num = (v, ctx, raw) => add(v, 'num', raw || fmt(v), ctx);
    const t = s.text, ctx = (at) => t.slice(Math.max(0, at - 70), at + 80).trim();
    const tail = (u) => (!(u in TIME_EN) && u.endsWith('s') && u.slice(0, -1) in TIME_EN ? u.slice(0, -1) : u), wordTail = (u) => (u in TIME_EN ? u : u.replace(/s+$/, '')); // hours → hour（「times」这种不是时间单位的，原样留着）
    for (const m of t.matchAll(RE_S_DIGIT)) {
      const at = m.index + m[1].length, raw = m[0].slice(m[1].length);
      let v = Number(m[2].replace(/,/g, ''));
      if (m[3]) v *= Math.pow(10, Number(m[3]));
      const unit = tail((m[4] || '').toLowerCase());
      if (unit === '%') { add(v, 'percent', raw, ctx(at)); num(v, ctx(at)); num(v / 100, ctx(at)); } // 歌词里常常不写百分号：「八十八变四十六」；「四分之一」对得上 25%
      else if (['×', 'x', '*', 'times', 'fold'].includes(unit)) { add(v, 'times', raw, ctx(at)); if (v) num(1 / v, ctx(at)); } // 「七分之一的时间」对得上 7 倍
      else if (unit in TIME_EN) { add(v * TIME_EN[unit], 'time', raw, ctx(at)); num(v, ctx(at)); }
      else if (unit in SCALE_EN) add(v * SCALE_EN[unit], 'num', raw, ctx(at));
      else num(v, ctx(at), m[2]);
    }
    for (const m of t.matchAll(RE_S_TIME_GAP)) add(Number(m[2].replace(/,/g, '')) * (SCALE_EN[(m[4] || '').toLowerCase()] || 1) * TIME_EN[tail(m[5].toLowerCase())], 'time', m[0].slice(m[1].length), ctx(m.index + m[1].length));
    for (const m of t.matchAll(RE_S_COMP_TIME)) add(Number(m[2].replace(/,/g, '')) * TIME_EN[tail(m[4].toLowerCase())], 'time', m[0].slice(m[1].length), ctx(m.index + m[1].length));
    for (const m of t.matchAll(RE_S_WORD)) {
      let v = WORD_VAL[m[1].toLowerCase()] + (m[2] ? WORD_VAL[m[2].toLowerCase()] : 0);
      const c = ctx(m.index);
      if (m[3]) v *= SCALE_EN[m[3].toLowerCase()];
      if (m[4]) add(v * TIME_EN[wordTail(m[4].toLowerCase())], 'time', m[0], c);
      if (m[5]) add(v, 'times', m[0], c);
      num(v, c);
    }
    for (const m of t.matchAll(RE_S_TWICE)) add(2, 'times', m[0], ctx(m.index));
    for (const n of s.percent.slice()) if (Math.abs(n.value - 100) < 1e-9 && /increas|improv|gain|boost|higher|more|raise/i.test(n.ctx)) add(2, 'times', n.raw, n.ctx); // 「increase … by 100%」= 翻倍
    for (const m of t.matchAll(RE_S_RANGE)) add(Number(m[2].replace(/,/g, '')), m[4].trim().toLowerCase() === '%' ? 'percent' : 'times', m[0].slice(m[1].length), ctx(m.index + m[1].length)); // 「600-1000%」「2-3X」：两头都算
    for (const m of t.matchAll(RE_S_ORDERS)) { const w = m[1].toLowerCase(), n = WORD_VAL[w] != null ? WORD_VAL[w] : /^\d+$/.test(w) ? Number(w) : NaN; if (n >= 1 && n <= 12) add(Math.pow(10, n), 'times', m[0], ctx(m.index)); } // 「three orders of magnitude」= 1000 倍
    s.half = !!t.match(RE_S_HALF);
    for (const m of t.matchAll(RE_S_FRAC)) { const a = Number(m[2]), b = Number(m[3]); if (b && a < b * 1000) { num(a / b, ctx(m.index + m[1].length)); if (a / b > 0 && a / b <= 1 && b <= 1000) add(100 * a / b, 'percent', m[0].slice(m[1].length), ctx(m.index + m[1].length)); } }
    for (const m of t.matchAll(RE_S_POW)) { const b = Number(m[2]); if (b >= -30 && b <= 30) num(Number(m[1] || 1) * Math.pow(10, b), ctx(m.index)); }
    for (const m of t.matchAll(RE_S_VAGUE)) s.vague[m[1].toLowerCase()] = 1;
    for (const m of t.matchAll(TU_RE)) { const u = m[1].toLowerCase(); s.units[u === 'ms' ? u : u.replace(/s$/, '')] = 1; } // 原文里出现过哪些时间单位
    for (const v of extra || []) add(Number(v), 'num', String(v), '(另外提供的数，比如发表年份)');
    return s;
  }

  /** 同一个数在原文里出现好几次：挑周围词和这一集上下文最像的那处，给人复核时看 */
  function best(cands, m) {
    if (cands.length < 2) return cands[0] || null;
    const words = (s) => (s.match(RE_TOKEN) || []).map((w) => w.toLowerCase()), want = new Set(words(m.ctx || ''));
    let top = cands[0], score = -1;
    for (const n of cands) { const k = Array.from(new Set(words(n.ctx))).filter((w) => want.has(w)).length; if (k > score) { top = n; score = k; } }
    return top;
  }
  /** 按修饰词的宽严，在候选里找一个对得上的 */
  function hit(value, nums, mod) {
    for (const n of nums) {
      const s = n.value;
      const ok = mod === APPROX ? Math.abs(s - value) <= Math.max(Math.abs(value) * .1, .05) : mod === OVER ? value * .98 <= s && s <= value * 1.4 : mod === UNDER ? value * .5 <= s && s <= value * 1.02 : mod === ATLEAST ? s >= value * .98 : mod === ATMOST ? s <= value * 1.02 : key(s) === key(value);
      if (ok) return n;
    }
    return null;
  }
  function hitMod(value, nums, mod) {
    if (mod === EXACT) return nums.filter((n) => key(n.value) === key(value));
    const lo = value * .4, hi = value * (mod === UNDER || mod === ATMOST ? 1.1 : 2.2), got = hit(value, nums.filter((n) => lo <= n.value && n.value <= hi), mod);
    return got ? [got] : [];
  }
  /** 原文的数按这一位的精度取整后正好是它：99,800 → 「十万」，46.2% → 「四十六」 */
  function rounded(value, nums) {
    if (value === 0) return [];
    const half = .5 * Math.pow(10, Math.floor(Math.log10(Math.abs(value))) - sigDigits(value) + 1);
    return nums.filter((n) => key(n.value) !== key(value) && Math.abs(n.value - value) <= half + 1e-12);
  }
  const halfOf = (value) => (value ? .5 * Math.pow(10, Math.floor(Math.log10(Math.abs(value))) - sigDigits(value) + 1) : 0);
  const special = (n) => sigDigits(n.value) >= 3 || !Number.isInteger(n.value);
  /**
   * 论文表格里的数常常不带单位（表头写了 % 或 ms）：63.08% 对得上表格里的 63.08，41.7 毫秒对得上 41.7。
   * 不能随便对：要么这个数有辨识度（带小数，或至少三位有效数字），要么原文里对上的那个数带小数（79% 对得上 79.2、14% 对得上 14.0）
   */
  function plainTable(src, m, lo, hi) {
    const value = m.value, mod = m.mod, exact = src.by[key(value)] || [];
    let cands;
    if (lo != null) cands = src.plain.filter((n) => lo <= n.value && n.value < hi && special(n));
    else if (mod === EXACT) cands = sigDigits(value) >= 3 || !Number.isInteger(value) || m.raw.includes('.') ? exact : (exact.filter((n) => n.raw.includes('.')) || []).length ? exact.filter((n) => n.raw.includes('.')) : src.plain.filter((n) => Math.abs(n.value - value) <= halfOf(value) && !Number.isInteger(n.value));
    else cands = src.plain.filter((n) => Math.abs(n.value - value) <= Math.max(Math.abs(value) * .1, .05) && special(n));
    return best(cands, m);
  }
  /** 型号名、论文名里的数字（RTX 3090、Llama 2、arXiv 2612.04357）：不是论文的结论 */
  function isName(m) {
    if (m.kind !== 'num') return false;
    const raw = m.raw.trim();
    if (/^\d{4}\.\d{4,5}$/.test(raw)) return true;
    if (/^(RTX\s*)?(3090Ti|3090|4090|A100|H100|V100|A6000)$/i.test(raw)) return true;
    if (/[A-Za-z]-$/.test(m.before)) return true; // GPT-4、LLaMA-7B、Qwen2-72B
    return /^\d{1,2}(?:\.\d+)?$/.test(raw) && /[A-Z][A-Za-z]+\s$/.test(m.before); // Llama 2、Gemini 1.5
  }
  /** 年份（2024 年、二零一七年）和开场小字里的发表时间：来自论文的元信息，正文里不会写 */
  function isDate(m, path, year) {
    if (m.kind !== 'num' || m.mod !== EXACT || m.value == null || !Number.isInteger(m.value) || m.value < 1900 || m.value > 2100) return false;
    return /年\s*$/.test(m.raw) || String(path).startsWith('scenes/0/v/') || !!(year && Math.abs(m.value - year) <= 1);
  }
  /** 这一个数字说法在原文里找得到吗？返回 [命中的数或 null, 状态, 一句说明]。状态：exact / approx / rounded（原文的数取整后是它）/ table（原文里不带单位，多半在表格里） */
  function find(src, m) {
    const byMod = (pool) => { const hits = hitMod(m.value, pool, m.mod); return hits.length ? [best(hits, m), m.mod === EXACT ? 'exact' : 'approx', ''] : [null, '', '']; };
    const orRounded = (pool, r) => (r[0] ? r : (rounded(m.value, pool).length ? [best(rounded(m.value, pool), m), 'rounded', ''] : [null, 'rounded', '']));
    const unitWord = () => Object.keys(CN2EN).find((cn) => m.raw.includes(cn));
    if (m.kind === 'half') {
      if (src.half) return [{ value: .5, kind: 'half', raw: 'half', ctx: '原文里有 half / halve / 1/2' }, 'exact', ''];
      const h = best(src.percent.filter((n) => n.value >= 49 && n.value <= 51), m);
      return h ? [h, 'exact', '原文里是 50%'] : [null, 'exact', ''];
    }
    if (m.kind === 'cheng') {
      const lo = m.mod === OVER ? m.value : m.value - 3, hi = m.mod === OVER ? m.value + 10 : m.value + 5, h = best(src.percent.filter((n) => lo <= n.value && n.value < hi), m);
      if (h) return [h, 'approx', ''];
      const t = m.mod === EXACT ? plainTable(src, m, m.value - .6, m.value + .6) : plainTable(src, m, lo, hi); // 「六成多」能对上 63.08；「三成五」只认 35.0 左右的
      return t ? [t, 'table', '原文里的数不带 %（多半在表格里）'] : [null, 'approx', '原文里 ' + g6(lo) + '%~' + g6(hi) + '% 之间要有百分数'];
    }
    if (m.kind === 'times') return orRounded(src.times, byMod(src.times));
    if (m.kind === 'percent' || m.kind === 'time') {
      const r = orRounded(src[m.kind], byMod(src[m.kind]));
      if (r[0]) return r;
      const word = unitWord();
      if (m.kind === 'time' && m.mod === EXACT && word && src.units[CN2EN[word]] && Math.abs(m.value / TIME_EN[CN2EN[word]] - 1) < 1e-9) return [{ value: m.value, kind: 'time', raw: CN2EN[word], ctx: '' }, 'exact', '一（个单位）对得上原文里的单位词']; // 「一小时」：原文只要提过 hour 这个词就算对得上
      let t = plainTable(src, m);
      if (m.kind === 'time' && !t && word) { const probe = Object.assign({}, m, { value: m.value / TIME_EN[CN2EN[word]] }); t = plainTable(src, probe); }
      return t ? [t, 'table', '原文里的数不带单位（多半在表格里，表头写了单位）'] : [null, 'rounded', ''];
    }
    if (m.mod === EXACT) {
      const hits = src.by[key(m.value)] || [];
      if (hits.length) return [best(hits, m), 'exact', ''];
      const near = rounded(m.value, src.plain.filter((n) => Math.abs(n.value - m.value) <= Math.max(Math.abs(m.value) * .6, 1)));
      return near.length ? [best(near, m), 'rounded', ''] : [null, 'rounded', ''];
    }
    const hits = hitMod(m.value, src.plain, m.mod);
    return hits.length ? [best(hits, m), 'approx', ''] : [null, 'approx', ''];
  }
  const CN2EN = { 毫秒: 'millisecond', 秒: 'second', 分钟: 'minute', 小时: 'hour', 天: 'day', 周: 'week', 星期: 'week', 年: 'year' };
  const SKIP_ONE = /^[一1]\s*[个张块条位名种次步遍轮层级组套台项篇页行人家字本只朵颗片段句声番]?$/;
  /** 给一个数字说法下结论，返回一行记录。status：exact / approx / rounded / table / vague / context / skipped 是过的；unsupported 是错误；vague-unmatched 要提醒人看 */
  function judge(m, src, path, year) {
    const row = { text: m.raw, value: m.value == null ? null : fmt(m.value), kind: m.kind, status: 'unsupported', evidence: '', note: '', where: path };
    if (m.kind === 'vague' || m.kind === 'vague-times') {
      const [lo, hi] = vagueRange(m.num);
      if (hi <= 10) { row.status = 'skipped'; return row; } // 「几遍」「几帧」：口语里的小数量，不算数字
      if (m.kind === 'vague-times') {
        const h = best(src.times.filter((n) => lo <= n.value && n.value < hi), m);
        row.status = h ? 'vague' : 'vague-unmatched'; row.evidence = h ? '原文：' + h.ctx : ''; row.note = '原文里要有 ' + g6(lo) + '~' + g6(hi) + ' 倍的说法';
        return row;
      }
      const want = (VAGUE.find(([a, b]) => a <= lo && lo < b) || [0, 0, []])[2], words = Object.keys(src.vague).filter((w) => want.includes(w)).sort();
      const h = words.length ? null : best(src.plain.filter((n) => lo <= n.value && n.value < hi), m);
      row.status = words.length || h ? 'vague' : 'vague-unmatched'; row.evidence = words.length ? '原文里有 ' + words.join('、') + ' of' : h ? '原文：' + h.ctx : '';
      return row;
    }
    if (m.kind === 'num' && m.value === 1 && SKIP_ONE.test(m.raw.trim())) { row.status = 'skipped'; return row; } // 「一张图」「一个想法」「一篇论文」里的「一」不算数字说法
    if (isDate(m, path, year)) { row.status = 'skipped'; row.note = '年份：发表时间来自论文信息，不在正文里核'; return row; }
    if (isName(m)) { row.status = 'skipped'; row.note = '型号名、论文名里的数字'; return row; }
    if (m.kind === 'time' && m.raw.includes('年')) { row.status = 'context'; row.note = '时间跨度是历史背景，论文里不会写；要核就对别的论文的发表年份'; return row; } // 「六年之后」「两年」
    const [got, status, note] = find(src, m);
    if (got) { row.status = status; row.evidence = '原文：' + got.ctx; row.note = note; return row; }
    if (m.kind === 'num' && m.scaled && (m.ctx || '').includes('参数')) { // 「参数 1.1 亿」对得上表格里的 110（表头写了单位是百万）
      for (const div of [1e3, 1e6, 1e9, 1e12]) { const c = src.by[key(m.value / div)]; if (c) { row.status = 'table'; row.evidence = '原文：' + c[0].ctx; row.note = '原文里不带单位，按「参数」的常见单位（百万 / 十亿）对上的'; return row; } }
    }
    return row;
  }
  /** 走遍一集里给人看的文字：(位置, 文字)。大数字画面里的 value 也算。元信息（年份、机构、作者、标签）不算。歌词不在这里核：那是歌曲版的 */
  function texts(ep) {
    const out = [];
    ['title_zh', 'evidence', 'motivation', 'method', 'result', 'conclusion'].forEach((k) => { if (typeof ep[k] === 'string') out.push([k, ep[k]]); });
    const skip = ['src', 'teaser', 'tokens', 'kicker', 'value', 'show', 'dots', 'steps', 'decimals'];
    const visit = (node, path) => {
      if (node && typeof node === 'object') {
        if (Array.isArray(node)) node.forEach((v, i) => visit(v, path + '/' + i));
        else for (const k of Object.keys(node)) if (!skip.includes(k)) visit(node[k], path + '/' + k);
      } else if (typeof node === 'string' && node.trim()) out.push([path, node]);
    };
    (ep.scenes || []).forEach((s, i) => {
      if (!s || typeof s !== 'object') return;
      const base = 'scenes/' + i, v = s.v;
      if (typeof s.n === 'string') out.push([base + '/n', s.n]);
      if (v && typeof v === 'object' && s.t === 'counter' && typeof v.value === 'number') out.push([base + '/v/value', fmt(v.value) + (v.unit || '')]);
      visit(v, base + '/v');
    });
    return out;
  }
  /** 核对一集里的所有数字。返回 { errors, warns, rows }。source：论文原文（纯文本；PDF 的正文和摘要都给上） */
  function checkEpisode(ep, source, { year = 0 } = {}) {
    const src = source instanceof Source ? source : new Source(source);
    const errors = [], warns = [], rows = [];
    const sc = ep.scenes || [], outro = sc.length && sc[sc.length - 1] && sc[sc.length - 1].t === 'outro' ? 'scenes/' + (sc.length - 1) + '/' : null;
    for (const [path, text] of texts(ep)) for (const m of mentions(text)) {
      const row = judge(m, src, path, year);
      if (row.status === 'unsupported' && outro && path.startsWith(outro)) { row.status = 'context'; row.note = '结尾预告里说的是别的论文，不在这一篇里核'; } // 「下一篇：Whisper，68 万小时音频」
      rows.push(row);
      if (row.status === 'unsupported') errors.push(path + '：「' + m.raw + '」在论文原文里找不到出处');
      else if (row.status === 'vague-unmatched') warns.push(path + '：「' + m.raw + '」是模糊数量词，原文里也没有类似的说法');
    }
    for (const [path, text] of texts(ep)) for (const w of CLAIM_WORDS) if (text.includes(w)) warns.push(path + '：「' + w + '」是绝对化的说法，请确认论文里有依据');
    return { errors, warns, rows };
  }
  return { mentions, Source, norm, cnInt, checkEpisode, status: { APPROX, OVER, UNDER, EXACT, ATLEAST, ATMOST } };
})();
