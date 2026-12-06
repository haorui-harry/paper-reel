/* ============================================================
 * 宇宙狗 · 每日更新
 * ------------------------------------------------------------
 * 「今日新鲜论文」星球每天加一包新的。更新包是 data/packs/<日期>.json，
 * 由 tools/daily_pack.py 离线生成；这里只负责打开页面时取回最近几天的，
 * 合进星球里。取不到（离线第一次打开、或者还没发包）就当没有这回事。
 * ============================================================ */
const Packs = {
  KEEP: 7, // 最多带最近几天的包
  /** 一集至少得能播：标题、分镜齐，开头是 hook、结尾是 outro */
  ok(e) {
    return !!(e && typeof e.id === 'string' && typeof e.title_zh === 'string' && Array.isArray(e.scenes) && e.scenes.length >= 3
      && e.scenes[0].t === 'hook' && e.scenes[e.scenes.length - 1].t === 'outro' && e.scenes.every((s) => s && typeof s.t === 'string' && typeof s.n === 'string'));
  },
  async load() {
    try {
      const at = (p) => new URL(p, document.baseURI).href;
      const r = await fetch(at('data/packs/index.json'), { cache: 'no-cache' });
      if (!r.ok) return [];
      const dates = ((await r.json()).packs || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, this.KEEP);
      const list = await Promise.all(dates.map(async (d) => {
        try {
          const r2 = await fetch(at('data/packs/' + d + '.json'));
          if (!r2.ok) return null;
          const p = await r2.json();
          if (p.format !== 'cosmodog-pack' || !Array.isArray(p.episodes)) return null;
          return { date: /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? p.date : d, episodes: p.episodes.filter(Packs.ok) };
        } catch (e) { return null; }
      }));
      return list.filter(Boolean).filter((p) => p.episodes.length);
    } catch (e) { return []; }
  },
  /** 合进「今日新鲜论文」；返回新加进来几集 */
  apply(list) {
    const fresh = [];
    list.forEach((p) => p.episodes.forEach((e) => {
      if (EPISODES.some((x) => x.id === e.id)) return; // 同名 id 只认先来的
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
