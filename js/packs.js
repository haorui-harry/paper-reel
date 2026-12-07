/* ============================================================
 * 宇宙狗 · 每日更新
 * ------------------------------------------------------------
 * 「今日新鲜论文」星球每天加一包新的。更新包是 data/packs/<日期>.json，
 * 由 tools/daily_pack.py 离线生成；这里只负责打开页面时取回最近几天的，
 * 合进星球里。取不到（离线第一次打开、或者还没发包）就当没有这回事。
 *
 * 取回来的每一集都要过一遍 ok()：数据不完整的先不放出来（一集坏了不拖累别的），
 * 整包打不开的那天也跳过。跳过了几集、几天记在 skipped / broken 里，页面打开完说一声。
 * ============================================================ */
const Packs = {
  KEEP: 7, // 最多带最近几天的包
  skipped: 0, // 最近一次打开页面时，因为数据不完整先不放出来的集数
  broken: 0, // 最近一次打开页面时，整包打不开的天数
  /** 一集至少得能播：标题、分镜齐，开头是 hook、结尾是 outro，每一镜都有类型和解说词；带歌的，歌词也得是齐的（不然歌曲版打不开）；标签得是一列文字 */
  ok(e) {
    if (!(e && typeof e === 'object' && typeof e.id === 'string' && e.id && typeof e.title_zh === 'string' && e.title_zh && Array.isArray(e.scenes) && e.scenes.length >= 3
      && e.scenes[0].t === 'hook' && e.scenes[e.scenes.length - 1].t === 'outro' && e.scenes.every((s) => s && typeof s === 'object' && typeof s.t === 'string' && typeof s.n === 'string'))) return false;
    const L = e.lyrics;
    if (L != null && !(typeof L === 'object' && Array.isArray(L.lines) && L.lines.length > 0 && isFinite(L.lineSecs) && L.lineSecs > 0
      && L.lines.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((x) => typeof x === 'string')))) return false;
    return e.tags == null || (Array.isArray(e.tags) && e.tags.every((t) => typeof t === 'string'));
  },
  async load() {
    this.skipped = 0; this.broken = 0;
    try {
      const at = (p) => new URL(p, document.baseURI).href;
      const r = await fetch(at('data/packs/index.json'), { cache: 'no-cache' });
      if (!r.ok) return [];
      const dates = ((await r.json()).packs || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, this.KEEP);
      const list = await Promise.all(dates.map(async (d) => {
        try {
          const r2 = await fetch(at('data/packs/' + d + '.json'));
          if (!r2.ok) return null;
          let p;
          try { p = await r2.json(); } catch (e) { Packs.broken++; return null; } // 取回来了、可是不是一份能读的包
          if (p.format !== 'cosmodog-pack' || !Array.isArray(p.episodes)) { Packs.broken++; return null; }
          const good = p.episodes.filter(Packs.ok);
          Packs.skipped += p.episodes.length - good.length;
          return { date: /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? p.date : d, episodes: good };
        } catch (e) { return null; } // 没取到（多半是没网）：不算坏包，也不吵人
      }));
      return list.filter(Boolean).filter((p) => p.episodes.length);
    } catch (e) { return []; }
  },
  /** 合进「今日新鲜论文」；返回新加进来几集 */
  apply(list) {
    const fresh = [];
    list.forEach((p) => p.episodes.forEach((e) => {
      if (EPISODES.some((x) => x.id === e.id) || fresh.some((x) => x.id === e.id)) return; // 同名 id 只认先来的（已有的集、这一批里先出现的）
      fresh.push(Object.assign({}, e, { album: 'today', source: 'pack', submitted: e.submitted || p.date }));
    }));
    if (!fresh.length) return 0;
    addEpisodes(fresh);
    const latest = list.map((p) => p.date).sort().pop();
    ALBUMS.today.updated = latest;
    ALBUMS.today.sub = 'arXiv 新论文 · ' + Number(latest.slice(5, 7)) + ' 月 ' + Number(latest.slice(8, 10)) + ' 日更新';
    return fresh.length;
  },
};
