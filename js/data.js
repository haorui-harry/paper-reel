/* ============================================================
 * 宇宙狗 · 内容数据
 * ------------------------------------------------------------
 * 一个「星球」= 一个研究方向；每个「剧集」= 一篇论文的 60~100 秒口语化讲解。
 *   title_zh / evidence / tldr / motivation / method / result / conclusion
 *   scenes[].n = 解说词（给语音合成），scenes[].v = 画面参数（给分镜渲染器）
 *   lyrics = 歌曲版歌词（可选）
 * ============================================================ */

const ALBUMS = {}; // 星球注册表：js/episodes/*.js 里用 addAlbum 登记
const EPISODES = []; // 官方的集：js/episodes/*.js 里用 addEpisodes 登记，按文件加载顺序排列

// 场景构造器：type / narration / visual
const S = (t, n, v = {}) => ({ t, n, v });
const addAlbum = (a) => { ALBUMS[a.id] = a; return a; };
const addEpisodes = (list) => { list.forEach((ep) => EPISODES.push(ep)); return list; };

/* ---------- 小工具 ---------- */
const Data = {
  albums: ALBUMS,
  works: [], // 用户在创作舱里做的集，由 Works.sync() 维护
  /** 全部能播的集：官方的在前，自己做的排在后面 */
  get list() { return this.works.length ? EPISODES.concat(this.works) : EPISODES; },
  setWorks(list) { this.works = list || []; },
  byId(id) { return this.list.find(e => e.id === id); },
  album(id) { return ALBUMS[id]; },
  episodesOf(albumId) { // 「今日新鲜论文」新的在前，别的星球按集数
    const l = this.list.filter(e => e.album === albumId);
    return albumId === 'today' ? l.sort((a, b) => String(b.submitted || '').localeCompare(String(a.submitted || '')) || (a.ep || 0) - (b.ep || 0)) : l;
  },
  totalChars(ep) { return ep.scenes.reduce((s, x) => s + x.n.length, 0); },
  estSeconds(ep, cps = 4.4) { return Math.round(ep.scenes.reduce((s, x) => s + x.n.length / cps + 0.7, 0)); },
  songs() { return this.list.filter((e) => e.lyrics); },
  /** 歌曲时长：生成了真歌就用音频长度；否则 = 前奏 1.1s + 每句 lineSecs/2 + 尾奏 0.9s */
  songDuration(ep) {
    const L = ep.lyrics;
    if (!L) return 0;
    return Math.round(ep.audio && ep.audio.duration ? ep.audio.duration : 1.1 + L.lines.length * L.lineSecs + 0.9);
  },
  formatCount(n) {
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w';
    return String(n);
  },
};
