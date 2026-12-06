/* ============================================================
 * 宇宙狗 · 分镜渲染器
 * ------------------------------------------------------------
 * 每个分镜 = 一个 DOM 片段 + CSS 动画，坐标稿高 844、按舞台等比缩放。
 * 渲染器返回 { el, start(), stop(), finish?() }，start/stop 负责定时器与 canvas；
 * finish 是「直接摆到画完的样子」（无头渲染定帧用：后台页面里定时器和 rAF 会被浏览器暂停）。
 * ============================================================ */
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const dly = (s) => `animation-delay:${s}s`;

/** 画面比舞台高：把 sel 的字号从默认值一步步缩小，直到放得下为止（最小 min） */
function fitStage(el, sel, min = 28) {
  const area = el.parentElement, target = el.querySelector(sel);
  if (!area || !target || !area.clientHeight) return;
  target.style.fontSize = '';
  let fs = parseFloat(getComputedStyle(target).fontSize) || 54;
  for (let i = 0; i < 14 && el.offsetHeight > area.clientHeight - 8 && fs > min; i++) { fs -= 2; target.style.fontSize = fs + 'px'; }
}

const Scenes = {
  /** 把任意文本统一成 [{text, sub}] */
  nodes(v) {
    return (v.nodes || []).map((n) => (typeof n === 'string' ? { text: n } : n));
  },

  hook(sc) {
    const v = sc.v;
    const el = h('div', { class: 'sc sc-hook' },
      v.kicker && v.kicker !== '__album__' ? h('div', { class: 'kicker', style: dly(0.05) }, v.kicker) : null,
      h('div', { class: 'big' }, (v.lines || []).map((ln, i) => h('div', { class: 'ln', style: dly(0.18 + i * 0.26), html: rich(ln) }))),
      v.sub ? h('div', { class: 'sub', style: dly(1.0) }, v.sub) : null,
      v.badges ? h('div', { class: 'badges', style: dly(1.4) }, (Array.isArray(v.badges) ? v.badges : String(v.badges).split(/[,，、#\s]+/)).map((b) => h('span', {}, b))) : null,
    );
    // 大字是可以随便写的：字多、屏幕窄的时候折成很多行，会比舞台还高——放不下就把字号一点点缩小
    let ro = null;
    return { el, start() { const fit = () => fitStage(el, '.big'); fit(); if (window.ResizeObserver && el.parentElement) { ro = new ResizeObserver(fit); ro.observe(el.parentElement); } }, stop() { if (ro) ro.disconnect(); } };
  },

  compare(sc) {
    const card = (side, c, k) => h('div', { class: 'card ' + side, style: dly(0.15 + k * 0.25) },
      h('div', { class: 'head' }, c.icon ? h('span', { class: 'ic' }, c.icon) : null, h('span', {}, c.label)),
      h('ul', {}, (c.items || []).map((it, i) => h('li', { style: dly(0.7 + k * 0.5 + i * 0.32) }, h('i', {}), it))));
    const el = h('div', { class: 'sc sc-compare' },
      h('div', { class: 'cmp' }, card('left', sc.v.left, 0), h('div', { class: 'vs', style: dly(0.5) }, 'VS'), card('right', sc.v.right, 1)));
    return { el };
  },

  attention(sc) {
    const v = sc.v;
    const toks = v.tokens || [];
    const mid = Math.ceil(toks.length / 2);
    const box = h('div', { class: 'attn-box' });
    const svg = svgEl('svg', { class: 'arcs' });
    const wrap = h('div', { class: 'tokens' });
    const chips = [];
    [toks.slice(0, mid), toks.slice(mid)].forEach((row) => {
      const r = h('div', { class: 'trow' });
      row.forEach((t) => { const c = h('span', { class: 'tok' }, t); chips.push(c); r.appendChild(c); });
      wrap.appendChild(r);
    });
    box.append(svg, wrap);
    const el = h('div', { class: 'sc sc-attn' }, box, v.note ? h('div', { class: 'note', style: dly(2.4) }, v.note) : null);
    let timers = [];
    const setup = () => {
      if (!box.isConnected) return;
      const rb = box.getBoundingClientRect();
      const scale = rb.width / box.offsetWidth || 1;
      const pos = (i) => { const r = chips[i].getBoundingClientRect(); return { x: (r.left + r.width / 2 - rb.left) / scale, y: (r.top - rb.top) / scale }; };
      svg.setAttribute('viewBox', `0 0 ${box.offsetWidth} ${box.offsetHeight}`);
      const from = pos(v.from);
      chips[v.from].classList.add('src');
      (v.to || []).forEach((ti, k) => {
        const p = pos(ti);
        const cx = (from.x + p.x) / 2;
        const cy = Math.min(from.y, p.y) - 70 - Math.abs(from.x - p.x) * 0.22;
        const path = svgEl('path', { d: `M${from.x},${from.y} Q${cx},${cy} ${p.x},${p.y}`, class: 'arc' });
        path.style.animationDelay = 0.6 + k * 1.0 + 's';
        svg.appendChild(path);
        const dot = svgEl('circle', { cx: p.x, cy: p.y - 2, r: 5, class: 'adot' });
        dot.style.animationDelay = 1.35 + k * 1.0 + 's';
        svg.appendChild(dot);
        timers.push(setTimeout(() => chips[ti].classList.add('lit'), 1350 + k * 1000));
      });
      timers.push(setTimeout(() => chips[v.from].classList.add('src-on'), 500));
    };
    return {
      el,
      start() { timers.push(setTimeout(setup)); }, // 用定时器而非 rAF：后台标签页里 rAF 不触发
      stop() { timers.forEach(clearTimeout); timers = []; },
      finish() { this.stop(); if (!svg.querySelector('.arc')) setup(); (v.to || []).forEach((ti) => chips[ti] && chips[ti].classList.add('lit')); if (chips[v.from]) chips[v.from].classList.add('src', 'src-on'); },
    };
  },

  flow(sc) {
    const nodes = Scenes.nodes(sc.v);
    const list = h('div', { class: 'nodes' });
    nodes.forEach((n, i) => {
      if (i) list.appendChild(h('div', { class: 'farrow', style: dly(0.25 + i * 0.55) }, svgEl('svg', { viewBox: '0 0 24 24', width: 18, height: 18 }, svgEl('path', { d: 'M12 3v14M6 12l6 6 6-6', fill: 'none', 'stroke-width': 2.4, stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))));
      list.appendChild(h('div', { class: 'fnode' + (n.tone ? ' ' + n.tone : ''), style: dly(0.1 + i * 0.55) }, n.sub ? h('div', { class: 'fsub' }, n.sub) : null, h('div', { class: 'ftext', html: rich(n.text) })));
    });
    const el = h('div', { class: 'sc sc-flow' }, list, sc.v.note ? h('div', { class: 'fnote', style: dly(0.4 + nodes.length * 0.55) }, sc.v.note) : null);
    return { el };
  },

  loop(sc) {
    const nodes = (sc.v.nodes || []).map((n) => (typeof n === 'string' ? { text: n } : n));
    const n = nodes.length, R = 108, C = 150;
    const box = h('div', { class: 'lbox' });
    const svg = svgEl('svg', { class: 'larcs', viewBox: '0 0 300 300' });
    const els = [];
    const angle = (k) => (-90 + (k * 360) / n) * Math.PI / 180;
    const pt = (a, r = R) => ({ x: C + r * Math.cos(a), y: C + r * Math.sin(a) });
    nodes.forEach((nd, k) => {
      const a1 = angle(k) + 0.62, a2 = angle(k + 1) - 0.62;
      const p1 = pt(a1), p2 = pt(a2);
      const arc = svgEl('path', { d: `M${p1.x},${p1.y} A${R},${R} 0 0 1 ${p2.x},${p2.y}`, class: 'larc', id: 'larc' + k });
      svg.appendChild(arc);
      const tip = svgEl('path', { class: 'ltip', d: `M-6,-9 L6,0 L-6,9`, transform: `translate(${p2.x},${p2.y}) rotate(${(a2 * 180) / Math.PI})` });
      svg.appendChild(tip);
      const c = pt(angle(k));
      const node = h('div', { class: 'lnode' }, nd.text || '');
      node.style.left = c.x - 66 + 'px'; node.style.top = c.y - 24 + 'px';
      els.push({ node, arc, tip });
    });
    box.append(svg, ...els.map((e) => e.node));
    const el = h('div', { class: 'sc sc-loop' }, box, sc.v.note ? h('div', { class: 'fnote' }, sc.v.note) : null);
    let timers = [];
    return {
      el,
      start() {
        const cyc = 1.25;
        for (let round = 0; round < 6; round++) {
          els.forEach((e, k) => {
            const t = (round * n + k) * cyc;
            timers.push(setTimeout(() => { e.node.classList.add('on'); e.arc.classList.add('on'); e.tip.classList.add('on'); }, t * 1000 + 300));
            timers.push(setTimeout(() => { e.node.classList.remove('on'); e.arc.classList.remove('on'); e.tip.classList.remove('on'); }, (t + cyc) * 1000 + 300));
          });
        }
      },
      stop() { timers.forEach(clearTimeout); timers = []; },
      finish() { this.stop(); els.forEach((e) => { e.node.classList.add('on'); e.arc.classList.add('on'); e.tip.classList.add('on'); }); },
    };
  },

  noise(sc) {
    const v = sc.v, size = 240, steps = v.steps || 6;
    const clean = document.createElement('canvas'); clean.width = clean.height = size;
    const cc = clean.getContext('2d');
    // 画一张干净的“落日海景”
    const sky = cc.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#1b2a6b'); sky.addColorStop(0.55, '#7a5cff'); sky.addColorStop(1, '#ff9a8b');
    cc.fillStyle = sky; cc.fillRect(0, 0, size, size);
    const sun = cc.createRadialGradient(150, 118, 4, 150, 118, 46);
    sun.addColorStop(0, '#fff3c4'); sun.addColorStop(0.5, '#ffd36e'); sun.addColorStop(1, 'rgba(255,211,110,0)');
    cc.fillStyle = sun; cc.beginPath(); cc.arc(150, 118, 46, 0, Math.PI * 2); cc.fill();
    cc.fillStyle = '#2b2160';
    cc.beginPath(); cc.moveTo(0, 150); cc.lineTo(52, 96); cc.lineTo(104, 150); cc.lineTo(150, 118); cc.lineTo(196, 150); cc.lineTo(240, 112); cc.lineTo(240, 150); cc.lineTo(0, 150); cc.fill();
    const sea = cc.createLinearGradient(0, 150, 0, 240);
    sea.addColorStop(0, '#3b2a7a'); sea.addColorStop(1, '#0f1030');
    cc.fillStyle = sea; cc.fillRect(0, 150, size, 90);
    cc.fillStyle = 'rgba(255,211,110,.55)';
    for (let i = 0; i < 9; i++) { const y = 158 + i * 8, w = 26 - i * 2 + rnd(-4, 4); cc.fillRect(150 - w / 2 + rnd(-6, 6), y, Math.max(6, w), 2); }

    // 预生成噪点帧
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d'); const img = x.createImageData(size, size);
      for (let i = 0; i < img.data.length; i += 4) { const g = 120 + Math.random() * 135; img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = g + 20; img.data[i + 3] = 255; }
      x.putImageData(img, 0, 0); frames.push(c);
    }
    const cv = h('canvas', { class: 'nz', width: size, height: size });
    const ctx = cv.getContext('2d');
    const dots = h('div', { class: 'sdots' }, Array.from({ length: steps }, () => h('i', {})));
    const stepLab = h('span', { class: 'step-lab' }, `step ${steps}/${steps} · 全是噪点`);
    const el = h('div', { class: 'sc sc-noise' }, h('div', { class: 'nz-wrap' }, cv), h('div', { class: 'label' }, v.label || ''), h('div', { class: 'steps' }, dots, stepLab));
    let raf = 0, t0 = 0, lastStep = -1;
    const period = 5200;
    const draw = (now) => {
      if (!t0) t0 = now;
      const p = ((now - t0) % period) / period;
      const denoise = p < 0.78 ? easeOut(p / 0.78) : 1;
      ctx.clearRect(0, 0, size, size);
      try { ctx.filter = `blur(${(1 - denoise) * 5}px) saturate(${0.6 + denoise * 0.6})`; } catch (e) { /* ignore */ }
      ctx.globalAlpha = 1; ctx.drawImage(clean, 0, 0);
      try { ctx.filter = 'none'; } catch (e) { /* ignore */ }
      ctx.globalAlpha = Math.pow(1 - denoise, 1.1) * 0.96;
      ctx.drawImage(frames[Math.floor(now / 70) % 6], 0, 0);
      ctx.globalAlpha = 1;
      const st = Math.min(steps, Math.floor(denoise * (steps + 0.999)));
      if (st !== lastStep) { lastStep = st; $$('i', dots).forEach((d, i) => d.classList.toggle('on', i < st)); stepLab.textContent = `step ${st}/${steps} · ${st === 0 ? '全是噪点' : st >= steps ? '显影完成' : '去掉一点噪声'}`; }
      raf = requestAnimationFrame(draw);
    };
    return {
      el,
      start() { t0 = 0; raf = requestAnimationFrame(draw); },
      stop() { cancelAnimationFrame(raf); },
      finish() { // 显影完成的那一帧
        this.stop();
        ctx.clearRect(0, 0, size, size); ctx.drawImage(clean, 0, 0);
        $$('i', dots).forEach((d) => d.classList.add('on')); stepLab.textContent = `step ${steps}/${steps} · 显影完成`;
      },
    };
  },

  bars(sc) {
    const bars = sc.v.bars || [];
    const el = h('div', { class: 'sc sc-bars' },
      sc.v.title ? h('div', { class: 'label', style: dly(0.05) }, sc.v.title) : null,
      h('div', { class: 'bars' }, bars.map((b, i) => h('div', { class: 'bar', style: dly(0.35 + i * 0.5) },
        h('div', { class: 'bar-head' }, h('span', {}, b.label), b.note ? h('span', { class: 'bar-note' }, b.note) : null),
        h('div', { class: 'track' }, h('i', { style: `--w:${b.value}%; transition-delay:${0.5 + i * 0.5}s` }))))));
    let timer = 0;
    return { el, start() { timer = setTimeout(() => el.classList.add('go'), 40); }, stop() { clearTimeout(timer); }, finish() { this.stop(); el.classList.add('go'); } };
  },

  curve(sc) {
    const W = 320, Hh = 250, x0 = 42, y0 = 205, w = 258, hh = 160;
    const f = (x) => Math.pow(1 - x, 0.6);
    const X = (x) => x0 + x * w, Y = (y) => y0 - (1 - y) * hh;
    const svg = svgEl('svg', { class: 'curve', viewBox: `0 0 ${W} ${Hh}` });
    svg.appendChild(svgEl('path', { d: `M${x0 - 6},${y0} H${x0 + w + 8}`, class: 'axis' }));
    svg.appendChild(svgEl('path', { d: `M${x0},${y0 + 6} V${y0 - hh - 10}`, class: 'axis' }));
    const N = sc.v.dots || 7;
    for (let i = 0; i < N; i++) {
      const x = 0.04 + (i / (N - 1)) * 0.9, y = f(x) + rnd(-0.035, 0.035);
      const c = svgEl('circle', { cx: X(x), cy: Y(y), r: 6, class: 'cdot' }); c.style.animationDelay = 0.3 + i * 0.28 + 's'; svg.appendChild(c);
    }
    let d = '';
    for (let i = 0; i <= 40; i++) { const x = (i / 40) * 0.96; d += (i ? ' L' : 'M') + X(x).toFixed(1) + ',' + Y(f(x)).toFixed(1); }
    const path = svgEl('path', { d, class: 'cline' }); path.style.animationDelay = 0.4 + N * 0.28 + 's'; svg.appendChild(path);
    const el = h('div', { class: 'sc sc-curve' }, h('div', { class: 'label', style: dly(0.05) }, sc.v.label || ''),
      h('div', { class: 'cwrap' }, svg, h('span', { class: 'ax x' }, sc.v.xLabel || ''), h('span', { class: 'ax y' }, sc.v.yLabel || '')));
    return { el };
  },

  chain(sc) {
    const nodes = sc.v.nodes || [];
    const wrap = h('div', { class: 'chain' });
    nodes.forEach((n, i) => {
      if (i) wrap.appendChild(h('span', { class: 'carrow', style: dly(0.3 + i * 0.5) }, '→'));
      wrap.appendChild(h('span', { class: 'cpill', style: dly(0.15 + i * 0.5) }, n));
    });
    const el = h('div', { class: 'sc sc-chain' }, sc.v.label ? h('div', { class: 'label', style: dly(0.05) }, sc.v.label) : null, wrap);
    return { el };
  },

  counter(sc) {
    const v = sc.v, dec = v.decimals || 0;
    const num = h('div', { class: 'num-big' }, '0');
    const el = h('div', { class: 'sc sc-counter' },
      v.pre ? h('div', { class: 'label', style: dly(0.05) }, v.pre) : null,
      h('div', { class: 'nrow' }, num, v.unit ? h('span', { class: 'unit', style: dly(1.4) }, v.unit) : null),
      h('div', { class: 'nlabel', style: dly(1.3) }, v.label || ''),
      v.sub ? h('div', { class: 'nsub', style: dly(1.8) }, v.sub) : null);
    let raf = 0;
    return {
      el,
      start() {
        const t0 = performance.now(), dur = 1900;
        const tick = (now) => { const p = clamp((now - t0) / dur, 0, 1); num.textContent = (v.value * easeOut(p)).toFixed(dec); if (p < 1) raf = requestAnimationFrame(tick); };
        raf = requestAnimationFrame(tick);
      },
      stop() { cancelAnimationFrame(raf); },
      finish() { this.stop(); num.textContent = Number(v.value).toFixed(dec); },
    };
  },

  bullets(sc) {
    const items = sc.v.items || [];
    const el = h('div', { class: 'sc sc-bullets' },
      h('div', { class: 'blist' }, items.map((it, i) => h('div', { class: 'bitem', style: dly(0.15 + i * 0.95) },
        h('div', { class: 'bico' }, it.icon), h('div', { class: 'btxt' }, h('div', { class: 'btitle' }, it.title), it.desc ? h('div', { class: 'bdesc' }, it.desc) : null)))),
      sc.v.note ? h('div', { class: 'fnote', style: dly(0.4 + items.length * 0.95) }, sc.v.note) : null);
    return { el };
  },

  figure(sc) {
    const v = sc.v;
    const img = h('img', { alt: 'paper figure', style: `transform-origin:${v.origin === 'top' ? '50% 0%' : '50% 50%'}` });
    const el = h('div', { class: 'sc sc-figure' }, h('div', { class: 'fig-card', style: dly(0.1) }, img), h('div', { class: 'fig-cap', style: dly(0.8) }, v.caption || ''));
    img.addEventListener('error', () => { img.replaceWith(h('div', { class: 'fig-ph', html: icon('doc', 40) + '<span>论文配图</span>' })); });
    img.src = v.src;
    return { el };
  },

  takeaway(sc) {
    const el = h('div', { class: 'sc sc-takeaway' },
      sc.v.label ? h('div', { class: 'label', style: dly(0.05) }, sc.v.label) : null,
      h('div', { class: 'tk', style: dly(0.25) }, (sc.v.text || '').split('\n').map((ln, i) => h('div', { class: 'tkln', style: dly(0.25 + i * 0.3), html: rich(ln) }))),
      sc.v.sub ? h('div', { class: 'tksub', style: dly(1.5) }, sc.v.sub) : null);
    return { el };
  },

  quad(sc) {
    const cards = sc.v.cards || [];
    const show = sc.v.show || cards.length;
    const el = h('div', { class: 'sc sc-quad' },
      h('div', { class: 'label', style: dly(0.05) }, sc.v.label || '速览 · 四宫格'),
      h('div', { class: 'qgrid' }, cards.map((c, i) => h('div', { class: 'qcard' + (i < show ? ' show' : '') + (i === show - 1 ? ' active' : ''), style: dly(0.1 + i * 0.12) },
        h('div', { class: 'qk' }, c.k), h('div', { class: 'qt' }, c.t)))));
    return { el };
  },

  outro(sc, ep, nextEp) {
    const t = sc.v.teaser;
    const next = nextEp || (t && Data.byId(t)); // 正在连刷时，下一集就是时间线里的下一集
    const alb = next ? Data.album(next.album) : Data.album(ep.album);
    const el = h('div', { class: 'sc sc-outro' },
      h('div', { class: 'label', style: dly(0.05) }, next ? (next.album !== ep.album ? '下一专辑' : '下一集') : '关注追更'),
      h('div', { class: 'teaser', style: dly(0.2) },
        h('span', { class: 'orb', style: `--p1:${alb.planet[0]};--p2:${alb.planet[1]};--p3:${alb.planet[2]}` }),
        h('div', { class: 'tmeta' }, h('div', { class: 'ttitle' }, next ? next.title_zh : (ep.teaser ? ep.teaser.title : '明天见')), next ? h('div', { class: 'tsub' }, alb.title) : h('div', { class: 'tsub' }, alb.title)),
        h('div', { class: 'ring' }, svgEl('svg', { viewBox: '0 0 36 36' }, svgEl('circle', { cx: 18, cy: 18, r: 15.5, class: 'rbg' }), svgEl('circle', { cx: 18, cy: 18, r: 15.5, class: 'rfg' })))),
      h('div', { class: 'tnote', style: dly(1.0) }, next ? (typeof Player !== 'undefined' && Player.settings && Player.settings.autoplay === false ? '点一下重播，上滑看下一篇' : '自动连播中 · 上滑跳过') : '点赞关注，养成每天刷论文的习惯'));
    return { el };
  },
};

/** 统一入口 */
function buildScene(scene, ep, next) {
  const fn = Scenes[scene.t] || Scenes.bullets;
  const r = fn(scene, ep, next);
  r.el.classList.add('scene');
  r.el.dataset.type = scene.t;
  return r;
}
