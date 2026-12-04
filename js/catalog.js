/* ============================================================
 * PaperReel · API 选型数据 + 成本模型
 * ------------------------------------------------------------
 * verified: 'official' = 2026-12-03 从厂商官方页面读取；'third' = 二手信息，需复核
 * 汇率按 1 USD ≈ 7.1 CNY 估算
 * ============================================================ */
const USD = 7.1;
const CHARS_PER_SEC = 4.4; // 中文解说朗读速度

const STAGES = [
  {
    id: 'discover', no: '01', title: '发现论文', sub: '每天该讲哪些论文？',
    desc: 'arXiv / OpenReview / 顶会 抓取 → BM25 + Embedding 召回 → Qwen3 重排 → 大模型打分 → 每日精读区 / 速读区。这一段 daily-paper-reader 已经做好了，直接复用。',
    picks: [{ name: 'daily-paper-reader', tag: '已有', price: '免费', note: 'GitHub Actions 定时跑，Pages 发布' }, { name: 'Hugging Face Daily Papers', tag: '补充', price: '免费', note: '热门榜，适合「大众向」选题' }],
    cost: () => 0,
  },
  {
    id: 'digest', no: '02', title: '解析与速览', sub: '把 PDF 变成结构化素材',
    desc: 'Step 4 已用大模型为每篇论文写好 TL;DR 和 Motivation / Method / Result / Conclusion 四宫格（每格 30~70 字）；Step 6 再生成中文标题与摘要、精读长文，并用 PaperCropper 抽出论文里的图表。这些就是脚本的原料。',
    picks: [{ name: 'DeepSeek（DPR 默认）', tag: '已有', price: '¥2 / ¥8 每百万 tokens', note: '高峰价，错峰减半' }, { name: 'DeepSeek 文件解析', tag: '补充', price: '$0.225 / 千页', note: '读全文 PDF 时用' }, { name: 'MinerU / GROBID（开源自部署）', tag: '免费', price: '¥0', note: '公式表格解析更好，需自己跑服务' }],
    cost: () => 0.02,
  },
  {
    id: 'script', no: '03', title: '写脚本', sub: '速览 → 7~9 镜分镜 JSON',
    desc: '把四宫格改写成口语化解说，并指定每一镜的画面类型（钩子 / 对比 / 流程 / 数字 / 划重点）。要求模型只输出 JSON，数字必须来自论文。',
    picks: [{ name: 'DeepSeek deepseek-flash', tag: '推荐', price: '输入 ¥2 · 输出 ¥8 / 百万 tokens', note: '一集 ≈ ¥0.015；支持 JSON 输出' }, { name: '智谱 GLM / Qwen（硅基流动）', tag: '备选', price: 'GLM-5.3-Flash ¥0.8 / ¥2.8 每百万 tokens', note: '更便宜，质量自测' }],
    cost: () => 0.015,
  },
  {
    id: 'tts', no: '04', title: '配音', sub: '解说词 → 人声 + 字幕时间轴',
    desc: '按分镜逐句合成，拿到每句时长即可生成字幕。正式版建议同时导出 SRT，方便上传平台时开启字幕。',
    picks: [
      { name: 'CosyVoice2 · 硅基流动', tag: '性价比', price: '¥0.05 / 千字符', note: '一集 70 秒 ≈ ¥0.02；可自部署' },
      { name: 'DeepSeek TTS', tag: '最省事', price: '$0.45 / 万字符（限时 5 折）', note: '和脚本同一家，一个 Key 全搞定' },
      { name: 'MiniMax speech-2.8', tag: '音质最佳', price: 'hd $100 · turbo $60 / 百万字符', note: '中文第一梯队，情绪控制强' },
    ],
    cost: (o) => { const c = o.dur * CHARS_PER_SEC; return { browser: 0, cosy: c * 0.05 / 1000, deepseek: c * 0.45 / 10000, mm_turbo: c * 60 / 1e6 * USD, mm_hd: c * 100 / 1e6 * USD }[o.tts] || 0; },
  },
  {
    id: 'visual', no: '05', title: '画面', sub: '模板动效 + 论文原图（+ 可选 AI 镜头）',
    desc: '论文讲解的核心画面应该用「可控的动效模板 + 论文原图」：公式、图表、文字都能准确呈现，而且零边际成本。AI 生成视频只适合用在开场 1~2 个氛围镜头，它画不准文字和图表，还贵。',
    picks: [
      { name: '动效模板 + 论文原图', tag: '推荐', price: '¥0', note: '本 Demo 即为此方案；DPR 已抽好图' },
      { name: 'Qwen-Image / Z-Image-Turbo', tag: '封面图', price: '¥0.30 / ¥0.10 每张', note: '中文文字渲染好，适合封面' },
      { name: 'MiniMax H3-Lite 768P', tag: 'AI 镜头', price: '$0.04 / 秒 → 5 秒 ≈ ¥1.4', note: 'Highspeed $0.06/秒' },
      { name: 'Seedance 2.0 mini（火山方舟）', tag: 'AI 镜头', price: '5 秒 720p ¥2.48；fast ¥4.00', note: '失败不计费' },
    ],
    cost: (o) => ({ none: 0, qwen: 0.3, zimage: 0.1 }[o.cover] || 0) + o.shots * ({ none: 0, mm_lite: 0.04 * 5 * USD, mm_fast: 0.06 * 5 * USD, sd_mini: 2.48, sd_fast: 4.0 }[o.broll] || 0),
  },
  {
    id: 'music', no: '06', title: '配乐 / 歌曲版', sub: '垫乐、片头曲、「论文歌」衍生内容',
    desc: '讲解类视频用版权曲库或生成式垫乐即可。「论文歌曲」是差异化衍生内容，适合做专辑主题曲；注意商用授权。',
    picks: [
      { name: '版权曲库 / 生成式垫乐', tag: '推荐', price: '¥0', note: '本 Demo 用 Web Audio 实时生成' },
      { name: 'MiniMax Music 3（开源自部署）', tag: '歌曲版', price: '权重免费，自付 GPU', note: '官方音乐 API 自 2026-08-20 不再对新用户开放' },
      { name: 'Suno / Mureka API（第三方转售）', tag: '待核实', price: '约 $0.05~0.07 / 首', note: '二手信息；商用条款务必逐条确认' },
    ],
    cost: (o) => (o.song / 100) * 0.7,
  },
  {
    id: 'render', no: '07', title: '合成渲染', sub: '脚本 + 音频 + 画面 → MP4',
    desc: 'MVP 用浏览器直接渲染（本 Demo 的播放器就是渲染器）。规模化后用 Remotion 把同样的分镜 JSON 渲染成 1080×1920 的 MP4，可跑在自己的服务器或 GitHub Actions 上。',
    picks: [
      { name: '浏览器端渲染（本 Demo）', tag: 'MVP', price: '¥0', note: 'canvas + MediaRecorder 导出 webm' },
      { name: 'Remotion', tag: '推荐', price: '个人 / ≤3 人团队免费；Automators $0.01/次，$100/月起', note: 'React 写视频，模板化最强' },
      { name: 'JSON2Video', tag: '托管', price: '≈ $0.25 / 分钟（含 TTS）', note: '零运维，不想碰渲染服务器时用' },
      { name: 'FFmpeg', tag: '底层', price: '免费', note: '最省钱也最费工' },
    ],
    cost: (o) => ({ browser: 0, remotion: 0.07, ffmpeg: 0.02, json2video: Math.ceil(o.dur / 60) * 0.25 * USD }[o.render] || 0),
  },
  {
    id: 'publish', no: '08', title: '分发与变现', sub: '免费串烧引流 → VIP 精讲 / 专辑',
    desc: '抖音 / 红果 / B站 / 视频号 / 小红书。开源协议的论文配图需保留出处；AI 生成内容需按平台要求标注。自动发布有封号风险，建议「生成剪映草稿 → 人工过一遍 → 发布」。',
    picks: [{ name: '剪映草稿 + 人工终审', tag: '推荐', price: '免费', note: '开源 CapCutAPI 可程序化生成草稿' }, { name: 'VIP：精讲长视频 / 整季专辑', tag: '变现', price: '按订阅', note: '免费串烧负责获客，VIP 卖深度' }],
    cost: () => 0.01,
  },
];

const APIS = [
  { stage: '基础', name: 'daily-paper-reader', vendor: '开源 · ziwenhahaha', price: '免费', verified: 'official', tag: '本项目基础', note: '论文发现 / 推荐 / 精读 / 图表提取全链路；Fork 即用，GitHub Actions + Pages 零服务器', url: 'https://github.com/ziwenhahaha/daily-paper-reader' },
  { stage: 'LLM', name: 'DeepSeek API', vendor: '深度求索', price: 'deepseek-flash ¥2 / ¥8 · deepseek-v4-pro ¥12 / ¥24 每百万 tokens（高峰）', verified: 'official', tag: '推荐', note: '支持 JSON 输出、浏览器直连；错峰价减半（北京时间工作日 12–14 点、18 点至次日 9 点，及周末）', url: 'https://api-docs.deepseek.com/quick_start/pricing' },
  { stage: 'TTS', name: 'DeepSeek TTS', vendor: '深度求索', price: '$0.45 / 万字符（限时 5 折 $0.225）', verified: 'official', tag: '最省事', note: '同一家还有 ASR $0.116/小时、文件解析 $0.225/千页；一个 Key 全流程', url: 'https://api-docs.deepseek.com/quick_start/pricing' },
  { stage: 'TTS', name: 'MiniMax speech-2.8', vendor: 'MiniMax', price: 'hd $100 / 百万字符 · turbo $60 / 百万字符', verified: 'official', tag: '音质最佳', note: '中文自然度第一梯队；声音设计 $3/个、快速克隆 $1.5/个；有音频套餐（$5/月起）', url: 'https://platform.minimax.io/docs/guides/pricing' },
  { stage: 'TTS', name: 'CosyVoice2-0.5B', vendor: '阿里 FunAudioLLM · 硅基流动', price: '¥0.05 / 千字符', verified: 'official', tag: '性价比', note: 'SenseVoice ASR 免费；权重开源可自部署', url: 'https://www.siliconflow.cn/pricing' },
  { stage: 'TTS', name: 'Fish Audio · ElevenLabs', vendor: 'Fish Audio · ElevenLabs', price: 'Fish ≈ $15 / 百万字符；ElevenLabs ≈ $0.05~0.22 / 千字符', verified: 'third', tag: '出海', note: '二手信息；ElevenLabs 中文好但贵，Fish 有免费额度且可自部署', url: 'https://fish.audio/pricing' },
  { stage: '配图', name: 'Qwen-Image · Z-Image-Turbo', vendor: '通义 · 硅基流动', price: 'Qwen-Image ¥0.30 / 张 · Z-Image-Turbo ¥0.10 / 张', verified: 'official', tag: '推荐', note: '封面 / 插画；Qwen-Image 中文文字渲染强', url: 'https://www.siliconflow.cn/pricing' },
  { stage: '配图', name: 'MiniMax H3-Image', vendor: 'MiniMax', price: '约 $0.02 / 张（1K）；老模型 image-01 $0.0035 / 张', verified: 'official', tag: '备选', note: '支持参考图编辑', url: 'https://platform.minimax.io/docs/guides/pricing' },
  { stage: 'AI 视频', name: 'MiniMax H3 系列', vendor: 'MiniMax', price: 'Lite 768P $0.04 / 秒 · Highspeed $0.06 / 秒 · H3 768P $0.08 / 秒 · 2K $0.13 / 秒', verified: 'official', tag: '推荐', note: '文生视频 / 图生视频 / 首尾帧；前 5 张输入图免费', url: 'https://platform.minimax.io/docs/guides/pricing' },
  { stage: 'AI 视频', name: 'Seedance 2.0 / 2.5', vendor: '火山方舟 · 字节', price: '5 秒 720p：mini ¥2.48 · fast ¥4.00 · 2.0 ¥4.97 · 2.5 ¥7.56；1080p 2.0 ¥12.39', verified: 'official', tag: '国内备选', note: '即梦同源；失败（如审核拦截）不计费', url: 'https://docs.volcengine.com/docs/82379/1544106' },
  { stage: 'AI 视频', name: '可灵 Kling', vendor: '快手', price: '官方约 $0.08~0.14 / 秒；国内渠道 Kling 3.0 约 ¥0.2 / 秒', verified: 'third', tag: '待核实', note: '第三方转述，请以官方开放平台为准', url: 'https://kling.ai/dev/pricing' },
  { stage: '音乐', name: 'MiniMax Music 3 · Suno · Mureka', vendor: 'MiniMax · Suno · Mureka', price: 'MiniMax 官方 API $0.15 / 首（仅存量付费用户）；Suno ≈ $0.07 / 首、Mureka ≈ $0.05 / 首（第三方转售）', verified: 'mixed', tag: '待核实', note: 'MiniMax 音乐 API 自 2026-08-20 不再对新用户开放（官方），开源权重可在 HF / ModelScope 获取自部署；Suno / Mureka 为二手信息', url: 'https://platform.minimax.io/docs/guides/pricing' },
  { stage: '渲染', name: 'Remotion', vendor: 'Remotion AG', price: '个人及 ≤3 人团队免费；Automators $0.01 / 次渲染、$100 / 月起；Creators $25 / 月 / 席位', verified: 'official', tag: '推荐', note: 'React 写视频，Lambda / 自有服务器 / GitHub Actions 渲染均可', url: 'https://www.remotion.dev/license' },
  { stage: '渲染', name: 'JSON2Video', vendor: 'JSON2Video', price: '≈ $0.25 / 分钟（含 TTS）；免费 600 秒', verified: 'official', tag: '托管备选', note: 'JSON 时间线 API，零运维；免费版带水印', url: 'https://json2video.com/pricing/' },
  { stage: '渲染', name: 'FFmpeg', vendor: '开源', price: '免费', verified: 'official', tag: '底层', note: '拼接 + 字幕 + 混音的事实标准，需自己写工程', url: 'https://ffmpeg.org' },
  { stage: '聚合', name: '硅基流动 SiliconFlow', vendor: 'SiliconFlow', price: 'LLM / TTS / 图像 / 视频一站式；BGE reranker 免费', verified: 'official', tag: '一站备选', note: '一个 Key 调多家开源模型，人民币计费，国内访问稳定', url: 'https://www.siliconflow.cn/pricing' },
];

const fmt = (v) => (v < 0.01 ? '<¥0.01' : '¥' + v.toFixed(2));
