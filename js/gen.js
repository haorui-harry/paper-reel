/* ============================================================
 * PaperReel · 脚本生成
 * ------------------------------------------------------------
 * 1) Gen.template(paper)  零 Key：直接把 daily-paper-reader 的
 *    evidence / tldr / motivation / method / result / conclusion 拼成一集「速览」
 *    （TL;DR 与四宫格由 DPR Step 4 的大模型打分产出，Step 6 写入论文页）
 * 2) Gen.importDPR(url)   读取任意 daily-paper-reader 站点（GitHub Pages 允许跨域）
 * 3) Gen.fetchArxiv(id)   经本地 serve.py 代理读取 arXiv 元数据（arXiv 不允许浏览器跨域）
 * ============================================================ */
const Gen = {
  HOOKS: ['今天刷到一篇论文', '三分钟，讲明白一篇论文', '这篇论文，值得你刷到', '别划走，这篇有点东西', '今天的论文，安排'],
  LEADS: ['今天刷到一篇论文，叫《{t}》。', '来，今天这篇论文叫《{t}》。', '《{t}》，今天讲它。'],
  SIGN: ['先说它要解决什么问题。', '那作者是怎么做的？', '效果怎么样？'],
  SIGN2: ['痛点在哪？', '解法是什么？', '结果如何？'],

  keyword(p) {
    const tags = (p.tags || []).map((t) => String(t).replace(/^[\w-]+:/, '').replace(/[-_]/g, ' ')).filter(Boolean);
    if (tags[0]) return tags[0];
    const zh = (p.title_zh || p.title || '').split(/[：:，,。·（(\-—]/).map((s) => s.trim()).filter((s) => /[\u4e00-\u9fa5]/.test(s));
    return (zh.sort((a, b) => b.length - a.length)[0] || '论文').slice(0, 10);
  },

  /** 模板生成：返回 { scenes } */
  template(p, albumId) {
    const k = hash(p.id || p.arxiv || p.title || '');
    const title = p.title_zh || p.title || '这篇论文';
    const kw = this.keyword(p);
    const alb = Data.album(albumId) || Data.album('today');
    const figs = Array.isArray(p.figures) ? p.figures.filter((f) => f.url) : [];
    const scenes = [];
    const hookLine = this.HOOKS[k % this.HOOKS.length];
    const lead = this.LEADS[k % this.LEADS.length].replace('{t}', title);
    const badges = [p.score ? `评分 ${p.score}` : p.year || '', ...(p.tags || []).slice(0, 2).map((t) => String(t).replace(/^[\w-]+:/, '#'))].filter(Boolean);
    scenes.push(S('hook', `${hookLine}。${lead}${p.evidence || ''}`, {
      kicker: '__album__',
      lines: [hookLine.replace(/，.*/, ''), `**${kw}**`],
      sub: p.venue ? (String(p.venue).startsWith(String(p.year || '')) ? p.venue : [p.year, p.venue].filter(Boolean).join(' · ')) : (p.year || ''),
      badges,
    }));
    const cards = [
      { k: 'Motivation · 要解决什么', t: p.motivation || '' },
      { k: 'Method · 怎么做', t: p.method || '' },
      { k: 'Result · 效果如何', t: p.result || '' },
      { k: 'Conclusion · 结论', t: p.conclusion || '' },
    ].filter((c) => c.t);
    cards.forEach((c, i) => {
      if (i === cards.length - 1) return; // 最后一张放进「划重点」
      const sign = (k % 2 ? this.SIGN2 : this.SIGN)[i] || '';
      scenes.push(S('quad', sign + c.t, { cards, show: i + 1, label: '速览 · 来自 daily-paper-reader' }));
      if (i === 0 && figs.length) scenes.push(S('figure', '这是论文里的一张图，先混个眼熟。', { src: figs[0].url, caption: figs[0].caption || '论文配图 · daily-paper-reader 自动提取', origin: 'center' }));
    });
    const last = cards[cards.length - 1];
    scenes.push(S('takeaway', (cards.length > 1 ? '所以呢？' : '') + last.t, { label: '划重点', text: last.t, sub: p.tldr ? '速览内容自动生成，结论以论文为准' : '' }));
    scenes.push(S('outro', '想读全文，点左下角的标签。上滑，继续刷下一篇。', { teaser: null }));
    return { scenes };
  },

  /** 解析 daily-paper-reader 的 docs/_sidebar.md，得到带日期 / 分区 / 分组的论文条目 */
  parseSidebar(md) {
    const unesc = (s) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
    const items = [];
    let date = '', zone = '', section = 'daily';
    md.split('\n').forEach((line) => {
      // 缩进 2 格的顶层分组：日报日期 / 专题回溯 / 会议论文
      if (/^\s{2}\*\s/.test(line)) {
        if (/dpr-topic:/.test(line)) section = 'topic';
        else if (/dpr-conference/.test(line) || /conference/i.test(line)) section = 'conference';
        else section = 'daily';
      }
      const dm = line.match(/^\s{2}\*\s*(\d{4}-\d{2}-\d{2})/); if (dm) date = dm[1];
      const zm = line.match(/^\s{4}\*\s*(精读区|速读区)/); if (zm) zone = zm[1];
      const im = line.match(/href="#([^"]+)"[^>]*data-sidebar-item="([^"]+)"/);
      if (im) {
        try {
          const d = JSON.parse(unesc(im[2]));
          items.push({ href: im[1], date, zone, section, score: Number(d.score) || 0, d });
        } catch (e) { /* 跳过解析失败的条目 */ }
      }
    });
    return items;
  },

  /** 从论文页正文里抽出「精读长文」与中文摘要（精读区才有长文） */
  extractBody(body) {
    const clean = (s) => s.replace(/\*\*/g, '').replace(/^#{3,4}\s*/gm, '').replace(/\$([^$\n]*)\$/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
    const ls = body.match(/##\s*论文详细总结[^\n]*\n([\s\S]*?)(?=\n##\s|\s*$)/);
    const az = body.match(/##\s*摘要\s*\n([\s\S]*?)(?=\n##\s|\s*$)/);
    return { longSummary: ls ? clean(ls[1]) : '', abstractZh: az ? clean(az[1]) : '' };
  },

  async importDPR(siteUrl, { limit = 6, onProgress } = {}) {
    const base = String(siteUrl || '').trim().replace(/[#?].*$/, '').replace(/\/index\.html$/, '').replace(/\/+$/, '').replace(/\/docs$/, '');
    if (!/^https?:\/\//.test(base)) throw new Error('请输入完整的站点地址，例如 https://用户名.github.io/daily-paper-reader');
    const docsBase = base + '/docs';
    const host = new URL(base).host;
    onProgress && onProgress('读取侧边栏 …');
    const r = await fetch(docsBase + '/_sidebar.md', { cache: 'no-store' });
    if (!r.ok) throw new Error('读取 ' + docsBase + '/_sidebar.md 失败（' + r.status + '），请确认这是 daily-paper-reader 的站点地址');
    const items = this.parseSidebar(await r.text());
    if (!items.length) throw new Error('这个站点的侧边栏里还没有论文');
    // 只取「每日论文」分组（排除会议论文与专题回溯），最新日期优先，精读区优先，再看分数
    const pool = items.filter((x) => x.section === 'daily');
    const src = pool.length ? pool : items;
    const latest = src.map((x) => x.date).filter(Boolean).sort().pop();
    const dayItems = latest ? src.filter((x) => x.date === latest) : src;
    const picked = dayItems.sort((a, b) => (a.zone === '精读区' ? -1 : 1) - (b.zone === '精读区' ? -1 : 1) || b.score - a.score).slice(0, limit);

    if (!ALBUMS.mine) {
      ALBUMS.mine = { id: 'mine', title: '我的论文日报', sub: host, color: '#F2729B', color2: '#FFB86B', glow: 'rgba(242,114,155,.45)', emoji: '📮', glyph: '报', ink: '#2A0C15' };
    } else { ALBUMS.mine.sub = host; }
    const eps = [];
    for (let i = 0; i < picked.length; i++) {
      const it = picked[i];
      onProgress && onProgress(`导入 ${i + 1}/${picked.length}：${it.d.title}`);
      let meta = {}, extra = {};
      try {
        const mr = await fetch(docsBase + '/' + it.href + '.md', { cache: 'no-store' });
        if (mr.ok) { const parsed = parseFrontmatter(await mr.text()); meta = parsed.meta; extra = this.extractBody(parsed.body); }
      } catch (e) { /* 读不到论文页时退回侧边栏信息 */ }
      meta.title = meta.title || it.d.title; meta.score = meta.score || it.d.score; meta.evidence = meta.evidence || it.d.evidence; meta.link = meta.link || it.d.link;
      meta.tags = meta.tags || (it.d.tags || []).map((t) => (t && typeof t === 'object' ? (t.kind ? t.kind + ':' : '') + t.label : String(t)));
      eps.push(this.fromDPR(meta, Object.assign({ slug: 'dpr-' + it.href.replace(/^\/+|\//g, '-'), docsBase, host, album: 'mine', ep: i + 1, venue: it.date + (it.zone ? ' · ' + it.zone : ''), dprPage: base + '/#' + it.href, likes: 1200 + Math.round(Math.random() * 8000) }, extra)));
      await sleep(40);
    }
    return { eps, host, date: latest, total: items.length };
  },

  async fetchArxiv(id) {
    const q = String(id || '').trim().replace(/^.*arxiv\.org\/(abs|pdf)\//, '').trim();
    if (!q) throw new Error('请输入 arXiv 链接或编号');
    const r = await fetch('api/arxiv?id=' + encodeURIComponent(q), { cache: 'no-store' }); // 相对路径：仓库放在子目录（如 GitHub Pages 的 /<repo>/）下也能正确定位
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      if (e.error) throw new Error(e.error);
      // 404 多半是静态托管：页面在线但没有 serve.py 这个代理
      throw new Error(r.status === 404 ? '当前页面没有 arXiv 代理。请在本机运行 serve.py 后再试，或改用上方的「从 daily-paper-reader 导入」' : '请求失败 ' + r.status);
    }
    return r.json();
  },

  /** 把 DPR 论文页 frontmatter 变成一集 */
  fromDPR(meta, extra = {}) {
    const pdf = String(meta.pdf || meta.link || '');
    const m = pdf.match(/(\d{4}\.\d{4,5})(v\d+)?/);
    const arxiv = m ? m[1] : (extra.arxiv || '');
    const date = String(meta.date || '');
    const year = date ? date.slice(0, 4) : (extra.year || '');
    const figures = (() => { try { return JSON.parse(meta.figures_json || '[]'); } catch (e) { return []; } })();
    const p = {
      id: String(extra.slug || arxiv || 'p' + hash(meta.title || '')), album: extra.album || 'mine', ep: extra.ep || 1, source: 'dpr-' + (extra.host || 'site'),
      title_zh: meta.title_zh || meta.title, title_en: meta.title, arxiv, year, venue: extra.venue || '', org: meta.authors ? String(meta.authors).split(/[,，]/)[0].trim() + ' 等' : '',
      score: Number(meta.score) || 0, tags: (meta.tags || []).map((t) => String(t).replace(/^[\w-]+:/, '')), likes: extra.likes || 3200, comments: extra.comments || 87,
      evidence: meta.evidence || '', tldr: meta.tldr || '', motivation: meta.motivation || '', method: meta.method || '', result: meta.result || '', conclusion: meta.conclusion || '',
      abstract: extra.abstractZh || '', longSummary: extra.longSummary || '',
      dprPage: extra.dprPage || '', teaser: null, submitted: date,
    };
    if (figures.length) p.figures = figures.slice(0, 3).map((f) => ({ url: extra.docsBase + '/' + f.url, caption: f.caption || '' }));
    p.scenes = this.template(p, p.album).scenes;
    return p;
  },

  /** arXiv 元数据 -> 论文对象（没有 DPR 字段，需要 AI 补写速览） */
  fromArxiv(a) {
    return {
      id: 'arxiv-' + a.id, album: 'mine', ep: 1, source: 'arxiv',
      title_zh: a.title, title_en: a.title, arxiv: a.id.replace(/v\d+$/, ''), year: (a.published || '').slice(0, 4), venue: 'arXiv · ' + (a.published || '').slice(0, 10),
      org: a.authors && a.authors[0] ? a.authors[0] + (a.authors.length > 1 ? ' 等' : '') : '', score: 0, tags: (a.cats || []).slice(0, 3),
      likes: 800, comments: 23, abstract: a.summary, teaser: null,
    };
  },
};
