/* ============================================================
 * 宇宙狗 · 创作舱
 * ------------------------------------------------------------
 * 把一篇论文做成一条视频：进稿 → 宇宙狗写好讲解和分镜（不用手改）→
 * 视频生成模型出片 →（可选）生成一首真歌 → 保存到「我的星球」。Key 也在这里填。
 * ============================================================ */

const LINE_SECS = { rap: 3.4, lofi: 3.5, trap: 3.2, house: 2.9 }; // 一行歌词唱多久，跟着节拍走（播放器和校验器用的是同一组数）

function setPath(o, p, v) {
  const ks = p.split('.'), last = ks.pop(), t = ks.reduce((a, k) => { if (a[k] == null || typeof a[k] !== 'object') a[k] = /^\d+$/.test(k) ? [] : {}; return a[k]; }, o);
  t[last] = v;
}

/** 歌词排成给人看的文本：每段两行，空一行分段 */
const lyricsText = (L) => (L && L.lines ? L.lines.map((p) => p.filter(Boolean).join('\n')).join('\n\n') : '');

/** 手边没有论文时，用这一篇试一试整个流程（Transformer 原始论文） */
const SAMPLE_PAPER = {
  title: 'Attention Is All You Need', authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, 等', year: 2017, venue: 'NeurIPS 2017', arxiv: '1706.03762',
  abstract: 'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train. Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task, improving over the existing best results, including ensembles, by over 2 BLEU. On the WMT 2014 English-to-French translation task, our model establishes a new single-model state-of-the-art BLEU score of 41.8, which was trained on 8 GPUs for 3.5 days.',
};

/* ---------- 风格 ---------- */
/* 画面风格：挑一种，每一镜的画面提示词就照着它写（prompt 是给「写画面提示词的模型」看的）；c 是选项上那块小色卡的三种颜色 */
const VIDEO_STYLES = [
  { id: 'scifi', name: '深色科幻', desc: '星海、光流、体积光', c: ['#0B1A4E', '#3A6BFF', '#B69CFF'], prompt: '深色科幻：深蓝到紫黑的太空与实验室，发光的蓝色数据流和粒子在空中汇聚，体积光，电影级质感' },
  { id: 'paper', name: '纸片拼贴', desc: '手工剪纸，层层叠叠', c: ['#F6E7C8', '#E8A87C', '#7FB3A6'], prompt: '纸片拼贴：手工剪纸和撕纸质感的多层纸片构成场景，浅色木纹桌面做底，柔和的顶光和纸片的投影，微缩摄影' },
  { id: 'water', name: '水彩手绘', desc: '清新透亮，留白多', c: ['#FFFFFF', '#9FD3E8', '#F2A7B5'], prompt: '水彩手绘：水彩晕染配淡铅笔线稿，大量留白，颜色清新透亮，能看见纸张纹理，像手绘动画在慢慢晕开' },
  { id: 'neon', name: '赛博霓虹', desc: '夜雨城市，粉紫青', c: ['#12041F', '#FF3CAC', '#22D3EE'], prompt: '赛博霓虹：夜雨里的未来城市，粉紫与青色的霓虹，湿漉漉的地面反光，广角镜头，轻微的电影颗粒' },
  { id: 'clay', name: '黏土定格', desc: '彩泥小人，软乎乎', c: ['#FFD9A8', '#FF9E7A', '#8ED0C8'], prompt: '黏土定格动画：彩色黏土捏成的小人和小道具，微缩场景，能看出指纹和捏痕，逐格动画的顿挫感，柔和的棚拍光' },
  { id: 'ink', name: '国风水墨', desc: '宣纸，墨色晕染', c: ['#F5F0E4', '#8C9A93', '#1E2A2E'], prompt: '国风水墨：宣纸上的墨色晕染，大面积留白，淡彩点缀，山水云雾和亭台的意象，笔触看得见' },
  { id: 'retro', name: '蒸汽波复古', desc: '80 年代，霓虹网格', c: ['#2B0A5E', '#FF71CE', '#FFD319'], prompt: '蒸汽波复古：80 年代的霓虹网格地面、巨大落日和棕榈树，粉紫渐变的天空，VHS 颗粒和扫描线' },
  { id: 'cine', name: '写实电影', desc: '真实光影，浅景深', c: ['#101418', '#5E6B78', '#E8C9A0'], prompt: '写实电影感：真实质感的摄影画面，35mm 电影镜头，浅景深，自然光，胶片颗粒，克制的色调' },
  { id: 'pixel', name: '像素游戏', desc: '16 位，鲜艳色盘', c: ['#1A1C3A', '#FF6B9D', '#5BE7C9'], prompt: '像素风：16 位电子游戏画面，像素块构成的场景和角色，鲜艳有限的色盘，清晰的像素质感，轻微的屏幕发光' },
  { id: 'lowpoly', name: '低多边形', desc: '几何切面的 3D', c: ['#E9F1FF', '#7FA8F5', '#3D5FBF'], prompt: '低多边形 3D：几何切面构成的三维模型和场景，柔和的渐变色，干净的纯色背景，等距视角，柔和的阴影' },
  { id: 'toon', name: '美漫涂鸦', desc: '粗描边，撞色', c: ['#FFF45C', '#FF5D3A', '#2233EE'], prompt: '美式漫画：粗黑描边的卡通画面，鲜艳的撞色，漫画分镜和速度线，平涂加网点阴影' },
  { id: 'chalk', name: '黑板粉笔', desc: '像在黑板上画图', c: ['#1F2A2A', '#F4F1E0', '#F7C948'], prompt: '黑板粉笔画：深绿色黑板上的白色和彩色粉笔线条，手绘的示意图和箭头，粉笔灰的质感，像老师边讲边在黑板上画' },
];
/* 音乐风格：伴奏型（beat）决定伴奏怎么弹，bpm 是快慢，mood 给写歌词的模型看 */
const MUSIC_STYLES = [
  { id: 'lofi', name: 'Lo-fi 说唱', beat: 'rap', bpm: 88, desc: '懒洋洋的节拍，像在宿舍里聊论文', mood: '松弛、像聊天，带点自嘲' },
  { id: 'boom', name: 'Boom Bap', beat: 'rap', bpm: 92, desc: '老派嘻哈，鼓点硬朗', mood: '干脆有力，短句多，咬字带劲' },
  { id: 'jazz', name: 'Jazz Rap', beat: 'rap', bpm: 92, desc: '爵士钢琴配说唱，有书卷气', mood: '从容、聪明，爱用比喻' },
  { id: 'trap', name: 'Trap', beat: 'trap', bpm: 96, desc: '低音很重、暗黑系', mood: '狠一点，气场足，短促有力' },
  { id: 'phonk', name: 'Phonk', beat: 'trap', bpm: 104, desc: '复古摩托感，贝斯失真', mood: '冷、酷，画面感强' },
  { id: 'house', name: 'House', beat: 'house', bpm: 120, desc: '四拍子，想跟着点头', mood: '明快上口，副歌适合重复' },
  { id: 'synth', name: 'Synthwave', beat: 'house', bpm: 104, desc: '合成器，夜色与霓虹', mood: '复古未来感，辽阔' },
  { id: 'future', name: 'Future Bass', beat: 'house', bpm: 100, desc: '明亮的电子，一股冲劲', mood: '热血、向上' },
  { id: 'electro', name: 'Electro', beat: 'house', bpm: 110, desc: '干脆的电子舞曲', mood: '利落，节奏感强' },
  { id: 'chill', name: 'Chill Pop', beat: 'lofi', bpm: 90, desc: '轻柔流行，听着不累', mood: '温柔、治愈' },
  { id: 'rnb', name: 'R&B', beat: 'lofi', bpm: 92, desc: '丝滑转音，慢热', mood: '深情、细腻' },
  { id: 'dream', name: 'Dream Pop', beat: 'lofi', bpm: 90, desc: '像隔着雾，朦胧', mood: '梦幻、朦胧，意象多' },
  { id: 'cine', name: 'Cinematic Pop', beat: 'lofi', bpm: 90, desc: '弦乐铺底，有史诗感', mood: '庄重、有格局' },
  { id: 'ambient', name: 'Ambient Pop', beat: 'lofi', bpm: 78, desc: '很慢很空，适合睡前', mood: '安静、辽阔、慢' },
];

const fmtDate = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

/** Key 设置里的三页：各说各的话 */
const KEY_COPY = {
  llm: { title: '生成讲解和歌词', lead: '任何兼容 OpenAI 接口的服务都行，Key 从服务商的控制台获取。',
    safe: 'Key 只保存在这台设备的浏览器里；请求由你的浏览器直接发给所选服务商，不经过本站，也不经过任何第三方服务器。建议给 Key 设一个用量上限，不要在公共电脑上填写。' },
  video: { title: '用视频生成模型出片', lead: '填视频模型的 Key。讲解由文本模型写好，每一镜的画面交给视频模型生成，再在你的浏览器里拼成一条视频，通常要几分钟。',
    safe: 'Key 只保存在这台设备的浏览器里。点「生成视频」时，由你的浏览器直接发给所选的视频服务商，不经过本站，也不经过任何第三方服务器。它会收到每一镜的画面描述，按它的标准计费。建议给 Key 设一个用量上限。',
    agentSafe: 'Key 只保存在这台设备的浏览器里。点「生成视频」时，由你的浏览器直接发给站点配置的视频服务，不经过本站。它会收到这篇论文、写好的讲解、你的视频模型 Key，以及文本模型的 Key 和接口（配音、写分镜提示词要用）。建议给 Key 设一个用量上限。' },
  music: { title: '生成一首真歌', lead: '不填也可以：歌曲版会用浏览器念白加合成伴奏。填了 Key，才会真正唱出来。',
    safe: 'Key 只保存在这台设备的浏览器里；请求由你的浏览器直接发给所选服务商，不经过本站，也不经过任何第三方服务器。建议给 Key 设一个用量上限，不要在公共电脑上填写。' },
};

/** 多行输入框的高度跟着内容走：内容多了（超过十二行左右）才在框里滚动 */
function fitArea(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(420, Math.max(96, el.scrollHeight + 2)) + 'px';
}

/** 一个元素在页面里怎么再找到它：按它身上认得的记号写一个选择器 */
function selOf(el) {
  const q = (v) => "'" + String(v).replace(/'/g, "\\'") + "'";
  for (const k of ['data-act', 'data-f', 'data-key', 'data-profile', 'data-x']) if (el.hasAttribute && el.hasAttribute(k)) return '[' + k + '=' + q(el.getAttribute(k)) + ']';
  return el.id ? '#' + CSS.escape(el.id) : '';
}

/** 标签页原来的标题（生成的时候在标题上写进度，写完改回来） */
const BASE_TITLE = document.title;

const Studio = {
  draft: null, sel: 0, busy: {}, status: {}, statusType: {}, ctrl: null, ctrlVideo: null, pendingAudio: null, pvRunner: null, player: null,
  showVideo: true, vfs: false, fsMoved: false, prog: null, progTimer: 0, resumeJob: null, lastH: 0, videoFor: '', composing: false, recCanvas: null, prep: null,
  keyTab: 'llm', keyBuf: {}, keyShow: false, testRes: {}, delArm: '', delArmAt: 0, newArm: 0, saveTimer: 0, rzTimer: 0,
  auto: null, autoTimer: 0, autoT: 0, autoRun: null, songStamp: '', prepSaved: 0, videoErr: '', pendingMeta: null, warned: false,   // auto：一键生成做到哪了；autoRun：上次是不是做到一半页面就关了

  /* ---------- 初始化 ---------- */
  init() {
    this.draft = this.restore() || this.blank();
    if (this.pendingMeta) this.loadPending(this.pendingMeta); // 上次生成、还没决定用不用的那首歌
    const body = $('#studioBody');
    body.addEventListener('input', (e) => this.onInput(e));
    body.addEventListener('change', (e) => this.onChange(e));
    body.addEventListener('click', (e) => this.onClick(e));
    $('#keyPills').addEventListener('click', (e) => this.onClick(e));
    $('#keySheetX').addEventListener('click', () => this.closeKeys());
    $('#keySheetBg').addEventListener('click', () => this.closeKeys());
    ['#keySheetBody'].forEach((id) => {
      $(id).addEventListener('input', (e) => this.onKeyInput(e));
      $(id).addEventListener('change', (e) => this.onKeyInput(e));
      $(id).addEventListener('click', (e) => this.onKeyClick(e));
    });
    $('#studioDog').addEventListener('click', () => Space.poke());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#keySheet').hidden) this.closeKeys(); });
    const fsChange = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement)) this.videoFSOff(); }; // 真全屏退出了（按 Esc、滑回去）：按钮上的字改回来
    document.addEventListener('fullscreenchange', fsChange);
    document.addEventListener('webkitfullscreenchange', fsChange);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.vfs && !(document.fullscreenElement || document.webkitFullscreenElement)) this.videoFS(false); }); // 页面内全屏：Esc 退出
    new MutationObserver(() => { if (!$('#studio').classList.contains('on')) this.videoFSOff(); }).observe($('#studio'), { attributes: true, attributeFilter: ['class'] }); // 离开创作舱：退出全屏
    window.addEventListener('resize', () => { clearTimeout(this.rzTimer); this.rzTimer = setTimeout(() => { if (!this.vfs && $('#studio').classList.contains('on') && this.stageH() !== this.lastH) this.renderAll(); }, 200); }); // 正在看全屏时不重画：会把全屏的那一块拿掉，全屏就自己退出了
    // 上次提交的成片任务还没拿到结果（刷新了页面、换了页面）：页面画出来之后接着等
    const j = this.draft.videoJob;
    if (j && !this.draft.video && Video.ready() && this.jobFresh(j)) this.resumeJob = j;
    Prep.sweep(this.draft.id); // 别的稿子做到一半留下的画面：放久了就清掉，不占地方
    if (Works.ready) Works.ready.then(() => { if ($('#studio').classList.contains('on')) this.renderAll(); }).catch(() => {}); // 作品里的歌曲、成片是从本机文件读回来的，可能比页面晚到：到了就重画
  },

  blank(paper) {
    const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return {
      id, createdAt: Date.now(), updatedAt: Date.now(), audio: null, video: null, videoJob: null, songPrompt: '', songGender: '', videoStyle: '',
      videoStyleId: 'auto', videoStyleCustom: '', musicStyleId: 'auto', songTemplate: '', autoSong: true, stamps: {}, // 风格的选择；stamps：各个步骤当时用的「输入」长什么样
      paper: Object.assign({ title: '', authors: '', year: '', venue: '', arxiv: '', abstract: '', text: '', mode: 'paste' }, paper || {}),
      ep: { id, album: 'mine', ep: 1, source: 'creator', likes: 0, title_zh: '', title_en: '', tags: [], evidence: '', motivation: '', method: '', result: '', conclusion: '',
        scenes: [S('hook', '', { lines: ['', ''] }), S('outro', '上滑，继续刷下一篇。', { teaser: null })], lyrics: null },
    };
  },

  /** 上次编辑到一半的稿子还在：接着做。已经保存过的，用保存的那份 */
  restore() {
    const d = store.get('studio-draft', null);
    if (!d || !d.id) return null;
    const saved = Works.get(d.id);
    this.autoRun = d.autoRun && d.autoRun.on ? d.autoRun : null;
    if (saved) {
      saved.songPrompt = d.songPrompt || ''; saved.songGender = d.songGender || ''; saved.videoStyle = d.videoStyle || ''; saved.videoJob = saved.videoJob || d.videoJob || null;
      saved.videoStyleId = d.videoStyleId || (saved.videoStyle ? 'custom' : 'auto'); saved.musicStyleId = d.musicStyleId || 'auto'; saved.songTemplate = d.songTemplate || ''; saved.videoStyleCustom = d.videoStyleCustom || saved.videoStyleCustom || ''; saved.autoSong = d.autoSong !== false; saved.stamps = saved.stamps || d.stamps || {};
      if (d.pendingSong) this.pendingMeta = d.pendingSong;
      return saved;
    }
    if (!d.ep || !Array.isArray(d.ep.scenes) || !d.ep.scenes.length) return null;
    this.sel = Math.min(Number(d.sel) || 0, d.ep.scenes.length - 1);
    const out = Object.assign(this.blank(), d, { videoJob: d.videoJob || null, paper: Object.assign(this.blank().paper, d.paper), ep: Object.assign(this.blank().ep, d.ep, { id: d.id }) });
    this.loadVideo(out); // 上次合成的成片还在这台设备上：把文件取回来
    if (d.pendingSong) this.pendingMeta = d.pendingSong;
    return out;
  },
  /** 本机合成的成片：文件在 IndexedDB，地址每次打开页面要重新生成 */
  loadVideo(d) {
    const v = d.video;
    if (!v || !v.local || !v.key) return;
    IDB.get(v.key).then((blob) => {
      if (this.draft !== d || !d.video) return;
      if (blob) { v.url = URL.createObjectURL(blob); if ($('#studio').classList.contains('on')) this.renderAll(); }
      else { d.video = null; this.saveNow(); }
    }).catch(() => {});
  },

  /* ---------- 整体渲染 ---------- */
  renderAll() {
    const a0 = document.activeElement, was = a0 && a0 !== document.body && $('#studioBody').contains(a0) ? selOf(a0) : ''; // 重画之前记下键盘停在那个按钮上，画完送回去（不然每点一下，键盘焦点就掉了）
    this.renderPills();
    document.body.classList.toggle('studio-busy', !!(this.auto && this.auto.on)); // 顶栏的「创作」上亮个小点
    this.syncTitle(); this.checkPrep();
    $('#studioBody').innerHTML = `
      ${this.guideHTML()}
      <div class="st-grid">
        ${this.paperHTML()}${this.styleHTML()}${this.songHTML()}
        <div class="card st-savebox">${this.saveHTML()}</div>
        ${this.videoHTML()}
      </div>
      <section class="st-works">
        <div class="song-list-h"><h2>我的作品</h2><small>${Works.list.length} 集</small><button class="mini-b st-import" data-act="work-import">${icon('up', 13)}导入作品</button></div>
        ${this.worksHTML()}
      </section>
      <input type="file" id="stPdf" accept="application/pdf,.pdf" hidden>
      <input type="file" id="stImport" accept="application/json,.json" hidden>`;
    $$('#studioBody .st-f textarea').forEach((t) => fitArea(t)); // 多行输入框跟着内容长高
    if (was) { const again = $('#studioBody').querySelector(was); if (again && again.focus) { try { again.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } } }
    const picked = $('.sty-row .sty.on'); if (picked && picked.parentElement.scrollWidth > picked.parentElement.clientWidth) picked.parentElement.scrollLeft = Math.max(0, picked.offsetLeft - picked.parentElement.offsetLeft - 6); // 选中的画面风格挪到看得见的地方
    // 整页都认拖拽：拖进来 PDF 就读论文，拖进来 .json 就导入作品
    const pg = $('#studio');
    if (pg && !pg._drop) { pg._drop = true; pg.addEventListener('dragover', (e) => e.preventDefault()); pg.addEventListener('drop', (e) => { e.preventDefault(); this.dropFile(e.dataTransfer); }); }
    if (this.composing && this.recCanvas) { const slot = $('#stCompSlot'); if (slot) slot.appendChild(this.recCanvas); } // 正在合成：把正在录的那块画布放回手机里（重画页面不会打断录制）
    this.renderPreview();
    this.syncAudioBar();
    const vid = $('#stVideoEl');
    if (vid) vid.onerror = () => this.setStatus('video', '成片取不到了：地址可能过期了。可以重新生成一条，或者换一个网络再试。', 'err'); // 在线的成片存在服务商那边，地址会过期
    if (vid) { vid.ondblclick = () => this.videoFS(); vid.onwebkitendfullscreen = () => this.videoFSOff(); } // 双击视频 = 全屏 / 退出；iPhone 上是视频自己全屏，结束时要把我这边的状态改回来
    if (this.vfs && !(document.fullscreenElement || document.webkitFullscreenElement)) this.theaterSync(); // 页面内全屏时页面重画了：重新放回顶层
    if (this.resumeJob) { const j = this.resumeJob; this.resumeJob = null; this.waitVideo(j); }
    if (this.auto && this.auto.on) this.startAutoClock();
  },

  dropFile(dt) {
    const f = dt && dt.files && dt.files[0];
    if (!f) return;
    if (/pdf$/i.test(f.name) || f.type === 'application/pdf') this.readPDF(f);
    else if (/json$/i.test(f.name)) this.importFile(f);
    else toast('只认 PDF 或作品文件（.json）');
  },

  renderPills() {
    const box = $('#keyPills');
    if (!box) return;
    const pill = (ok, name, tab, opt) => `<button class="st-pill${ok ? ' ok' : opt ? '' : ' warn'}" data-act="keys" data-tab="${tab}"><i></i>${name}${ok ? '' : opt ? ' · 可选，未配置' : ' · 未配置'}</button>`;
    const musicName = Music.ready() ? '歌曲生成 · ' + ((MUSIC_PRESETS[Music.cfg.provider] || {}).label || '自定义') : '歌曲生成';
    const vp = Video.P(), videoName = '视频生成模型' + (Video.ready() ? ' · ' + (vp.direct ? vp.short : Video.cfg.model || vp.short) : '');
    const saved = !!Works.get(this.draft.id), d = this.draft;
    const dirty = !saved && !!(d.paper.title || d.paper.abstract || d.paper.text || d.ep.title_zh || d.ep.lyrics || this.hasScript());
    box.innerHTML = pill(AI.ready(), '文本模型 · ' + ((LLM_PRESETS[AI.cfg.provider] || {}).label || '自定义'), 'llm') + pill(Video.ready(), videoName, 'video') + pill(Music.ready(), musicName, 'music', true)
      + (saved || dirty ? `<button class="st-pill ghost" data-act="new">${icon('plus', 13)}${!saved && Date.now() - this.newArm < 3500 ? '这份还没保存，再点一次就重开' : '新做一集'}</button>` : '');
  },

  /* ---------- ① 论文 ---------- */
  paperHTML() {
    const p = this.draft.paper, b = !!this.busy.script, done = this.hasScript();
    return `<section class="card st-step st-paper${b ? ' busy' : ''}">
      <div class="st-no">①</div><h2 class="st-h">论文</h2>
      <label class="st-f"><span>arXiv 链接或编号 <i>选填，用来挂原文链接</i></span><input data-f="paper.arxiv" value="${esc(p.arxiv)}" placeholder="arxiv.org/abs/1706.03762"></label>
      <div class="seg">
        <button class="${p.mode !== 'pdf' ? 'on' : ''}" data-act="paper-mode" data-mode="paste">粘贴摘要</button>
        <button class="${p.mode === 'pdf' ? 'on' : ''}" data-act="paper-mode" data-mode="pdf">上传 PDF</button>
      </div>
      ${p.mode === 'pdf' ? `<label class="st-drop" for="stPdf">${icon('doc', 26)}<span>${p.text ? '换一个 PDF' : '把论文 PDF 拖到这里，或点此选择'}<br><small>只在这台设备上读取，不会上传</small></span></label>` : ''}
      ${p.text ? `<p class="st-ok">${icon('check', 14)}已读取约 ${p.text.length.toLocaleString('zh-CN')} 字正文 <button data-act="pdf-clear">清除</button></p>` : ''}
      <label class="st-f"><span>论文原标题</span><input data-f="paper.title" value="${esc(p.title)}" placeholder="Attention Is All You Need"></label>
      <label class="st-f"><span>摘要${p.text ? ' <i>已有正文，可以不填</i>' : ''}</span><textarea data-f="paper.abstract" rows="${p.text ? 3 : 6}" placeholder="把 arXiv 摘要页的 Abstract 贴进来">${esc(p.abstract)}</textarea></label>
      <div class="st-row3">
        <label class="st-f"><span>作者</span><input data-f="paper.authors" value="${esc(p.authors)}" placeholder="选填"></label>
        <label class="st-f"><span>年份</span><input data-f="paper.year" data-num value="${esc(p.year)}" placeholder="2026"></label>
        <label class="st-f"><span>发表</span><input data-f="paper.venue" value="${esc(p.venue)}" placeholder="选填"></label>
      </div>
      ${b ? `<button class="st-cancel" data-act="gen-cancel">停止</button>` : `<button class="st-mini st-step-link" data-act="gen-script">${icon('spark', 12)}${done ? '重写讲解和歌词' : '只想先看讲解？先写一版'}</button>`}
      ${!done && !p.title && !p.abstract && !p.text ? `<button class="st-link" data-act="sample">${icon('spark', 12)}手边没有论文？用一篇示例试一试</button>` : ''}
      <p class="st-status ${this.statusType.script || ''}" id="stStatusScript">${this.status.script || (AI.ready() ? '讲解和分镜会自动写好，不用手改：选好风格点「开始生成」就行。' : '要先填一个文本模型的 Key（上面第一个胶囊）。')}</p>
      <button class="st-mini st-jump" data-act="jump-auto">下一步：选风格、开始生成 ↓</button>
    </section>`;
  },

  async readPDF(file) {
    if (!file) return;
    this.busy.script = true; this.status.script = '正在读取 PDF…'; this.statusType.script = '';
    this.renderAll();
    try {
      const text = await PDF.text(file);
      if (!text || text.length < 200) throw new Error('这个 PDF 里读不出文字（可能是扫描版）');
      const p = this.draft.paper;
      p.text = text; p.mode = 'pdf';
      if (!p.title) p.title = (text.split('\n').map((x) => x.trim()).find((x) => x.length > 12 && x.length < 200) || '').slice(0, 160);
      this.status.script = `读到了约 ${text.length.toLocaleString('zh-CN')} 字正文，可以开始了`;
    } catch (e) {
      this.status.script = 'PDF 读不出来：' + (e && e.message ? e.message : '未知原因'); this.statusType.script = 'err';
    }
    this.busy.script = false;
    this.renderAll();
  },

  /* ---------- 第一次来的三步说明 ---------- */
  /** 填过 Key、或者已经有作品之后就不显示了 */
  guideHTML() {
    if (AI.ready() || Video.ready() || Works.list.length) return '';
    return `<div class="st-guide"><b>第一次来？三步做出第一条视频</b><ol>
      <li>${icon('helmet', 14)}填 Key：点上面两个胶囊，文本模型、视频模型各填一个</li>
      <li>${icon('doc', 14)}贴论文：把 arXiv 摘要页的 Abstract 贴进来，或者拖一个 PDF 进来</li>
      <li>${icon('spark', 14)}选好风格，点「开始生成」，剩下的宇宙狗来做</li></ol>
      <span>手边没有论文？<button data-act="sample">用一篇示例试一试</button></span></div>`;
  },

  /* ---------- 风格 ---------- */
  /** 画面风格选的哪一个：auto（跟着论文走）/ 预设的 id / custom（自己写）。老稿子只存了一段文字：有文字就当是自己写的 */
  vstyleId(d = this.draft) { return d.videoStyleId || (d.videoStyle ? 'custom' : 'auto'); },
  /** 歌要做成什么样：套了已有歌曲就照那一首（曲风、速度、每行字数）；否则按选的音乐风格；都没选就让模型自己定 */
  musicWant() {
    const d = this.draft, tpl = d.songTemplate ? Data.byId(d.songTemplate) : null;
    if (tpl && tpl.lyrics && Array.isArray(tpl.lyrics.lines) && tpl.lyrics.lines.length) return { name: String(tpl.lyrics.style || '').replace(/\s*·\s*\d+\s*BPM/i, ''), style: tpl.lyrics.style, bpm: tpl.lyrics.bpm, beat: tpl.lyrics.beat, template: { title: tpl.lyrics.title || tpl.title_zh, lines: tpl.lyrics.lines } };
    const p = MUSIC_STYLES.find((s) => s.id === d.musicStyleId);
    return p ? { name: p.name, style: `${p.name} · ${p.bpm} BPM`, bpm: p.bpm, beat: p.beat, mood: p.mood } : {};
  },
  styleHTML() {
    const d = this.draft, vid = this.vstyleId(), tpl = d.songTemplate ? Data.byId(d.songTemplate) : null, ms = MUSIC_STYLES.find((s) => s.id === d.musicStyleId);
    const groups = {};
    Data.list.forEach((e) => { if (e.lyrics && e.lyrics.lines && e.lyrics.lines.length) (groups[e.album] = groups[e.album] || []).push(e); });
    const opts = Object.keys(groups).map((a) => `<optgroup label="${esc((ALBUMS[a] || {}).title || '星球')}">${groups[a].map((e) => `<option value="${esc(e.id)}"${tpl && e.id === tpl.id ? ' selected' : ''}>《${esc(e.lyrics.title || e.title_zh)}》· ${esc(String(e.lyrics.style || '').replace(/\s*·\s*\d+\s*BPM/i, ''))}</option>`).join('')}</optgroup>`).join('');
    const cur = VIDEO_STYLES.find((s) => s.id === vid), lock = !!tpl;
    const stale = d.ep.lyrics && d.stamps && d.stamps.script && d.stamps.script !== this.stampScript();
    return `<section class="card st-step st-style">
      <div class="st-no">②</div><h2 class="st-h">风格 <small>画面和音乐分开选</small></h2>
      <div class="sty-lab"><b>画面风格</b><i>每一镜的画面照着它出</i></div>
      <div class="sty-row" role="radiogroup" aria-label="画面风格">
        <button class="sty${vid === 'auto' ? ' on' : ''}" data-act="vstyle" data-id="auto" role="radio" aria-checked="${vid === 'auto'}" title="按论文的主题自动发挥"><span class="sty-sw sty-sw-auto"></span><b>跟着论文走</b></button>
        ${VIDEO_STYLES.map((s) => `<button class="sty${vid === s.id ? ' on' : ''}" data-act="vstyle" data-id="${s.id}" role="radio" aria-checked="${vid === s.id}" title="${esc(s.desc)}"><span class="sty-sw" style="--c1:${s.c[0]};--c2:${s.c[1]};--c3:${s.c[2]}"></span><b>${esc(s.name)}</b></button>`).join('')}
        <button class="sty${vid === 'custom' ? ' on' : ''}" data-act="vstyle" data-id="custom" role="radio" aria-checked="${vid === 'custom'}" title="自己写一段给视频模型的风格描述"><span class="sty-sw sty-sw-custom"></span><b>自己写</b></button>
      </div>
      ${vid === 'custom' ? `<label class="st-f"><span>画面风格 <i>给视频模型看</i></span><input data-f="videoStyle" value="${esc(d.videoStyle)}" placeholder="比如：深色科幻、蓝色光晕、纸片拼贴"></label>` : `<p class="sty-note">${esc(vid === 'auto' ? '按论文的主题自动发挥：讲太空就偏星空，讲生物就偏显微。' : (cur ? cur.desc : ''))}</p>`}
      <div class="sty-lab"><b>音乐风格</b><i>伴奏和歌词的语气跟着它走</i></div>
      <div class="sty-row pills" role="radiogroup" aria-label="音乐风格">
        <button class="msty${!ms ? ' on' : ''}" data-act="mstyle" data-id="auto" role="radio" aria-checked="${!ms}"${lock ? ' disabled' : ''}>跟着论文走</button>
        ${MUSIC_STYLES.map((s) => `<button class="msty${ms && ms.id === s.id ? ' on' : ''}" data-act="mstyle" data-id="${s.id}" role="radio" aria-checked="${!!(ms && ms.id === s.id)}" title="${esc(s.desc)}"${lock ? ' disabled' : ''}>${esc(s.name)}</button>`).join('')}
      </div>
      <p class="sty-note">${esc(tpl && tpl.lyrics ? `套着《${tpl.lyrics.title || tpl.title_zh}》来写：${String(tpl.lyrics.style || '').replace(/\s*·\s*\d+\s*BPM/i, '')} · ${tpl.lyrics.bpm} BPM` : ms ? `${ms.name} · ${ms.bpm} BPM · ${ms.desc}` : '让模型按论文的内容自己挑曲风。')}</p>
      <div class="st-f st-tpl"><span>套用已有歌曲 <i>照那一首的段落和字数填词，曲风、速度也照它</i></span>
        <span class="st-tpl-row"><select data-f="songTemplate"><option value="">不套用</option>${opts}</select>${tpl && tpl.lyrics ? `<button class="st-mini" data-act="tpl-play" data-id="${esc(tpl.id)}">${icon('play', 12)}听原曲</button>` : ''}</span></div>
      ${stale ? `<p class="sty-note st-stale">${icon('spark', 12)}论文或风格改过了，讲解和歌词要重写才跟着变。点「补上差的部分」就会自动重写。</p>` : ''}
    </section>`;
  },

  /* ---------- 一键生成 ---------- */
  /** 每一步当时用的「输入」长什么样。拿来比较：输入变了，这一步就要重做 */
  stampScript() { const d = this.draft, m = this.musicWant(); return JSON.stringify([d.paper.title, d.paper.abstract, d.paper.text, m.name || '', m.bpm || 0, m.beat || '', m.template ? m.template.lines : null]); },
  stampVideo() { const d = this.draft; return JSON.stringify([d.ep.scenes, d.videoStyle]); },
  stampAudio() { const d = this.draft, L = d.ep.lyrics; return JSON.stringify([L && L.lines, L && L.title, L && L.bpm, L && L.beat, d.songPrompt, d.songGender]); },
  /** 这一次要做什么：哪一步的输入变了、或者还没有结果，哪一步就要做；没变的跳过（比如只换了画面风格，就只重做视频） */
  plan(force) {
    const d = this.draft, s = d.stamps || {}, has = (k) => !!s[k], canSong = Music.ready() && d.autoSong !== false, why = {};
    const script = !!force || !this.hasScript() || (has('script') && s.script !== this.stampScript() && (why.script = '论文或风格改过了', true));
    const video = !!force || !d.video || script || (has('video') && s.video !== this.stampVideo() && (why.video = '画面风格换了', true));
    const song = !!force ? canSong : canSong && !!(d.ep.lyrics && d.ep.lyrics.lines) && (script || !d.ep.audio || (has('audio') && s.audio !== this.stampAudio() && (why.song = '歌词换了', true)));
    if (script && !why.script) why.script = '还没写';
    if (video && !why.video) why.video = d.video ? '讲解重写了' : '还没出片';
    if (song && !why.song) why.song = d.ep.audio ? '歌词重写了' : '还没配';
    return { script, video, song, why };
  },
  autoHTML() {
    const d = this.draft, a = this.auto, run = !!(a && a.on), plan = run ? a.plan : this.plan(false), canSong = Music.ready(), names = { script: '写讲解', video: '出画面', song: '配歌', save: '存进星球' };
    const est = { script: '约 1 分钟', video: '3～10 分钟', song: '1～3 分钟', save: '马上' }, num = { script: '1', video: '2', song: '3', save: '4' };
    const todo = [plan.script && '写讲解和歌词', plan.video && '出画面、录成一条', plan.song && '配一首唱出来的歌'].filter(Boolean);
    const seq = run ? ['script', 'video', 'song', 'save'].filter((k) => k === 'save' || a.plan[k]) : []; // 这次要做的步骤（不做的那些不算进「第几步」）
    const st = (k) => {
      if (run) return k === a.step ? 'on' : a.done.includes(k) ? 'done' : a.plan[k] === false ? 'skip' : 'wait';
      if (k === 'save') return todo.length ? 'wait' : 'done';
      if (k === 'song' && (!canSong || d.autoSong === false)) return 'skip';
      return plan[k] ? 'wait' : 'done';
    };
    const ic = (k) => { const s = st(k); return s === 'done' ? icon('check', 12) : s === 'skip' ? '—' : s === 'on' ? '' : num[k]; };
    const tip = (k) => { const s = st(k); if (s === 'on') return '<span data-auto-time>0:00</span>'; if (s === 'skip') return k === 'song' ? (canSong ? '这次不配' : '合成伴奏') : '不用做'; if (s === 'done') return '好了'; return est[k]; };
    const why = plan.why || {};
    const sum = run
      ? (this.composing ? '正在把画面、字幕和解说录成一条视频。请让这个页面留在前台，别切走、别最小化。' : `正在做第 ${seq.indexOf(a.step) + 1} 步，共 ${seq.length} 步。可以去别的页面，做好了会提醒你。`)
      : todo.length
        ? `这次会：${[plan.script && `<b>写讲解</b>${why.script ? `<em>（${esc(why.script)}）</em>` : ''}`, plan.video && `<b>出画面</b>${why.video ? `<em>（${esc(why.video)}）</em>` : ''}`, plan.song && `<b>配歌</b>${why.song ? `<em>（${esc(why.song)}）</em>` : ''}`, '<b>存进星球</b>'].filter(Boolean).join(' → ')}。`
        : '讲解、成片、歌曲都是最新的。改了论文、风格或歌词，这里会只补做变了的那一步。';
    const msg = run ? '' : (this.status.auto || (todo.length ? `${this.hasScript() ? '视频模型会按镜出 ' + d.ep.scenes.length + ' 段画面' : '讲解写好后，视频模型会按镜出 7～9 段画面'}，大约要 ${plan.song ? '5～15' : '3～10'} 分钟，按它的计费标准收费${plan.song ? '，歌曲按首计费' : ''}。做完自动存进「我的星球」。` : '想全部重来一遍，点下面的「全部重做」。'));
    return `<div class="st-gen${run ? ' on' : ''}" id="stAuto">
      <h2 class="st-h">一键生成 <small>${run ? '正在做' : todo.length ? '要做 ' + todo.length + ' 步' : '都是最新的'}</small></h2>
      <p class="st-auto-sub">${sum}</p>
      <div class="st-steps">${Object.keys(names).map((k) => `<div class="st-stp ${st(k)}" data-stp="${k}"><i>${ic(k)}</i><b>${names[k]}</b><small>${tip(k)}</small></div>`).join('')}</div>
      <div class="st-gen-row">${run
        ? `<button class="cta st-cta" data-act="auto" disabled>${icon('spark', 18)}正在做…</button><button class="st-mini" data-act="auto-stop">先停下来</button>`
        : `<button class="cta st-cta" data-act="auto"${todo.length ? '' : ' disabled'}>${icon('spark', 18)}${todo.length ? this.ctaLabel() : '都是最新的'}</button>${todo.length ? '' : '<button class="st-mini" data-act="auto-force">全部重做</button>'}`}</div>
      ${canSong ? `<label class="st-auto-opt"><input type="checkbox" data-f="autoSong"${d.autoSong !== false ? ' checked' : ''}><i></i>顺便配一首唱出来的歌（歌曲模型按首计费）</label>` : '<p class="sty-note">没填歌曲生成的 Key 也行：这一集照样有歌曲版（念白 + 合成伴奏），不花钱。想要真唱的，点上面的「歌曲生成」胶囊。</p>'}
      ${!run && this.autoRun ? `<div class="st-resume">${icon('spark', 13)}<span>上次做到一半，页面关掉了。${this.prepSaved === 2 ? '已经出来的画面还在，接着做不会重复生成。' : ''}</span><button class="st-mini" data-act="auto">接着做</button></div>` : ''}
      <p class="st-status ${run ? '' : this.statusType.auto || ''}" id="stStatusAuto">${msg}</p>
      ${!run && d.video ? `<div class="st-done-act"><button class="ghost-b" data-act="play">${icon('play', 14)}去舞台里看</button><button class="ghost-b" data-act="video-dl">${icon('download', 14)}下载成片</button></div>` : ''}
    </div>`;
  },
  /** 「一键生成」的按钮上写什么：已经有讲解或成片了，再做就是把差的那几步补上 */
  ctaLabel() { return this.draft.video || this.hasScript() ? '补上差的部分' : '开始生成'; },
  /** 标签页标题上顺带写一句进度：人切到别的标签页、别的软件，也看得见做到哪了 */
  title(text) { document.title = text ? text + ' · 宇宙狗' : BASE_TITLE; },
  /** 做好了（或者没做完）：标题上亮一下，人回到这个页面几秒后改回去 */
  titleDone(text) {
    this.title(text);
    const back = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', back); clearTimeout(tm); this.title(''); };
    const tm = setTimeout(back, 6000);
    document.addEventListener('visibilitychange', back);
  },
  syncTitle() {
    const a = this.auto, step = { script: '正在写讲解', video: '正在出画面', song: '正在配歌', save: '正在保存' };
    this.title(a && a.on ? '⏳ ' + (this.composing ? '正在录成一条视频' : step[a.step]) + '…' : this.busy.video ? '⏳ 出片中…' : this.busy.song ? '⏳ 配歌中…' : '');
  },
  /**
   * 一条龙：写讲解和歌词 → 出画面、录成一条 → 配歌 → 存进「我的星球」。已经是最新的步骤直接跳过；force：全部重做。
   * 哪一步没做成都不丢东西：配歌是可选的，没配成也把做好的存起来；出画面没成，先把写好的讲解版存起来。
   * 处理好原因（比如换了 Key）再点一次按钮，只补做没做成的那一步 */
  async autoAll(force) {
    if (this.auto && this.auto.on) return;
    const d = this.draft;
    if (!AI.ready()) { this.openKeys('llm'); toast('先填一个文本模型的 Key'); return; }
    if (!Video.ready()) { this.openKeys('video'); toast('再填一个视频生成模型的 Key'); return; }
    const need = (f, text) => { const el = $('[data-f="' + f + '"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } }, 350); } toast(text); };
    if (!(d.paper.abstract || '').trim() && !d.paper.text) return need('paper.abstract', '先粘贴论文摘要，或者上传 PDF');
    if (!(d.paper.title || '').trim() && !d.paper.text) return need('paper.title', '填一下论文原标题');
    if (Video.direct() && !Composer.supported()) { this.status.auto = '这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试。'; this.statusType.auto = 'err'; this.renderAll(); return; }
    const plan = force ? { script: true, video: true, song: Music.ready() && d.autoSong !== false, why: {} } : this.plan(false);
    if (!plan.script && !plan.video && !plan.song) { this.status.auto = '这一集是最新的，不用重做。'; this.statusType.auto = ''; this.renderAll(); return; }
    if (force) { this.prep = null; Prep.clear(d.id); } // 全部重做：画面也重新生成，不吃上次的料
    this.stopPreview();
    this.auto = { on: true, step: 'script', done: [], plan, started: Date.now(), t0: Date.now() };
    this.autoRun = { on: true, at: Date.now() };
    this.status.auto = ''; this.statusType.auto = '';
    this.saveNow(); this.renderAll();
    const names = { script: '写讲解', video: '出画面', song: '配歌', save: '保存' }, title = () => '「' + d.ep.title_zh + '」';
    for (const st of ['script', 'video', 'song', 'save']) {
      if (!this.auto || !this.auto.on) break;
      if (st !== 'save' && !this.auto.plan[st]) continue;
      this.auto.step = st; this.auto.t0 = Date.now(); this.saveNow(); this.renderAll();
      const ok = st === 'save' ? this.auto_save() : await this['auto_' + st]();
      if (!this.auto) break;
      if (!ok) {
        this.auto.on = false;
        if (!this.auto.stopped) {
          this.auto.failed = st; this.auto.why = this.status[st] || '没做成';
          if (st === 'song') { this.auto.step = 'save'; this.auto_save(); } // 歌是可选的：没配成，做好的照样存进星球
          else if (st === 'video' && this.hasScript()) { this.auto.step = 'save'; this.auto.saved = this.auto_save(); } // 画面没出来：先别丢了写好的讲解
        }
        break;
      }
      this.auto.done.push(st);
    }
    this.stopAutoClock();
    const a = this.auto;
    if (a && a.on) {
      a.on = false; a.finished = Date.now();
      this.status.auto = `${title()}做好了，已经存进「我的星球」。`; this.statusType.auto = 'ok';
      if (App.view !== 'studio') toast(`${title()}做好了，已经存进「我的星球」`);
      this.titleDone('✓ 做好了');
    } else if (a && a.stopped) { this.status.auto = `停下来了。之后点「${this.ctaLabel()}」，就从停下的地方接着做。`; this.statusType.auto = ''; }
    else if (a && a.failed) {
      this.statusType.auto = 'err';
      if (a.failed === 'song') {
        this.status.auto = `${title()}做好了，已经存进「我的星球」。只是歌没配成：${a.why} 想再试，点「补上差的部分」只会重做配歌。`;
        if (App.view !== 'studio') toast(`${title()}做好了，只是歌没配成`);
      } else this.status.auto = `在「${names[a.failed]}」这一步停下了：${a.why} ${a.saved ? '写好的讲解版已经先存进「我的星球」。' : ''}处理好之后，点「${this.ctaLabel()}」就从这一步接着做。`;
      this.titleDone('⚠ 没做完，回来看看');
    }
    this.autoRun = null;
    this.saveNow(); this.renderAll();
  },
  autoStop() {
    if (!this.auto || !this.auto.on) return;
    this.auto.on = false; this.auto.stopped = true;
    if (this.ctrl) this.ctrl.abort();
    if (this.ctrlVideo) this.ctrlVideo.abort();
  },
  async auto_script() { return this.genScript(); },
  /** 录到一半页面被切走了（浏览器不再给它出画面，录制停了）：人一回来就自动接着录。画面和配音都备好了，不花钱 */
  async auto_video() {
    const d = this.draft;
    await this.genVideo();
    if (d.video || !this.auto || !this.auto.on) return !!d.video;
    if (this.videoErr !== 'VisibilityError' || !this.prepOK(d) || !document.hidden) return false; // 页面就在前台却录不出画面（个别的内嵌浏览器）：等下去也没用，照出错处理
    this.status.auto = '录到一半，页面不在前台，停了。回到这个页面会自动接着录。'; this.statusType.auto = ''; this.renderAll();
    await new Promise((res) => { const on = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', on); res(); }; document.addEventListener('visibilitychange', on); });
    if (!this.auto || !this.auto.on) return false;
    this.status.auto = ''; this.renderAll();
    await this.genVideo();
    return !!d.video;
  },
  async auto_song() {
    const d = this.draft, L = d.ep.lyrics;
    if (!L || !L.lines.some((p) => p.join(''))) { this.status.song = '歌词没写出来，这一步先跳过（歌曲版用合成伴奏）。'; return true; }
    if (!Music.ready()) return true;
    await this.genSong();
    if (!this.pendingAudio) return false;
    await this.usePendingSong();
    return !!d.ep.audio;
  },
  auto_save() { const ok = this.persist(false); if (ok) this.status.save = `自动存进了「我的星球」，现在共 ${Works.list.length} 集。`; return ok; },
  startAutoClock() {
    clearInterval(this.autoTimer);
    const tick = () => { if (!this.auto || !this.auto.on) return; const el = $('[data-auto-time]'); if (el) el.textContent = fmtDur((Date.now() - this.auto.t0) / 1000) + ' · 共 ' + fmtDur((Date.now() - this.auto.started) / 1000); };
    this.autoTimer = setInterval(tick, 1000); tick();
  },
  stopAutoClock() { clearInterval(this.autoTimer); this.autoTimer = 0; },

  /* ---------- 生成 ---------- */
  setStatus(key, text, type) {
    this.status[key] = text; this.statusType[key] = type || '';
    const el = $('#stStatus' + key[0].toUpperCase() + key.slice(1));
    if (el) { el.textContent = text; el.className = 'st-status ' + (type || ''); }
  },

  /** 讲解写好了没有（空白的新稿只有一空一尾两镜） */
  hasScript() { return this.draft.ep.scenes.length > 2; },

  /** 写讲解和分镜，接着写歌词。返回有没有写出讲解 */
  async genScript() {
    if (this.busy.script || this.busy.pdf) return false;
    if (!AI.ready()) { this.openKeys('llm'); toast('先填一个文本模型的 Key'); return false; }
    const p = this.draft.paper;
    if (!(p.abstract || '').trim() && !p.text) { toast('先粘贴论文摘要，或者上传 PDF'); return false; }
    if (!(p.title || '').trim() && !p.text) { toast('填一下论文原标题'); return false; }
    this.busy.script = true; this.ctrl = new AbortController();
    const stamp = this.stampScript();
    this.renderAll();
    let ok = false, noLyrics = false, hadVideo = !!this.draft.video;
    try {
      let n = 0;
      const tick = (s) => { if (s.length - n > 60) { n = s.length; this.setStatus('script', `读论文、写分镜… 已写 ${n} 字`); } };
      const out = await AI.script(p, { signal: this.ctrl.signal, onToken: tick });
      this.dropVideo(this.draft); // 讲解换了，之前的那条视频就对不上了（本机合成的旧文件一起删掉，别占地方）
      Object.assign(this.draft.ep, out, { id: this.draft.id, album: 'mine' });
      this.sel = 0; ok = true;
      this.draft.stamps = Object.assign({}, this.draft.stamps, { script: stamp, video: '', audio: '' }); // 讲解换了：视频和歌都要跟着重来
      Prep.clear(this.draft.id); // 上次备好的画面、配音也对不上了
      this.setStatus('script', '分镜好了，接着写歌词…');
      try { this.draft.ep.lyrics = await AI.lyrics(p, this.draft.ep, { signal: this.ctrl.signal, onToken: tick, music: this.musicWant() }); }
      catch (e) { if (e && e.name === 'AbortError') throw e; this.draft.ep.lyrics = null; noLyrics = true; }
    } catch (e) {
      if (e && e.name === 'AbortError') this.setStatus('script', '已取消');
      else { this.setStatus('script', '没生成出来：' + sayErr(e), 'err'); toast('生成失败，看看提示或换个模型'); }
    }
    if (ok) {
      if (noLyrics) this.setStatus('script', '讲解写好了，歌词没写出来：可以在「歌曲」里重写。', 'err');
      else if (hadVideo) this.setStatus('script', '讲解重新写过了，之前的那条视频不再对应，要重新生成。', 'ok');
      else this.setStatus('script', this.auto && this.auto.on ? '讲解和分镜写好了。' : '讲解和分镜写好了，不用手改。点「补上差的部分」接着出画面、配歌；也可以先在右边一镜一镜地看。', 'ok');
    }
    this.busy.script = false; this.ctrl = null;
    this.autosave(); this.renderAll();
    return ok;
  },

  async genLyrics() {
    if (this.busy.script || !AI.ready()) { if (!AI.ready()) this.openKeys('llm'); return; }
    const p = this.draft.paper;
    if (!(p.abstract || p.text)) { toast('先有论文摘要或正文，才能写歌词'); return; }
    this.busy.script = true; this.ctrl = new AbortController(); this.status.song = '写歌词…'; this.renderAll();
    try {
      this.draft.ep.lyrics = await AI.lyrics(p, this.draft.ep, { signal: this.ctrl.signal, music: this.musicWant() });
      this.setStatus('song', '歌词换了一版，可以接着生成真歌。', 'ok');
    } catch (e) {
      if (!(e && e.name === 'AbortError')) this.setStatus('song', '歌词没写出来：' + sayErr(e), 'err');
    }
    this.busy.script = false; this.ctrl = null;
    this.autosave(); this.renderAll();
  },

  /* ---------- ③ 歌曲 ---------- */
  songHTML() {
    const ep = this.draft.ep, ok = Music.ready(), has = !!(ep.audio && ep.audio.url), b = !!this.busy.song, L = ep.lyrics;
    const head = `<section class="card st-step st-song${b ? ' busy' : ''}"><h2 class="st-h">歌曲 <small>可选 · 想单独换歌时用</small></h2>`;
    const lyr = L
      ? `<details class="st-lyr"><summary>${icon('song', 13)}歌词 ·《${esc(L.title || ep.title_zh)}》<i>${esc(L.style || '')}</i></summary><pre>${esc(lyricsText(L))}</pre><button class="st-mini" data-act="gen-lyrics">${icon('spark', 12)}换一版歌词</button></details>`
      : `<button class="st-mini st-lyr" data-act="gen-lyrics">${icon('spark', 12)}写歌词</button>`;
    if (!ok) return head + `<p class="st-tip">不填也可以：这一集照样有歌曲版（浏览器念白 + 合成伴奏）。填了 Key，才会生成一首真正唱出来的歌。</p>
      ${lyr}<button class="ghost-b st-cta" data-act="keys" data-tab="music">配置歌曲生成 Key</button><p class="st-status ${this.statusType.song || ''}" id="stStatusSong">${this.status.song || ''}</p></section>`;
    return head + `
      <label class="st-f"><span>风格提示 <i>给歌曲模型看，可留空</i></span><input data-f="songPrompt" value="${esc(this.draft.songPrompt)}" placeholder="按曲风自动生成"></label>
      <label class="st-f"><span>人声</span><select data-f="songGender"><option value=""${this.draft.songGender ? '' : ' selected'}>自动</option><option value="male"${this.draft.songGender === 'male' ? ' selected' : ''}>男声</option><option value="female"${this.draft.songGender === 'female' ? ' selected' : ''}>女声</option></select></label>
      ${lyr}
      <button class="cta st-cta" data-act="gen-song" ${b || !ep.lyrics ? 'disabled' : ''}>${icon('song', 18)}${b ? '生成中…' : has ? '重新生成歌曲' : '生成歌曲'}</button>
      ${b ? `<button class="st-cancel" data-act="gen-cancel">取消</button>` : ''}
      <p class="st-status ${this.statusType.song || ''}" id="stStatusSong">${this.status.song || '按首计费，通常要 1~3 分钟。生成后先试听，满意再采用。'}</p>
      ${!ep.lyrics ? '<p class="st-tip">先有歌词，才能生成歌曲。</p>' : ''}
      ${this.pendingAudio ? this.audioHTML(this.pendingAudio, 'pend') : ''}${has && ep.audio.url !== (this.pendingAudio && this.pendingAudio.url) ? this.audioHTML(ep.audio, 'saved') : ''}</section>`;
  },

  audioHTML(a, kind) {
    return `<div class="st-audio" data-kind="${kind}" data-src="${esc(a.url)}">
      <button class="st-a-play" data-act="song-play" data-kind="${kind}" aria-label="${kind === 'pend' ? '试听' : '播放'}">${icon('play', 16)}</button>
      <div class="st-a-bar"><i style="width:${a.duration ? 100 * (this.player && this.player.src === a.url ? this.player.currentTime / a.duration : 0) : 0}%"></i></div>
      <span class="st-a-t">${a.duration ? fmtDur(a.duration) : '—'}</span>
      ${kind === 'pend' ? `<button class="st-mini lime" data-act="song-save">用这首</button>` : a.remote ? `<span class="st-tag">在线音频 · 约 30 天内有效</span>` : `<span class="st-tag">${icon('check', 12)}已存本机</span><button class="st-x" data-act="song-del" aria-label="不用这首歌">${icon('close', 14)}</button>`}
    </div>`;
  },

  /** 试听 / 停止 */
  togglePreview(kind) {
    const box = $(`.st-audio[data-kind="${kind}"]`), url = box && box.dataset.src;
    if (!url) return;
    if (this.player) { const same = this.player.src === url; this.stopPreview(); if (same) return; }
    const a = this.player = new Audio(url);
    a.onended = () => this.stopPreview();
    a.onerror = () => { // 在线的音频地址会过期；本机的文件可能被清掉了
      const it = kind === 'pend' ? this.pendingAudio : this.draft.ep.audio;
      this.stopPreview();
      this.setStatus('song', it && it.remote ? '这段音频存在服务商那边，地址过期了就取不回来（一般能放 30 天左右）。重新生成一次就行。' : '这段音频放不出来：文件可能已经不在了。重新生成一次，或者删掉这首歌。');
    };
    a.ontimeupdate = () => this.syncAudioBar();
    a.play().catch(() => { this.stopPreview(); toast('浏览器挡住了播放，再点一次'); });
    this.syncAudioBar();
  },
  stopPreview() { if (this.player) { this.player.pause(); this.player = null; } this.syncAudioBar(); },
  syncAudioBar() {
    $$('.st-audio').forEach((box) => {
      const on = this.player && this.player.src === box.dataset.src;
      box.classList.toggle('on', !!on);
      const btn = $('.st-a-play', box), bar = $('.st-a-bar i', box), t = $('.st-a-t', box);
      if (btn) btn.innerHTML = icon(on ? 'pause' : 'play', 16);
      const dur = this.player && on ? this.player.duration : 0;
      if (bar && dur) bar.style.width = (100 * this.player.currentTime / dur) + '%';
      if (t && on && dur) t.textContent = fmtDur(this.player.currentTime) + ' / ' + fmtDur(dur);
    });
  },

  async genSong() {
    if (this.busy.song) return;
    if (!Music.ready()) { this.openKeys('music'); return; }
    const L = this.draft.ep.lyrics;
    if (!L || !L.lines.some((p) => p.join(''))) { toast('先写好歌词'); return; }
    this.stopPreview();
    this.busy.song = true; this.ctrl = new AbortController(); this.songStamp = this.stampAudio();
    this.renderAll();
    try {
      const a = await Music.generate({
        title: L.title, lines: L.lines, style: this.draft.songPrompt || L.style, bpm: L.bpm, beat: L.beat, gender: this.draft.songGender,
        seconds: Math.round(6 + L.lines.length * L.lineSecs + 4), signal: this.ctrl.signal,
        onStatus: (s) => this.setStatus('song', s),
      });
      this.pendingAudio = Object.assign(a, { url: a.blob ? URL.createObjectURL(a.blob) : a.remoteUrl });
      if (a.blob) { a.key = 'song-pending:' + this.draft.id; IDB.set(a.key, a.blob).catch(() => { a.key = ''; }); } // 花了钱的歌先存进本机：这会儿页面关了，回来还在
      this.saveNow();
      this.setStatus('song', a.sections && a.sections.length ? '歌好了，歌词时间也对齐了。试听满意就「用这首」。' : '歌好了。试听满意就「用这首」。', 'ok');
    } catch (e) {
      if (e && e.name === 'AbortError') this.setStatus('song', '已取消');
      else { this.setStatus('song', '没生成出来：' + sayErr(e), 'err'); toast('歌曲生成失败'); }
    }
    this.busy.song = false; this.ctrl = null;
    this.renderAll();
  },

  /** 试听满意，用这首：存进作品（文件放进本机存储）。换了别的稿子才来用的（带着没采用的歌点了「编辑」）：落在原来那一集上，不丢 */
  async usePendingSong() {
    const a = this.pendingAudio, d = this.draft, stamp = this.songStamp || this.stampAudio();
    if (!a) return;
    this.stopPreview(); this.pendingAudio = null;
    try {
      await Works.setAudio(d, { blob: a.blob, remoteUrl: a.remoteUrl, duration: a.duration, sections: a.sections, provider: a.provider || Music.cfg.provider });
      if (a.key) IDB.del(a.key).catch(() => {});
      d.stamps = Object.assign({}, d.stamps, { audio: stamp });
      this.status.song = a.blob ? '已采用这首歌，音频存在这台设备上。' : '已采用这首歌。音频在服务商那边，约 30 天内有效。';
      this.statusType.song = 'ok';
      if (this.draft === d) this.persist(false);
    } catch (e) { this.pendingAudio = a; toast('音频存不进本机浏览器：' + sayErr(e, '多半是存储空间满了')); }
  },
  /** 上次生成、还没决定用不用的那首歌：文件从本机取回来 */
  async loadPending(ps) {
    let blob = null;
    if (ps && ps.key) { try { blob = await IDB.get(ps.key); } catch (e) { /* 读不出来就只剩在线地址 */ } }
    if (!ps || (!blob && !ps.remoteUrl)) return;
    this.pendingAudio = Object.assign({}, ps, { blob, url: blob ? URL.createObjectURL(blob) : ps.remoteUrl });
    if ($('#studio').classList.contains('on')) this.renderAll();
  },

  /* ---------- 保存 / 试播 ---------- */
  saveHTML() {
    return `<label class="st-f"><span>作者名 <i>分享作品时用的署名，可以不填</i></span><input data-profile="name" value="${esc(Profile.name)}" placeholder="比如：论文狗" maxlength="16"></label>
      <div class="st-save">
      <button class="cta st-cta" data-act="save">${icon('check', 18)}保存到我的星球</button>
      <button class="ghost-b st-cta" data-act="play">${icon('play', 14)}在舞台里试播</button>
      <p class="st-status ${this.statusType.save || ''}" id="stStatusSave">${this.status.save || '作品只保存在这台设备的浏览器里。换设备请用「导出」。'}</p></div>`;
  },

  normalize(ep) {
    const d = this.draft;
    ep.title_zh = String(ep.title_zh || '').trim() || String(ep.title_en || '').trim() || String(d.paper.title || '').trim() || '未命名';
    ep.title_en = String(ep.title_en || (d.paper.title || '')).trim();
    ep.tags = (ep.tags || []).map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean).slice(0, 3);
    ep.scenes = ep.scenes.filter((s) => s && (s.n || '').trim()).map((s) => {
      const v = Object.assign({}, s.v || {});
      ['lines', 'nodes', 'badges'].forEach((k) => { if (Array.isArray(v[k])) v[k] = v[k].map(String).filter((x) => x.trim()); });
      ['left', 'right'].forEach((k) => { if (v[k]) v[k] = { label: String(v[k].label || ''), items: (Array.isArray(v[k].items) ? v[k].items : []).map(String).filter((x) => x.trim()) }; });
      if (Array.isArray(v.items)) v.items = v.items.filter((it) => it && (it.title || it.desc));
      if (s.t === 'counter') { v.value = Number(v.value) || 0; v.decimals = Math.min(4, Math.max(0, Math.round(Number(v.decimals) || 0))); }
      if (s.t === 'quad') { v.show = Math.min((v.cards || []).length || 1, Math.max(1, Math.round(Number(v.show) || 4))); }
      return S(s.t, String(s.n).trim().slice(0, 160), v);
    });
    const L = ep.lyrics;
    if (L) { L.title = String(L.title || ep.title_zh).trim().slice(0, 12); L.bpm = Math.min(124, Math.max(76, Math.round(Number(L.bpm) || 88))); L.lineSecs = LINE_SECS[L.beat] || L.lineSecs || 3.4; }
    d.paper.arxiv = (String(d.paper.arxiv || '').match(/(\d{4}\.\d{4,5})(v\d+)?/) || ['', ''])[1];
    // 论文信息挂到这一集上，详情面板和 HUD 用得上
    ep.arxiv = d.paper.arxiv || '';
    ep.authors = String(d.paper.authors || '').trim();
    ep.venue = String(d.paper.venue || '').trim();
    ep.year = d.paper.year || '';
  },

  persist(tell) {
    const d = this.draft, fresh = !!(d.video && d.stamps && d.stamps.video && d.stamps.video === this.stampVideo()); // 成片和现在的讲解、画面风格对得上
    this.normalize(d.ep);
    if (fresh) d.stamps.video = this.stampVideo(); // 保存时会把分镜重新整理一遍，整理前后写出来不一样：整理前对得上，整理后也对得上，记下整理后的样子
    if (!this.hasScript()) { toast('还没有讲解，先生成一次'); return false; }
    if (Works.save(d) === false) { this.status.save = '浏览器的地方满了，这次没存上：先点「导出」留个底，再到「我的」里清一清，再回来点保存。'; this.statusType.save = 'err'; this.renderAll(); return false; }
    store.set('studio-draft', this.snapshot());
    this.status.save = `已保存到「我的星球」，现在共 ${Works.list.length} 集。`; this.statusType.save = 'ok';
    if (App) App.refreshEpisodes();
    if (tell) toast('已保存到「我的星球」');
    this.renderAll();
    return true;
  },

  snapshot() {
    const d = this.draft;
    return { id: d.id, createdAt: d.createdAt, updatedAt: d.updatedAt, sel: this.sel, songPrompt: d.songPrompt, songGender: d.songGender, videoStyle: d.videoStyle,
      videoStyleId: this.vstyleId(d), videoStyleCustom: d.videoStyleCustom || '', musicStyleId: d.musicStyleId || 'auto', songTemplate: d.songTemplate || '', autoSong: d.autoSong !== false, stamps: d.stamps || {}, autoRun: this.autoRun,
      video: packVideo(d.video), clipLinks: d.clipLinks || null, videoJob: d.videoJob, pendingSong: this.pendingAudio ? { key: this.pendingAudio.key || '', remoteUrl: this.pendingAudio.remoteUrl || '', duration: this.pendingAudio.duration || 0, sections: this.pendingAudio.sections || [], provider: Music.cfg.provider, expires: this.pendingAudio.expires || 0 } : null, paper: d.paper, ep: Works.get(d.id) ? undefined : Object.assign({}, d.ep) };
  },
  autosave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 700);
  },
  /** 立刻存一次（出片任务号这种等不起的东西） */
  saveNow() {
    try {
      if (!store.set('studio-draft', this.snapshot()) && !this.warned) { this.warned = true; toast('浏览器的存储空间快满了，稿子存不进本机：这次先别关页面，点「导出」留个底', 5000); }
      if (Works.get(this.draft.id)) { this.draft.updatedAt = Date.now(); Works.persist(); }
    } catch (e) { /* 存不下就算了 */ }
  },

  playDraft() { if (this.persist(false)) App.openEpisode(this.draft.id); },
  playWork(id) { App.refreshEpisodes(); App.openEpisode(id); },

  edit(id) {
    const w = Works.get(id);
    if (!w) return;
    this.stopPreview();
    if (this.draft && this.draft.id !== id) { // 手上这份还没存进星球：换之前先存好，别丢了
      if (this.pendingAudio) this.usePendingSong();
      if (!Works.get(this.draft.id) && this.hasScript() && this.persist(false)) toast('刚才那一份已经先存进「我的星球」');
    }
    if (this.draft && this.draft.id === id && this.draft !== w) { w.songPrompt = this.draft.songPrompt || ''; w.songGender = this.draft.songGender || ''; w.videoStyle = this.draft.videoStyle || ''; }
    this.draft = w;
    this.pendingAudio = null; this.sel = 0; this.showVideo = true; this.videoErr = '';
    this.status = {}; this.statusType = {};
    this.renderAll();
    $('#studio').scrollTo(0, 0);
  },

  removeWork(id) {
    const now = Date.now();
    if (this.delArm !== id || now - this.delArmAt > 3500) { this.delArm = id; this.delArmAt = now; this.renderAll(); return; }
    this.delArm = '';
    Works.remove(id).then(() => {
      Prep.clear(id);
      if (App) App.refreshEpisodes();
      if (this.draft.id === id) { this.draft = this.blank(); this.sel = 0; this.showVideo = true; store.set('studio-draft', this.snapshot()); }
      toast('已删除');
      this.renderAll();
    });
  },

  importFile(file) {
    if (!file) return;
    Works.importJSON(file).then((w) => { if (App) App.refreshEpisodes(); toast('已导入「' + w.ep.title_zh + '」'); this.edit(w.id); })
      .catch((e) => toast('导入失败：' + (e && e.message ? e.message : '不是作品文件')));
  },

  /* ---------- ② 视频：视频生成模型出片 ---------- */
  /** 右边那台手机的高度：桌面 600；窄屏跟着窗口高走，保证按钮露在屏幕里 */
  stageH() {
    const w = window.innerWidth, h = window.innerHeight;
    if (w <= 900) return Math.max(340, Math.min(600, h - 300));
    return Math.max(w >= 1400 ? 440 : 420, Math.min(600, h - 420)); // 电脑上：窗口矮手机就放矮一点。大屏（≥1400）成片和「一键生成」并排，这样一屏正好看全
  },

  /** 上一次提交的任务还能不能接着等：半小时内、同一个接口地址 */
  jobFresh(j) { return !!(j && j.id && Date.now() - (j.at || 0) < 30 * 60e3 && j.base === Video.root()); },
  /** 这份稿子有没有备好的画面和配音（上次没录完）：讲解和画面风格都没动才算数 */
  prepOK(d) { const p = this.prep; return !!(p && p.for === d.id && p.stamp === JSON.stringify([d.ep.scenes, d.videoStyle])); },
  /** 上次页面打开时备好的料（存在本机）还认不认得：讲解、画面风格、接口、模型都没动才算数 */
  prepStamp(d) { return JSON.stringify([d.ep.scenes, d.videoStyle]) + '|' + Video.root() + '|' + Video.model(); },
  /** 本机有没有这一集上次备好的料（prepSaved：0 还没查、1 没有、2 有）。有了或没了，按钮上的字不一样，要重画一次 */
  checkPrep() {
    const id = this.draft.id, stamp = this.prepStamp(this.draft);
    return Prep.has(id, stamp).then((ok) => {
      const v = ok ? 2 : 1, ch = v !== this.prepSaved;
      this.prepSaved = v;
      if (ch && $('#studio').classList.contains('on') && $('#studioBody').children.length) this.renderAll();
    }).catch(() => {});
  },

  videoHTML() {
    const d = this.draft, ep = d.ep, v = d.video && d.video.url ? d.video : null, showV = !!v && this.showVideo, n = ep.scenes.length, h = this.stageH();
    const mine = !!this.busy.video && this.videoFor === d.id, other = !!this.busy.video && !mine, direct = !!Video.direct(), next = this.prepOK(d), rec = mine && this.composing;
    this.lastH = h;
    const meta = v ? (v.seconds ? fmtDur(v.seconds) + ' · ' : '') + [v.model, fmtDate(v.at)].filter(Boolean).join(' · ')
      : this.hasScript() ? `讲解约 ${fmtDur(Data.estSeconds(ep))} · ${n} 镜` : '';
    return `<section class="card st-step st-video${mine ? ' busy' : ''}" style="--h:${h}px">
      <div class="st-vmain">${this.autoHTML()}</div>
      <div class="st-vside">
      <div class="st-gen-sep"></div>
      <h2 class="st-h st-h2">成片${meta ? `<small>${esc(meta)}</small>` : ''}</h2>
      <div class="st-vwrap">
        ${showV
          ? `<div class="st-vphone" id="stVPhone"><video id="stVideoEl" src="${esc(v.url)}"${v.poster ? ` poster="${esc(v.poster)}"` : ''} controls playsinline loop preload="metadata"></video><button class="vp-fs" data-act="video-fs" aria-label="${this.vfs ? '退出全屏' : '全屏看这条视频'}" title="${this.vfs ? '退出全屏' : '全屏'}（双击视频也行）">${icon('full', 13)}<span>${this.vfs ? '退出全屏' : '全屏'}</span></button></div>`
          : rec ? `<div class="st-vslot" id="stCompSlot"></div>` : `<div class="pv-phone stage" id="pvStage" style="--s:${(h / 844).toFixed(4)}"></div>`}
        ${mine ? this.progressHTML() : ''}
      </div>
      ${this.hasScript() && !showV && !mine ? `<div class="pv-bar"><button data-act="pv-prev" aria-label="上一镜"${this.sel === 0 ? ' disabled' : ''}>${icon('left', 16)}</button><span id="pvLabel">第 ${this.sel + 1} 镜 · 共 ${n} 镜</span><button data-act="pv-next" aria-label="下一镜"${this.sel >= n - 1 ? ' disabled' : ''}>${icon('right', 16)}</button></div><p class="pv-meta" id="pvMeta"></p>` : ''}
      ${v && this.hasScript() ? `<button class="st-link" data-act="video-view">${showV ? '看讲解版预览' : '看视频成片'}</button>` : ''}
      ${showV ? `<div class="st-vbtns"><button class="st-mini lime" data-act="video-dl">${icon('download', 13)}下载成片</button><button class="st-mini" data-act="video-del">不要这条了</button></div>` : ''}
      ${!v && d.clipLinks && d.clipLinks.some(Boolean) ? `<div class="st-clips"><span>生成的画面</span>${d.clipLinks.map((u, i) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">第 ${i + 1} 镜</a>` : '')).join('')}</div>` : ''}
      <button class="ghost-b st-cta" data-act="gen-video" ${mine || other || this.busy.script ? 'disabled' : ''}>${icon('film', 16)}${mine ? (rec ? '正在合成…' : '出片中…') : other ? '另一集正在出片…' : next ? '接着合成视频' : v ? '重新生成视频' : this.jobFresh(d.videoJob) ? '继续等成片' : this.prepSaved === 2 && direct ? '接着做视频' : '只生成视频'}</button>
      ${mine ? `<button class="st-cancel" data-act="video-cancel">${rec ? '停止合成' : '不等了'}</button>` : ''}
      <p class="st-status ${this.statusType.video || ''}" id="stStatusVideo">${this.status.video || (Video.ready() ? (next ? '画面和配音都备好了。点「接着合成视频」，让这个页面留在前台。' : !v && this.prepSaved === 2 && direct ? '上次生成的画面和配音还在这台设备上：接着做不会重复生成已经出来的那几镜。' : direct ? '每一镜的画面由视频模型生成，在你的浏览器里拼成一条。通常要 3～10 分钟，按视频模型的计费标准收费。' : '通常要 3～10 分钟，按视频模型的计费标准收费。') : '要先填视频生成模型的 Key。')}</p>
      </div>
    </section>`;
  },

  /** 出片进度：盖在手机上的那一层 */
  progressHTML() {
    const p = this.prog || { p: 0, text: '排队中…', t0: Date.now() };
    return `<div class="st-vprog" id="stVideoProg" style="--p:${p.p.toFixed(3)}">
        <div class="st-vp-ring"><b id="stVpPct">${Math.round(p.p * 100)}<i>%</i></b></div>
        <p class="st-vp-t" id="stVpStage">${esc(p.text)}</p>
        <p class="st-vp-s">${this.composing ? '正在你的浏览器里录成一条视频。<br>请让这个页面留在前台，别切走、别最小化。' : Video.direct() ? '视频模型在出片，这会儿可以去别的页面。<br>最后合成的一步要留在前台，到时会提醒你。' : '视频模型在出片，可以去别的页面。<br>关掉页面也没关系，再打开会接着等。'}</p>
        <span class="st-vp-time" id="stVpTime"></span>
      </div>`;
  },

  startClock() {
    clearInterval(this.progTimer);
    const tick = () => { const el = $('#stVpTime'); if (el && this.prog) el.textContent = '已等 ' + fmtDur((Date.now() - this.prog.t0) / 1000); };
    this.progTimer = setInterval(tick, 1000); tick();
  },
  stopClock() { clearInterval(this.progTimer); this.progTimer = 0; },

  async genVideo() {
    const d = this.draft;
    if (this.busy.video || this.busy.script) return;
    // 两个 Key 都要：没填的按顺序要——先文本模型（讲解靠它写），再视频模型
    if (!this.hasScript() && !AI.ready()) { this.openKeys('llm'); toast('先填文本模型的 Key：讲解靠它来写'); return; }
    if (!Video.ready()) { this.openKeys('video'); toast('再填视频生成模型的 Key'); return; }
    if (Video.direct()) { // 直连视频模型：画面一镜一段地生成，在本机合成
      if (!Composer.supported()) { this.status.video = '这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试。'; this.statusType.video = 'err'; this.renderAll(); return; }
      if (!this.hasScript() && !(await this.genScript())) return;
      return this.makeVideo();
    }
    let job = this.jobFresh(d.videoJob) ? d.videoJob : null;
    if (!job && !this.hasScript() && !(await this.genScript())) return; // 讲解还没写：先写。文本模型的 Key 没填、写失败了，就停在这一步。旧成片留到新的出来为止
    return this.waitVideo(job);
  },

  /** 稿子上这条成片不要了：本机合成的，连本机的文件一起删 */
  dropVideo(d) {
    const v = d.video;
    d.video = null; d.clipLinks = null;
    if (v && v.local && v.key) IDB.del(v.key).catch(() => {});
  },

  /** 直连视频模型：先备料（画面提示词、配音、每一镜的画面），再在手机里现场录成一条。
   *  备好的料留在内存里：录的时候页面被切到后台，回来接着录，不用重新生成。中途换了别的稿子，照常录完，结果落在原来那一集上 */
  async makeVideo() {
    const d = this.draft, same = () => this.draft === d, stamp = JSON.stringify([d.ep.scenes, d.videoStyle]);
    if (d.video) { this.prep = null; Prep.clear(d.id); } // 已经有一条了还要重做：画面重新生成，不吃上次的料
    this.videoErr = '';
    this.showVideo = true; this.busy.video = true; this.videoFor = d.id; this.ctrlVideo = new AbortController();
    this.composing = false;
    this.prog = { p: 0, text: this.prepOK(d) ? '画面和配音都备好了，接着录…' : '准备中…', t0: Date.now() };
    this.status.video = ''; this.statusType.video = '';
    if (same()) this.renderAll();
    this.startClock();
    const say = (s) => { if (!this.prog) return; this.prog.text = s; const el = $('#stVpStage'); if (el) el.textContent = s; };
    const draw = (p) => { if (!this.prog) return; this.prog.p = p; const el = $('#stVideoProg'); if (el) el.style.setProperty('--p', p.toFixed(3)); const pc = $('#stVpPct'); if (pc) pc.innerHTML = Math.round(p * 100) + '<i>%</i>'; };
    try {
      const r = await Video.make({
        ep: d.ep, style: d.videoStyle, signal: this.ctrlVideo.signal, onStage: say, onProgress: draw,
        reuse: this.prepOK(d) ? this.prep.prep : null, cache: { id: d.id, stamp: this.prepStamp(d) },
        onPrepared: (prep) => { this.prep = { for: d.id, stamp, prep }; },
        canvas: () => { // 录的就是手机屏幕那块画布：边录边看
          this.composing = true;
          const cv = this.recCanvas || (this.recCanvas = document.createElement('canvas'));
          if (same()) { if (!$('#stCompSlot')) this.renderAll(); const slot = $('#stCompSlot'); if (slot && cv.parentNode !== slot) slot.appendChild(cv); }
          else if (cv.parentNode) cv.remove();
          return cv;
        },
      });
      const meta = { seconds: r.seconds, mime: r.mime, model: r.model, provider: r.provider, poster: r.poster || '' };
      this.prep = null;
      let kept = true;
      try {
        if (Works.get(d.id)) await Works.setVideo(d, r.blob, meta);
        else { await IDB.set('video:' + d.id, r.blob); d.video = Object.assign({ local: true, key: 'video:' + d.id, url: URL.createObjectURL(r.blob), at: Date.now() }, meta); }
      } catch (e) { // 录好了，可是浏览器的地方不够、存不进本机：先放在内存里，这次照样能看、能下载
        kept = false;
        d.video = Object.assign({ url: URL.createObjectURL(r.blob), at: Date.now() }, meta);
      }
      d.videoJob = null; d.clipLinks = null;
      d.stamps = Object.assign({}, d.stamps, { video: stamp });
      Prep.clear(d.id); this.prepSaved = 1; // 料都用上了
      if (same()) {
        this.status.video = kept ? '视频好了。可以播放、下载，或者存进「我的星球」。' : '视频做好了，可是浏览器的存储空间不够，没法存进这台设备：现在可以播放、下载。想留在「我的星球」里，先到「我的」清一清地方，再点「保存」。';
        this.statusType.video = kept ? 'ok' : 'err';
      }
    } catch (e) {
      const msg = sayErr(e);
      this.videoErr = e && e.name;
      if (e && e.name === 'AbortError') { if (same()) this.status.video = this.composing ? '先不录了。画面和配音都备好了，再点一次「接着合成视频」就行。' : '先不做了。'; }
      else if (e && e.name === 'VisibilityError') { if (same()) this.status.video = msg; }
      else {
        if (e && e.clips && e.clips.some(Boolean)) d.clipLinks = e.clips; // 画面有了，只是这一步没走完：留个入口，能打开看（钱已经花了）
        if (same()) { this.status.video = '没生成出来：' + msg; this.statusType.video = 'err'; toast('视频生成失败'); }
      }
    }
    this.stopClock(); this.busy.video = false; this.ctrlVideo = null; this.prog = null; this.videoFor = ''; this.composing = false; this.recCanvas = null;
    d.updatedAt = Date.now();
    if (same()) { this.saveNow(); this.renderAll(); }
    else if (Works.get(d.id)) Works.persist();
    else this.saveNow();
  },

  /** 盯着成片任务（job 为空就先提交），直到拿到视频或失败。中途换了别的稿子，任务照跑，结果落在原来那一集上 */
  async waitVideo(job) {
    const d = this.draft, same = () => this.draft === d, stamp = this.stampVideo();
    this.showVideo = true; this.busy.video = true; this.videoFor = d.id; this.ctrlVideo = new AbortController();
    this.prog = { p: 0, text: job ? '接着等上一次提交的成片…' : '提交给视频模型…', t0: job ? job.at || Date.now() : Date.now() };
    this.status.video = ''; this.statusType.video = '';
    if (same()) this.renderAll();
    this.startClock();
    const say = (s) => { if (!this.prog) return; this.prog.text = s; const el = $('#stVpStage'); if (el) el.textContent = s; };
    const draw = (p) => { if (!this.prog) return; this.prog.p = p; const el = $('#stVideoProg'); if (el) el.style.setProperty('--p', p.toFixed(3)); const pc = $('#stVpPct'); if (pc) pc.innerHTML = Math.round(p * 100) + '<i>%</i>'; };
    const opt = { onStatus: say, onProgress: draw, signal: this.ctrlVideo.signal };
    try {
      const v = job ? await Video.watch(job.id, opt)
        : await Video.generate(Object.assign({ paper: d.paper, ep: d.ep, style: d.videoStyle, onSubmit: (id) => { d.videoJob = { id, base: Video.root(), at: Date.now() }; this.saveNow(); } }, opt)); // 任务号马上落盘：这会儿刷新页面，回来还能接着等
      this.dropVideo(d); // 新的一条替掉了旧的：本机合成的旧文件别占着地方
      d.video = v; d.videoJob = null; d.stamps = Object.assign({}, d.stamps, { video: stamp });
      if (same()) { this.status.video = '视频好了。可以播放、下载，或者存进「我的星球」。'; this.statusType.video = 'ok'; }
    } catch (e) {
      if (e && e.name === 'AbortError') { if (same()) this.status.video = '先不等了。任务还在视频模型那边跑，30 分钟内点「继续等成片」能接上。'; }
      else if (!(e && e.gone) && !!d.videoJob && this.jobFresh(d.videoJob) && (!job || d.videoJob.id === job.id)) { // 只是没等到结果（网络断了）：任务号留着，回来接着等，不用重新提交
        if (same()) { this.status.video = '这次没等到结果：' + sayErr(e) + ' 任务多半还在服务商那边跑，30 分钟内点「继续等成片」能接上，不用重新提交。'; this.statusType.video = 'err'; }
      } else { d.videoJob = null; if (same()) { this.status.video = '没生成出来：' + sayErr(e); this.statusType.video = 'err'; toast('视频生成失败'); } }
    }
    this.stopClock(); this.busy.video = false; this.ctrlVideo = null; this.prog = null; this.videoFor = '';
    d.updatedAt = Date.now();
    if (same()) { this.saveNow(); this.renderAll(); }
    else if (Works.get(d.id)) Works.persist();
  },

  /** 下载成片：能跨域读取就存成文件；接口不让读，就在新标签页打开 */
  /* ---------- 成片全屏 ---------- */
  /** 浏览器让全屏就走真全屏；不让（有的内嵌浏览器会拒绝）就退回「页面内全屏」：视频铺满整个页面。iPhone 上只有视频自己能全屏 */
  async videoFS(on) {
    const phone = $('#stVPhone');
    if (!phone) return;
    if (on === false || (on !== true && this.vfs)) { this.videoFSOff(); return; }
    const vid = $('#stVideoEl'), doc = document, native = phone.requestFullscreen || phone.webkitRequestFullscreen;
    this.vfs = true;
    this.syncFS(phone, true);
    if (doc.fullscreenEnabled && native) {
      try { await native.call(phone); return; } catch (e) { /* 被拒了：走下面的页面内全屏 */ }
    } else if (!doc.fullscreenEnabled && vid && vid.webkitEnterFullscreen) {
      try { vid.webkitEnterFullscreen(); return; } catch (e) { /* 一样退回页面内全屏 */ }
    }
    this.theaterSync();
  },
  /** 页面内全屏：这一块要铺满整个窗口。留在卡片里不行 —— 卡片的毛玻璃会把它「关」在卡片自己的框里，铺不满。
   *  浏览器支持「顶层」(popover) 就把它放进顶层：直接画在整个页面的最上面，卡片的毛玻璃、变换都关不住它。
   *  老浏览器没有「顶层」，退一步直接挂到 body 下面（页面重画之后再挂一次） */
  theaterSync() {
    const phone = $('#stVPhone');
    if (!phone) return;
    document.body.classList.add('vtheater');
    if (phone.showPopover) {
      try { phone.setAttribute('popover', 'manual'); phone.showPopover(); } catch (e) { /* 放不进顶层：走下面 */ }
      if (phone.matches(':popover-open')) return;
    }
    phone.removeAttribute('popover'); // 带着 popover 属性却没打开的话，浏览器会把这一块整个藏起来
    document.querySelectorAll('body > .st-vphone').forEach((el) => { if (el !== phone) el.remove(); }); // 页面重画过：上一块还挂在 body 下
    document.body.appendChild(phone);
    phone.onclick = (e) => this.onClick(e); // 这一块已经不在创作舱的页面里了，「退出全屏」按钮的点击要单独接过来
    this.fsMoved = true;
  },
  videoFSOff() {
    this.vfs = false;
    const doc = document, phone = doc.getElementById('stVPhone');
    const exit = doc.exitFullscreen || doc.webkitExitFullscreen, p = (doc.fullscreenElement || doc.webkitFullscreenElement) && exit ? exit.call(doc) : null;
    if (p && p.catch) p.catch(() => {});
    doc.body.classList.remove('vtheater');
    if (phone) { try { if (phone.hidePopover) phone.hidePopover(); } catch (e) { /* 本来就没打开 */ } phone.removeAttribute('popover'); }
    if (this.fsMoved) { // 老浏览器那一路：把页面重画一遍，这一块就回到卡片里了
      this.fsMoved = false;
      doc.querySelectorAll('body > .st-vphone').forEach((el) => el.remove());
      this.renderAll();
      return;
    }
    this.syncFS(phone, false);
  },
  /** 「全屏」按钮上的字跟着变 */
  syncFS(phone, on) {
    const b = phone && phone.querySelector('.vp-fs');
    if (!b) return;
    const t = on ? '退出全屏' : '全屏';
    b.innerHTML = icon('full', 13) + '<span>' + t + '</span>';
    b.setAttribute('aria-label', on ? '退出全屏' : '全屏看这条视频');
    b.title = t + '（双击视频也行）';
  },

  async downloadVideo() {
    const v = this.draft.video;
    if (!v) return;
    let ext = v.local ? (v.mime === 'video/mp4' ? 'mp4' : 'webm') : (v.url.match(/\.(mp4|webm|mov|m4v)(\?|#|$)/i) || [])[1];
    try {
      const r = await fetch(v.url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      ext = ext || (/webm/.test(blob.type) ? 'webm' : 'mp4'); // 地址上没写后缀，就看文件的类型
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = (this.draft.ep.title_zh || '宇宙狗') + '.' + ext.toLowerCase();
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    } catch (e) { window.open(v.url, '_blank', 'noopener'); toast('视频接口不允许直接下载：在新标签页里右键「视频另存为」'); }
  },

  /* ---------- 预览：用的就是舞台里那套页面 ---------- */
  selectScene(i) {
    const n = this.draft.ep.scenes.length;
    this.sel = clamp(i, 0, Math.max(0, n - 1));
    const lb = $('#pvLabel'), pv = $('[data-act="pv-prev"]'), nx = $('[data-act="pv-next"]');
    if (lb) lb.textContent = `第 ${this.sel + 1} 镜 · 共 ${n} 镜`;
    if (pv) pv.disabled = this.sel === 0;
    if (nx) nx.disabled = this.sel >= n - 1;
    this.renderPreview();
  },

  renderPreview() {
    const box = $('#pvStage');
    if (!box) return;
    box.classList.remove('pv-still');
    if (this.pvRunner && this.pvRunner.stop) { try { this.pvRunner.stop(); } catch (e) { /* ignore */ } }
    const ep = this.draft.ep, sc = ep.scenes[this.sel] || ep.scenes[0];
    if (!sc || !this.hasScript()) { // 还没写讲解：手机里先放一句提示
      box.innerHTML = `<div class="st-vempty"><div class="logo">${LOGO}</div><b>视频会出现在这里</b><span>贴好论文、选好风格，点「开始生成」</span></div>`;
      box.classList.add('pv-still');
      const m0 = $('#pvMeta'); if (m0) m0.textContent = '';
      return;
    }
    const slide = Player.buildSlide(ep, 0);
    slide.dataset.pos = 'active';
    const area = $('.stagearea', slide);
    area.innerHTML = '';
    const runner = buildScene(sc, ep, Data.episodesOf(ep.album).find((e) => e.ep === ep.ep + 1) || null);
    area.appendChild(runner.el);
    this.pvRunner = runner;
    if (runner.start) runner.start();
    // 字幕和进度照播放器的样子摆好
    let acc = 0;
    const starts = ep.scenes.map((s) => { const v = acc; acc += (s.n || '').length; return v; });
    const idx = Math.max(0, ep.scenes.indexOf(sc));
    $('.cap.cur', slide).textContent = sc.n || '';
    $('.cap.prev', slide).textContent = idx > 0 ? '…' + String(ep.scenes[idx - 1].n || '').trim().slice(-16) : ''; // 舞台里是上一句的尾巴
    Player.setProgress(slide, acc ? (starts[idx] + (sc.n || '').length * .6) / acc : 0);
    box.innerHTML = '';
    box.appendChild(slide);
    this.settle(slide);
    box.classList.add('pv-still');
    const meta = $('#pvMeta');
    if (meta) meta.textContent = `讲解约 ${fmtDur(Data.estSeconds(ep))}${ep.lyrics ? ' · 歌曲版 ' + fmtDur(Data.songDuration(ep)) : ''}`;
  },

  /* ---------- 预览是静帧 ---------- */
  /* 预览里的每一镜直接摆到「画完」的样子，不放样式动画：动画来回播只会晃眼；
     而且预览卡在滚动页面里，样式动画在个别环境下不出帧。入场动画的终值写进行内样式（虚线描边这类
     不靠动画就画不出来的元素，必须补上终值）。 */
  settle(root) {
    const end = new Map();
    root.getAnimations({ subtree: true }).forEach((a) => {
      const el = a.effect && a.effect.target, last = a.effect.getKeyframes().slice(-1)[0];
      if (!el || !last) return;
      const m = end.get(el) || {};
      Object.keys(last).forEach((k) => { if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) m[k] = last[k]; });
      end.set(el, m);
    });
    end.forEach((props, el) => Object.entries(props).forEach(([k, v]) => el.style.setProperty(k, v)));
  },

  /* ---------- 事件 ---------- */
  onInput(e) {
    const pf = e.target.closest('[data-profile]');
    if (pf) { Profile.name = pf.value; return; }
    const el = e.target.closest('[data-f]');
    if (!el) return;
    const d = this.draft;
    setPath(d, el.dataset.f, el.type === 'checkbox' ? el.checked : el.dataset.num != null && el.value.trim() !== '' ? Number(el.value) : el.value);
    if (el.dataset.f === 'videoStyle') d.videoStyleCustom = el.value;
    if (el.tagName === 'TEXTAREA') fitArea(el);
    d.updatedAt = Date.now();
    this.autosave();
    clearTimeout(this.autoT); this.autoT = setTimeout(() => this.refreshAuto(), 350); // 停下打字之后，「一键生成」和「风格」两块跟着更新
  },

  /** 重画「一键生成」和「风格」两块，不动别的地方（整页重画会让正在打字的输入框失焦） */
  refreshAuto() {
    const a = document.activeElement;
    [['#stAuto', this.autoHTML()], ['.st-style', this.styleHTML()]].forEach(([sel, html]) => {
      const old = document.querySelector(sel);
      if (!old || (a && old.contains(a))) return;
      const box = document.createElement('div'); box.innerHTML = html.trim();
      const now = box.firstElementChild;
      if (now) old.replaceWith(now);
    });
  },

  onChange(e) {
    if (e.target.id === 'stPdf') { this.readPDF(e.target.files && e.target.files[0]); return; }
    if (e.target.id === 'stImport') { this.importFile(e.target.files && e.target.files[0]); return; }
    if (e.target.closest('[data-f]')) this.onInput(e); // 下拉框有的浏览器只报 change
    if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') this.renderAll(); // 勾了、换了选项：界面跟着变
  },

  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, d = this.draft, ep = d.ep;
    switch (act) {
      case 'paper-mode': d.paper.mode = b.dataset.mode; this.autosave(); this.renderAll(); break;
      case 'jump-auto': { const t = $('#stAuto'); if (t) { t.scrollIntoView({ block: 'start', behavior: document.hidden ? 'auto' : 'smooth' }); /* 页面在后台时平滑滚动走不动：直接跳过去 */ setTimeout(() => { const c = t.querySelector('[data-act="auto"]'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } } }, 450); } break; }
      case 'sample': d.paper = Object.assign({}, d.paper, SAMPLE_PAPER); this.autosave(); this.renderAll(); break;
      case 'pdf-clear': d.paper.text = ''; d.paper.mode = 'paste'; this.autosave(); this.renderAll(); break;
      case 'vstyle': { const id = b.dataset.id; if (this.vstyleId(d) === 'custom') d.videoStyleCustom = d.videoStyle || ''; d.videoStyleId = id; d.videoStyle = id === 'custom' ? (d.videoStyleCustom || '') : ((VIDEO_STYLES.find((s) => s.id === id) || {}).prompt || ''); this.autosave(); this.renderAll(); break; }
      case 'mstyle': d.musicStyleId = MUSIC_STYLES.some((s) => s.id === b.dataset.id) ? b.dataset.id : 'auto'; this.autosave(); this.renderAll(); break;
      case 'auto': this.autoAll(false); break;
      case 'auto-force': this.autoAll(true); break;
      case 'auto-stop': this.autoStop(); break;
      case 'tpl-play': { const id = b.dataset.id; App.openEpisode(id); setTimeout(() => { if (Player.eps[Player.idx] && Player.eps[Player.idx].id === id) Player.startSong(Player.idx); }, 700); break; }
      case 'gen-script': this.genScript(); break;
      case 'gen-lyrics': this.genLyrics(); break;
      case 'gen-cancel': if (this.ctrl) this.ctrl.abort(); break;
      case 'gen-video': this.genVideo(); break;
      case 'video-cancel': if (this.ctrlVideo) this.ctrlVideo.abort(); break;
      case 'video-view': this.showVideo = !this.showVideo; this.renderAll(); break;
      case 'video-fs': this.videoFS(); break;
      case 'video-dl': this.downloadVideo(); break;
      case 'video-del': this.dropVideo(d); this.status.video = '已去掉这条视频。'; this.statusType.video = ''; this.saveNow(); this.renderAll(); break;
      case 'gen-song': this.genSong(); break;
      case 'song-play': this.togglePreview(b.dataset.kind); break;
      case 'song-save': this.usePendingSong(); break;
      case 'song-del': this.stopPreview(); Works.clearAudio(d).then(() => { if (App) App.refreshEpisodes(); this.status.song = '已改用念白 + 合成伴奏'; this.renderAll(); }); break;
      case 'save': this.persist(true); break;
      case 'play': this.playDraft(); break;
      case 'pv-prev': this.selectScene(this.sel - 1); break;
      case 'pv-next': this.selectScene(this.sel + 1); break;
      case 'keys': this.openKeys(b.dataset.tab); break;
      case 'new': {
        if (this.auto && this.auto.on) { toast('正在生成，先点「先停下来」'); break; }
        if (!Works.get(d.id) && !(Date.now() - this.newArm < 3500)) { this.newArm = Date.now(); this.renderPills(); setTimeout(() => this.renderPills(), 3600); break; }
        this.newArm = 0; if (this.pendingAudio) this.usePendingSong(); this.draft = this.blank(); this.sel = 0; this.pendingAudio = null; this.showVideo = true; this.status = {}; this.statusType = {};
        store.set('studio-draft', this.snapshot()); this.renderAll(); break;
      }
      case 'work-edit': if (this.auto && this.auto.on) { toast('正在生成，先点「先停下来」'); break; } this.edit(b.dataset.id); break;
      case 'work-play': this.playWork(b.dataset.id); break;
      case 'work-video': { const w = Works.get(b.dataset.id); if (w && w.video) window.open(w.video.url, '_blank', 'noopener'); break; }
      case 'work-export': Works.exportJSON(Works.get(b.dataset.id)).catch((err) => toast('导出失败：' + (err && err.message ? err.message : ''))); break;
      case 'work-del': this.removeWork(b.dataset.id); break;
      case 'work-import': { const f = $('#stImport'); if (f) f.click(); break; }
    }
  },

  worksHTML() {
    const ws = Works.list.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    if (!ws.length) return `<div class="empty st-empty"><div class="logo">${LOGO}</div>还没有作品<br><span class="empty-s">在上面把一篇论文做成第一条视频，或者拖入别人分享的作品文件</span></div>`;
    return `<div class="st-works-grid">${ws.map((w) => {
      const e = w.ep, arm = this.delArm === w.id;
      return `<article class="st-work${this.draft.id === w.id ? ' cur' : ''}">
        <button class="st-work-cov" data-act="work-play" data-id="${w.id}" aria-label="播放">${orb(MINE_ALBUM, 'pl-orb')}<b>EP ${String(e.ep || 1).padStart(2, '0')}</b>${e.audio ? `<span class="st-tag on">${icon('song', 12)}真歌</span>` : e.lyrics ? `<span class="st-tag">念白歌曲版</span>` : ''}${w.video ? `<span class="st-tag on vid">${icon('film', 12)}视频</span>` : ''}</button>
        <div class="st-work-t">${esc(e.title_zh || '未命名')}</div>
        <div class="st-work-m">${e.scenes.length} 镜 · ${fmtDur(Data.estSeconds(e))} · ${fmtDate(w.updatedAt)}</div>
        <div class="st-work-b">
          <button class="mini-b" data-act="work-edit" data-id="${w.id}">编辑</button>
          ${w.video ? `<button class="mini-b" data-act="work-video" data-id="${w.id}">视频</button>` : ''}
          <button class="mini-b" data-act="work-export" data-id="${w.id}">导出</button>
          <button class="mini-b${arm ? ' warn' : ''}" data-act="work-del" data-id="${w.id}">${arm ? '再点一次' : '删除'}</button>
        </div></article>`;
    }).join('')}</div>`;
  },

  /* ---------- Key 设置 ---------- */
  openKeys(tab) {
    this.keyOpener = document.activeElement; // 关掉之后键盘焦点回到原来的地方
    this.keyTab = ['llm', 'video', 'music'].includes(tab) ? tab : 'llm'; this.keyShow = false; this.testRes = {};
    this.keyBuf = { llm: Object.assign({}, AI.cfg), video: Object.assign({}, Video.cfg), music: Object.assign({}, Music.cfg) };
    this.renderKeys();
    $('#keySheet').hidden = false;
    $('#keySheetX').focus();
  },
  closeKeys() {
    $('#keySheet').hidden = true;
    if (this.status) this.status = Object.assign({}, this.status);
    this.renderAll();
    const back = this.keyOpener;
    if (back && back.focus && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } }
    this.keyOpener = null;
  },
  presets() { return this.keyTab === 'llm' ? LLM_PRESETS : this.keyTab === 'video' ? VIDEO_PRESETS : Object.assign({ none: { label: '不启用', base: '', model: '', note: '' } }, MUSIC_PRESETS); },
  keyCfg() { return { llm: AI, video: Video, music: Music }[this.keyTab]; },
  /** 这一页默认的服务商：文本模型是 DeepSeek，视频是百炼（站点配了视频 agent 就是它），歌曲是「不启用」 */
  keyProvider(buf) { return buf.provider || (this.keyTab === 'llm' ? 'deepseek' : this.keyTab === 'music' ? 'none' : VIDEO_AGENT_URL ? 'agent' : 'dashscope'); },

  renderKeys() {
    const tab = this.keyTab, buf = this.keyBuf[tab], P = this.presets(), names = Object.keys(P), C = KEY_COPY[tab];
    const cur = this.keyProvider(buf), off = tab === 'music' && cur === 'none';
    const customVideo = tab === 'video' && cur === 'agent'; // 走站点配置的视频服务（视频 agent）：它要拿的东西比直连多，说明换一句
    const tabBtn = (id, label, opt) => `<button class="ks-tab${tab === id ? ' on' : ''}" data-act="ks-tab" data-tab="${id}" aria-pressed="${tab === id}">${label}${opt ? ' <i>可选</i>' : ''}</button>`;
    $('#keySheetBody').innerHTML = `
      <div class="ks-tabs">${tabBtn('llm', '文本模型')}${tabBtn('video', '视频生成模型')}${tabBtn('music', '歌曲生成', true)}</div>
      <h2 class="sh-t">${C.title}</h2>
      <p class="ks-lead">${C.lead}</p>
      ${names.length > 1 ? `<label class="ks-row"><span>服务商</span><select data-key="provider">${names.map((k) => `<option value="${k}"${k === cur ? ' selected' : ''}>${P[k].label}</option>`).join('')}</select></label>` : ''}
      ${off ? `<p class="ks-note">${P.none.note || ''}</p>` : `
      <label class="ks-row"><span>API Key</span><span class="ks-key"><input type="${this.keyShow ? 'text' : 'password'}" data-key="apiKey" value="${esc(buf.apiKey || '')}" placeholder="粘贴 Key" autocomplete="off" spellcheck="false"><button class="ks-eye" data-act="ks-eye">${this.keyShow ? '隐藏' : '显示'}</button></span></label>
      ${keySiteLink(P[cur])}
      <label class="ks-row"><span>模型</span><input data-key="model" value="${esc(buf.model || '')}" placeholder="${tab === 'llm' ? '服务商给出的模型名' : tab === 'video' ? '视频模型的名字，可留空' : '可留空，用默认'}"></label>
      <label class="ks-row"><span>接口地址</span><input data-key="baseUrl" value="${esc(buf.baseUrl || (P[cur] && P[cur].base) || '')}" placeholder="https://…"></label>
      <p class="ks-note">${esc((P[cur] && P[cur].note) || '')}</p>`}
      <div class="ks-foot">
        <button class="ghost-b" data-act="ks-test"${off ? ' disabled' : ''}>测试连接</button>
        <button class="cta ks-save" data-act="ks-save">保存</button>
        <span class="ks-res ${this.testRes.type || ''}">${esc(this.testRes.text || '')}</span>
      </div>
      <p class="ks-safe">${icon('helmet', 18)}<span>${customVideo ? C.agentSafe : C.safe}</span></p>`;
  },

  onKeyInput(e) {
    const el = e.target.closest('[data-key]');
    if (!el) return;
    const buf = this.keyBuf[this.keyTab];
    if (el.dataset.key === 'provider') {
      const P = this.presets(), old = this.keyProvider(buf), o = P[old] || {}, nw = P[el.value] || {};
      buf.provider = el.value;
      if (!buf.baseUrl || buf.baseUrl === o.base) buf.baseUrl = nw.base;
      if (!buf.model || buf.model === o.model) buf.model = nw.model;
      this.testRes = {};
      this.renderKeys();
    } else { buf[el.dataset.key] = el.value; this.testRes = {}; const r = $('.ks-res'); if (r) { r.textContent = ''; r.className = 'ks-res'; } }
  },

  onKeyClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'ks-tab') { this.keyTab = b.dataset.tab; this.keyShow = false; this.testRes = {}; this.renderKeys(); }
    else if (b.dataset.act === 'ks-eye') { this.keyShow = !this.keyShow; this.renderKeys(); const i = $('.ks-key input'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    else if (b.dataset.act === 'ks-test') this.testKeys();
    else if (b.dataset.act === 'ks-save') this.saveKeys();
  },

  /** 临时换上表单里的内容去测，测完还原（没点保存就不生效） */
  async testKeys() {
    const Cfg = this.keyCfg(), buf = this.keyBuf[this.keyTab], P = this.presets();
    const needKey = !(this.keyTab === 'music' && this.keyProvider(buf) === 'custom' && buf.baseUrl);
    if (needKey && !(buf.apiKey && buf.baseUrl)) { this.testRes = { text: '先填 Key 和接口地址', type: 'err' }; this.renderKeys(); return; }
    const backup = Object.assign({}, Cfg.cfg);
    Cfg.cfg = Object.assign({}, buf, { baseUrl: String(buf.baseUrl || (P[this.keyProvider(buf)] && P[this.keyProvider(buf)].base) || '').replace(/\/+$/, '') }); // 和保存之后的请求用同一个地址：有的服务商必须带 /v1
    this.testRes = { text: '测试中…', type: '' };
    this.renderKeys();
    let res;
    try { res = { text: await Cfg.test(), type: 'ok' }; } catch (e) { res = { text: '连不上：' + sayErr(e), type: 'err' }; }
    Cfg.cfg = backup;
    this.testRes = res;
    this.renderKeys();
  },

  saveKeys() {
    const Cfg = this.keyCfg(), buf = this.keyBuf[this.keyTab], P = this.presets(), cur = this.keyProvider(buf);
    const cfg = Object.assign({}, buf, { baseUrl: String(buf.baseUrl || (P[cur] && P[cur].base) || '').trim(), model: String(buf.model || (P[cur] && P[cur].model) || '').trim(), apiKey: String(buf.apiKey || '').trim() });
    Cfg.save(cfg);
    toast('Key 已保存到这台设备');
    this.closeKeys();
  },
};
