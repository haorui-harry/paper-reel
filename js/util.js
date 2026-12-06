/* ============================================================
 * 宇宙狗 · 通用工具 + 自绘图标集
 * 图标全部围绕「宇宙狗」主题手绘：点赞是爱心、稍后看是骨头、
 * 分享是火箭、星球是带环行星、「我的」是宇航头盔。
 * ============================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const VERSION = '1.0.0'; // 「关于」里显示的版本号
/** 「第几集」：每日更新的集写日期（12·04），别的星球写集数 */
const epNo = (ep, j = 0, prefix = true) => (ep && ep.submitted ? ep.submitted.slice(5).replace('-', '·') : (prefix ? 'EP ' : '') + String((ep && ep.ep) || j + 1).padStart(2, '0'));

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v);
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

/** **强调** -> <em>，换行 -> <br> */
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<em class="hl">$1</em>').replace(/\n/g, '<br>');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;

function hash(str) {
  let x = 2166136261;
  for (let i = 0; i < String(str).length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

/** 把解说词切成字幕短句，返回 {t, s, e}（s/e 为在原文中的字符区间，左闭右开） */
function splitPhrases(text) {
  const parts = [];
  let start = 0;
  const isDig = (i) => i >= 0 && i < text.length && /\d/.test(text[i]);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!'，。！？；：,.!?;:、'.includes(ch)) continue;
    // 数字里的小数点 / 千分位不切（0.6B、1,000）
    if ((ch === '.' || ch === ',') && isDig(i - 1) && isDig(i + 1)) continue;
    parts.push([start, i + 1]);
    start = i + 1;
  }
  if (start < text.length) parts.push([start, text.length]);
  // 合并过短的片段
  const merged = [];
  for (const p of parts) {
    const last = merged[merged.length - 1];
    if (last && (last[1] - last[0]) + (p[1] - p[0]) <= 14 && p[1] - p[0] < 4) last[1] = p[1];
    else merged.push([...p]);
  }
  // 拆分过长的片段
  const out = [];
  for (const [s, e] of merged) {
    let seg = text.slice(s, e);
    if (seg.length <= 22) { out.push({ t: seg.trim(), s, e }); continue; }
    let off = s;
    while (seg.length > 22) {
      let cut = -1;
      for (let i = 10; i < 20; i++) if ('，、；：'.includes(seg[i])) { cut = i + 1; break; }
      if (cut < 0) cut = 16;
      out.push({ t: seg.slice(0, cut).trim(), s: off, e: off + cut });
      off += cut; seg = seg.slice(cut);
    }
    if (seg.trim()) out.push({ t: seg.trim(), s: off, e: off + seg.length });
  }
  return out.filter((p) => p.t);
}

/** 本地存储（带前缀） */
const store = {
  get(k, d) { try { const v = localStorage.getItem('cosmodog:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  /** 返回有没有存上：浏览器的地方满了会存不上，调用的人要知道 */
  set(k, v) { try { localStorage.setItem('cosmodog:' + k, JSON.stringify(v)); return true; } catch (e) { this.full = true; return false; } },
};

function toast(msg, ms = 2200) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

/** 秒数 -> m:ss；大数 -> 1.2w */
function fmtDur(sec) { return Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0'); }
function fmtCount(n) { return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w' : String(n); }

function todayKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayDiff(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

function arxivAbsUrl(id) { return 'https://arxiv.org/abs/' + encodeURIComponent(String(id || '').replace(/v\d+$/, '')); }
function arxivPdfUrl(id) { return 'https://arxiv.org/pdf/' + encodeURIComponent(String(id || '')); }

/* ---------- 图标集 ---------- */
const CUT = '#0B0D1C'; // 实心图标上的「镂空」色，与舞台底色一致
const L = (inner) => `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
const F = (inner) => `<g fill="currentColor">${inner}</g>`;
const ICONS = {
  // 线性（界面控件）
  search: L('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  copy: L('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M5.5 14.5A1.5 1.5 0 0 1 4 13V6a2 2 0 0 1 2-2h7a1.5 1.5 0 0 1 1.5 1.5"/>'),
  link: L('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.4-1.4"/>'),
  sound: L('<path d="M4.5 9.5v5h3l3.7 3.4a.7.7 0 0 0 1.2-.5v-10.8a.7.7 0 0 0-1.2-.5L7.5 9.5z" fill="currentColor" stroke="none"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8"/>'),
  mute: L('<path d="M4.5 9.5v5h3l3.7 3.4a.7.7 0 0 0 1.2-.5v-10.8a.7.7 0 0 0-1.2-.5L7.5 9.5z" fill="currentColor" stroke="none"/><path d="M15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8"/>'),
  loop: L('<path d="M4.5 11.5a5 5 0 0 1 5-5h8.5"/><path d="M15.5 3.8l2.7 2.7-2.7 2.7"/><path d="M19.5 12.5a5 5 0 0 1-5 5H6"/><path d="M8.5 20.2l-2.7-2.7 2.7-2.7"/>'),
  skipBack: `${L('<path d="M6 5v14"/>')}<path d="M18 6.2v11.6a.8.8 0 0 1-1.24.67l-8.4-5.8a.8.8 0 0 1 0-1.34l8.4-5.8A.8.8 0 0 1 18 6.2z" fill="currentColor"/>`,
  skipFwd: `${L('<path d="M18 5v14"/>')}<path d="M6 6.2v11.6a.8.8 0 0 0 1.24.67l8.4-5.8a.8.8 0 0 0 0-1.34l-8.4-5.8A.8.8 0 0 0 6 6.2z" fill="currentColor"/>`,
  full: L('<path d="M4.5 9V6a1.5 1.5 0 0 1 1.5-1.5h3M15 4.5h3A1.5 1.5 0 0 1 19.5 6v3M19.5 15v3a1.5 1.5 0 0 1-1.5 1.5h-3M9 19.5H6A1.5 1.5 0 0 1 4.5 18v-3"/>'),
  close: L('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  up: L('<path d="M6 14.5l6-6 6 6"/>'),
  down: L('<path d="M6 9.5l6 6 6-6"/>'),
  left: L('<path d="M14.5 6l-6 6 6 6"/>'),
  right: L('<path d="M9.5 6l6 6-6 6"/>'),
  pause: L('<path d="M8.5 5.5v13M15.5 5.5v13"/>'),
  plus: L('<path d="M12 5.5v13M5.5 12h13"/>'),
  check: L('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  helmet: L('<circle cx="12" cy="12.6" r="8.2"/><path d="M12 4.4V2.6"/><circle cx="12" cy="2.4" r=".6" fill="currentColor"/><path d="M8.2 10.6a1.6 1.6 0 0 1 1.6-1.6h4.4a1.6 1.6 0 0 1 1.6 1.6v2.2a1.6 1.6 0 0 1-1.6 1.6H9.8a1.6 1.6 0 0 1-1.6-1.6z" fill="currentColor" stroke="none"/>'),
  swipe: L('<rect x="6.5" y="3.5" width="11" height="17" rx="3"/><path d="M12 15v-5.6M9.7 11.5l2.3-2.3 2.3 2.3"/>'),
  clock: L('<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 2"/>'),
  external: L('<path d="M14 5h5v5M19 5l-8 8M10 6H8a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h7a3 3 0 0 0 3-3v-2"/>'),
  film: L('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9h17M3.5 15h17M8 4.5V9M16 4.5V9M8 19.5V15M16 19.5V15"/>'),
  download: L('<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 19.5h14"/>'),
  // 实心（操作栏、标签栏）
  play: F('<path d="M8 5.3v13.4a1 1 0 0 0 1.52.86l11-6.7a1 1 0 0 0 0-1.72l-11-6.7A1 1 0 0 0 8 5.3z"/>'),
  heart: F('<path d="M12 20.7c-.3 0-.6-.1-.8-.3C7.6 17.5 2.9 13.7 2.4 9.6 2 6.3 4.4 3.6 7.4 3.6c1.9 0 3.6 1 4.6 2.6 1-1.6 2.7-2.6 4.6-2.6 3 0 5.4 2.7 5 6-.5 4.1-5.2 7.9-8.8 10.8-.2.2-.5.3-.8.3z"/>'),
  bone: `${F('<circle cx="6.3" cy="9.1" r="2.9"/><circle cx="9.1" cy="6.3" r="2.9"/><circle cx="14.9" cy="17.7" r="2.9"/><circle cx="17.7" cy="14.9" r="2.9"/>')}<path d="M7.7 7.7l8.6 8.6" fill="none" stroke="currentColor" stroke-width="5.4" stroke-linecap="round"/>`,
  doc: `${F('<path d="M6 5.6A2.6 2.6 0 0 1 8.6 3h4.7l4.7 4.9v10.5a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 18.4z"/>')}<g fill="none" stroke="${CUT}" stroke-width="1.8" stroke-linecap="round"><path d="M9.2 12.4h5.6M9.2 15.8h3.8"/></g>`,
  rocket: `${F('<path d="M12 1.8c3 2.1 4.7 5.4 4.7 9 0 1.9-.5 3.7-1.4 5.2l-.5.9H9.2l-.5-.9a10.3 10.3 0 0 1-1.4-5.2c0-3.6 1.7-6.9 4.7-9z"/><path d="M7.3 11.8l-3.1 4.6 3.9-.5zM16.7 11.8l3.1 4.6-3.9-.5z"/><path d="M9.4 18.2h5.2l-.5 1.4h-4.2z"/><path d="M10.4 20.2h3.2L12 23.2z"/>')}<circle cx="12" cy="9.3" r="1.9" fill="${CUT}"/>`,
  planet: `${F('<circle cx="12" cy="12" r="5.1"/>')}<ellipse cx="12" cy="12" rx="10.2" ry="3.7" fill="none" stroke="currentColor" stroke-width="1.9" transform="rotate(-24 12 12)"/>`,
  paw: F('<ellipse cx="6.9" cy="10" rx="1.95" ry="2.5"/><ellipse cx="17.1" cy="10" rx="1.95" ry="2.5"/><ellipse cx="9.8" cy="6.2" rx="1.95" ry="2.6"/><ellipse cx="14.2" cy="6.2" rx="1.95" ry="2.6"/><path d="M12 10.8c3 0 5.7 2.5 5.7 5.1 0 2-1.5 3.2-3.3 3.2-1 0-1.7-.5-2.4-.5s-1.4.5-2.4.5c-1.8 0-3.3-1.2-3.3-3.2 0-2.6 2.7-5.1 5.7-5.1z"/>'),
  spark: F('<path d="M12 2.2l2.2 7.6 7.6 2.2-7.6 2.2-2.2 7.6-2.2-7.6L2.2 12l7.6-2.2z"/>'),
  song: `${F('<circle cx="6.9" cy="17.6" r="2.7"/><circle cx="16.1" cy="15.4" r="2.7"/>')}<path d="M9.6 17.6V6.6l9.2-2v10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
};

/** 生成一个图标。fill 图标自带实心；剪影镂空处用 CUT 色 */
const icon = (name, size = 20) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/** 给静态标记里的 [data-icon] 填上图标 */
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((el) => { el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 20); });
}

/** 从模型的回复里把 JSON 抠出来：容忍 ``` 代码块、前后废话、多余的逗号 */
function extractJSON(text) {
  if (!text) return null;
  let s = String(text).trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  try { return JSON.parse(s); } catch (e) { /* 继续试 */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) {
    const cand = s.slice(a, b + 1);
    try { return JSON.parse(cand); } catch (e) { /* 继续试 */ }
    try { return JSON.parse(cand.replace(/,\s*([}\]])/g, '$1')); } catch (e) { /* 放弃 */ }
  }
  return null;
}

/** 行星球体（CSS 画的），style 里带星球三色 */
function orb(album, cls = '') {
  const p = (album && album.planet) || ['#fff', '#7C8CFF', '#141542'];
  return `<span class="orb ${cls}" style="--p1:${p[0]};--p2:${p[1]};--p3:${p[2]}"></span>`;
}

const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#logo"/></svg>';
