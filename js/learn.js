/* ============================================================
 * 宇宙狗 · 片尾考一题 + 今日复习
 * ------------------------------------------------------------
 * 题目从每一集已有的内容里自动出（一句话里的术语、效果里的数字、四格看懂的结论），
 * 不另写内容，所以每日更新包和创作者自己的作品也自动有题。
 * 复习队列只存在本机：固定阶梯（当天晚些时候、1 天、4 天、11 天、25 天），
 * 答错的退回起点、十分钟后再来；连续天数由补签卡保护（在 app.js 里）。
 * ============================================================ */
const hash32 = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
/** 固定种子的随机数：同一集每次出的题、选项的顺序都一样，复习时才谈得上「记住」 */
const seeded = (seed) => { let a = hash32(seed) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffled = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CLAUSE = /[，。；：！？、,.;:!?()（）]/; // 一句里的小停顿：题目只取空前面那一段，免得题目比答案还长
/** 数字和紧跟的单位：28.4%、3 倍、47B、10 万……（数字和单位之间可以有个空格） */
const NUM_RE = /(\d+(?:\.\d+)?) ?(%|％|倍|亿|万|[BMTK](?![A-Za-z])|[x×](?![A-Za-z])|ms|GB|MB|TB|秒|分钟|小时|天|周|年|元|美元)(?![A-Za-z])/g;

const Learn = {
  KEY: 'learn',
  data: { v: 1, cards: {}, days: {} },
  /* 固定阶梯：第 0 档是「当天晚些时候」，之后 1、4、11、25 天 */
  STEPS: [6 * 3600e3, 86400e3, 4 * 86400e3, 11 * 86400e3, 25 * 86400e3],
  AGAIN: 10 * 60e3,
  session: null,

  load() {
    const d = store.get(this.KEY, null);
    this.data = d && typeof d === 'object' ? { v: 1, cards: d.cards && typeof d.cards === 'object' ? d.cards : {}, days: d.days && typeof d.days === 'object' ? d.days : {} } : { v: 1, cards: {}, days: {} };
    for (const id of Object.keys(this.data.cards)) { const c = this.data.cards[id]; if (!c || typeof c !== 'object' || !isFinite(c.due) || !isFinite(c.b)) delete this.data.cards[id]; } // 坏掉的卡片直接丢，不让一道题拖垮整个队列
  },
  save() { return store.set(this.KEY, this.data); },
  reset() { this.data = { v: 1, cards: {}, days: {} }; this.session = null; return this.save(); },
  /** 设置里关掉「片尾考一题」就不出题（复习面板照常能用） */
  on() { return !(typeof Player !== 'undefined' && Player.settings && Player.settings.quiz === false); },

  /* ---------- 出题：全部是从这一集已有的内容里挑 ---------- */
  /** 一段话里出现过的数字：带单位、带前面的那半句 */
  numsIn(text) {
    const out = [];
    if (!text) return out;
    for (const m of text.matchAll(NUM_RE)) {
      const at = m.index, before = text.slice(0, at);
      if (/[A-Za-z0-9.\-/]$/.test(before)) continue; // 型号里的数字（GPT-4、Llama 2、v2、1/3）不是「成绩」
      let p = at;
      while (p > 0 && !CLAUSE.test(text[p - 1])) p--;
      const prefix = text.slice(p, at).trim().replace(/(大约|大概|约|近|达到|达|到|为|是|有)$/, '').trim(); // 「约」「达到」这些字跟着数字走，不算在名字里
      if (prefix.length < 2 || /[A-Za-z0-9]$/.test(prefix)) continue; // 前面得有句人话，才知道这个数字说的是什么
      out.push({ s: m[0].replace('％', '%'), v: Number(m[1]), dec: (m[1].split('.')[1] || '').length, unit: m[2] === '％' ? '%' : m[2], prefix, at });
    }
    return out;
  },
  qTerm(ep) {
    const text = (ep.evidence || '').trim(), hits = Glossary.scan(text);
    const SENT = /[。！？!?]/, cut = (s, keep, head) => (s.length > keep ? (head ? '…' + s.slice(-keep) : s.slice(0, keep) + '…') : s);
    let pick = null;
    for (const h of hits.slice().sort((x, y) => y.len - x.len || x.at - y.at)) { // 最长的那个术语最好认
      const t = h.term, word = text.slice(h.at, h.at + h.len); if (!t || !t.t) continue; // scan 给的 term 是词条本身，原文里的写法要自己切
      const span = (re) => { let a = h.at, b = h.at + h.len; while (a > 0 && !re.test(text[a - 1])) a--; while (b < text.length && !re.test(text[b])) b++; return [a, b]; };
      let [a, b] = span(CLAUSE); // 先只取空所在的那一小段；这一小段除了这个术语没别的字，就放大到整句
      if (text.slice(a, b).replace(word, '').trim().length < 4) [a, b] = span(SENT);
      if (text.slice(a, b).replace(word, '').trim().length < 4) continue;
      pick = { h, t, a, b, word }; break;
    }
    if (!pick) return null;
    const { h, t, word } = pick, clause = text.slice(pick.a, pick.b);
    const clear = (o) => !clause.includes(o.t) && !o.a.some((x) => clause.toLowerCase().includes(x.toLowerCase())); // 干扰项不能就在题目里
    const same = TERMS.filter((o) => o.g === t.g && o.id !== t.id && clear(o)), rest = TERMS.filter((o) => o.g !== t.g && o.id !== t.id && clear(o));
    const dis = shuffled(same, seeded(ep.id + ':term')).concat(shuffled(rest, seeded(ep.id + ':term2'))).slice(0, 3);
    if (dis.length < 3) return null;
    const same2 = word === t.t || word.toLowerCase() === t.t.toLowerCase();
    return { q: `补上这个词：「${cut(text.slice(pick.a, h.at), 14, true)}＿＿＿${cut(text.slice(h.at + h.len, pick.b), 16, false)}」`, right: word, dis: dis.map((o) => o.t), why: `「${t.t}」${same2 ? '' : `（原文说的「${word}」）`}：${t.s}`, find: word };
  },
  qNum(ep, rnd, all) {
    const nums = this.numsIn(ep.result).concat(this.numsIn(ep.conclusion));
    if (!nums.length) return null;
    const n = nums[0], same = (v) => v.unit === n.unit && v.s !== n.s;
    const near = nums.filter(same).map((v) => v.s); // 同一集里别的数字最好当干扰项：都是刚听过的
    const far = shuffled(all.filter((o) => o.id !== ep.id), rnd).flatMap((o) => this.numsIn(o.result)).filter(same).map((v) => v.s);
    const dis = [...new Set(near.concat(far))];
    const clampv = (v) => n.unit === '%' ? Math.min(100, Math.max(0, v)) : Math.max(0, v);
    const f = (v) => clampv(v).toFixed(n.dec) + n.unit;
    const made = n.unit === '%' ? [n.v + 9, n.v - 7, n.v + 15, n.v - 13] : [n.v * 2, n.v / 2, n.v + 7, n.v * 10];
    for (const m of made) { if (dis.length >= 3) break; const s = f(m); if (s !== n.s && Number(s) !== n.v) dis.push(s); } // 别的数字凑不够就造几个像样的
    if (dis.length < 3) return null;
    return { q: `这篇论文里，「${n.prefix}」是多少？`, right: n.s, dis: dis.slice(0, 3), why: `原文是这句：${(ep.result || '').trim()}`, find: n.s };
  },
  qTake(ep, rnd, all) {
    const short = (c) => { // 结论太长时只留开头一段：选项要比题目短才好读
      c = (c || '').trim();
      if (c.length <= 48) return c;
      let i = -1;
      for (let k = 16; k <= 46 && k < c.length; k++) if (CLAUSE.test(c[k])) i = k; // 在 16 到 46 字之间找最后一个停顿
      return (i > 0 ? c.slice(0, i) : c.slice(0, 46)) + '…';
    };
    const right = short(ep.conclusion || '');
    if (right.length < 8) return null;
    const pool = all.filter((o) => { const c = short(o.conclusion || ''); return o.id !== ep.id && c.length >= 8 && c !== right; });
    const dis = shuffled(pool.filter((o) => o.album === ep.album), rnd).concat(shuffled(pool.filter((o) => o.album !== ep.album), rnd)).slice(0, 3).map((o) => short(o.conclusion)); // 先拿同一颗星球里的别的论文：它们最像，最容易看混
    if (dis.length < 3) return null;
    return { q: '下面哪一句，是这篇论文最值得记住的结论？', right, dis, why: '这一集「意味着什么」那一格写的就是这句。', find: right.slice(0, 8) };
  },
  /** 这一集能出的题（最多三道，顺序固定）。哪一类出不了就不出，不许因为一道题把整集拖垮 */
  build(ep, all) {
    if (!ep || !Array.isArray(ep.scenes) || !ep.scenes.length) return [];
    const rnd = seeded(ep.id + ':quiz'), list = all || [];
    const mk = { term: () => this.qTerm(ep), num: () => this.qNum(ep, rnd, list), take: () => this.qTake(ep, rnd, list) };
    const sceneOf = (q) => { const i = ep.scenes.findIndex((s) => s && s.n && s.n.includes(q.find)); return i < 0 ? ep.scenes.findIndex((s) => s && s.t === 'takeaway') : i; };
    return shuffled(['term', 'num', 'take'], rnd).map((k) => {
      let q = null;
      try { q = mk[k](); } catch (e) { q = null; }
      if (!q || !q.right || !Array.isArray(q.dis) || q.dis.length < 3) return null;
      const opts = shuffled([q.right].concat(q.dis.slice(0, 3)), rnd);
      if (new Set(opts).size !== 4) return null;
      return { k, q: q.q, opts, a: opts.indexOf(q.right), why: q.why, scene: sceneOf(q) };
    }).filter(Boolean);
  },
  /** 第 n 次问这一集时用哪道题：轮着来，三次一轮 */
  pick(ep, all, n) { const qs = this.build(ep, all || []); return qs.length ? qs[Math.abs(n || 0) % qs.length] : null; },

  /* ---------- 复习队列：只存在本机 ---------- */
  card(id) { const c = this.data.cards[id]; return c && c.b >= 0 ? c : null; },
  /** 答一题：对了往上升一档；错了退回起点，十分钟后再来 */
  record(id, ok, now = Date.now()) {
    const c = this.data.cards[id] || (this.data.cards[id] = { b: -1, due: 0, n: 0, w: 0, at: 0 });
    c.n++; c.at = now; if (!ok) c.w++;
    if (ok) {
      c.b = Math.min(this.STEPS.length - 1, c.b + 1);
      const step = this.STEPS[c.b];
      c.due = c.b === 0 ? now + step : now + Math.round(step * (0.92 + (hash32(id + ':' + c.n) % 1000) / 1000 * 0.16)); // 加一点随机，免得同一天到期一堆
    } else { c.b = 0; c.due = now + this.AGAIN; }
    const k = todayKey(new Date(now)), d = this.data.days[k] || (this.data.days[k] = { n: 0, ok: 0 });
    d.n++; if (ok) d.ok++;
    const keys = Object.keys(this.data.days).sort();
    if (keys.length > 400) keys.slice(0, keys.length - 400).forEach((x) => delete this.data.days[x]); // 每天最多一条，只留最近一年多
    this.save();
    return c;
  },
  /** 到期该复习的集，最早的在前 */
  dueIds(now = Date.now()) { return Object.keys(this.data.cards).filter((id) => { const c = this.data.cards[id]; return c && c.b >= 0 && c.due <= now; }).sort((a, b) => this.data.cards[a].due - this.data.cards[b].due); },
  /** 某一天答了几题、对了几题 */
  day(k) { return this.data.days[k] || { n: 0, ok: 0 }; },

  /* ---------- 一轮复习：队列、当前第几题、对错 ---------- */
  start(ids) { this.session = { ids: ids.slice(), at: 0, ok: 0, no: 0, wrong: [], answered: false, last: null, again: false }; return this.session; },
  current() { const s = this.session; return s && s.at < s.ids.length ? s.ids[s.at] : null; },
  answer(ok, now = Date.now()) {
    const s = this.session; if (!s || s.answered || s.at >= s.ids.length) return null;
    s.answered = true; s.last = !!ok; ok ? s.ok++ : (s.no++, s.wrong.push(s.ids[s.at]));
    this.record(s.ids[s.at], !!ok, now);
    return s;
  },
  next() { const s = this.session; if (!s) return; s.answered = false; s.last = null; s.at++; },
  /** 这一轮答错的再来一遍 */
  again() { const s = this.session; if (!s || !s.wrong.length) return false; this.session = { ids: s.wrong.slice(), at: 0, ok: 0, no: 0, wrong: [], answered: false, last: null, again: true }; return true; },
};
