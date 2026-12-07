/* ============================================================
 * 宇宙狗 · 为你推荐
 * ------------------------------------------------------------
 * 连刷的顺序不是写死的。根据你在本机留下的记录——看到哪儿、点赞、
 * 稍后看、追更、不感兴趣——给每一集打分，再带一点随机，排成一条
 * 时间线：没看过的优先，喜欢的话题多来点，没去过的星球也带着逛逛。
 * 所有计算都在这台设备上完成，记录只存在浏览器里。
 * ============================================================ */
const gumbel = () => -Math.log(-Math.log(Math.random() + 1e-12) + 1e-12);
const OPENERS = ['transformer', 'alphago', 'gan']; // 第一次来的开场：从最有名的三篇讲起，之后才轮到推荐
const daysSince = (ymd) => { const t = new Date(ymd + 'T00:00:00Z').getTime(); return isFinite(t) ? (Date.now() - t) / 864e5 : 999; };

const Reco = {
  focus: null, // 连刷时停留的星球；null = 为你推荐
  data: { stats: {}, nope: {}, why: {}, album: {} },
  opened: false, // 点过「开始刷」之后，换一批就不再插开场三集
  openers: [], // 当前这条时间线里的开场集（给推荐理由用）

  load() {
    const d = store.get('reco', { stats: {}, nope: {}, why: {}, album: {} }) || {}, o = (x) => (x && typeof x === 'object' && !Array.isArray(x)) ? x : {}, t = o(d.stats), drop = [];
    for (const k of Object.keys(t)) { const s = t[k]; if (!s || typeof s !== 'object' || !isFinite(s.max)) { drop.push(k); continue; } s.max = Math.min(1, Math.max(0, s.max)); s.done = s.done ? 1 : 0; s.skip = s.skip ? 1 : 0; s.at = isFinite(s.at) ? s.at : 0; } // 每一条观看记录：看到哪里得是个 0~1 的数
    for (const k of drop) delete t[k];
    const num = (m) => { const out = {}; for (const k of Object.keys(m)) if (isFinite(m[k]) && m[k] > 0) out[k] = m[k]; return out; }, str = (m) => { const out = {}; for (const k of Object.keys(m)) if (typeof m[k] === 'string' && m[k]) out[k] = m[k]; return out; };
    this.data = { stats: t, nope: num(o(d.nope)), why: str(o(d.why)), album: num(o(d.album)) };
  }, // 读的时候对着默认值核对：哪一块坏了就换回空的，每一条不对的丢掉（整份读不出来的，页面打开完会说一声）
  save() { store.set('reco', this.data); },
  stat(id) { return this.data.stats[id] || (this.data.stats[id] = { max: 0, done: 0, skip: 0, at: 0 }); },
  reset() { this.data = { stats: {}, nope: {}, why: {}, album: {} }; this.save(); },
  /** 第一次来：没看过、没点赞、没稍后看、没追更 */
  isNew() { return !Object.keys(this.data.stats).length && !Object.keys(App.likes || {}).length && !(App.saved || []).length && !Object.keys(App.follows || {}).length; },

  /** 离开某一集时记下看到了哪里（0~1） */
  note(ep, f) {
    if (!ep || !Number.isFinite(f)) return;
    const s = this.stat(ep.id);
    s.max = Math.max(s.max || 0, Math.min(1, f)); s.at = Date.now();
    if (f > 0 && f < 0.22) s.skip = (s.skip || 0) + 1; // 刚开头就划走
    this.save();
  },
  done(ep) { if (!ep) return; const s = this.stat(ep.id); s.done = (s.done || 0) + 1; s.max = 1; s.at = Date.now(); this.save(); },
  /** 不感兴趣，并记下原因：one 这一篇 / album 这个方向先不追 / hard 太难 / easy 太浅 */
  nopeWhy(ep, why) {
    const id = typeof ep === 'string' ? ep : ep.id;
    this.data.why[id] = why; this.data.nope[id] = Date.now();
    ep = Data.byId(id);
    if (why === 'album' && ep) this.data.album[ep.album] = Date.now();
    this.save();
  },
  nope(id) { this.data.nope[id] = Date.now(); delete this.data.why[id]; this.save(); },
  undo(id) {
    const ep = Data.byId(id), was = (this.data.why || {})[id];
    delete this.data.nope[id]; delete this.data.why[id];
    if (was === 'album' && ep && !Object.keys(this.data.nope).some((x) => x !== id && this.data.why[x] === 'album' && (Data.byId(x) || {}).album === ep.album)) delete this.data.album[ep.album]; // 这颗星球没有别的集被说过「不追」了，才把它放出来
    this.save();
  },
  WHY: { one: ['这一篇不想看', '以后不再推这一篇'], album: ['这个方向先不追', '这颗星球其它的集也先不推'], hard: ['太难了', '和它同一个话题的集先往后放'], easy: ['太浅了', '和它同一个话题的入门内容先往后放'] },

  /** 从记录里读出喜好：每颗星球、每个标签的权重 */
  profile() {
    const w = {}, tag = {}, seen = {};
    const add = (ep, v) => { if (!ep) return; w[ep.album] = (w[ep.album] || 0) + v; (ep.tags || []).forEach((t) => { tag[t] = (tag[t] || 0) + v * 0.35; }); };
    Object.keys(App.likes).forEach((id) => add(Data.byId(id), 3));
    App.saved.forEach((id) => add(Data.byId(id), 2));
    Object.keys(App.follows).forEach((a) => { w[a] = (w[a] || 0) + 4; });
    Object.keys(this.data.stats).forEach((id) => {
      const s = this.data.stats[id], ep = Data.byId(id);
      if (!ep) return;
      seen[ep.album] = (seen[ep.album] || 0) + 1;
      add(ep, (s.done ? 0.7 : 0) - (s.skip || 0) * 0.5 + (s.max >= 0.22 && !s.done ? 0.3 : 0));
    });
    const nopeAlbum = {}, hard = {}, easy = {};
    Object.keys(this.data.nope).forEach((id) => {
      const ep = Data.byId(id); if (!ep) return;
      nopeAlbum[ep.album] = (nopeAlbum[ep.album] || 0) + 1;
      const why = (this.data.why || {})[id]; // 说过「太难」「太浅」的：和它同一个话题的集往后放
      if (why === 'hard') (ep.tags || []).forEach((t) => { hard[t] = (hard[t] || 0) + 1; });
      if (why === 'easy') (ep.tags || []).forEach((t) => { easy[t] = (easy[t] || 0) + 1; });
    });
    Object.keys(this.data.album || {}).forEach((a) => { nopeAlbum[a] = Math.max(nopeAlbum[a] || 0, 2); }); // 整颗星球说过「先不追」的，按连着两次不感兴趣算
    Object.keys(this.data.nope).forEach((id) => { if (((this.data.why || {})[id] || 'one') === 'one') add(Data.byId(id), -4); }); // 说了「这一篇」的，连它所在的星球也降一点；说「太难」「太浅」的只管话题，不管星球
    Object.keys(nopeAlbum).forEach((a) => { if (nopeAlbum[a] >= 2) w[a] = (w[a] || 0) - 3; }); // 同一颗星球连着两次不感兴趣
    return { w, tag, seen, hard, easy };
  },

  score(ep, p) {
    if (this.data.nope[ep.id] || (this.data.album || {})[ep.album]) return -Infinity;
    const s = this.data.stats[ep.id] || {};
    let v = (Number(ep.score) || 8) - 8; // 编辑推荐指数
    v += Math.log10((ep.likes || 0) + 10) * 0.5; // 热度
    v += (p.w[ep.album] || 0) * 0.6 + (ep.tags || []).reduce((n, t) => n + (p.tag[t] || 0), 0);
    v -= (ep.tags || []).reduce((n, t) => n + (p.hard[t] || 0), 0) * 1.6 + (ep.tags || []).reduce((n, t) => n + (p.easy[t] || 0), 0) * 0.7; // 同一个话题，说太难的后退得多，说太浅的后退得少
    if (s.done) { v -= 5; if (Date.now() - (s.at || 0) > 30 * 864e5) v += 3; } // 看过的先靠后；隔了一个月可以回来复习
    else if (!s.at) v += 1.2; else v += 0.4; // 没看过的优先；看了一半的拉回来接着看
    if (ep.album === 'mine') v -= 4; // 自己做的集从「我的星球」进
    if (ep.album === 'today' && ep.submitted) v += daysSince(ep.submitted) <= 5 ? 2.2 : 0.4; // 越新越靠前
    else if ((ep.year || 0) >= 2024) v += 0.5;
    if (!p.seen[ep.album]) v += 0.9; // 没去过的星球，带着逛逛
    return v;
  },

  /** 打分 + 抽样：同样的记录，每次排出来的顺序略有不同 */
  rank(list, p) {
    return list.map((ep) => ({ ep, k: this.score(ep, p) / 1.1 + gumbel() }))
      .filter((x) => Number.isFinite(x.k)).sort((a, b) => b.k - a.k).map((x) => x.ep);
  },
  /** 同一颗星球不要连着出现 */
  spread(list) {
    for (let i = 1; i < list.length; i++) {
      if (list[i].album !== list[i - 1].album) continue;
      const j = list.findIndex((e, k) => k > i && k <= i + 8 && e.album !== list[i - 1].album);
      if (j > 0) [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  },
  /** 开头 n 集里，同一颗星球最多出现 max 集：新用户的第一屏不至于被一个方向占满 */
  quota(list, n = 12, max = 3) {
    const out = [], cnt = {}, rest = list.slice();
    while (rest.length) {
      const i = out.length < n ? rest.findIndex((e) => (cnt[e.album] || 0) < max) : 0;
      const ep = rest.splice(i < 0 ? 0 : i, 1)[0];
      cnt[ep.album] = (cnt[ep.album] || 0) + 1;
      out.push(ep);
    }
    return out;
  },

  /**
   * 排出一条时间线。
   * focus：一颗星球 —— 先把这颗星球从 seed 那一集起按集数连着刷完，再接为你推荐；
   * 不给 focus —— 纯为你推荐，seed（如果有）放在第一条。
   */
  build({ focus = null, seed = null } = {}) {
    this.focus = focus && ALBUMS[focus] ? focus : null;
    const p = this.profile(), all = Data.list;
    if (typeof Player !== 'undefined' && Player.started) this.opened = true; // 点过「开始刷」，之后再换的时间线不插开场集
    const first = !this.focus && !this.opened && this.isNew();
    const open = first ? OPENERS.map((id) => Data.byId(id)).filter((e) => e && !(seed && e.id === seed.id)) : [];
    this.openers = [...(first && seed && OPENERS.includes(seed.id) ? [seed.id] : []), ...open.map((e) => e.id)];
    let out;
    if (this.focus) {
      const eps = Data.episodesOf(this.focus);
      const at = Math.max(0, eps.findIndex((e) => seed && e.id === seed.id));
      const rest = this.quota(this.spread(this.rank(all.filter((e) => e.album !== this.focus), p)));
      out = [...eps.slice(at), ...rest, ...eps.slice(0, at)];
    } else {
      const ranked = this.quota(this.spread(this.rank(all.filter((e) => !(seed && e.id === seed.id) && !open.includes(e)), p)));
      out = [...(seed ? [seed] : []), ...open, ...ranked];
    }
    return out;
  },

  /** 为什么推这一集：给「接下来」和详情面板用 */
  why(ep) {
    const p = this.profile(), s = this.data.stats[ep.id] || {};
    if (ep.id === this.seedId) return '你自己点开的';
    if (this.openers.includes(ep.id)) return '第一次来，先看这个';
    if (this.focus === ep.album) return '正在连刷这颗星球';
    if (ep.album === 'today') return ep.submitted && daysSince(ep.submitted) > 7 ? '上周的新论文' : '最新的论文';
    if (s.max >= 0.22 && !s.done) return '上次看了一半';
    if (App.isFollowed(ep.album)) return '你追更的星球';
    if ((p.w[ep.album] || 0) >= 3) return '和你点赞、收藏的内容相关';
    if (!p.seen[ep.album]) return '还没来过的星球';
    if ((ep.tags || []).some((t) => (p.tag[t] || 0) >= 1)) return '和你感兴趣的话题相关';
    return Number(ep.score) >= 9.5 ? '编辑力荐' : '猜你喜欢';
  },
};
