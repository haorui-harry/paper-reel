/* ============================================================
 * PaperReel · 通用工具
 * ============================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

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
  for (const c of children.flat()) {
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

function hash(str) {
  let x = 2166136261;
  for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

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
  get(k, d) { try { const v = localStorage.getItem('paperreel:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('paperreel:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

function toast(msg, ms = 2400) {
  let el = $('#toast');
  if (!el) { el = h('div', { id: 'toast', class: 'toast' }); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

/** 从模型输出里稳健地抠出 JSON */
function extractJSON(text) {
  if (!text) return null;
  let s = String(text).trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  try { return JSON.parse(s); } catch (e) { /* continue */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) {
    const cand = s.slice(a, b + 1);
    try { return JSON.parse(cand); } catch (e) { /* continue */ }
    try { return JSON.parse(cand.replace(/,\s*([}\]])/g, '$1')); } catch (e) { /* continue */ }
  }
  return null;
}

/** 极简 frontmatter 解析器：兼容 daily-paper-reader 生成的论文 md */
function parseFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: md };
  const meta = {};
  const lines = m[1].split('\n');
  for (let i = 0; i < lines.length; i++) {
    const mm = lines[i].match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!mm) continue;
    const key = mm[1];
    let val = mm[2];
    if (val === '|' || val === '>') {
      const buf = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) buf.push(lines[++i].trim());
      val = buf.join(' ');
    } else if (/^".*"$/.test(val)) {
      try { val = JSON.parse(val); } catch (e) { val = val.slice(1, -1); }
    } else if (/^\[.*\]$/.test(val)) {
      try { val = JSON.parse(val.replace(/'/g, '"')); } catch (e) { /* keep raw */ }
    }
    meta[key] = val;
  }
  return { meta, body: m[2] };
}

function arxivAbsUrl(id) { return 'https://arxiv.org/abs/' + String(id || '').replace(/v\d+$/, ''); }
function arxivPdfUrl(id) { return 'https://arxiv.org/pdf/' + id; }

/* ---------- 线性图标：界面一律用 SVG，不用 emoji ---------- */
const ICON_PATHS = {
  heart: 'M20.4 4.9a5.3 5.3 0 0 0-7.5 0l-.9.9-.9-.9a5.3 5.3 0 1 0-7.5 7.5l.9.9 7.5 7.5 7.5-7.5.9-.9a5.3 5.3 0 0 0 0-7.5z',
  comment: 'M21 11.6a8.3 8.3 0 0 1-8.5 8.2 8.7 8.7 0 0 1-3.7-.8L3 21l2-5.6A8.2 8.2 0 1 1 21 11.6z',
  bookmark: 'M19 21l-7-5.2L5 21V5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5z',
  share: 'M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12',
  play: 'M7.5 4.8v14.4L19.5 12z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  chevronUp: 'M6 15l6-6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  check: 'M20 6.5L9.5 17 4 11.5',
  music: 'M9.5 17.5V5.5l10-2v12M9.5 17.5a2.8 2.8 0 1 1-2.8-2.8h2.8M19.5 15.5a2.8 2.8 0 1 1-2.8-2.8h2.8',
  spark: 'M12 2.5l2 5.7 5.7 2-5.7 2-2 5.7-2-5.7-5.7-2 5.7-2z',
  arrowRight: 'M5 12h13M13 6.5l5.5 5.5L13 17.5',
  arrowLeft: 'M19 12H6M11.5 6.5L6 12l5.5 5.5',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4.5 7h15M9.5 7V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3V7M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v5.5M14 11v5.5',
  sliders: 'M3 7h18M3 12h18M3 17h18M15 7m-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0M8 12m-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0M17 17m-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0',
  image: 'M4.5 5.5h15v13h-15zM4.5 14.5l4.3-4.3 3.7 3.7 2.8-2.8 4.2 4.2M9 9.4h.01',
};

/** 生成一个线性图标；fill=true 时为实心 */
const icon = (name, size = 20, fill = false) => `<svg class="ic-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${fill ? 0 : 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON_PATHS[name] || ''}"/></svg>`;

/** 给静态标记里的 [data-icon] 填上图标 */
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((el) => { el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 18, !!el.dataset.fill); });
}

/** 在滚动容器 box 内把 el 滚到可见（尽量少滚） */
function reveal(el, box) {
  if (!box || !el.offsetParent) return; // 容器隐藏时不处理
  const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), pad = 10;
  if (r.top < b.top + pad) box.scrollTop -= b.top + pad - r.top;
  else if (r.bottom > b.bottom - pad) box.scrollTop += r.bottom - (b.bottom - pad);
}

/** 秒数 -> m:ss */
function fmtDur(sec) { return Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0'); }
