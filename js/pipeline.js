/* ============================================================
 * PaperReel · 流水线可视化 + 成本 / 变现计算器 + API 选型表
 * ============================================================ */
const Pipeline = {
  opts: Object.assign({ perDay: 10, dur: 75, tts: 'cosy', cover: 'none', shots: 0, broll: 'mm_lite', song: 0, render: 'remotion', plays: 20000, conv: 2, vip: 19, cpm: 3 }, store.get('pipeline', {})),

  init() {
    this.renderStages();
    this.renderApis();
    const bindRange = (id, key, fmt) => {
      const el = $(id); el.value = this.opts[key];
      const show = () => { $(id + 'Val').textContent = fmt ? fmt(el.value) : el.value; };
      show();
      el.addEventListener('input', () => { this.opts[key] = Number(el.value); show(); this.recalc(); });
    };
    bindRange('#inPerDay', 'perDay', (v) => v + ' 条');
    bindRange('#inDur', 'dur', (v) => v + ' 秒');
    bindRange('#inShots', 'shots', (v) => v + ' 个');
    bindRange('#inSong', 'song', (v) => v + '%');
    bindRange('#inPlays', 'plays', (v) => v >= 10000 ? (v / 10000).toFixed(v % 10000 ? 1 : 0) + 'w' : v);
    bindRange('#inConv', 'conv', (v) => v + '%');
    bindRange('#inVip', 'vip', (v) => '¥' + v);
    bindRange('#inCpm', 'cpm', (v) => '¥' + v + ' / 千次');
    ['tts', 'cover', 'broll', 'render'].forEach((key) => {
      const el = $('#in' + key[0].toUpperCase() + key.slice(1)); el.value = this.opts[key];
      el.addEventListener('change', () => { this.opts[key] = el.value; this.recalc(); });
    });
    $$('.preset').forEach((b) => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset]; Object.assign(this.opts, p);
      $$('.preset').forEach((x) => x.classList.toggle('on', x === b));
      this.syncInputs(); this.recalc();
    }));
    this.syncInputs(); this.recalc();
  },

  syncInputs() {
    const o = this.opts;
    const setR = (id, v, f) => { $(id).value = v; $(id + 'Val').textContent = f(v); };
    setR('#inPerDay', o.perDay, (v) => v + ' 条'); setR('#inDur', o.dur, (v) => v + ' 秒'); setR('#inShots', o.shots, (v) => v + ' 个'); setR('#inSong', o.song, (v) => v + '%');
    setR('#inPlays', o.plays, (v) => v >= 10000 ? (v / 10000).toFixed(v % 10000 ? 1 : 0) + 'w' : v); setR('#inConv', o.conv, (v) => v + '%'); setR('#inVip', o.vip, (v) => '¥' + v); setR('#inCpm', o.cpm, (v) => '¥' + v + ' / 千次');
    $('#inTts').value = o.tts; $('#inCover').value = o.cover; $('#inBroll').value = o.broll; $('#inRender').value = o.render;
  },

  renderStages() {
    const wrap = $('#stageList'); wrap.innerHTML = '';
    STAGES.forEach((st, i) => {
      const card = h('div', { class: 'pstage', 'data-id': st.id },
        h('div', { class: 'pstage-no' }, st.no),
        h('div', { class: 'pstage-body' },
          h('div', { class: 'pstage-head' }, h('div', {}, h('div', { class: 'pstage-title' }, st.title), h('div', { class: 'pstage-sub' }, st.sub)), h('div', { class: 'pstage-cost' }, h('b', { class: 'c1' }, '—'), h('span', { class: 'c2' }, ''))),
          h('div', { class: 'pstage-desc' }, st.desc),
          h('div', { class: 'picks' }, st.picks.map((p) => h('div', { class: 'pick' }, h('div', { class: 'pick-l' }, h('span', { class: 'pick-tag ' + p.tag.replace(/\s|·|\/+/g, ''), }, p.tag), h('b', {}, p.name)), h('div', { class: 'pick-price' }, p.price), h('div', { class: 'pick-note' }, p.note))))));
      wrap.appendChild(card);
      if (i < STAGES.length - 1) wrap.appendChild(h('div', { class: 'st-link' }, '↓'));
    });
  },

  perVideo() {
    return STAGES.map((st) => ({ id: st.id, no: st.no, title: st.title, cost: Math.max(0, st.cost(this.opts)) }));
  },

  recalc() {
    store.set('pipeline', this.opts);
    const items = this.perVideo();
    const total = items.reduce((s, x) => s + x.cost, 0);
    items.forEach((it) => {
      const card = $(`.pstage[data-id="${it.id}"]`); if (!card) return;
      $('.c1', card).textContent = it.cost ? '本集 ' + fmt(it.cost) : '免费';
      $('.c2', card).textContent = it.cost ? `月 ${fmt(it.cost * this.opts.perDay * 30)}` : '';
      card.classList.toggle('free', !it.cost);
    });
    $('#pvTotal').textContent = fmt(total);
    const bd = $('#breakdown'); bd.innerHTML = '';
    const max = Math.max(...items.map((x) => x.cost), 0.0001);
    items.filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost).forEach((it) => {
      bd.appendChild(h('div', { class: 'bd-row' }, h('span', { class: 'bd-l' }, it.title), h('span', { class: 'bd-bar' }, h('i', { style: `width:${Math.max(4, (it.cost / max) * 100)}%` })), h('b', {}, fmt(it.cost))));
    });
    const month = total * this.opts.perDay * 30;
    $('#pvMonth').textContent = '¥' + month.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
    $('#pvK').textContent = '¥' + (total * 1000).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
    $('#pvDur').textContent = `${this.opts.dur} 秒 · 约 ${Math.round(this.opts.dur * CHARS_PER_SEC)} 字解说`;

    // 变现
    const o = this.opts;
    const plays = o.perDay * o.plays * 30;
    const viewers = plays / 8;
    const mrr = viewers * (o.conv / 100) * o.vip;
    const share = (plays / 1000) * o.cpm;
    const net = mrr + share - month;
    $('#mPlays').textContent = plays >= 1e8 ? (plays / 1e8).toFixed(1) + ' 亿' : plays >= 1e4 ? (plays / 1e4).toFixed(0) + ' 万' : plays;
    $('#mViewers').textContent = viewers >= 1e4 ? (viewers / 1e4).toFixed(1) + ' 万' : Math.round(viewers);
    $('#mVip').textContent = '¥' + mrr.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
    $('#mShare').textContent = '¥' + share.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
    const netEl = $('#mNet'); netEl.textContent = (net >= 0 ? '¥' : '−¥') + Math.abs(net).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
    netEl.className = net >= 0 ? 'pos' : 'neg';
    // 盈亏平衡：需要多少独立观众
    const be = (month - share) / ((o.conv / 100) * o.vip || 1);
    $('#mBE').textContent = be > 0 ? (be >= 1e4 ? (be / 1e4).toFixed(1) + ' 万' : Math.round(be)) + ' 位月独立观众' : '已盈亏平衡';
  },

  renderApis() {
    const tb = $('#apiBody'); tb.innerHTML = '';
    APIS.forEach((a) => {
      tb.appendChild(h('tr', {},
        h('td', {}, h('span', { class: 'stag' }, a.stage)),
        h('td', {}, h('b', {}, a.name), h('div', { class: 'vendor' }, a.vendor)),
        h('td', { class: 'price' }, a.price),
        h('td', {}, h('span', { class: 'vflag v-' + a.verified }, { official: '✓ 官方定价 2026-12-03', third: '⚠ 二手信息，需复核', mixed: '◐ 部分官方' }[a.verified])),
        h('td', {}, h('span', { class: 'atag' }, a.tag), h('div', { class: 'note' }, a.note)),
        h('td', {}, h('a', { href: a.url, target: '_blank', rel: 'noopener' }, '官网 ↗'))));
    });
    const stages = ['全部', ...Array.from(new Set(APIS.map((a) => a.stage)))];
    const chips = $('#apiFilter');
    stages.forEach((s, i) => chips.appendChild(h('button', { class: 'fchip' + (i ? '' : ' on'), onclick: (e) => {
      $$('.fchip', chips).forEach((x) => x.classList.toggle('on', x === e.currentTarget));
      $$('#apiBody tr').forEach((tr, j) => tr.style.display = s === '全部' || APIS[j].stage === s ? '' : 'none');
    } }, s)));
    $('#apiCount').textContent = `${APIS.filter((a) => a.verified === 'official').length} / ${APIS.length} 条为今日核实到的官方定价`;
  },
};

const PRESETS = {
  mvp: { perDay: 5, dur: 60, tts: 'browser', cover: 'none', shots: 0, song: 0, render: 'browser' },
  std: { perDay: 10, dur: 75, tts: 'cosy', cover: 'qwen', shots: 0, song: 0, render: 'remotion' },
  vip: { perDay: 3, dur: 180, tts: 'mm_hd', cover: 'qwen', shots: 2, broll: 'mm_lite', song: 100, render: 'remotion' },
};
