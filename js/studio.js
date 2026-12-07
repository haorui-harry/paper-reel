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
  for (const k of ['data-act', 'data-f', 'data-key', 'data-profile', 'data-x']) if (el.hasAttribute && el.hasAttribute(k)) return '[' + k + '=' + q(el.getAttribute(k)) + ']' + (el.hasAttribute('data-tab') ? '[data-tab=' + q(el.getAttribute('data-tab')) + ']' : ''); // 同一个动作分好几个标签页的（三个 Key 面板的入口）：连标签页一起认
  return el.id ? '#' + CSS.escape(el.id) : '';
}

/** 标签页原来的标题（生成的时候在标题上写进度，写完改回来） */
const BASE_TITLE = document.title;

const Studio = {
  draft: null, sel: 0, busy: {}, status: {}, statusType: {}, ctrl: null, ctrlVideo: null, pendingAudio: null, pvRunner: null, player: null,
  showVideo: true, vfs: false, fsMoved: false, prog: null, progTimer: 0, resumeJob: null, lastH: 0, videoFor: '', composing: false, recCanvas: null, prep: null,
  keyTab: 'llm', keyBuf: {}, keyShow: false, testRes: {}, delArm: '', delArmAt: 0, newArm: 0, saveTimer: 0, rzTimer: 0,
  auto: null, autoTimer: 0, autoT: 0, autoRun: null, songStamp: '', prepSaved: 0, refitting: null, // refitting：本机的料正在换记号（刚存进星球、分镜被整理过）
 videoErr: '', pendingMeta: null, warned: false,   // auto：一键生成做到哪了；autoRun：上次是不是做到一半页面就关了
  // gate：出片前挡一下的两种面板（sample 看样片 / qa 质量关）；qaMode：质量关挡在哪一步（video 出画面之前 / save 存进星球之前）；qaAuto：挡住的那条「一键生成」
  // sample：样片面板上的选择；cover：刚取的封面预览；pubBusy / coverBusy / sampleBusy / hearing：正在打包 / 取封面 / 做样片 / 试听
  gate: null, qaMode: 'save', qaAuto: null, sample: null, sampleBusy: false, hearing: '', cover: null, coverBusy: false, pubBusy: false,
  keepPrep: false, // 刚看完样片、点的是「就这样」：全量生成时样片那一镜的料要用上，不清掉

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
      // 出片的设置：画面比例、成片配乐（soft 轻柔垫乐 / style 跟着音乐风格 / '' 不加）、音量统一、优先 MP4；解说的声音；封面取哪一镜；发布文案；样片关、质量关的记录
      ratio: '9:16', bgm: 'soft', loud: true, wantMp4: true, voice: '', coverShot: null, pub: null, gate: null, qa: null,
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
      // 出片的设置、声音、封面、文案：稿子上有的，带到存进星球的那一份上
      ['ratio', 'bgm', 'loud', 'wantMp4', 'voice', 'coverShot', 'pub', 'gate', 'qa'].forEach((k) => { if (d[k] !== undefined) saved[k] = d[k]; });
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

  /* ---------- 出片的设置：画面比例、成片配乐、音量统一、成片格式 ---------- */
  /** 老稿子没有这几项：按老的样子算（竖屏、不加配乐、不统一音量、WebM），这样老成片不会被当成「设置变了」要重录 */
  ratioOf(d = this.draft) { return Composer.RATIOS[d.ratio] ? d.ratio : '9:16'; },
  bgmOf(d = this.draft) { return d.bgm === 'soft' || d.bgm === 'style' ? d.bgm : ''; },
  loudOf(d = this.draft) { return d.loud === true; },
  /** 老稿子没有「优先用 MP4」这一项：看它那条成片当时录出来的是 MP4 还是 WebM，就当它当时选的是哪个（这样老成片不会被当成「设置变了」要重录） */
  mp4Of(d = this.draft) { return d.wantMp4 === undefined || d.wantMp4 === null ? !d.video || d.video.mime !== 'video/webm' : d.wantMp4 === true; },
  /** 成片里的配乐用哪一种、多快：轻柔垫乐跟着选的慢速曲风；「跟着音乐风格」就照选的曲风来 */
  bedOf(d = this.draft) {
    const mode = this.bgmOf(d);
    if (!mode) return null;
    const ms = MUSIC_STYLES.find((s) => s.id === d.musicStyleId), L = d.ep && d.ep.lyrics, beat = (ms && ms.beat) || (L && L.beat) || 'lofi', bpm = (ms && ms.bpm) || (L && L.bpm) || 0;
    return mode === 'soft' ? { style: 'lofi', bpm: beat === 'lofi' ? bpm || 80 : 80 } : { style: ['lofi', 'rap', 'trap', 'house'].includes(beat) ? beat : 'lofi', bpm: bpm || 88 };
  },
  /** 这一刻的录制设置长什么样：和成片当初录的时候比，不一样就该重录一遍（只重录，画面不重新生成） */
  recStamp(d = this.draft) { return JSON.stringify([this.ratioOf(d), this.bgmOf(d), this.loudOf(d), this.mp4Of(d)]); },
  recOf(v) { return (v && v.rec) || JSON.stringify(['9:16', '', false, !!(v && v.mime === 'video/mp4')]); },
  /** 这一集解说用哪个声音：挑过的、现在还挑得到的才算（换了文本模型的服务商，原来的声音名可能就不认得了） */
  voiceOf(d = this.draft) { const vs = Video.voices(); return d.voice && vs.some((v) => v.id === d.voice) ? d.voice : ''; },
  /** 一句人话：这台浏览器录出来是 MP4 还是 WebM、为什么 */
  fmtNote(d = this.draft) {
    if (typeof MediaRecorder === 'undefined') return '';
    const pick = Composer.pickType((m) => MediaRecorder.isTypeSupported(m), { mp4: this.mp4Of(d) });
    if (pick.kind === 'mp4') return '这台浏览器能把成片录成 MP4：抖音、红果、B 站都能直接传。';
    if (pick.kind !== 'webm') return '';
    return this.mp4Of(d) ? '这台浏览器录不了 MP4，成片会是 WebM（Chrome、Edge 里能直接播）。要传抖音、红果，换最新版的 Chrome 或 Edge 再录一次，或者自己转一下格式。' : '你关了「优先用 MP4」，成片会是 WebM：文件小，浏览器里能直接播；要传抖音、红果，把它勾上。';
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
    // 成片在、讲解和画面风格都没动，只是录制的设置变了（比例、配乐、音量统一、格式）：只重录一遍，画面不重新生成
    const remake = !video && !!d.video && !!Video.direct() && this.recOf(d.video) !== this.recStamp(d) && (why.video = '比例、配乐这些录制的设置变了', true);
    return { script, video, song, remake: !!remake, why };
  },
  autoHTML() {
    const d = this.draft, a = this.auto, run = !!(a && a.on), plan = run ? a.plan : this.plan(false), canSong = Music.ready(), names = { script: '写讲解', video: '出画面', song: '配歌', save: '存进星球' };
    const direct = !!Video.direct(), remux = !run && plan.remake && this.prepSaved === 2; // remux：只重录（本机的料还在）
    const est = { script: '约 1 分钟', video: '3～10 分钟', song: '1～3 分钟', save: '马上' }, num = { script: '1', video: '2', song: '3', save: '4' };
    const todo = [plan.script && '写讲解和歌词', plan.video && '出画面、录成一条', plan.song && '配一首唱出来的歌', plan.remake && '按新设置重录成片'].filter(Boolean);
    const seq = run ? ['script', 'video', 'song', 'save'].filter((k) => k === 'save' || a.plan[k]) : []; // 这次要做的步骤（不做的那些不算进「第几步」）
    const st = (k) => {
      if (run) return k === a.step ? 'on' : a.done.includes(k) ? 'done' : a.plan[k] === false ? 'skip' : 'wait';
      if (k === 'save') return todo.length ? 'wait' : 'done';
      if (k === 'song' && (!canSong || d.autoSong === false)) return 'skip';
      return plan[k] || (k === 'video' && plan.remake) ? 'wait' : 'done';
    };
    const ic = (k) => { const s = st(k); return s === 'done' ? icon('check', 12) : s === 'skip' ? '—' : s === 'on' ? '' : num[k]; };
    const tip = (k) => { const s = st(k); if (s === 'on') return '<span data-auto-time>0:00</span>'; if (s === 'skip') return k === 'song' ? (canSong ? '这次不配' : '合成伴奏') : '不用做'; if (s === 'done') return '好了'; return !run && k === 'video' && plan.remake && !plan.video ? (remux ? '1～2 分钟 · 不花钱' : est.video) : est[k]; };
    const why = plan.why || {};
    const sum = run
      ? (this.composing ? '正在把画面、字幕和解说录成一条视频。请让这个页面留在前台，别切走、别最小化。' : `正在做第 ${seq.indexOf(a.step) + 1} 步，共 ${seq.length} 步。可以去别的页面，做好了会提醒你。`)
      : todo.length
        ? `这次会：${[plan.script && `<b>写讲解</b>${why.script ? `<em>（${esc(why.script)}）</em>` : ''}`, plan.video && `<b>出画面</b>${why.video ? `<em>（${esc(why.video)}）</em>` : ''}`, plan.song && `<b>配歌</b>${why.song ? `<em>（${esc(why.song)}）</em>` : ''}`, plan.remake && `<b>重录成片</b><em>（${esc(why.video || '')}；${remux ? '画面和配音都用上次的，不重新生成' : '上次的画面已经不在本机了，要重新生成'}）</em>`, '<b>存进星球</b>'].filter(Boolean).join(' → ')}。`
        : '讲解、成片、歌曲都是最新的。改了论文、风格或歌词，这里会只补做变了的那一步。';
    const onlyRemux = plan.remake && !plan.script && !plan.video && !plan.song;
    const msg = run ? '' : (this.status.auto || (onlyRemux
      ? (remux ? '换个比例、配乐，只要重新录一遍：画面和配音都用上次的，不花钱，大约一两分钟。这会儿请让页面留在前台。' : '录制的设置变了，可是上次生成的画面已经不在本机了：现在重录会重新生成画面（按视频模型的计费标准收费）。')
      : todo.length ? `${this.hasScript() ? '视频模型会按镜出 ' + d.ep.scenes.length + ' 段画面' : '讲解写好后，视频模型会按镜出 7～9 段画面'}，大约要 ${plan.song ? '5～15' : '3～10'} 分钟，按它的计费标准收费${plan.song ? '，歌曲按首计费' : ''}。做完自动存进「我的星球」。` : '想全部重来一遍，点下面的「全部重做」。'));
    if (!run && this.gate === 'sample' && (!this.sample || this.sample.i >= d.ep.scenes.length)) { this.gate = null; this.sample = null; } // 讲解重写过了，样片对不上：面板关掉（下次出画面前会重新开）
    const gate = !run ? this.gate : null;
    return `<div class="st-gen${run ? ' on' : ''}" id="stAuto">
      <h2 class="st-h">一键生成 <small>${run ? '正在做' : gate === 'sample' ? '先看样片' : gate === 'qa' ? '出片前的检查' : todo.length ? '要做 ' + todo.length + ' 步' : '都是最新的'}</small></h2>
      <p class="st-auto-sub">${sum}</p>
      <div class="st-steps">${Object.keys(names).map((k) => `<div class="st-stp ${st(k)}" data-stp="${k}"><i>${ic(k)}</i><b>${names[k]}</b><small>${tip(k)}</small></div>`).join('')}</div>
      ${gate === 'sample' ? this.sampleHTML() : gate === 'qa' ? this.qaHTML() : `<div class="st-gen-row">${run
        ? `<button class="cta st-cta" data-act="auto" disabled>${icon('spark', 18)}正在做…</button><button class="st-mini" data-act="auto-stop">先停下来</button>`
        : `<button class="cta st-cta" data-act="auto"${todo.length ? '' : ' disabled'}>${icon('spark', 18)}${todo.length ? this.ctaLabel() : '都是最新的'}</button>${todo.length ? '' : '<button class="st-mini" data-act="auto-force">全部重做</button>'}`}</div>`}
      ${canSong ? `<label class="st-auto-opt"><input type="checkbox" data-f="autoSong"${d.autoSong !== false ? ' checked' : ''}><i></i>顺便配一首唱出来的歌（歌曲模型按首计费）</label>` : '<p class="sty-note">没填歌曲生成的 Key 也行：这一集照样有歌曲版（念白 + 合成伴奏），不花钱。想要真唱的，点上面的「歌曲生成」胶囊。</p>'}
      ${direct && !run ? this.optsHTML() : ''}
      ${!run && !this.gateWanted() && direct ? `<p class="sty-note">出片之前想先看一眼样片（1 镜、两种画面风格、试听声音、挑开场）？<button data-act="gate-on">打开样片</button></p>` : ''}
      ${!run && this.autoRun ? `<div class="st-resume">${icon('spark', 13)}<span>上次做到一半，页面关掉了。${this.prepSaved === 2 ? '已经出来的画面还在，接着做不会重复生成。' : ''}</span><button class="st-mini" data-act="auto">接着做</button></div>` : ''}
      <p class="st-status ${run ? '' : this.statusType.auto || ''}" id="stStatusAuto">${msg}</p>
      ${!run && d.video ? `<div class="st-done-act"><button class="ghost-b" data-act="play">${icon('play', 14)}去舞台里看</button><button class="ghost-b" data-act="video-dl">${icon('download', 14)}下载成片</button></div>` : ''}
    </div>`;
  },
  /** 出片的设置：画面比例、成片配乐、音量统一、优先 MP4（直连视频模型、在本机合成时才有） */
  optsHTML() {
    const d = this.draft;
    return `<div class="st-opts">
      <label class="st-f st-opt"><span>画面比例</span><select data-f="ratio"><option value="9:16"${this.ratioOf(d) === '9:16' ? ' selected' : ''}>竖屏 9:16（抖音、红果、视频号）</option><option value="1:1"${this.ratioOf(d) === '1:1' ? ' selected' : ''}>方形 1:1</option><option value="16:9"${this.ratioOf(d) === '16:9' ? ' selected' : ''}>横屏 16:9（B 站、YouTube）</option></select></label>
      <label class="st-f st-opt"><span>成片配乐</span><select data-f="bgm"><option value=""${this.bgmOf(d) === '' ? ' selected' : ''}>不加配乐</option><option value="soft"${this.bgmOf(d) === 'soft' ? ' selected' : ''}>轻柔垫乐</option><option value="style"${this.bgmOf(d) === 'style' ? ' selected' : ''}>跟着音乐风格</option></select></label>
      <label class="st-auto-opt"><input type="checkbox" data-f="loud"${this.loudOf(d) ? ' checked' : ''}><i></i>音量统一</label>
      <label class="st-auto-opt"><input type="checkbox" data-f="wantMp4"${this.mp4Of(d) ? ' checked' : ''}><i></i>优先用 MP4</label>
    </div>
    <p class="sty-note">${this.bgmOf(d) ? '配乐在人声说话时自动压低，说完再回来。' : ''}${this.loudOf(d) ? '音量统一：每一镜的解说一样响。' : ''}${this.fmtNote(d)}</p>`;
  },
  /** 「一键生成」的按钮上写什么：只是录制的设置变了就重录；已经有讲解或成片了，再做就是把差的那几步补上 */
  ctaLabel() {
    const p = this.plan(false);
    return p.remake && !p.script && !p.video && !p.song ? (this.prepSaved === 2 ? '按新设置重录一遍' : '重新出片') : this.draft.video || this.hasScript() ? '补上差的部分' : '开始生成'; // 上次的画面已经不在本机了：重录也得重新生成，就别说「只重录」
  },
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
    if (this.sampleBusy) return toast('样片正在做：等它做完，或者点「先不做了」');
    const d = this.draft;
    if (!AI.ready()) { this.openKeys('llm'); toast('先填一个文本模型的 Key'); return; }
    if (!Video.ready()) { this.openKeys('video'); toast('再填一个视频生成模型的 Key'); return; }
    const need = (f, text) => { const el = $('[data-f="' + f + '"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* 老浏览器 */ } }, 350); } toast(text); };
    if (!(d.paper.abstract || '').trim() && !d.paper.text) return need('paper.abstract', '先粘贴论文摘要，或者上传 PDF');
    if (!(d.paper.title || '').trim() && !d.paper.text) return need('paper.title', '填一下论文原标题');
    if (Video.direct() && !Composer.supported()) { this.status.auto = '这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试。'; this.statusType.auto = 'err'; this.renderAll(); return; }
    const plan = force ? { script: true, video: true, song: Music.ready() && d.autoSong !== false, remake: false, why: {} } : this.plan(false);
    if (!plan.script && !plan.video && !plan.song && !plan.remake) { this.status.auto = '这一集是最新的，不用重做。'; this.statusType.auto = ''; this.renderAll(); return; }
    if (force) { this.prep = null; Prep.clear(d.id); } // 全部重做：画面也重新生成，不吃上次的料
    this.stopPreview();
    this.gate = null;
    this.auto = { on: true, step: 'script', done: [], plan, started: Date.now(), t0: Date.now() };
    this.autoRun = { on: true, at: Date.now() };
    this.status.auto = ''; this.statusType.auto = '';
    this.saveNow(); this.renderAll();
    for (const st of ['script', 'video', 'song', 'save']) {
      if (!this.auto || !this.auto.on) break;
      if (st === 'save') { if (this.qaPause('save')) return; } // 出片前的质量关：有要当心的，先给人看一眼
      else {
        if (!this.auto.plan[st] && !(st === 'video' && this.auto.plan.remake)) continue;
        if (st === 'video' && !force && this.needGate(d, this.auto.plan)) { // 出画面要花钱：先看一眼样片
          this.auto = null; this.autoRun = null;
          this.stopAutoClock();
          this.openGate('sample');
          return;
        }
        if (st === 'video' && !this.auto.plan.remake && this.qaPause('video')) return; // 讲解里有数字在论文里找不到出处：先问一句再出画面（只是重录、不花钱的就不问了）
      }
      this.auto.step = st; this.auto.t0 = Date.now(); this.saveNow(); this.renderAll();
      const ok = st === 'save' ? this.auto_save() : await this['auto_' + st]();
      if (!this.auto) break;
      if (!ok) {
        this.auto.on = false;
        if (!this.auto.stopped) {
          this.auto.failed = st; this.auto.why = this.status[st] || '没做成';
          if (st === 'song') { this.auto.step = 'save'; this.auto.saved = this.saveAfterQA(); } // 歌是可选的：没配成，做好的照样存进星球
          else if (st === 'video' && this.hasScript()) { this.auto.step = 'save'; this.auto.saved = this.saveAfterQA(); } // 画面没出来：先别丢了写好的讲解
        }
        break;
      }
      this.auto.done.push(st);
    }
    this.autoWrap();
  },
  /** 一条龙的收尾（或者在半路被挡下了）：做好了、停下了、没做完，各说一句 */
  autoWrap() {
    this.stopAutoClock();
    const a = this.auto, d = this.draft;
    if (!a) return;
    const names = { script: '写讲解', video: '出画面', song: '配歌', save: '保存' }, title = () => '「' + d.ep.title_zh + '」';
    if (a.on) {
      a.on = false; a.finished = Date.now();
      this.status.auto = a.failed === 'song' ? `${title()}做好了，已经存进「我的星球」。只是歌没配成：${a.why} 想再试，点「补上差的部分」只会重做配歌。` : `${title()}做好了，已经存进「我的星球」。`; this.statusType.auto = 'ok';
      if (App.view !== 'studio') toast(`${title()}做好了${a.failed === 'song' ? '，只是歌没配成' : ''}，已经存进「我的星球」`);
      this.titleDone('✓ 做好了');
    } else if (a.stopped) { this.status.auto = `停下来了。之后点「${this.ctaLabel()}」，就从停下的地方接着做。`; this.statusType.auto = ''; }
    else if (a.failed) {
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
  /** 存进星球之前过一遍质量关；没问题的直接存。返回有没有存上 */
  saveAfterQA() { return this.qaPause('save') ? false : this.auto_save(); },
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

  /* ---------- 出片前先看一眼样片（只做 1 镜）、出片前的质量关 ---------- */
  /** 出画面之前要不要先看样片：没设过的，做过成片的老用户默认不看、新用户默认看 */
  gateWanted() { const s = store.get('studio:gate', null); return s === 'on' ? true : s === 'off' ? false : !Works.list.some((w) => w.video); },
  /** 这一份讲解、这种画面风格、这个声音，看过（或者跳过）样片了就不再挡 */
  gateStamp(d = this.draft) { return JSON.stringify([((d.ep.scenes || [])[0] || {}).n, d.videoStyle, d.voice || '']); },
  needGate(d, plan) {
    if (!plan || !plan.video || !Video.direct() || !Composer.supported() || !this.gateWanted()) return false;
    const g = d.gate || {}, s = this.gateStamp(d);
    return g.ok !== s && g.skip !== s;
  },
  async openGate(kind, mode) {
    const d = this.draft;
    let now = null;
    this.gate = kind;
    this.stopPreview();
    if (kind === 'qa') {
      this.qaMode = mode || 'save';
      this.status.auto = this.qaMode === 'video' ? '出画面之前，先帮你把讲解检查了一遍。' : '做好了。存进星球之前，先帮你检查了一遍。'; this.statusType.auto = '';
    } else {
      const sc = (d.ep.scenes || [])[0] || {};
      now = Export.hookFix({ n: sc.n, lines: (sc.v || {}).lines }, d.ep) || { n: String(sc.n || '').replace(/[*#`]/g, '').trim() || '这一集还没写开场白', lines: [] }; // 开场太短、不算一句开场白的：也照样列出来，好歹有个「现在这版」
      this.sample = { i: Export.sampleShot(d.ep), hook: 0, voice: this.voiceOf(d) || ((Video.voices()[0] || {}).id || ''), alt: (this.altChoices()[0] || {}).prompt, style: 'cur', hooks: [now], hooksBy: '', hooksDone: false, clip: null, other: null, stampVoice: '', clipHook: 0, heard: {}, hearErr: {}, stage: '', err: '', stale: false, loading: false };
      this.status.auto = '先看一眼样片：挑好开场和声音，看看画面，满意了再点「就这样，全部生成」。'; this.statusType.auto = '';
    }
    this.saveNow(); this.renderAll(); this.scrollGate();
    if (kind !== 'sample' || !AI.ready()) { if (this.sample) this.sample.hooksDone = true; return; }
    AI.hooks(d.paper, d.ep).then((r) => { // 备选的开场让模型写；写不出来，模型那边已经拿这一集自己的四句话拼好了
      const s = this.sample;
      if (this.gate !== 'sample' || !s) return;
      s.hooksDone = true;
      if (s.hooks.length > 1) return;
      s.hooks = s.hooks.slice(0, 1).concat(r.list.filter((h) => !s.hooks.some((y) => y.n === h.n))).slice(0, 4); s.hooksBy = r.by;
      this.renderGate();
    }).catch(() => { if (this.sample) this.sample.hooksDone = true; });
  },
  scrollGate() { const t = $('#stGate') || $('#stAuto'); if (t) t.scrollIntoView({ block: 'start', behavior: document.hidden ? 'auto' : 'smooth' }); },
  /** 只重画面板这一块（整页重画会把正在试听的声音打断） */
  renderGate() {
    const old = $('#stGate');
    if (!old) return;
    const box = document.createElement('div');
    box.innerHTML = (this.gate === 'sample' ? this.sampleHTML() : this.qaHTML()).trim();
    if (box.firstElementChild) old.replaceWith(box.firstElementChild);
    this.syncAudioBar();
  },
  /** 样片的另一段拿哪种画面风格做对比：跟着论文走，或者预设里的一种（现在选的那种除外） */
  altChoices() {
    return [{ id: 'auto', prompt: '', name: '跟着论文走' }].concat(VIDEO_STYLES.map((s) => ({ id: s.id, prompt: s.prompt, name: s.name }))).filter((a) => a.prompt !== (this.draft.videoStyle || ''));
  },
  styleName(id) { return id === 'auto' ? '跟着论文走' : id === 'custom' ? '自己写的风格' : (VIDEO_STYLES.find((x) => x.id === id) || {}).name || '现在选的'; },
  setStyle(prompt) { const d = this.draft, p = VIDEO_STYLES.find((s) => s.prompt === prompt); d.videoStyle = prompt; d.videoStyleId = p ? p.id : prompt ? 'custom' : 'auto'; },
  /** 样片那一镜要是开场镜，而人挑了别的开场：样片就照挑好的那个开场做 */
  gateEP(s) {
    const d = this.draft, h = s.hooks[s.hook];
    return s.i === 0 && s.hook > 0 && h ? Object.assign({}, d.ep, { scenes: [S('hook', h.n, Object.assign({}, d.ep.scenes[0].v || {}, { lines: h.lines.slice() }))].concat(d.ep.scenes.slice(1)) }) : d.ep;
  },
  /** 挑中的开场里，数字能不能在论文里找到出处 */
  gateCheckHTML(s) {
    const qa = this.qaRun('video', this.gateEP(s)).items[0];
    return `<p class="st-g-check ${qa.level}" id="stGateCheck">${qa.level === 'ok' ? icon('check', 13) : '<b>!</b>'}<span>${esc(qa.text)}${qa.detail && qa.detail.length ? '：' + esc(qa.detail.slice(0, 4).join('；')) + (qa.detail.length > 4 ? ` 等 ${qa.detail.length} 处` : '') : ''}</span>${qa.level !== 'ok' && qa.level !== 'skip' ? '<button data-act="qa-rewrite">重写讲解（不花钱）</button>' : ''}</p>`;
  },
  sampleHTML() {
    const s = this.sample, d = this.draft;
    if (!s) return '';
    const curName = this.styleName(this.vstyleId(d)), altName = s.alt === '' ? '跟着论文走' : (VIDEO_STYLES.find((x) => x.prompt === s.alt) || {}).name || '另一种', voices = Video.voices();
    const picks = s.hooks.map((h, k) => `<label class="st-g-pick${s.hook === k ? ' on' : ''}"><input type="radio" name="stHook" data-sample="hook" value="${k}"${s.hook === k ? ' checked' : ''}><i>${k === 0 ? '现在这版' : '备选 ' + k}</i><span>${esc(h.n)}</span>${h.lines.length ? `<em>大字：${esc(h.lines.join(' / '))}</em>` : ''}</label>`).join('');
    return `<div class="st-gate" id="stGate">
      <h3>${icon('film', 16)}全部生成之前，先看一眼样片</h3>
      <p class="st-g-p">全量出画面要几分钟、按视频模型的价目计费。先只做 <b>1 镜</b>给你看；满意了再点「就这样，全部生成」，<b>样片那一镜直接用在成片里，不重复花钱</b>。</p>
      <div class="st-g-row"><b>① 挑开场</b><small>前 3 秒留不留得住人，全看它</small></div>
      <div class="st-g-picks">${picks}</div>
      <p class="sty-note">${s.hooks.length > 1 ? (s.hooksBy === 'model' ? '备选的三句是模型照着论文写的。' : s.hooksBy === 'mix' ? '备选里有几句是拿这一集自己的四句话拼的（模型只写出了一部分）。' : '模型没写出新的开场，备选是拿这一集自己的四句话拼的。') : s.loading || !s.hooksDone ? '正在让模型写几句备选开场…' : '模型这会儿没写出别的开场：先看现在这版，或者点「换一批」再试一次。'} ${AI.ready() ? `<button data-act="gate-hooks"${s.loading ? ' disabled' : ''}>换一批</button>` : ''}</p>
      <div class="st-g-row"><b>② 选声音</b><small>点「试听」，只念样片那一镜的一句话</small></div>
      ${voices.length ? `<div class="st-g-voices">${voices.map((v, k) => `<label class="st-g-voice${s.voice === v.id ? ' on' : ''}"><input type="radio" name="stVoice" data-sample="voice" value="${esc(v.id)}"${s.voice === v.id ? ' checked' : ''}><i>${esc(v.name)}</i><button class="st-mini" data-act="gate-hear" data-voice="${esc(v.id)}"${this.hearing ? ' disabled' : ''}>${this.hearing === v.id ? '合成中…' : icon('play', 12) + '试听'}</button>${s.heard[v.id] ? this.audioHTML({ url: s.heard[v.id] }, 'hear:' + k) : s.hearErr[v.id] ? `<small class="st-g-err">${esc(s.hearErr[v.id])}</small>` : ''}</label>`).join('')}</div>` : `<p class="sty-note">现在的文本模型配不了音（解说只出字幕、没有声音），所以挑不了声音。想要人声：文本模型选「硅基流动」或「通义千问 · 百炼」，或者在「我的 → 观看设置」里配「真人声解说」。</p>`}
      <div class="st-g-row"><b>③ 看样片</b><small>只做第 ${s.i + 1} 镜：现在选的「${esc(curName)}」一段，再换一种风格做一段对比</small></div>
      ${s.clip ? `<div class="st-g-clips">
        <div class="st-g-clip"><video src="${esc(s.clip.url)}" controls playsinline loop preload="metadata"></video><label class="st-g-pick${s.style === 'cur' ? ' on' : ''}"><input type="radio" name="stStyle" data-sample="style" value="cur"${s.style === 'cur' ? ' checked' : ''}><span>用「${esc(curName)}」</span></label></div>
        <div class="st-g-clip">${s.other ? `<video src="${esc(s.other.url)}" controls playsinline loop preload="metadata"></video><label class="st-g-pick${s.style === 'alt' ? ' on' : ''}"><input type="radio" name="stStyle" data-sample="style" value="alt"${s.style === 'alt' ? ' checked' : ''}><span>用「${esc(altName)}」</span></label>` : `<div class="st-g-empty">${s.otherErr ? '对比那一段没做出来：' + esc(s.otherErr) : '这一段还没做'}</div>`}
          <span class="st-g-altrow"><select data-sample="alt" aria-label="对比的画风">${this.altChoices().map((a) => `<option value="${esc(a.prompt)}"${a.prompt === s.alt ? ' selected' : ''}>对比：${esc(a.name)}</option>`).join('')}</select>${s.other ? '' : `<button class="st-mini" data-act="gate-sample" data-alt="1"${this.sampleBusy ? ' disabled' : ''}>${icon('film', 12)}做这一段对比（按 1 段画面计费）</button>`}</span></div>
      </div>` : ''}
      ${s.stale ? '<p class="sty-note st-stale">开场换了：样片是照旧开场做的，对不上了。重新生成一次样片，或者直接全部生成（样片那一镜会重做，要重新花一段画面的钱）。</p>' : ''}
      ${!s.clip || s.stale ? `<div class="st-g-one"><button class="ghost-b st-cta" data-act="gate-sample"${this.sampleBusy ? ' disabled' : ''}>${icon('film', 16)}${this.sampleBusy ? '正在做样片…' : s.clip ? '重新生成样片（2 段画面，按 2 段计费）' : '生成样片（2 段画面，按 2 段计费）'}</button>${this.sampleBusy ? '<button class="st-cancel" data-act="video-cancel">先不做了</button>' : ''}</div>` : ''}
      ${this.sampleBusy ? `<div class="st-g-bar"><i id="stGateBar"></i></div><p class="st-g-stage" id="stGateStage">${esc(s.stage)}</p>` : ''}
      ${s.err ? `<p class="st-status err">${esc(s.err)}</p>` : ''}
      ${this.gateCheckHTML(s)}
      <div class="st-g-foot">
        <button class="cta st-cta" data-act="gate-go">${icon('spark', 18)}就这样，全部生成</button>
        <button class="ghost-b" data-act="gate-skip">不用看样片，直接全部生成</button>
        <button class="st-mini" data-act="gate-never">以后不再看样片</button>
      </div>
    </div>`;
  },
  /** 样片面板上的选择：开场、声音、用哪种风格、对比的画风 */
  onSample(el) {
    const s = this.sample;
    if (!s) return;
    const k = el.dataset.sample, was = s.stale;
    if (k === 'hook') s.hook = Number(el.value);
    else if (k === 'voice') s.voice = el.value;
    else if (k === 'style') s.style = el.value === 'alt' ? 'alt' : 'cur';
    else if (k === 'alt') { s.alt = el.value; s.other = null; s.otherErr = ''; if (s.style === 'alt') s.style = 'cur'; this.renderGate(); return; }
    if (s.clip && s.i === 0) s.stale = s.hook !== s.clipHook;
    if (s.stale && s.style === 'alt') s.style = 'cur';
    if (s.stale !== was) return this.renderGate();
    $$('#stGate [data-sample]').forEach((x) => { const l = x.closest('label'); if (l && x.type === 'radio') l.classList.toggle('on', x.checked); });
    const chk = $('#stGateCheck');
    if (chk) { const box = document.createElement('div'); box.innerHTML = this.gateCheckHTML(s).trim(); if (box.firstElementChild) chk.replaceWith(box.firstElementChild); }
  },
  /** 做样片：只做一镜，现在选的风格一段、另一种风格一段（都要真花钱，各按一段画面计费）。altOnly：只补做对比的那一段 */
  async runSample(altOnly) {
    const d = this.draft, s = this.sample;
    if (!s || this.sampleBusy) return;
    if (!AI.ready()) { this.openKeys('llm'); toast('写画面提示词要用文本模型的 Key'); return; }
    if (!Video.ready()) { this.openKeys('video'); toast('先填视频生成模型的 Key'); return; }
    if (!Composer.supported()) return toast('这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试');
    if (this.refitting) await this.settled(); // 只有真有料在换记号才等：平时不多等一拍
    this.stopPreview();
    this.sampleBusy = true; s.err = ''; s.stage = altOnly ? '准备对比的那一段…' : '准备样片…';
    this.ctrlVideo = new AbortController();
    this.renderGate();
    const say = (t) => { s.stage = t; const el = $('#stGateStage'); if (el) el.textContent = t; };
    const draw = (p) => { const el = $('#stGateBar'); if (el) el.style.width = Math.round(Math.min(1, p) * 100) + '%'; };
    try {
      const ep = this.gateEP(s);
      if (altOnly && s.clip) s.other = await Video.sampleAlt({ ep, alt: s.alt, i: s.i, want: s.clip.want, signal: this.ctrlVideo.signal, onStatus: say, onProgress: draw });
      else {
        s.clip = await Video.sample({ ep, style: d.videoStyle, alt: { prompt: s.alt }, cache: { id: d.id, stamp: this.prepStamp(d) }, voice: s.voice, i: s.i, signal: this.ctrlVideo.signal, onStage: say, onProgress: draw });
        s.clipHook = s.hook; s.stampVoice = s.voice; s.other = s.clip.other || null; s.stale = false;
      }
    } catch (e) {
      s.err = e && e.name === 'AbortError' ? '样片先不做了。想好了再点一次。' : '样片没生成出来：' + sayErr(e);
    }
    this.sampleBusy = false; this.ctrlVideo = null; this.stopPreview();
    this.renderGate();
  },
  /** 试听一个声音：只拿样片那一镜的一句话去合成。点了「试听」也就选中了它（省得再点一遍） */
  async hearVoice(id) {
    const s = this.sample;
    if (!s || this.hearing) return;
    this.stopPreview();
    this.hearing = id; s.voice = id; s.hearErr[id] = ''; this.renderGate();
    try { s.heard[id] = URL.createObjectURL(await Video.narration(Video.speech(this.gateEP(s).scenes[s.i]), undefined, id)); }
    catch (e) { s.heard[id] = ''; s.hearErr[id] = sayErr(e, '这个声音合成不出来'); }
    this.hearing = ''; this.renderGate();
  },
  /** 换一批备选的开场 */
  async moreHooks() {
    const s = this.sample, d = this.draft;
    if (!s || s.loading || !AI.ready()) return;
    s.loading = true; this.renderGate();
    const r = await AI.hooks(d.paper, d.ep).catch(() => null);
    if (this.sample !== s || this.gate !== 'sample') return;
    s.loading = false;
    if (r && r.list.length) { s.hooks = s.hooks.slice(0, 1).concat(r.list.filter((h) => !s.hooks.some((y) => y.n === h.n))).slice(0, 4); s.hooksBy = r.by; s.hook = 0; if (s.clip && s.i === 0) s.stale = s.hook !== s.clipHook; }
    this.renderGate();
  },
  /** 单独点「生成视频」也要过这两道关（和「一键生成」一样）。能接着做返回 true；停下来问的返回 false，问完从这儿接着做 */
  gateVideo(full) {
    const d = this.draft, plan = this.plan(false);
    this.gateResume = () => this.genVideo(full);
    if (plan.video && this.needGate(d, plan)) { this.openGate('sample'); return false; }
    if (!plan.remake && this.qaPause('video')) return false;
    this.gateResume = null;
    return true;
  },
  /** 样片看完了：把挑好的开场、声音、风格用上，接着全部生成。skip：不看样片，直接全部生成 */
  async gateGo(skip) {
    const d = this.draft, s = this.sample, wasVoice = d.voice || '';
    if (this.sampleBusy) return toast('样片还在做：等它做完，或者点「先不做了」');
    const hook = !skip && s && s.hooks[s.hook] && s.hook > 0 ? s.hooks[s.hook] : null, other = !skip && s && s.clip && s.style === 'alt' && s.other ? s.other : null, keep = !skip && s && s.clip && !s.stale ? s.clip : null;
    if (hook) { d.ep.scenes[0] = S('hook', hook.n, Object.assign({}, d.ep.scenes[0].v || {}, { lines: hook.lines.slice() })); this.normalize(d.ep); }
    if (!skip && s && s.voice) d.voice = s.voice;
    if (other) this.setStyle(s.alt);
    d.gate = Object.assign({}, d.gate || {}, { [skip ? 'skip' : 'ok']: this.gateStamp(d) });
    this.gate = null; this.sample = null; this.ctrlVideo = null; this.keepPrep = !!keep;
    this.stopPreview();
    if (keep) { // 样片做过的料（那一镜的画面、配好的音）改挂到新的时间戳下，全量生成时直接用
      const i = keep.i, hookMoved = !!hook && i !== 0, voiceMoved = (d.voice || '') !== wasVoice;
      if (await Prep.restamp(d.id, this.prepStamp(d), (m) => {
        if (hookMoved) m.jobs[0] = { prompt: '', want: 0, id: '', state: 'wait', url: '' }; // 开场换了：开场那一镜的画面提示词重写，别的镜照用
        if (other) m.jobs = m.jobs.map((j, k) => (k === i ? { prompt: other.prompt, want: other.want, id: other.id, state: 'done', url: other.remote } : { prompt: '', want: 0, id: '', state: 'wait', url: '' })); // 换了风格：别的镜的提示词按新风格重写
      })) {
        if (hookMoved) Prep.del(d.id, 'v', 0);
        if (other) Prep.put(d.id, 'c', i, other.blob);
        if (voiceMoved) d.ep.scenes.forEach((_, k) => { if (k !== i || s.stampVoice !== d.voice) Prep.del(d.id, 'v', k); }); // 换了声音：配音重配（花不几个钱），画面照用。样片自己那段要是已经照新声音配过了，就留下
      }
      this.prep = null;
    }
    this.status.auto = ''; this.statusType.auto = '';
    this.saveNow();
    if (this.gateResume) { this.gateResume(); return; } // 从「生成视频」进来的：接着把视频做完就行，不顺带配歌、存星球
    this.autoAll(false);
  },

  /* ---------- 出片前的质量关：时长、字幕、配音、数字出处（只提醒，不拦人） ---------- */
  /** 「这一项、这一版看过了」的记号：只算这一项检查用到的输入——讲解和论文原文（两项都用），配音那一项再加上哪几镜有解说却没有声音。
   *  成片重录了一遍、时长变了，不用把看过的再问一遍 */
  qaStamp(id, d = this.draft) {
    const base = JSON.stringify([d.ep.scenes, d.paper.text, d.paper.abstract]);
    if (id !== 'voice') return base;
    const shots = d.video && d.video.timeline && Array.isArray(d.video.timeline.shots) ? d.video.timeline.shots : []; // 哪几镜有解说却没有声音：和 Export.check 里「配音」那一项同一个算法
    return JSON.stringify([base, shots.map((s, i) => (String((s && s.n) || '').replace(/[*#`]/g, '').trim() && !s.voice ? i : -1)).filter((i) => i >= 0)]);
  },
  /** mode：video 出画面之前（只看讲解里的数字）；save 存进星球之前（四项都看）。ep：要检查的讲解（挑了别的开场时给换过的） */
  qaRun(mode, ep) {
    const d = this.draft, v = mode === 'video' ? null : d.video, tl = v && v.timeline ? v.timeline : null, e = ep || d.ep;
    const rows = tl ? Composer.rows(tl) : Composer.rows(Composer.estimate(e, v ? v.seconds || 0 : 0));
    const r = Export.check({ ep: e, paper: d.paper, tl, rows, seconds: v ? v.seconds || 0 : 0, real: !!v });
    const items = mode === 'video' ? r.items.filter((x) => x.id === 'numbers') : r.items;
    // 存进自己的星球，只有「要当心」的才挡一下；时长、字幕这类提醒写在「拿去发布」那一块里，发布的时候再看，不然每存一次都要多点一下
    // 出画面之前已经为同一版讲解点过「没问题」的（数字出处），存进星球之前不再问第二遍
    const seen = d.qa || {};
    return { items, need: items.some((x) => seen[x.id] !== this.qaStamp(x.id) && (x.level === 'bad' || (mode === 'video' && x.level === 'warn'))) };
  },
  qaHTML() {
    const mode = this.qaMode, { items } = this.qaRun(mode), bad = items.filter((x) => x.level === 'bad').length, warn = items.filter((x) => x.level === 'warn').length;
    const li = (x) => `<li class="st-q ${x.level}"><b>${x.name}</b><span>${esc(x.text)}${x.note ? `<i>${esc(x.note)}</i>` : ''}</span>${x.detail && x.detail.length ? `<small>${esc(x.detail.slice(0, 6).join('；'))}${x.detail.length > 6 ? ' 等 ' + x.detail.length + ' 处' : ''}</small>` : ''}</li>`;
    return `<div class="st-gate st-qa" id="stGate">
      <h3>${bad || warn ? icon('clock', 16) + '出片前的检查：' + (bad ? '有 ' + bad + ' 项要当心' : '有 ' + warn + ' 项提醒') : icon('check', 16) + '出片前的检查：都过了'}</h3>
      <ul class="st-qs">${items.map(li).join('')}</ul>
      <p class="sty-note">只是提醒，不拦着：不想改就直接继续。</p>
      <div class="st-g-foot">
        <button class="cta st-cta" data-act="qa-go">${icon('spark', 18)}${mode === 'video' ? '没问题，继续出画面' : '没问题，存进星球'}</button>
        ${mode === 'video' ? `<button class="ghost-b" data-act="qa-rewrite">${icon('spark', 14)}重写讲解（不花钱）</button>` : ''}
        <button class="st-mini" data-act="qa-stop">先停在这儿</button>
      </div>
    </div>`;
  },
  /** 一条龙走到这一步，有要当心的就挡一下。返回有没有挡 */
  qaPause(mode) {
    const d = this.draft;
    if (mode === 'video' && d.gate && d.gate.ok === this.gateStamp(d)) return false; // 样片那一关已经点过「就这样」：不再问第二遍
    if (!this.qaRun(mode).need) return false;
    const a = this.auto;
    this.stopAutoClock(); this.autoRun = null; this.auto = null;
    if (mode === 'save') { a.on = false; this.qaAuto = a; } else this.qaAuto = null;
    this.openGate('qa', mode);
    return true;
  },
  qaGo() {
    const d = this.draft, mode = this.qaMode, a = this.qaAuto;
    d.qa = Object.assign({}, d.qa || {});
    this.qaRun(mode).items.forEach((x) => { d.qa[x.id] = this.qaStamp(x.id); }); // 面板上列的这几项，这一版看过了
    this.gate = null; this.qaAuto = null; this.stopPreview();
    if (mode === 'video') { this.status.auto = ''; this.statusType.auto = ''; if (this.gateResume) { this.gateResume(); return; } this.autoAll(false); return; }
    if (!a) { this.persist(true); return; } // 自己点的「保存到我的星球」
    this.auto = a;
    const ok = this.auto_save();
    a.on = ok;
    if (!ok) { a.failed = a.failed || 'save'; a.why = this.status.save || '没存上'; }
    this.autoWrap();
  },
  qaStop() {
    const a = this.qaAuto;
    this.gate = null; this.qaAuto = null; this.gateResume = null; this.stopPreview();
    if (this.qaMode === 'video') this.status.auto = '先停在这里了。想好了点「开始生成」，就从出画面接着做。';
    else if (a && a.failed) { this.auto = a; this.autoWrap(); return; } // 本来就有一步没做成：照实说
    else this.status.auto = '先不存。想好了点「保存到我的星球」，或者点上面的按钮补做。';
    this.statusType.auto = '';
    this.saveNow(); this.renderAll();
  },
  /** 自己点的「保存到我的星球」：先过一遍质量关，没问题直接存 */
  saveAsk() {
    if (!this.hasScript()) return this.persist(true);
    if (this.qaRun('save').need) { this.qaAuto = null; this.openGate('qa', 'save'); return; }
    this.persist(true);
  },

  /* ---------- 出片之后：字幕文件、封面、发布包、发布文案 ---------- */
  pubStamp(w) { const e = w.ep || {}, p = w.paper || {}; return JSON.stringify([e.title_zh, e.evidence, e.motivation, e.method, e.result, e.conclusion, e.tags, ((e.scenes || [])[0] || {}).v, p.title, p.arxiv, p.venue, p.year]); },
  /** 发布文案：改过、存下的那份优先；没有就按讲解现写一份 */
  pubOf(w) {
    const c = w.pub;
    return c && Array.isArray(c.titles) && c.titles.length && c.desc ? c : Object.assign(Export.copyLocal(w.ep, w.paper), { stamp: this.pubStamp(w) });
  },
  /** 成片的时间表：成片留了记录就用它（每一镜解说的真实长度），没留就按字数估（est 为真） */
  timeRows(w) {
    const work = w || this.draft, v = work.video || {}, est = Composer.estimate(work.ep, v.seconds || 0);
    return v.timeline && Array.isArray(v.timeline.shots) && v.timeline.shots.length === (work.ep.scenes || []).length ? { rows: Composer.rows(v.timeline), est: false } : { rows: Composer.rows(est), est: true };
  },
  /** 成片的文件：本机合成的从本机存储里取，在线的按地址取 */
  async videoBlob(v) {
    if (v.local && v.key) { try { const b = await IDB.get(v.key); if (b) return b; } catch (e) { /* 读不出来就去取地址 */ } }
    if (!v.url) throw new Error('成片的文件不在了');
    const r = await fetch(v.url);
    if (!r.ok) throw new Error('成片取不出来（HTTP ' + r.status + '）');
    return r.blob();
  },
  /** 给「取一帧」用的地址：已经在页面里的地址直接用；别的作品先把文件读出来，临时给一个地址（mine 为真：用完要还回去） */
  async frameSrc(v) {
    if (v.url && !v.local) return { src: v.url, mine: false };
    if (v.url && v === (this.draft.video || {})) return { src: v.url, mine: false };
    return { src: URL.createObjectURL(await this.videoBlob(v)), mine: true };
  },
  /** 字幕文件：SRT、VTT 两种 */
  subDL(fmt, w) {
    const work = w || this.draft, v = work.video;
    if (!v) return toast('还没有成片，也就没有字幕');
    const { rows, est } = this.timeRows(work), cues = Export.cueRows(rows);
    if (!cues.length) return toast('这条成片没有解说，也就没有字幕');
    Export.saveText(fmt === 'vtt' ? Export.vtt(cues) : Export.srt(cues), Export.fileSafe(work.ep.title_zh || '宇宙狗') + '.' + fmt, 'text/plain;charset=utf-8');
    if (!w) toast('字幕文件好了，在「下载」里' + (est ? '（这条成片没留每一镜的时间，字幕时间是按字数估的）' : ''));
  },
  /** 从成片里取一帧当封面：人挑过的那一镜；没挑过就「划重点」那一镜；再没有就第一镜 */
  async grabCover(w) {
    const work = w || this.draft, v = work.video, mine = work === this.draft;
    if (!v || this.coverBusy) return null;
    const idx = Export.coverShot(work.ep, work.coverShot), at = Export.coverAt(this.timeRows(work).rows, idx);
    this.coverBusy = true;
    if (mine) { this.status.video = '正在从成片里取封面…'; this.statusType.video = ''; this.renderAll(); }
    let src = null;
    try {
      src = await this.frameSrc(v);
      const blob = await Export.frame(src.src, at);
      if (mine) {
        if (this.cover && this.cover.url.indexOf('blob:') === 0) URL.revokeObjectURL(this.cover.url);
        this.cover = { for: work.id, url: URL.createObjectURL(blob) };
        this.status.video = `封面取的是第 ${idx + 1} 镜。想换一镜：点「看讲解版预览」，翻到那一镜，点「封面用这一镜」。`; this.statusType.video = 'ok';
      }
      return blob;
    } catch (e) {
      if (mine) { this.status.video = '封面没取出来：' + sayErr(e, ''); this.statusType.video = 'err'; }
      return null;
    } finally { if (src && src.mine) URL.revokeObjectURL(src.src); this.coverBusy = false; if (mine && work === this.draft) this.renderAll(); }
  },
  async coverDL() { const b = await this.grabCover(); if (b) Export.save(b, Export.fileSafe(this.draft.ep.title_zh || '宇宙狗') + '-封面.jpg'); },
  /** 发布包：视频 + 字幕（SRT）+ 封面 + 文案，打成一个压缩包。w：作品列表里点的（不给就是手上这份） */
  async packZip(w) {
    const work = w || this.draft, v = work.video, mine = work === this.draft, d = this.draft;
    if (!v) return toast('还没有成片：先出片，再打包');
    if (this.pubBusy) return;
    const name = Export.fileSafe(work.ep.title_zh || '宇宙狗'), say = (t, type) => { if (mine) { this.status.video = t; this.statusType.video = type || ''; } else { this.status.pub = t; this.statusType.pub = type || ''; } };
    this.pubBusy = true; say('正在打包：取出视频、字幕、封面…');
    if (mine) this.renderAll();
    let vb = null, src = null;
    try {
      vb = await this.videoBlob(v);
      const ext = vb.type === 'video/mp4' ? 'mp4' : /webm/.test(vb.type) ? 'webm' : ((String(v.url || '').match(/\.(mp4|webm|mov|m4v)(\?|#|$)/i) || [])[1] || (v.mime === 'video/mp4' ? 'mp4' : 'webm')).toLowerCase();
      const { rows, est } = this.timeRows(work), cues = Export.cueRows(rows), copy = this.pubOf(work), idx = Export.coverShot(work.ep, work.coverShot), L = Composer.layout(v.ratio), video = name + '.' + ext;
      let cover = null, why = '';
      if (!v.url) src = URL.createObjectURL(vb); // 作品列表里点的：文件刚从本机存储读出来，临时给一个地址
      try { cover = await Export.frame(v.url || src, Export.coverAt(rows, idx)); } catch (e) { why = sayErr(e, ''); } // 封面取不到（视频接口不让网页读画面）：别的照给，明说
      if (mine) { if (cover) { if (this.cover && this.cover.url.indexOf('blob:') === 0) URL.revokeObjectURL(this.cover.url); this.cover = { for: work.id, url: URL.createObjectURL(cover) }; } this.status.video = '正在打包…'; this.renderAll(); }
      const files = [{ name: video, data: new Uint8Array(await vb.arrayBuffer()) }, { name: name + '.srt', data: Export.srt(cues) }];
      if (cover) files.push({ name: name + '-封面.jpg', data: new Uint8Array(await cover.arrayBuffer()) });
      files.push({ name: name + '-文案.txt', data: '\ufeff' + Export.copyText(copy, { video, size: L.W + '×' + L.H, length: fmtDur(v.seconds || rows[rows.length - 1].end), sub: name + '.srt', est, cover: cover ? idx + 1 : 0 }) });
      try {
        Export.save(new Blob(Export.zipParts(files), { type: 'application/zip' }), name + '-发布包.zip');
        say('发布包好了，在「下载」里。' + (why ? '只是封面没取出来：' + why : ''), why ? 'err' : 'ok');
        if (!mine) toast('发布包好了，在「下载」里');
      } catch (e) {
        if (!e || !e.tooBig) throw e;
        files.forEach((f) => Export.save(new Blob([f.data], { type: 'application/octet-stream' }), f.name)); // 太大了，打不成一个包：一个一个下
        say('文件太大，打不成一个包：改成一个个下载了（一共 ' + files.length + ' 个）。', '');
      }
    } catch (e) { say('没打包成：' + sayErr(e, '成片取不出来'), 'err'); }
    if (src) URL.revokeObjectURL(src);
    this.pubBusy = false;
    this.saveNow();
    if (mine || Works.get(work.id)) Works.persist();
    this.renderAll();
  },
  pubHTML(v) {
    const d = this.draft, copy = this.pubOf(d), stale = copy.stamp !== this.pubStamp(d), est = !(v.timeline && Array.isArray(v.timeline.shots) && v.timeline.shots.length);
    return `<div class="st-pub"><b>拿去发布</b>
      <div class="st-pub-b"><button class="st-mini lime" data-act="pack-zip"${this.pubBusy ? ' disabled' : ''}>${icon('download', 13)}${this.pubBusy ? '正在打包…' : '打包发布包'}</button><button class="st-mini" data-act="sub-dl" data-fmt="srt">字幕 SRT</button><button class="st-mini" data-act="sub-dl" data-fmt="vtt">字幕 VTT</button><button class="st-mini" data-act="cover-dl"${this.coverBusy ? ' disabled' : ''}>${this.coverBusy ? '正在取…' : '封面图'}</button></div>
      ${(() => { const notes = this.qaRun('save').items.filter((x) => x.level === 'warn' || x.level === 'bad'); return notes.length ? `<p class="st-pub-warn">${icon('clock', 13)}<span>发布前看一眼：${notes.map((x) => x.name + '，' + x.text).join(' ')}。</span></p>` : ''; })()}
      <p class="sty-note">发布包 = 视频 + 字幕 + 封面 + 文案，打成一个压缩包。SRT、VTT 是两种格式的字幕文件，传到抖音、B 站、YouTube 可以当字幕用；${est ? '这条成片没留下每一镜的时间记录，字幕的时间是按字数估的' : '字幕的时间跟着每一镜的解说走'}。</p>
      ${this.cover && this.cover.for === d.id ? `<img class="st-cover${v.ratio === '1:1' ? ' st-ar-11' : v.ratio === '16:9' ? ' st-ar-169' : ''}" src="${this.cover.url}" alt="封面预览">` : ''}
      <details class="st-copy"><summary>${icon('doc', 13)}文案：三个备选标题、一段简介、话题标签<i>${copy.by === 'model' ? '模型写的' : '按讲解自动写的'}${stale ? ' · 讲解改过了，这份是旧的' : ''}</i></summary>
        <label class="st-f"><span>备选标题 <i>一行一个，发布时挑一个用</i></span><textarea data-pub="titles" rows="3">${esc(copy.titles.join('\n'))}</textarea></label>
        <label class="st-f"><span>简介</span><textarea data-pub="desc" rows="6">${esc(copy.desc)}</textarea></label>
        <label class="st-f"><span>话题标签 <i>用空格分开，不用带 #</i></span><input data-pub="tags" value="${esc(copy.tags.join(' '))}"></label>
        <div class="st-pub-b"><button class="st-mini" data-act="copy-local">按讲解重写</button>${AI.ready() ? `<button class="st-mini" data-act="copy-ai">${icon('spark', 12)}让模型写文案</button>` : `<button class="st-mini" data-act="keys" data-tab="llm">${icon('spark', 12)}让模型写文案（先填文本模型的 Key）</button>`}<button class="st-mini" data-act="copy-dl">${icon('download', 12)}单独下载文案</button></div>
        <p class="st-status ${this.statusType.pub || ''}">${this.status.pub || '文案先按这一集的标题、一句话和四格内容写好了，可以直接改；填了文本模型的 Key，也可以让模型写。'}</p>
      </details></div>`;
  },
  copyLocal() {
    const d = this.draft;
    d.pub = Object.assign(Export.copyLocal(d.ep, d.paper), { stamp: this.pubStamp(d) });
    this.status.pub = '按讲解重新写了一份，可以接着改。'; this.statusType.pub = '';
    this.saveNow(); this.renderAll();
  },
  async copyAI() {
    const d = this.draft;
    if (!AI.ready()) { this.openKeys('llm'); return; }
    this.status.pub = '正在让模型写文案…'; this.statusType.pub = ''; this.renderAll();
    try { d.pub = Object.assign(await AI.copy(d.paper, d.ep), { stamp: this.pubStamp(d) }); this.status.pub = '模型写好了：不满意可以自己改，或者点「按讲解重写」。'; this.statusType.pub = 'ok'; }
    catch (e) { if (e && e.name === 'AbortError') return; this.status.pub = '模型没写出能用的文案（' + sayErr(e) + '），先留着按讲解写的那份。'; this.statusType.pub = 'err'; }
    this.saveNow(); this.renderAll();
  },
  copyDL() { const d = this.draft; Export.saveText('\ufeff' + Export.copyText(this.pubOf(d), {}), Export.fileSafe(d.ep.title_zh || '宇宙狗') + '-文案.txt', 'text/plain;charset=utf-8'); },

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
      this.normalize(this.draft.ep); // 现在就按存进星球时的样子把分镜整理好：讲解写出来前后一个样，本机的料、「看过了」的记号才对得上号
      this.sel = 0; ok = true;
      this.draft.stamps = Object.assign({}, this.draft.stamps, { script: stamp, video: '', audio: '' }); // 讲解换了：视频和歌都要跟着重来
      Prep.clear(this.draft.id); this.prep = null; // 上次备好的画面、配音也对不上了
      this.draft.coverShot = null; this.keepPrep = false; // 镜的次序可能变了：原先挑的「封面用这一镜」不算数
      if (this.gate === 'sample') { this.gate = null; this.sample = null; } // 样片是对着旧讲解做的：对不上了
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
      if (kind !== 'pend' && kind !== 'saved') return this.stopPreview(); // 样片里试听声音的那一种：放不出来就停下来，别去动歌曲的提示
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
    // 整理分镜之前先记下几样东西现在的样子：整理之后讲解写出来变了，本机的料、「看过了」的记号要跟着换过去
    const was = { prep: this.prepStamp(d), gate: d.gate && d.gate.ok, qa: d.qa ? Object.keys(d.qa).map((k) => [k, d.qa[k]]) : [] };
    this.normalize(d.ep);
    if (fresh) d.stamps.video = this.stampVideo(); // 保存时会把分镜重新整理一遍，整理前后写出来不一样：整理前对得上，整理后也对得上，记下整理后的样子
    if (was.prep !== this.prepStamp(d)) this.refitting = Prep.refit(d.id, was.prep, this.prepStamp(d), d.ep.scenes.length).then((ok) => { if (ok) this.checkPrep(); }).catch(() => {}).then(() => { this.refitting = null; }); // 本机的料还认得出来：之后只重录，不花钱
    if (d.gate && d.gate.ok === was.gate) d.gate.ok = this.gateStamp(d);
    if (d.qa) was.qa.forEach(([k, v]) => { if (d.qa[k] === v) d.qa[k] = this.qaStamp(k); });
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
      // 出片的设置、解说的声音、封面取哪一镜、发布文案、样片关和质量关的记录
      ratio: this.ratioOf(d), bgm: this.bgmOf(d), loud: this.loudOf(d), wantMp4: this.mp4Of(d), voice: d.voice || '', coverShot: d.coverShot || null, pub: d.pub || null, gate: d.gate || null, qa: d.qa || null,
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
    this.pendingAudio = null; this.sel = 0; this.showVideo = true; this.videoErr = ''; this.prep = null;
    this.gate = null; this.sample = null; this.qaAuto = null; this.cover = null; this.keepPrep = false; // 样片、质量关的面板和封面预览只属于刚才那一份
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
      if (this.draft.id === id) { this.draft = this.blank(); this.sel = 0; this.showVideo = true; this.gate = null; this.sample = null; this.qaAuto = null; this.cover = null; this.prep = null; this.keepPrep = false; store.set('studio-draft', this.snapshot()); }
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
  /** 本机的料正在换记号：等它换完再去看料在不在。不然一查，会把它当成对不上号的清掉 */
  async settled() { for (let i = 0; i < 5 && this.refitting; i++) await this.refitting; },
  /** 本机有没有这一集上次备好的料（prepSaved：0 还没查、1 没有、2 有）。有了或没了，按钮上的字不一样，要重画一次 */
  checkPrep() {
    const id = this.draft.id, stamp = this.prepStamp(this.draft);
    return (this.refitting ? this.settled().then(() => Prep.has(id, stamp)) : Prep.has(id, stamp)).then((ok) => {
      const v = ok ? 2 : 1, ch = v !== this.prepSaved;
      this.prepSaved = v;
      if (ch && $('#studio').classList.contains('on') && $('#studioBody').children.length) this.renderAll();
    }).catch(() => {});
  },

  videoHTML() {
    const d = this.draft, ep = d.ep, v = d.video && d.video.url ? d.video : null, showV = !!v && this.showVideo, n = ep.scenes.length, h = this.stageH();
    const mine = !!this.busy.video && this.videoFor === d.id, other = !!this.busy.video && !mine, direct = !!Video.direct(), next = this.prepOK(d), rec = mine && this.composing;
    this.lastH = h;
    const ar = v && v.ratio && Composer.RATIOS[v.ratio] ? v.ratio : this.ratioOf(d); // 成片的画面比例：按这条成片录的时候算；还没成片就按现在选的
    const box = (ar === '9:16' ? '' : ' st-ar-' + ar.replace(':', '')) + (showV || rec ? ' st-showv' : ''); // 方形、横屏：放成片（或者正在录的画布）的那块框跟着变；讲解版预览还是竖屏
    const mk = !mine && !other && !!v && direct && this.prepSaved === 2 && this.plan(false).remake; // 只是录制的设置变了、上次的料还在：只重录，不花钱
    const meta = v ? (v.seconds ? fmtDur(v.seconds) + ' · ' : '') + [v.model, fmtDate(v.at)].filter(Boolean).join(' · ')
      : this.hasScript() ? `讲解约 ${fmtDur(Data.estSeconds(ep))} · ${n} 镜` : '';
    const note = this.status.video || (Video.ready()
      ? !v && next ? '画面和配音都备好了。点「接着合成视频」，让这个页面留在前台。'
      : !v && this.prepSaved === 2 && direct ? '上次生成的画面和配音还在这台设备上：接着做不会重复生成已经出来的那几镜。'
      : direct ? '每一镜的画面由视频模型生成，在你的浏览器里拼成一条。通常要 3～10 分钟，按视频模型的计费标准收费。'
      : '通常要 3～10 分钟，按视频模型的计费标准收费。'
      : '要先填视频生成模型的 Key。');
    return `<section class="card st-step st-video${mine ? ' busy' : ''}" style="--h:${h}px">
      <div class="st-vmain">${this.autoHTML()}${v ? this.pubHTML(v) : ''}</div>
      <div class="st-vside">
      <div class="st-gen-sep"></div>
      <h2 class="st-h st-h2">成片${meta ? `<small>${esc(meta)}</small>` : ''}</h2>
      <div class="st-vwrap${box}">
        ${showV
          ? `<div class="st-vphone" id="stVPhone"><video id="stVideoEl" src="${esc(v.url)}"${v.poster ? ` poster="${esc(v.poster)}"` : ''} controls playsinline loop preload="metadata"></video><button class="vp-fs" data-act="video-fs" aria-label="${this.vfs ? '退出全屏' : '全屏看这条视频'}" title="${this.vfs ? '退出全屏' : '全屏'}（双击视频也行）">${icon('full', 13)}<span>${this.vfs ? '退出全屏' : '全屏'}</span></button></div>`
          : rec ? `<div class="st-vslot" id="stCompSlot"></div>` : `<div class="pv-phone stage" id="pvStage" style="--s:${(h / 844).toFixed(4)}"></div>`}
        ${mine ? this.progressHTML() : ''}
      </div>
      ${this.hasScript() && !showV && !mine ? `<div class="pv-bar"><button data-act="pv-prev" aria-label="上一镜"${this.sel === 0 ? ' disabled' : ''}>${icon('left', 16)}</button><span id="pvLabel">第 ${this.sel + 1} 镜 · 共 ${n} 镜</span><button data-act="pv-next" aria-label="下一镜"${this.sel >= n - 1 ? ' disabled' : ''}>${icon('right', 16)}</button></div><p class="pv-meta" id="pvMeta"></p>${v ? `<div class="st-cover-pick">${this.coverPickHTML()}</div>` : ''}` : ''}
      ${v && this.hasScript() ? `<button class="st-link" data-act="video-view">${showV ? '看讲解版预览' : '看视频成片'}</button>` : ''}
      ${showV ? `<div class="st-vbtns"><button class="st-mini lime" data-act="video-dl">${icon('download', 13)}下载成片</button><button class="st-mini" data-act="video-del">不要这条了</button></div>` : ''}
      ${!v && d.clipLinks && d.clipLinks.some(Boolean) ? `<div class="st-clips"><span>生成的画面</span>${d.clipLinks.map((u, i) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">第 ${i + 1} 镜</a>` : '')).join('')}</div>` : ''}
      <button class="ghost-b st-cta" data-act="gen-video" ${mine || other || this.busy.script ? 'disabled' : ''}>${icon('film', 16)}${mine ? (rec ? '正在合成…' : '出片中…') : other ? '另一集正在出片…' : next ? '接着合成视频' : mk ? '按新设置重录一遍（画面不重新生成，不花钱）' : v ? '重新生成视频' : this.jobFresh(d.videoJob) ? '继续等成片' : this.prepSaved === 2 && direct ? '接着做视频' : '只生成视频'}</button>
      ${mk ? `<button class="st-link" data-act="gen-video" data-full="1">画面也重新生成（按视频模型的价目计费）</button>` : ''}
      ${mine ? `<button class="st-cancel" data-act="video-cancel">${rec ? '停止合成' : '不等了'}</button>` : ''}
      <p class="st-status ${this.statusType.video || ''}" id="stStatusVideo">${note}</p>
      </div>
    </section>`;
  },
  /** 预览下面那一行：封面取哪一镜（从成片里取） */
  coverPickHTML() {
    const d = this.draft, on = d.coverShot === this.sel;
    return `<button class="st-mini${on ? ' on' : ''}" data-act="cover-mark" title="取封面时，就从成片的这一镜取">${icon('film', 12)}${on ? '封面就用这一镜' : '封面用这一镜'}</button>${d.coverShot != null && !on ? '<button class="st-link" data-act="cover-unmark">封面改回自动</button>' : ''}`;
  },
  /** 预览翻到某一镜：封面那一行跟着变（选中的是这一镜） */
  markCover(reset) {
    const d = this.draft;
    d.coverShot = reset ? null : this.sel;
    this.saveNow();
    this.status.video = reset ? '封面改回自动：优先取「划重点」那一镜，没有就第一镜。' : `封面改用第 ${this.sel + 1} 镜。下面会先取一张给你看看。`;
    this.statusType.video = '';
    this.renderAll();
    this.grabCover();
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

  async genVideo(full) {
    const d = this.draft;
    if (this.busy.video || this.busy.script) return;
    if (this.sampleBusy) return toast('样片正在做：等它做完，或者点「先不做了」');
    // 两个 Key 都要：没填的按顺序要——先文本模型（讲解靠它写），再视频模型
    if (!this.hasScript() && !AI.ready()) { this.openKeys('llm'); toast('先填文本模型的 Key：讲解靠它来写'); return; }
    if (!Video.ready()) { this.openKeys('video'); toast('再填一个视频生成模型的 Key'); return; }
    if (Video.direct()) { // 直连视频模型：画面一镜一段地生成，在本机合成
      if (!Composer.supported()) { this.status.video = '这个浏览器没法在页面里合成视频，换 Chrome、Edge 或 Safari 的最新版试试。'; this.statusType.video = 'err'; this.renderAll(); return; }
      // 只是录制的设置变了（比例、配乐、音量统一、格式）、上次的料还在本机：只重录一遍，画面和配音都用上次的，不花钱
      if (!full && d.video && this.prepSaved === 2 && this.plan(false).remake) return this.makeVideo(true);
      if (!this.hasScript() && !(await this.genScript())) return;
      if (!this.gateVideo(full)) return; // 出画面要花钱：和「一键生成」一样，先看一眼样片、讲解里的数字先问一句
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
  /** remux：只重录一遍（画面和配音用上次的，不花钱）。刚看完样片的（keepPrep）：样片那一镜的料要用上，不清掉 */
  async makeVideo(remux) {
    const d = this.draft, same = () => this.draft === d, stamp = this.stampVideo(), keep = !!this.keepPrep;
    this.keepPrep = false;
    this.videoErr = '';
    this.showVideo = true; this.busy.video = true; this.videoFor = d.id; this.ctrlVideo = new AbortController(); // 先占上「正在做」：下面要等本机的旧料清掉，这几毫秒里不能再被点一次（会重复提交画面、重复花钱）
    this.composing = false;
    if (this.refitting) await this.settled(); // 只有真有料在换记号才等
    if (d.video && !remux && !keep) { this.prep = null; await Prep.clear(d.id); } // 已经有一条了还要重做：画面重新生成，不吃上次的料（先等旧料清干净再动手，别跟下面读料的那一步抢）
    this.prog = { p: 0, text: this.prepOK(d) ? '画面和配音都备好了，接着录…' : '准备中…', t0: Date.now() };
    this.status.video = ''; this.statusType.video = '';
    if (same()) this.renderAll();
    this.startClock();
    const say = (s) => { if (!this.prog) return; this.prog.text = s; const el = $('#stVpStage'); if (el) el.textContent = s; };
    const draw = (p) => { if (!this.prog) return; this.prog.p = p; const el = $('#stVideoProg'); if (el) el.style.setProperty('--p', p.toFixed(3)); const pc = $('#stVpPct'); if (pc) pc.innerHTML = Math.round(p * 100) + '<i>%</i>'; };
    try {
      const reuse = this.prepOK(d) ? this.prep.prep : null, ar = this.ratioOf(d), rec = this.recStamp(d); // 出片的设置在动手前就定下来、记下来：录的时候人还能改下拉框
      const r = await Video.make({
        ep: d.ep, style: d.videoStyle, signal: this.ctrlVideo.signal, onStage: say, onProgress: draw,
        reuse, cache: { id: d.id, stamp: this.prepStamp(d) }, voice: this.voiceOf(d) || undefined, ratio: ar, bed: this.bedOf(d), loud: this.loudOf(d), mp4: this.mp4Of(d), freeze: !!remux,
        onPrepared: (prep) => { this.prep = { for: d.id, stamp, prep }; },
        canvas: () => { // 录的就是手机屏幕那块画布：边录边看
          this.composing = true;
          const cv = this.recCanvas || (this.recCanvas = document.createElement('canvas'));
          if (same()) { if (!$('#stCompSlot')) this.renderAll(); const slot = $('#stCompSlot'); if (slot && cv.parentNode !== slot) slot.appendChild(cv); }
          else if (cv.parentNode) cv.remove();
          return cv;
        },
      });
      const meta = { seconds: r.seconds, mime: r.mime, model: r.model, provider: r.provider, poster: r.poster || '', timeline: r.timeline, ratio: r.ratio, rec }; // timeline：每一镜的真实起止（导出字幕、取封面要用）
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
      d.stamps = Object.assign({}, d.stamps, { video: stamp }); // 备好的料留在本机（prepSaved 由 checkPrep 重新查）：之后只换个比例、配乐、格式，重录一遍就行，不用重新生成画面
      if (same()) { // 料留在本机：之后只是换个比例、配乐、格式，重录一遍就行，不用重新生成画面（别的稿子留下的，两天后自动清）
        this.status.video = kept ? (remux ? '按新设置重录好了：画面和配音都是用的上次的，没有重新生成。' : '视频好了。可以播放、下载，或者存进「我的星球」。') : '视频做好了，可是浏览器的存储空间不够，没法存进这台设备：现在可以播放、下载。想留在「我的星球」里，先到「我的」清一清地方，再点「保存」。';
        this.statusType.video = kept ? 'ok' : 'err';
        this.checkPrep();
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
    const cp = $('.st-cover-pick'); if (cp) cp.innerHTML = this.coverPickHTML();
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
  settle(root) { settleAnims(root); }, // 写在 util.js 里（播放器定帧也要用；这一块是用到才加载的）

  /* ---------- 事件 ---------- */
  onInput(e) {
    const pf = e.target.closest('[data-profile]');
    if (pf) { Profile.name = pf.value; return; }
    const pb = e.target.closest('[data-pub]');
    if (pb) { // 发布文案：三个备选标题（一行一个）、简介、话题标签。只存不重画，打字不会被打断
      const d = this.draft, k = pb.dataset.pub, line = (s) => String(s || '').split(/\n/).map((t) => t.trim()).filter(Boolean);
      d.pub = Object.assign({}, this.pubOf(d), k === 'titles' ? { titles: line(pb.value).slice(0, 3) } : k === 'tags' ? { tags: pb.value.split(/[\s，,、#]+/).map((t) => t.trim()).filter(Boolean).slice(0, 12) } : { desc: pb.value });
      if (pb.tagName === 'TEXTAREA') fitArea(pb);
      d.updatedAt = Date.now();
      this.autosave();
      return;
    }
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
    const smp = e.target.closest('[data-sample]');
    if (smp) { this.onSample(smp); return; } // 样片面板上的选择：开场、声音、用哪种风格、对比的画风
    if (e.target.closest('[data-pub]')) return; // 文案框：input 已经存过，这里不用整页重画（会把正在打字的框刷掉）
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
      case 'gen-video': this.genVideo(b.dataset.full); break;
      case 'video-cancel': if (this.ctrlVideo) this.ctrlVideo.abort(); break;
      case 'video-view': this.showVideo = !this.showVideo; this.renderAll(); break;
      case 'video-fs': this.videoFS(); break;
      case 'video-dl': this.downloadVideo(); break;
      case 'video-del': this.dropVideo(d); this.prep = null; this.prepSaved = 1; Prep.clear(d.id); this.cover = null; this.status.video = '已去掉这条视频。'; this.statusType.video = ''; this.saveNow(); this.renderAll(); break;
      // 出片之后：字幕、封面、发布包、文案
      case 'sub-dl': this.subDL(b.dataset.fmt); break;
      case 'cover-mark': this.markCover(false); break;
      case 'cover-unmark': this.markCover(true); break;
      case 'cover-dl': this.coverDL(); break;
      case 'pack-zip': this.packZip(); break;
      case 'copy-local': this.copyLocal(); break;
      case 'copy-ai': this.copyAI(); break;
      case 'copy-dl': this.copyDL(); break;
      case 'work-pack': { const w = Works.get(b.dataset.id); if (w) this.packZip(w); break; }
      // 出片前的样片、质量关
      case 'gate-on': store.set('studio:gate', 'on'); if (!this.hasScript()) { this.autoAll(false); break; } this.openGate('sample'); break; // 以后出片前都先看样片。讲解还没写的：先写讲解，写到出画面那一步自然会停下来给样片
      case 'gate-sample': this.runSample(b.dataset.alt); break;
      case 'gate-hear': this.hearVoice(b.dataset.voice); break;
      case 'gate-hooks': this.moreHooks(); break;
      case 'gate-go': this.gateGo(false); break;
      case 'gate-skip': this.gateGo(true); break;
      case 'gate-never': store.set('studio:gate', 'off'); this.gateGo(true); break; // 以后不再看样片（想看的时候，「一键生成」下面有「打开样片」）
      case 'qa-go': this.qaGo(); break;
      case 'qa-stop': this.qaStop(); break;
      case 'qa-rewrite': if (!this.busy.script) this.genScript(); break;
      case 'gen-song': this.genSong(); break;
      case 'song-play': this.togglePreview(b.dataset.kind); break;
      case 'song-save': this.usePendingSong(); break;
      case 'song-del': this.stopPreview(); Works.clearAudio(d).then(() => { if (App) App.refreshEpisodes(); this.status.song = '已改用念白 + 合成伴奏'; this.renderAll(); }); break;
      case 'save': this.saveAsk(); break;
      case 'play': this.playDraft(); break;
      case 'pv-prev': this.selectScene(this.sel - 1); break;
      case 'pv-next': this.selectScene(this.sel + 1); break;
      case 'keys': this.openKeys(b.dataset.tab); break;
      case 'new': {
        if (this.auto && this.auto.on) { toast('正在生成，先点「先停下来」'); break; }
        if (!Works.get(d.id) && !(Date.now() - this.newArm < 3500)) { this.newArm = Date.now(); this.renderPills(); setTimeout(() => this.renderPills(), 3600); break; }
        this.newArm = 0; if (this.pendingAudio) this.usePendingSong(); this.draft = this.blank(); this.sel = 0; this.pendingAudio = null; this.showVideo = true; this.status = {}; this.statusType = {};
        this.prep = null; this.gate = null; this.sample = null; this.qaAuto = null; this.cover = null; this.keepPrep = false;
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
          ${w.video ? `<button class="mini-b" data-act="work-video" data-id="${w.id}">视频</button><button class="mini-b" data-act="work-pack" data-id="${w.id}"${this.pubBusy ? ' disabled' : ''}>${this.pubBusy ? '打包中…' : '发布包'}</button>` : ''}
          <button class="mini-b" data-act="work-export" data-id="${w.id}">导出</button>
          <button class="mini-b${arm ? ' warn' : ''}" data-act="work-del" data-id="${w.id}">${arm ? '再点一次' : '删除'}</button>
        </div></article>`;
    }).join('')}</div>`;
  },

  /* ---------- Key 设置 ---------- */
  openKeys(tab) {
    this.keyOpener = (document.activeElement === document.body && App.lastClick && App.lastClick.isConnected ? App.lastClick : document.activeElement); // 关掉之后键盘焦点回到原来的地方（鼠标点的按钮在有的浏览器里不拿焦点：那就回到刚点的那个）
    this.keyTab = ['llm', 'video', 'music'].includes(tab) ? tab : 'llm'; this.keyShow = false; this.testRes = {};
    this.keyBuf = { llm: Object.assign({}, AI.cfg), video: Object.assign({}, Video.cfg), music: Object.assign({}, Music.cfg) };
    this.renderKeys();
    $('#keySheet').hidden = false;
    $('#keySheetX').focus();
  },
  closeKeys() {
    $('#keySheet').hidden = true;
    if (typeof App !== 'undefined' && App.syncInert) App.syncInert(); // 先把面板后面的界面放开，再送焦点——隔着的时候送不过去，焦点会掉到页面最外面
    const key = this.keyOpener ? selOf(this.keyOpener) : '', root = this.keyOpener && this.keyOpener.closest ? this.keyOpener.closest('.view') : null; // 从哪个按钮打开的：下面一重画，那个按钮就被换成新的了，按「门牌」再找
    if (this.status) this.status = Object.assign({}, this.status);
    this.renderAll();
    let back = this.keyOpener;
    if (key) { const again = (root || document).querySelector(key); if (again) back = again; }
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
      ${this.testRes.hint ? `<p class="ks-hint">${icon('spark', 13)}<span><b>怎么办：</b>${esc(this.testRes.hint)}</span></p>` : ''}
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
    try { // 说清楚是哪一项不对（Key、接口地址、模型、余额……），再给一句怎么办
      const r = await Cfg.check();
      res = r.ok ? { text: r.text, type: 'ok' } : { text: r.text, hint: r.hint || '', type: 'err' };
    } catch (e) { res = { text: '连不上：' + sayErr(e), type: 'err' }; }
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
