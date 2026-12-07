/* ============================================================
 * 宇宙狗 · 带走卡 + 引用
 * ------------------------------------------------------------
 * 带走卡：把一集的一句话和四格看懂画成一张竖版图（1080×1920），能存、能发给朋友。
 *   用 Canvas 画，不引第三方库。折行按「一个汉字算一格、别的字符算半格」估，
 *   不靠字体量宽，所以排版逻辑可以离线自测。
 * 引用：给真写论文的人——一键复制 BibTeX 和 Markdown。
 * ============================================================ */
const Cite = {
  /** BibTeX 里的特殊字符要转义 */
  tex(s) { return String(s || '').replace(/[\\{}]/g, (c) => '\\' + c).replace(/\s+/g, ' ').trim(); },
  /** 作者：原文是「甲, 乙, 丙 等」，BibTeX 里用 and 连，「等」写成 and others */
  authors(s) {
    const t = String(s || '').trim(), m = t.match(/\s*[，,;]?\s*(等\s*\d*\s*人?|et\s*al\.?)\s*$/i); // 原文结尾可能是「等」或「等 8 人」
    const others = !!m;
    const names = (m ? t.slice(0, m.index) : t).split(/\s*[,，;]\s*|\s+and\s+/i).map((x) => x.trim()).filter(Boolean);
    return names.join(' and ') + (others && names.length ? ' and others' : '');
  },
  /** 有 arXiv 编号的按预印本写；自己做的作品、没有编号的按零散资料写 */
  bib(ep) {
    if (!ep) return '';
    const key = String(ep.id || 'episode').replace(/[^A-Za-z0-9_-]/g, '') || 'episode', L = [];
    const title = this.tex(ep.title_en || ep.title_zh), year = String(ep.year || '').trim();
    if (ep.arxiv) {
      L.push(`@article{${key},`, `  title         = {${title}},`);
      if (this.authors(ep.authors)) L.push(`  author        = {${this.tex(this.authors(ep.authors))}},`);
      L.push(`  year          = {${year}},`, `  eprint        = {${this.tex(String(ep.arxiv).replace(/v\d+$/, ''))}},`, `  archivePrefix = {arXiv},`, `  url           = {${paperUrl(ep)}}`, `}`);
    } else {
      const url = /^https?:\/\//i.test(String(ep.url || '')) ? ep.url.trim() : ''; // 只认 http(s) 的链接
      L.push(`@misc{${key},`, `  title        = {${title}},`);
      if (this.authors(ep.authors)) L.push(`  author       = {${this.tex(this.authors(ep.authors))}},`);
      if (year) L.push(`  year         = {${year}},`);
      if (url) L.push(`  howpublished = {${url}},`);
      L.push(`  note         = {宇宙狗 · 论文串烧，${Data.estSeconds(ep)} 秒讲解}`, `}`);
    }
    return L.join('\n');
  },
  /** 发笔记、发朋友圈用的 Markdown */
  md(ep, link) {
    if (!ep) return '';
    const who = ep.authors ? `${ep.authors}` : '', when = ep.year ? `，${ep.year}` : '';
    const quad = [['要解决什么', ep.motivation], ['怎么做的', ep.method], ['效果怎样', ep.result], ['意味着什么', ep.conclusion]].filter((x) => x[1]);
    return [`**${ep.title_zh}**${who || when ? `（${who}${when}）` : ''}`, ep.title_en ? `_${ep.title_en}_` : '', ep.evidence ? `${ep.evidence}` : '', ...quad.map(([k, v]) => `- ${k}：${v}`), `读原文：${paperUrl(ep)}${link ? ` · ${Data.estSeconds(ep)} 秒看懂：${link}` : ''}`].filter(Boolean).join('\n\n').replace(/\n\n- /g, '\n- ');
  },
};

const NO_START = /^[，。、；：！？）)」』”’%…,.!?;:]+$/u, NO_END = /[（(「『“‘]$/u; // 折行的两条老规矩：标点不起行，左括号左引号不收行
const TakeCard = {
  W: 1080, H: 1920, M: 72,
  FONT: '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  QUAD: [['mot', '要解决什么', 'motivation', '#FF7A70'], ['mth', '怎么做的', 'method', '#FFC65C'], ['res', '效果怎样', 'result', '#7CC4FF'], ['con', '意味着什么', 'conclusion', '#D5A6FF']],
  FS: [60, 56, 52, 48, 44, 40, 38, 36, 34], // 四格里的字号：从大到小挨个试，哪一档能把四段话都放下就用哪一档（话少的集字就大，手机上一眼看得出重点）
  HEAD: 108, FOOT: 34, // 每一格：上面放小标题的高度（字最小的时候）、底下留的白

  /* ---------- 排版：纯计算，不碰画布 ---------- */
  /** 一个字符占几格：汉字、全角标点算一格，别的算半格多一点 */
  cw(ch) { return ch.charCodeAt(0) > 0x2e7f ? 1 : 0.56; },
  width(s) { let w = 0; for (const ch of String(s || '')) w += this.cw(ch); return w; },
  /** 切成一个个小块：汉字一个一块，英文按词，空白一块，换行一块。
   *  收起的标点（，。」）粘在前一块后面、开头的引号括号粘在后一块上，折行的时候它们就不会被拆散 */
  tokens(text) {
    const raw = String(text || '').match(/[\u2e80-\uffff]|\r?\n|[A-Za-z0-9'’\-_.%:/@]+|\s+|./gu) || [], out = [];
    for (const t of raw) {
      if (NO_START.test(t) && out.length && !/^\s/.test(out[out.length - 1])) out[out.length - 1] += t;
      else out.push(t);
    }
    for (let i = out.length - 2; i >= 0; i--) if (NO_END.test(out[i]) && !/^\s/.test(out[i + 1])) { out[i + 1] = out[i] + out[i + 1]; out.splice(i, 1); }
    return out;
  },
  /** 按每行最多 max 格折行（标点不起行、左括号左引号不收行）；给了 lines 就只留前几行，放不下的最后一行末尾加省略号 */
  wrap(text, max, lines) {
    const out = [];
    let line = '', w = 0;
    const push = () => { out.push(line.trimEnd()); line = ''; w = 0; };
    for (const t of this.tokens(text)) {
      if (/^\n/.test(t)) { push(); continue; }
      if (!line.trim() && out.length && NO_START.test(t)) { out[out.length - 1] += t; continue; } // 一段开头的标点：跟着上一行走
      const tw = this.width(t);
      if (tw > max) { // 一个词比一行还长（很长的英文、网址）：硬切开
        for (const ch of t) {
          if (w + this.cw(ch) > max + 1e-6 && line.trim() && !NO_START.test(ch)) push();
          line += ch; w += this.cw(ch);
        }
        continue;
      }
      if (w + tw > max + 1e-6 && line.trim()) push(); // 放不下了：另起一行（标点已经粘在前一个字上，跟着一起走）
      if (/^\s+$/.test(t) && !line.trim()) continue; // 行首不留空格（包括刚另起一行的时候）
      line += t; w += tw;
    }
    push();
    for (let i = out.length - 2; i >= 0; i--) if (NO_END.test(out[i])) { out[i + 1] = out[i].slice(-1) + out[i + 1]; out[i] = out[i].slice(0, -1); } // 左引号、左括号不留在一行末尾
    return this.fit(out, lines).map((l) => l.trim());
  },
  fit(rows, lines) {
    if (!lines || rows.length <= lines) return rows;
    const kept = rows.slice(0, lines), last = kept[kept.length - 1].replace(/\s+$/, '');
    kept[kept.length - 1] = last.slice(0, Math.max(1, last.length - 1)).replace(/[\s,，、;；:：-]$/, '') + '…';
    return kept;
  },
  /** 把行排匀一点：行数不变，只是一行少放一点，免得最后一行只剩一两个字（「…赢过 1750 / 亿」）。
   *  只有一行的、被省略号截过的（挪一挪会多丢字）不动 */
  balance(text, max, lines) {
    const full = this.wrap(text, max, 99);
    if (full.length < 2 || (lines && full.length > lines)) return this.wrap(text, max, lines);
    let out = full;
    for (let m = max - 1; m >= Math.max(3, Math.round(max * 0.6)) && this.width(out[out.length - 1]) < max * 0.3; m--) { // 最后一行不到三成宽：一行少放一格，再排一次
      const r = this.wrap(text, m, 99);
      if (r.length !== full.length) break; // 行数会变：不排了
      out = r;
    }
    return out;
  },
  /** 一集在卡片上的全部文字和位置：每一块折成几行、四格用多大的字、每排多高，都定下来（离线可测）。
   *  四格按内容定高：字先挑放得下的最大一档，两排格子加起来还有富余就一样加高，正好铺到底部留白的上沿 */
  layout(ep) {
    const title = this.balance(ep.title_zh, 12, 3), en = this.wrap(ep.title_en, 24, 1), ev = this.balance(ep.evidence, 20, 3);
    const evH = ev.length * 60 + 64, top = 250 + title.length * 94 + (en[0] ? 60 : 40) + evH + 40; // 四格从哪儿开始画
    const gap = 28, bw = (this.W - this.M * 2 - gap) / 2, avail = Math.max(300, this.H - 150 - top); // 两排格子（连中间的缝）一共能占多高
    const texts = this.QUAD.map(([, , k]) => ep[k] || '');
    const size = (fs) => { // 一个字号下：行高、小标题的字号、小标题底下留多高才轮到正文
      const ls = Math.max(28, Math.round(fs * 0.6));
      return { fs, ls, lh: Math.round(fs * 1.5), head: this.HEAD + (ls - 28) * 2 };
    };
    let pick = null;
    for (const z of this.FS.map(size)) {
      const lines = texts.map((t) => this.wrap(t, Math.floor((bw - 60) / z.fs), 99)); // 每行留出左右各 30 的白；99 = 先不限行数，数一数到底有几行
      const rowH = [0, 1].map((r) => z.head + Math.max(1, Math.max(lines[r * 2].length, lines[r * 2 + 1].length)) * z.lh + this.FOOT);
      if (rowH[0] + gap + rowH[1] <= avail) { pick = Object.assign(z, { lines, rowH, fit: true }); break; }
    }
    if (!pick) { // 最小的字也放不下：每排只给一半高，多出来的话末尾加省略号
      const z = size(this.FS[this.FS.length - 1]), h = (avail - gap) / 2, n = Math.max(2, Math.floor((h - z.head - this.FOOT) / z.lh));
      pick = Object.assign(z, { rowH: [h, h], fit: false, lines: texts.map((t) => this.wrap(t, Math.floor((bw - 60) / z.fs), n)) });
    } else {
      const extra = (avail - pick.rowH[0] - gap - pick.rowH[1]) / 2;
      pick.rowH = [pick.rowH[0] + extra, pick.rowH[1] + extra];
      const u = Math.floor((bw - 60) / pick.fs);
      pick.lines = pick.lines.map((ls, i) => this.balance(texts[i], u, ls.length)); // 字号定了：四段话各自排匀一点（行数不变，格子高度也不用重算）
    }
    return { title, en, ev, evH, top, gap, fs: pick.fs, ls: pick.ls, lh: pick.lh, head: pick.head, rowH: pick.rowH, fit: pick.fit, quad: this.QUAD.map(([, label, , color], i) => ({ label, color, lines: pick.lines[i] })) };
  },

  /* ---------- 画 ---------- */
  /** 把一集画到给定的画布上（1080×1920 的竖图） */
  draw(c, ep) {
    const W = this.W, H = this.H, M = this.M, x = M, iw = W - M * 2;
    c.width = W; c.height = H;
    const g = c.getContext('2d'), alb = Data.album(ep.album), L = this.layout(ep), font = (w, s) => `${w} ${s}px ${this.FONT}`;
    const rrect = (x0, y0, w, h, r) => { g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + w, y0, x0 + w, y0 + h, r); g.arcTo(x0 + w, y0 + h, x0, y0 + h, r); g.arcTo(x0, y0 + h, x0, y0, r); g.arcTo(x0, y0, x0 + w, y0, r); g.closePath(); };
    // 底：深蓝到更深，右上角一团这颗星球颜色的光
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0C1226'); bg.addColorStop(1, '#070A16');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * .86, 120, 20, W * .86, 120, 620);
    glow.addColorStop(0, (alb.color || '#7CC4FF') + '66'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, 700);
    // 品牌
    g.fillStyle = '#D8FF3E'; rrect(x, 96, 18, 18, 9); g.fill();
    g.font = font(800, 30); g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.86)';
    g.fillText('宇宙狗 COSMODOG · 论文串烧', x + 34, 106);
    // 星球
    g.font = font(700, 28); g.fillStyle = 'rgba(255,255,255,.6)';
    g.fillText(`${alb.title} · ${epNo(ep)}`, x, 164);
    // 标题
    let y = 250;
    g.font = font(800, 74); g.fillStyle = '#FFFFFF'; g.textBaseline = 'alphabetic';
    L.title.forEach((t) => { g.fillText(t, x, y); y += 94; });
    if (L.en[0]) { g.font = font(500, 30); g.fillStyle = 'rgba(255,255,255,.56)'; g.fillText(L.en[0], x, y); y += 20; }
    y += 40;
    // 一句话
    g.fillStyle = 'rgba(216,255,62,.10)'; g.strokeStyle = 'rgba(216,255,62,.38)'; g.lineWidth = 2; rrect(x, y, iw, L.evH, 28); g.fill(); g.stroke();
    g.font = font(700, 40); g.fillStyle = '#EEFF9C'; g.textBaseline = 'middle';
    L.ev.forEach((t, i) => g.fillText(t, x + 36, y + 48 + i * 60));
    y += L.evH + 40;
    // 四格看懂：字的大小、每排多高都是排版时定好的（见 layout），两排正好铺到底部留白的上沿
    const gap = L.gap, bw = (iw - gap) / 2;
    this.QUAD.forEach(([, label, , color], i) => {
      const r = Math.floor(i / 2), bx = x + (i % 2) * (bw + gap), by = y + r * (L.rowH[0] + gap), bh = L.rowH[r], lines = L.quad[i].lines;
      g.fillStyle = 'rgba(255,255,255,.055)'; g.strokeStyle = 'rgba(255,255,255,.13)'; rrect(bx, by, bw, bh, 26); g.fill(); g.stroke();
      const lc = by + 36 + L.ls / 2; // 小标题的中心
      g.fillStyle = color; rrect(bx + 30, lc - 5, 10, 10, 5); g.fill();
      g.font = font(800, L.ls); g.textBaseline = 'middle'; g.fillText(label, bx + 54, lc);
      g.font = font(600, L.fs); g.fillStyle = 'rgba(255,255,255,.9)'; // 正文紧跟着小标题，一排里几格的正文从同一条线开始
      lines.forEach((t, j) => g.fillText(t, bx + 30, by + L.head + L.lh / 2 + j * L.lh));
    });
    // 底部
    g.font = font(600, 28); g.fillStyle = 'rgba(255,255,255,.62)'; g.textBaseline = 'alphabetic';
    g.fillText(`${fmtDur(Data.estSeconds(ep))} 讲明白 · 数字以论文为准`, x, H - 78);
    const foot = `${fmtDur(Data.estSeconds(ep))} 讲明白 · 数字以论文为准`, link = ep.source === 'creator' ? '' : (typeof location !== 'undefined' ? location.host : '') + '/#/ep/' + ep.id; // 自己做的作品只在这台设备上有：给别人看的时候不写别人打不开的链接
    g.fillText(foot, x, H - 78);
    if (link && g.measureText(link).width + g.measureText(foot).width + 40 < iw) { g.textAlign = 'right'; g.fillStyle = 'rgba(216,255,62,.9)'; g.fillText(link, x + iw, H - 78); g.textAlign = 'left'; }
  },
  /** 画成一竖版图，返回图片（jpeg） */
  make(ep) {
    return new Promise((resolve, reject) => {
      try {
        const c = document.createElement('canvas');
        this.draw(c, ep);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('这张图没能生成，换个浏览器试试'))), 'image/jpeg', 0.92);
      } catch (e) { reject(e); }
    });
  },
  /** 存到本地（文件名用标题） */
  save(blob, ep) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = `${String(ep.title_zh || ep.id).replace(/[\\/:*?"<>|\s]+/g, '_')}_宇宙狗.jpg`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  },
  /** 能直接发给朋友就发（手机上），不能就存成图片 */
  async share(blob, ep) {
    const file = new File([blob], `${ep.id}.jpg`, { type: 'image/jpeg' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: ep.title_zh, text: `「${ep.title_zh}」${Data.estSeconds(ep)} 秒讲明白 · 宇宙狗论文串烧` }); return 'sent'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    this.save(blob, ep);
    return 'saved';
  },
};
