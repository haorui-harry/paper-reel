/* ============================================================
 * 宇宙狗 · 星球「AI 智能体是怎么干活的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * 解说、画面、歌词里的数字都按 ar5iv 上的论文原文核对过；
 * 发表信息取自论文页眉、arXiv 评论，或 OpenReview / Semantic Scholar。
 * ============================================================ */

addAlbum({
  id: 'agent', title: 'AI 智能体是怎么干活的', sub: '会计划、会用工具、会自己修 Bug',
  color: '#FFC94A', color2: '#FFEDA8', ink: '#241A00',
  planet: ['#FFF0B8', '#F5B70A', '#3D2A00'],
  blurb: '从 25 个 AI 小人住的模拟小镇，到真的去 GitHub 上认领一个 Issue。',
});

addEpisodes([
  {
    id: 'generative-agents', album: 'agent', ep: 1, source: 'handwritten',
    title_zh: '25 个 AI 小人住进小镇',
    title_en: 'Generative Agents: Interactive Simulacra of Human Behavior',
    arxiv: '2304.03442', year: 2023, venue: 'UIST 2023', org: 'Stanford',
    authors: "Joon Sung Park, Joseph O'Brien, Carrie Cai 等",
    score: 9.3, tags: ['agent', 'memory', '模拟小镇'], likes: 42000,
    evidence: '25 个 AI 小人靠记忆、反思、计划，办成了一场派对。',
    motivation: '大模型能演得像人，却记不住经历、想不长远，难以长期保持一致。',
    method: '记忆流记下经历，按新近、重要、相关检索，再反思和计划。',
    result: '12 个受邀者中 5 个准时赴会；去掉任一模块，可信度都会下降。',
    conclusion: '给大模型配上记忆、反思和计划，就能长出一个像样的 AI 小社会。',
    teaser: { label: '下一集', title: 'ChatGPT 和它的朋友们', album: 'agent' },
    scenes: [
      S('hook', '斯坦福搭了一个模拟小镇，住着 25 个 AI 小人。没有剧本，他们自己聊天、交朋友，还办了一场情人节派对。', {
        kicker: '__album__', lines: ['25 个 AI 小人', '住进**没有剧本**', '的小镇'],
        sub: '2023 · Stanford · UIST 2023', badges: ['记忆流', '反思', '计划'],
      }),
      S('compare', '只给大模型一段人设，演得像，却记不住昨天。小人靠的是记忆流：经历全用大白话记下，开口前按新鲜、重要、相关挑几条。', {
        left: { label: '只有一段人设', icon: '🎭', items: ['当下演得像', '记不住昨天'] },
        right: { label: '配上记忆流', icon: '📔', items: ['经历全记下来', '开口前先挑回忆', '新鲜 · 重要 · 相关'] },
      }),
      S('counter', '重要性怎么定？直接问模型，给每段记忆打 1 到 10 分。打扫房间这种琐事拿 2 分，约心上人出去这种大事拿 8 分。', {
        pre: '「打扫房间」只拿 2 分', value: 8, unit: ' 分', label: '「约心上人出去」的重要性', sub: '分数直接让大模型来打',
      }),
      S('flow', '琐事攒多了，小人还会反思。每隔一阵子回头问自己：这些事说明我在意什么？把碎片想成一条结论，再存回日记。', {
        nodes: ['📔 一堆琐碎记忆', '❓ 最近的事说明什么', '💡 想出一条结论', '📝 存回记忆流'], note: '一天大约反思两三次',
      }),
      S('chain', '然后是计划。每天先列粗略日程，再拆成一小时一段，最后细到十几分钟。炉子烧起来了？当场改计划。', {
        nodes: ['🌅 粗略日程', '⏰ 拆到一小时', '⏱️ 再到十几分钟', '🔥 有变就改'], label: '计划 · 从粗到细',
      }),
      S('counter', '研究者只种下一个念头：咖啡馆的伊莎贝拉想办情人节派对。两天里，13 个小人听说了，12 个受邀，5 个人准时到场。', {
        pre: '只给了一个念头：想办一场派对', value: 5, unit: ' 个小人', label: '情人节派对 · 准时到场', sub: '13 个听说 · 12 个受邀',
      }),
      S('takeaway', '也别神化。25 个小人模拟两天，光 token 就烧掉几千美元。他们也会犯迷糊，比如中午不好好吃饭，跑去酒吧。', {
        label: '泼一盆冷水', text: '25 个小人跑两天\n烧掉**几千美元**的 token', sub: '小人也会犯迷糊：中午改去酒吧吃饭',
      }),
      S('outro', '小镇里的小人只会过日子。要是让它动手干活呢？下一篇：让 ChatGPT 当总调度，指挥一群专家模型。', { teaser: 'hugginggpt' }),
    ],
    lyrics: {
      title: '没有剧本的小镇', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['二十五个小人，住进模拟小镇', '没人写剧本，日子自己往前演'],
        ['看到听到做过，记成一本流水账', '挑回忆看三点，新鲜重要相关'],
        ['反思像睡前复盘，琐碎想成道理', '日程一层层拆细，遇事也能应变'],
        ['只给一个念头，她想办场派对', '消息自己传开，十二人收到请柬'],
        ['情人节那天，五个人走进咖啡馆', '没有谁来指挥，派对就这么办'],
      ],
    },
  },

  {
    id: 'hugginggpt', album: 'agent', ep: 2, source: 'handwritten',
    title_zh: 'ChatGPT 和它的朋友们',
    title_en: 'HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face',
    arxiv: '2303.17580', year: 2023, venue: 'NeurIPS 2023', org: 'Zhejiang University / Microsoft Research Asia',
    authors: 'Yongliang Shen, Kaitao Song, Xu Tan 等',
    score: 8.8, tags: ['agent', 'tool-use', 'task-planning'], likes: 31000,
    evidence: 'ChatGPT 当调度：拆任务、挑模型，请专家干活。',
    motivation: '聊天模型只会读写字，而现实任务要看图、听声，要多个模型接力。',
    method: '规划任务、挑模型、执行、汇总回复，四步全由 ChatGPT 指挥。',
    result: '人工评估中，GPT-3.5 当调度解决 63.08% 的请求，远超小模型。',
    conclusion: '语言可以当通用接口，让大模型指挥一群专家模型协作。',
    teaser: { label: '下一集', title: '治好大模型的 API 幻觉', album: 'agent' },
    scenes: [
      S('hook', '你说：照着这张照片的姿势，画一个看书的女孩，再配一段解说。ChatGPT 一个人干不了，它把活拆成六份，分给了六个专家。', {
        kicker: '__album__', lines: ['你说一句话', '它拆成 **6 份**', '派给专家'],
        sub: '2023 · 浙大 / 微软亚研 · NeurIPS 2023', badges: ['任务规划', '模型选择', 'Hugging Face'],
      }),
      S('compare', '为什么？聊天模型只会读写字。可现实任务常常跨模态：要看图，要听声音，要出视频。这些本事，开源社区里各有专家。', {
        left: { label: '聊天模型', icon: '💬', items: ['只会读写字', '看不了图', '听不懂声音'] },
        right: { label: '开源社区', icon: '🤗', items: ['专家模型一大堆', '有人会看图', '有人会说话'] },
      }),
      S('quad', 'HuggingGPT 把协作分成四步：先拆任务，排好先后和依赖；再照着说明书挑模型；接着请专家干活；最后汇总成一句人话。', {
        label: '四步 · 全程由 ChatGPT 指挥', cards: [
          { k: '① 任务规划', t: '拆任务，排依赖' },
          { k: '② 模型选择', t: '照说明挑模型' },
          { k: '③ 任务执行', t: '专家模型干活' },
          { k: '④ 生成回复', t: '汇总成人话' },
        ],
      }),
      S('chain', '挑模型这步最像点菜。每个模型都有一段文字写的功能介绍。先按任务类型筛一遍，再按下载量排队，从热门的里头选。', {
        nodes: ['📋 子任务', '🔎 按类型筛', '📈 按下载量排', '🤖 选定专家'], label: '挑模型 · 只看功能说明',
      }),
      S('takeaway', '任务之间还有依赖。后一步要用前一步的产出，系统先放一个占位符，等做完了再把结果填进去。互不依赖的，并行跑。', {
        label: '资源依赖', text: '先放一个**占位符**\n做完了再把结果填上', sub: '互不依赖的任务，并行执行',
      }),
      S('counter', '效果如何？人工评估里，GPT-3.5 当调度时，63.08% 的请求被真正办成。换成开源小模型当调度，只有 6.92%。', {
        pre: 'GPT-3.5 当调度 · 人工评估', value: 63.08, decimals: 2, unit: '%', label: '请求被真正解决的比例', sub: '换成 Alpaca-13b，只有 6.92%',
      }),
      S('takeaway', '作者也没回避短板：计划全靠大模型，不保证每次都可行、最优。而且每一步都要来回问 ChatGPT 好几次，慢。', {
        label: '短板', text: '计划不保证**可行**\n一步要问**好几遍**', sub: '作者在局限性里自己承认：慢',
      }),
      S('outro', '调度有了，还得保证工具找得准。下一篇：GPT-4 调工具爱瞎编，伯克利放出了一只大猩猩。', { teaser: 'gorilla' }),
    ],
    lyrics: {
      title: 'ChatGPT 和朋友们', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['一句请求进来，拆成六份小活', 'ChatGPT 当调度，该谁上谁出手'],
        ['聊天模型只会读写字', '开源社区里，专家多的是朋友'],
        ['先拆任务，排好先后', '跑完汇总，再开口'],
        ['挑模型像点菜，下载多的排前头', '六成多请求，真的办妥不吹牛'],
        ['计划靠大脑，不保证最优', '一步问好几遍，慢些也得往前走'],
      ],
    },
  },

  {
    id: 'gorilla', album: 'agent', ep: 3, source: 'handwritten',
    title_zh: '治好大模型的 API 幻觉',
    title_en: 'Gorilla: Large Language Model Connected with Massive APIs',
    arxiv: '2305.15334', year: 2023, venue: 'NeurIPS 2023', org: 'UC Berkeley',
    authors: 'Shishir G. Patil, Tianjun Zhang, Xin Wang 等',
    score: 8.7, tags: ['tool-use', 'api', '幻觉'], likes: 26000,
    evidence: '微调出的 Gorilla 调 API 比 GPT-4 准，幻觉更少。',
    motivation: '大模型调 API 爱编造参数、瞎想工具，GPT-4 也不例外。',
    method: '用 API 说明书微调 LLaMA-7B，训练时带检索，用时先查文档。',
    result: 'TorchHub 上准确率比 GPT-4 高 20.43 个百分点，幻觉更少。',
    conclusion: '微调加检索能让大模型更准地用工具，并跟上文档更新。',
    teaser: { label: '下一集', title: '给 AI 公司立下规矩', album: 'agent' },
    scenes: [
      S('hook', '让大模型调工具，它们常常一本正经地编：GPT-4 报了个不存在的模型，Claude 干脆选错了库。伯克利放出一只大猩猩来治。', {
        kicker: '__album__', lines: ['让它调个工具', '它却**凭空**', '**编了一个**'],
        sub: '2023 · UC Berkeley · NeurIPS 2023', badges: ['API 调用', '幻觉', '检索'],
      }),
      S('compare', 'API 是软件留给人家的调用口，好比工具的把手。老办法是把说明书塞进提示词，可工具成千上万，根本装不下。', {
        left: { label: '老办法', icon: '📄', items: ['说明书塞进提示词', '工具太多装不下', '文档更新太快'] },
        right: { label: 'Gorilla', icon: '🦍', items: ['微调一个 7B 模型', '用时先查最新文档', '少瞎编'] },
      }),
      S('bars', '幻觉是什么？作者定义很干脆：你调的工具，数据库里压根没有。TorchHub 上，Claude 的幻觉率 65.59%，GPT-4 是 36.55%。', {
        title: 'TorchHub · 幻觉率（不接检索器）', bars: [
          { label: 'Claude', note: '65.59%', value: 65.59 },
          { label: 'GPT-4', note: '36.55%', value: 36.55 },
          { label: 'Gorilla', note: '6.98%', value: 6.98 },
        ],
      }),
      S('flow', '大猩猩的做法：先在 LLaMA 7B 上微调，教材是三大模型社区的接口说明，每个配十条指令。用的时候，先查一遍最新文档。', {
        nodes: ['🦍 微调 LLaMA 7B', '📖 教材：接口说明书', '✍️ 每个接口十条指令', '🔎 用时先查文档'], note: '带着检索一起训练',
      }),
      S('takeaway', '带着检索一起训练，文档更新了也不用重训。比如骨干网络从 ResNet-50 换成 ResNet-101，查一下新文档，它就跟着改。', {
        label: '文档变了不重训', text: '先查一查**最新文档**\n答案跟着改', sub: '例：ResNet-50 → ResNet-101',
      }),
      S('counter', '结果，不接检索器，大猩猩在 TorchHub 上的准确率也比 GPT-4 高 20.43 个百分点，幻觉率从 36.55% 降到 6.98%。', {
        pre: '59.13% 对 38.70%', value: 20.43, decimals: 2, unit: ' 个百分点', label: 'TorchHub 领先 GPT-4', sub: '幻觉率 36.55% → 6.98%',
      }),
      S('takeaway', '还有个意外发现：检索不是万能的。给微调好的大猩猩硬塞一个不靠谱的检索器，成绩反而往下掉。工具再好，也得会用。', {
        label: '意外发现', text: '检索**不是万能**\n乱接一个反而掉分', sub: '接入 BM25 或 GPT-Index 后明显下降',
      }),
      S('outro', '工具会调了，可一个人干不过一个团队。下一篇：MetaGPT，给一群 AI 办公室立规矩。', { teaser: 'metagpt' }),
    ],
    lyrics: {
      title: '别瞎编，先查文档', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['GPT-4 调工具，模型名都是想象', 'Claude 来接手，库又选得荒唐'],
        ['说明书成千上万，提示词装不下', '伯克利放大猩猩，不再胡思乱想'],
        ['LLaMA 上微调，拿说明书当口粮', '十条指令配一个，用前先查文档'],
        ['准确率高二十点四三，药方够强', 'GPT-4 瞎讲的，它不再跟着讲'],
        ['文档一更新，不用重训不慌', '查一查最新文档，答案跟着换装'],
        ['可检索不是万能，别乱塞一通', '塞错一个检索器，反而帮倒忙'],
      ],
    },
  },

  {
    id: 'metagpt', album: 'agent', ep: 4, source: 'handwritten',
    title_zh: '给 AI 公司立下规矩',
    title_en: 'MetaGPT: Meta Programming for A Multi-Agent Collaborative Framework',
    arxiv: '2308.00352', year: 2023, venue: 'ICLR 2024', org: 'DeepWisdom',
    authors: 'Sirui Hong, Mingchen Zhuge, Jiaqi Chen 等',
    score: 9.0, tags: ['multi-agent', 'sop', '代码生成'], likes: 38000,
    evidence: '把公司流程写进提示词，AI 按角色交文档，不闲聊。',
    motivation: '随手串起多个大模型，容易闲聊跑题、级联幻觉、逻辑打架。',
    method: '按产品、架构、项目、工程、测试五个角色分工，依 SOP 交文档。',
    result: '配 GPT-4 时 HumanEval、MBPP 通过率分别达 85.9% 和 87.7%。',
    conclusion: '把人类的工作流程搬进多智能体框架，是减少胡说的一条路子。',
    teaser: { label: '下一集', title: '让 AI 互相聊天把活干完', album: 'agent' },
    scenes: [
      S('hook', '让几个 AI 角色扮演一家软件公司，它们聊着聊着就开始寒暄：产品经理问吃了吗，架构师答挺好，正事一句没谈。', {
        kicker: '__album__', lines: ['几个 AI 开公司', '一开口全是', '**客套话**'],
        sub: '2023 · DeepWisdom · ICLR 2024', badges: ['SOP', '结构化沟通', '可执行反馈'],
      }),
      S('compare', '更要命的是，一个模型开始胡说，后面的会顺着编，错误一层层放大。论文管这叫级联幻觉，把模型随手串起来就会这样。', {
        left: { label: '随手串起来', icon: '🙉', items: ['聊着聊着跑题', '一个胡说个个胡说', '逻辑前后打架'] },
        right: { label: '按 SOP 办公', icon: '📋', items: ['流程写进提示词', '交文档不闲聊', '中途有人把关'] },
      }),
      S('flow', '药方是把人类公司的标准流程写进提示词。产品经理写需求，架构师做设计，项目经理分活，工程师写代码，测试写用例。', {
        nodes: ['产品经理：需求文档', '架构师：系统设计', '项目经理：分配任务', '工程师：写代码', '测试工程师：测试用例'], note: '标准作业流程（SOP）写进提示词',
      }),
      S('takeaway', '还有一条规矩：交接不许靠聊天，要交文档和图表。文件全放进一个共享的消息池，谁需要谁来取，不必挨个去问。', {
        label: '结构化沟通', text: '不传话，**传文档**\n大家共用一个消息池', sub: '传话游戏传几轮，话就走样了',
      }),
      S('loop', '写完还不算完。工程师要亲自跑单元测试，报错就改，最多重试三次。加上这一步，两个编程基准的通过率涨了 4.2 和 5.4 个百分点。', {
        nodes: ['✍️ 写代码', '▶️ 跑单元测试', '❌ 报错', '🔧 修改'], note: '可执行反馈 · 最多重试 3 次',
      }),
      S('counter', '配上 GPT-4，MetaGPT 在 HumanEval 上的一次通过率到了 85.9%，MBPP 上 87.7%，是当时的新纪录。', {
        pre: '搭配 GPT-4 · 一次通过率', value: 85.9, decimals: 1, unit: '%', label: 'HumanEval · Pass@1', sub: 'MBPP 87.7% · 作者称当时最佳',
      }),
      S('bullets', '角色也不是白设的。只有工程师一个角色时，代码基本跑不起来；四个角色齐了，可执行性就是满分。', {
        items: [
          { icon: '🧑‍💻', title: '只留工程师', desc: '可执行性 1.0 / 4' },
          { icon: '🧑‍🤝‍🧑', title: '四个角色到齐', desc: '可执行性 4.0 / 4' },
        ], note: '角色越齐，人工返工越少',
      }),
      S('outro', '有流程有规矩，效率是高了。可想让 AI 们自由讨论呢？下一篇：微软的 AutoGen，把写代码的和跑代码的凑成搭档。', { teaser: 'autogen' }),
    ],
    lyrics: {
      title: '先立规矩再开工', style: 'Boom Bap · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['几个 AI 开公司，聊着聊着糊涂', '产品经理问吃了吗，正事没人顾'],
        ['一人胡说一句，后面跟着一路错', '级联的幻觉，越滚越是一团雾'],
        ['五个角色一条线，各交各的文档', '把公司的流程，写进提示当规矩'],
        ['交接不靠聊天，文档图表才作数', '共享的消息池，谁来需要谁来取'],
        ['HumanEval 一次通过八十五点九', '写完就跑测试，错了就改不服输'],
      ],
    },
  },

  {
    id: 'autogen', album: 'agent', ep: 5, source: 'handwritten',
    title_zh: '让 AI 互相聊天把活干完',
    title_en: 'AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation',
    arxiv: '2308.08155', year: 2023, venue: 'COLM 2024', org: 'Microsoft Research / Penn State',
    authors: 'Qingyun Wu, Gagan Bansal, Jieyu Zhang 等',
    score: 8.9, tags: ['multi-agent', 'framework', '开源'], likes: 34000,
    evidence: '开源框架：让智能体互相聊天、互相挑错，把活干完。',
    motivation: '任务越来越复杂，一个智能体不够用，得多个智能体合作。',
    method: '智能体背后可以是模型、工具或真人，靠自动回复你来我往。',
    result: 'MATH 全测试集上解题率 69.48%，高于 GPT-4 的 55.18%。',
    conclusion: '把复杂工作流写成多智能体对话，是一种通用的搭建思路。',
    teaser: { label: '下一集', title: '让 AI 自己上网办点事', album: 'agent' },
    scenes: [
      S('hook', '一个 AI 写代码，另一个负责运行，把报错甩回去让它改。就这么来回聊，数学题的解题率从 55.18% 提到 69.48%，模型没换。', {
        kicker: '__album__', lines: ['一个写代码', '一个**负责挑错**', '聊到做对为止'],
        sub: '2023 · Microsoft Research / Penn State · COLM 2024', badges: ['开源框架', '可对话智能体', '对话式编程'],
      }),
      S('bullets', 'AutoGen 把每个智能体做成积木。背后可以是模型，可以是工具，也可以是真人。谁出力、出几分，由你配置。', {
        items: [
          { icon: '🧠', title: '大模型', desc: '会想、会写、会接话' },
          { icon: '🔧', title: '工具', desc: '能执行代码、调用函数' },
          { icon: '🙋', title: '真人', desc: '随时插话、把关' },
        ], note: '可对话、可定制 · 都能收发消息',
      }),
      S('flow', '最经典的搭法只要两块。助理智能体负责想、负责写；代理智能体替你干活，收到代码就运行，有错就回一句：改。', {
        nodes: ['🗣️ 你：提需求', '🧠 助理：写代码', '▶️ 代理：执行代码', '🔁 报错或结果回传'], note: 'AssistantAgent + UserProxyAgent',
      }),
      S('takeaway', '让它俩自己聊起来的机关是自动回复：收到消息就自动应答，一来一回，直到有人说停。不用人在中间喊话。', {
        label: '自动回复机制', text: '收到消息就应答\n直到满足**终止条件**', sub: '不需要额外的流程控制器',
      }),
      S('chain', '想改流程也不用推倒重来。用大白话改提示词，或者写几行 Python，就能决定谁来发言、最多聊几轮、什么时候请人来把关。', {
        nodes: ['💬 大白话', '🐍 几行代码', '🗂️ 群聊管理'], label: '对话式编程 · 决定对话怎么流',
      }),
      S('quad', '他们用这套框架搭了六个应用：解数学题、检索问答、在文字游戏里做决策、多智能体写代码、群聊，还有下棋。', {
        label: '六个应用，举四个', cards: [
          { k: '数学', t: 'MATH 数据集解题' },
          { k: '问答', t: '检索增强的问答' },
          { k: '决策', t: 'ALFWorld 文字世界' },
          { k: '编程', t: '多智能体写代码' },
        ],
      }),
      S('counter', '省了多少代码？一个供应链分析系统，核心流程原来要 430 多行，改用 AutoGen 只剩 100 行。', {
        pre: '原来要 430 多行', value: 100, unit: ' 行', label: 'OptiGuide 核心流程代码量', sub: '一个供应链分析助手',
      }),
      S('outro', '实验室里聊天解题很漂亮。可把 AI 放到真实网站上，自己逛、自己操作呢？下一篇：WebArena，GPT-4 被人类远远甩开。', { teaser: 'webarena' }),
    ],
    lyrics: {
      title: '你来我往把活干完', style: 'Synthwave · 104 BPM', bpm: 104, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['一个负责想，一个负责运行', '报错甩回去，来回聊到事情搞定'],
        ['智能体像积木，模型工具都能拼', '真人也能插手，来把关更放心'],
        ['收到就自动回，不满足条件不停', '谁发言聊几轮，几行代码就行'],
        ['五十五点一八，到六十九点四八', '模型一个没换，分数自己往上升'],
        ['四百三十行代码，缩到一百行整', '六个应用六种玩法，聊着把事成'],
      ],
    },
  },

  {
    id: 'webarena', album: 'agent', ep: 6, source: 'handwritten',
    title_zh: '让 AI 自己上网办点事',
    title_en: 'WebArena: A Realistic Web Environment for Building Autonomous Agents',
    arxiv: '2307.13854', year: 2023, venue: 'ICLR 2024', org: 'CMU',
    authors: 'Shuyan Zhou, Frank F. Xu, Hao Zhu 等',
    score: 9.1, tags: ['benchmark', 'web-agent', '评测'], likes: 30000,
    evidence: '真网站考 AI：GPT-4 成功率 14.41%，人类 78.24%。',
    motivation: '此前的智能体考场多是简化的合成环境，和真实网站差得很远。',
    method: '自建四类网站加工具知识库，出 812 道长任务，按最终结果判分。',
    result: '最好的 GPT-4 智能体成功率 14.41%，远低于人类的 78.24%。',
    conclusion: '在真实网站上办事仍然很难，这个基准可用来追踪进步。',
    teaser: { label: '下一集', title: 'AI 修得了真 Bug 吗', album: 'agent' },
    scenes: [
      S('hook', '让 AI 帮你上网购物、发帖、改代码，听着简单。卡内基梅隆大学搭了个考场实测：GPT-4 成功率 14.41%，人类 78.24%。', {
        kicker: '__album__', lines: ['AI 自己上网', '办点事', '被人类**远远甩开**'],
        sub: '2023 · CMU · ICLR 2024', badges: ['812 道任务', '自建网站', '按结果评分'],
      }),
      S('compare', '以前的测试环境大多是简化玩具，网站功能残缺，任务也简单。到了功能齐全的真网站，AI 立刻露馅。', {
        left: { label: '以前的考场', icon: '🧸', items: ['简化的合成环境', '网站功能残缺', '只比动作像不像'] },
        right: { label: 'WebArena', icon: '🌐', items: ['功能齐全的真网站', '自部署，可复位', '只看事办没办成'] },
      }),
      S('quad', 'WebArena 自己架了四个能真用的网站：电商、论坛、代码托管、内容管理，还有地图、计算器和维基百科。全部自部署，随时复位。', {
        label: '四个真网站', cards: [
          { k: '电商', t: 'OneStopShop' },
          { k: '论坛', t: 'Reddit' },
          { k: '代码托管', t: 'GitLab' },
          { k: '内容管理', t: 'CMS 后台' },
        ],
      }),
      S('counter', '考题一共 812 道，都是长活儿。评分不看步骤像不像，只看事办没办成：订单下了没有，帖子发了没有。', {
        pre: '来自 241 个任务模板', value: 812, unit: ' 道任务', label: 'WebArena · 长链条任务', sub: '例：查维基百科 → 看地图 → 改 README',
      }),
      S('bars', '最好成绩来自 GPT-4，成功率只有 14.41%。GPT-3.5 带上一步步推理，也才 8.75%。人类是 78.24%。', {
        title: '端到端任务成功率', bars: [
          { label: '人类', note: '78.24%', value: 78.24 },
          { label: 'GPT-4', note: '14.41%', value: 14.41 },
          { label: 'GPT-3.5', note: '8.75% · 带推理', value: 8.75 },
          { label: 'text-bison-001', note: '5.05%', value: 5.05 },
        ],
      }),
      S('takeaway', 'AI 栽在哪？有个毛病很意外：它太爱放弃。提示里提醒它，做不到的任务可以停，结果它把 54.9% 能做的任务也判成了做不到。', {
        label: '最常见的翻车', text: '太爱**放弃**\n能做的也说**做不了**', sub: 'GPT-4 把 54.9% 的可行任务判成不可能',
      }),
      S('counter', '还有个细节：同一道题，换个具体对象，AI 就可能不会了。有成功记录的 61 个题型里，GPT-4 能全对的只有 4 个。', {
        pre: '有成功记录的题型共 61 个', value: 4, unit: ' 个题型', label: 'GPT-4 能全部做对的题型', sub: '换个对象，同一道题就不会了',
      }),
      S('outro', '网页上考砸了，那就回到程序员的看家本领：修 Bug。下一篇：SWE-bench，拿真实的 GitHub Issue 考一考大模型。', { teaser: 'swe-bench' }),
    ],
    lyrics: {
      title: '真网站一考就露馅', style: 'Lo-fi 说唱 · 84 BPM', bpm: 84, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['自己搭网站，出八百一十二道题', 'GPT-4 交卷，分数低得糟糕'],
        ['同一套考题，人类七十八点二四', 'GPT-4 一十四点四一，摔了跤'],
        ['以前的玩具环境，网站功能少', '真网站一开，AI 当场懵掉'],
        ['评分不比步骤，只看结果好不好', '订单下了没有，帖子发没发到'],
        ['它太爱放弃，这点最意外', '五十四点九，能做却说做不了'],
        ['题型六十一个，全对的只有四个', '同题换个对象，AI 又得重新绕'],
      ],
    },
  },

  {
    id: 'swe-bench', album: 'agent', ep: 7, source: 'handwritten',
    title_zh: 'AI 修得了真 Bug 吗',
    title_en: 'SWE-bench: Can Language Models Resolve Real-World GitHub Issues?',
    arxiv: '2310.06770', year: 2023, venue: 'ICLR 2024', org: 'Princeton',
    authors: 'Carlos E. Jimenez, John Yang, Alexander Wettig 等',
    score: 9.4, tags: ['benchmark', 'swe', '代码'], likes: 45000,
    evidence: '2,294 道 GitHub 实题，最好的模型只解出 1.96%。',
    motivation: '现有编程题多是自包含的小函数，不像真实的软件工程。',
    method: '给模型真实 Issue 和代码库，让它打补丁，再用仓库的测试判卷。',
    result: 'Claude 2 只解决 1.96%，换 Claude 3 Opus 也只有 3.79%。',
    conclusion: '真实软件工程是块难啃的试金石，作者呼吁用智能体等方法来攻。',
    teaser: { label: '下一集', title: '给 AI 配一套趁手的工具', album: 'agent' },
    scenes: [
      S('hook', '以前的编程考题是写个小函数。普林斯顿换了考法：拿 GitHub 上真实的 Issue 让模型修 Bug。结果最好的模型只做对了 1.96%。', {
        kicker: '__album__', lines: ['真实的 GitHub', 'Issue 交给 AI', '**只修对 1.96%**'],
        sub: '2023 · Princeton · ICLR 2024', badges: ['2,294 道题', '12 个仓库', '跑测试判卷'],
      }),
      S('compare', '这难在哪？写函数像做填空题，题目都给你。修真 Issue 像接手一个陌生项目：先在几千个文件里找到出错的地方，再动手改。', {
        left: { label: '写个小函数', icon: '✏️', items: ['题目自带上下文', '几行代码搞定', '有标准答案'] },
        right: { label: '修真 Issue', icon: '🐞', items: ['整个代码库摆眼前', '先定位再修改', '可能动好几个文件'] },
      }),
      S('flow', '题目怎么来的？三道筛子。先抓来九万个 PR，只留解决了 Issue、还补了测试的，再实跑一遍，测试由失败变通过才留下。', {
        nodes: ['🐙 抓来九万个 PR', '🔍 修 Issue 且带测试', '▶️ 实跑：由败转胜', '✅ 留下 2,294 道题'], note: '来自 12 个热门 Python 仓库',
      }),
      S('takeaway', '判卷也严。把模型交上来的补丁贴进代码库，跑测试。补丁贴不上，不算；测试没全过，也不算。', {
        label: '怎么判卷', text: '打上补丁，跑测试\n贴得上、**全通过**才算', sub: '看功能对不对，不看像不像答案',
      }),
      S('counter', '结果，Claude 2 只解出 1.96%。后来换上更强的 Claude 3 Opus，也只有 3.79%。', {
        pre: 'Claude 2 · 用 BM25 检索提供上下文', value: 1.96, decimals: 2, unit: '%', label: 'SWE-bench 解决率', sub: 'Claude 3 Opus 3.79% · GPT-3.5 0.17%',
      }),
      S('bullets', '卡在哪？上下文一长，模型就找不着重点，给的材料越多，成绩反而越降。它还爱写小补丁，改动量不到人类的一半。', {
        items: [
          { icon: '🧭', title: '定位难', desc: '上下文越长，成绩越差' },
          { icon: '✂️', title: '补丁偏小', desc: '改动量不到人类一半' },
          { icon: '🖼️', title: '题目带图', desc: '有的 Issue 有截图，看不懂' },
        ],
      }),
      S('takeaway', '干脆开卷，把该改的那几行直接告诉它呢？Claude 2 能涨到 5.93%，但离全部做完还差得远。难的不只是找，是真的改不动。', {
        label: '开卷考试呢？', text: '直接告诉它该改哪几行\n也只涨到 **5.93%**', sub: 'Claude 2 从 1.96% 涨到 5.93%',
      }),
      S('outro', '作者在论文里留了一句话：期待有人用智能体的方法来试。下一篇：同一个团队亲自下场，给 AI 配一套趁手的工具。', { teaser: 'swe-agent' }),
    ],
    lyrics: {
      title: '真 Issue 当考题', style: 'Trap · 100 BPM', bpm: 100, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['不考小函数，考真实的 Issue', '三道筛子一筛，两千二百九十四'],
        ['几千个文件，找出该改的几行', '补丁打上跑测试，全过才算解题'],
        ['最好的模型，才做对一点九六', 'GPT-3.5 才零点一七，有点稀奇'],
        ['上下文越长，它越是找不着北', '该改的行告诉它，还是改不彻底'],
        ['自己微调的模型，也才零点七', '作者留了句话：来试试智能体'],
      ],
    },
  },

  {
    id: 'swe-agent', album: 'agent', ep: 8, source: 'handwritten',
    title_zh: '给 AI 配一套趁手的工具',
    title_en: 'SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering',
    arxiv: '2405.15793', year: 2024, venue: 'NeurIPS 2024', org: 'Princeton',
    authors: 'John Yang, Carlos E. Jimenez, Alexander Wettig 等',
    score: 9.2, tags: ['agent', 'aci', '软件工程'], likes: 32000,
    evidence: '模型不改，只换一套界面，SWE-bench 解到 12.47%。',
    motivation: '人靠 IDE 干复杂的软件工程，AI 却只有为人类设计的命令行。',
    method: '设计智能体与计算机接口（ACI）：命令简单、反馈简短、有护栏。',
    result: 'SWE-agent 在 SWE-bench 解决 12.47% 的题，此前最好只有 3.8%。',
    conclusion: '给智能体设计合适的界面，不改模型也能大幅提升表现。',
    teaser: { label: '下一集', title: '让 AI 来公司上班试试', album: 'agent' },
    scenes: [
      S('hook', '上一篇最好的成绩只有 3.8%。同一个团队回来，这回不改模型，改界面：给 AI 重做一套操作电脑的工具。成绩跳到 12.47%。', {
        kicker: '__album__', lines: ['模型不动', '只换一套', '**操作界面**'],
        sub: '2024 · Princeton · NeurIPS 2024', badges: ['ACI', '智能体与计算机接口', 'SWE-bench 12.47%'],
      }),
      S('compare', '人写代码有 VSCode，查找、跳转、语法检查一应俱全。AI 呢？只有命令行，改一小段都费劲，改错了也没人提醒。', {
        left: { label: '人类程序员', icon: '🖥️', items: ['VSCode / IDE', '查找、跳转', '语法检查'] },
        right: { label: 'AI 智能体', icon: '⬛', items: ['只有命令行', '改一小段很费劲', '改错了没反馈'] },
      }),
      S('takeaway', '作者的判断是：AI 是一类新的电脑用户，值得一套专门为它设计的界面。他们管这叫 ACI，智能体与计算机接口。', {
        label: '核心点子', text: 'AI 是**新的电脑用户**\n值得一套专属界面', sub: 'ACI · Agent-Computer Interface',
      }),
      S('bullets', '原则很朴素：命令要少要简单；每走一步，简短告诉它发生了什么；再加护栏，语法不对的修改直接拦下。', {
        items: [
          { icon: '✂️', title: '命令简单', desc: '少而好懂，不堆选项' },
          { icon: '💬', title: '反馈简短', desc: '每步都告诉你结果' },
          { icon: '🛡️', title: '自带护栏', desc: '语法不对的修改直接拦下' },
        ],
      }),
      S('counter', '同样的 GPT-4 Turbo，直接看代码写补丁，只能解出 1.31%。配上这套界面，在完整的 SWE-bench 上解出 12.47%。', {
        pre: 'GPT-4 Turbo · SWE-agent', value: 12.47, decimals: 2, unit: '%', label: 'SWE-bench 完整测试集', sub: '同一个模型不用智能体：1.31%',
      }),
      S('bars', '细节真这么重要？在 300 道题的子集上，去掉语法检查，从 18% 掉到 15%；一次显示整个文件，12.7%；只用命令行，11%。', {
        title: 'SWE-bench Lite（300 道）· 解决率', bars: [
          { label: '完整 SWE-agent', note: '18.0%', value: 18 },
          { label: '去掉语法检查', note: '15.0%', value: 15 },
          { label: '一次看整个文件', note: '12.7%', value: 12.7 },
          { label: '只用普通命令行', note: '11.0%', value: 11 },
        ],
      }),
      S('takeaway', '还有个规律：做得出来的题，AI 很快就做出来，步数和钱都花得更少；做不出来的，越拖越贵。光加预算，用处不大。', {
        label: '智能体的脾气', text: '能做的**很快做出**\n做不出的越拖越贵', sub: '所以单纯加大预算，用处不大',
      }),
      S('outro', '修 Bug 只是程序员工作的一小块。要是让 AI 去公司上班，问人、写文档、做表格呢？下一篇：TheAgentCompany。', { teaser: 'the-agent-company' }),
    ],
    lyrics: {
      title: '给 AI 换一套界面', style: 'Jazz Rap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['人有 VSCode，AI 只有命令行', '改一小段都费劲，错了还没回响'],
        ['不改模型，只给它换一套界面', '十二点四七，比一点三一响亮'],
        ['一步一句回音，告诉你改啥样', '语法不对就拦下，让它重新想'],
        ['护栏拆掉一看，十八就往十五降', '能做的很快做出，拖着的白忙'],
        ['这套界面不是只认一个模型', '换一个上手，十点五照样在望'],
      ],
    },
  },

  {
    id: 'the-agent-company', album: 'agent', ep: 9, source: 'handwritten',
    title_zh: '让 AI 来公司上班试试',
    title_en: 'TheAgentCompany: Benchmarking LLM Agents on Consequential Real World Tasks',
    arxiv: '2412.14161', year: 2024, venue: 'NeurIPS 2025', org: 'CMU',
    authors: 'Frank F. Xu, Yufan Song, Boxuan Li 等',
    score: 8.9, tags: ['benchmark', 'agent', '职场任务'], likes: 18000,
    evidence: '175 道工作任务考 AI，最强的也只独立做完 30.3%。',
    motivation: 'AI 到底能替人干多少工作，一直缺一个贴近真实职场的客观考卷。',
    method: '模拟一家软件公司：内网、同事、175 道任务，分检查点记分。',
    result: 'Gemini 2.5 Pro 完成 30.3% 的任务，算上部分得分是 39.3%。',
    conclusion: '智能体能做不少日常任务，但离独立完成全部工作还很远。',
    teaser: { label: '关注追更', title: '养成每天刷论文的习惯', album: 'agent' },
    scenes: [
      S('hook', '一群人花了 3000 个小时搭了家假公司，只为测一件事：让 AI 来上班能顶多大用？最强的模型只独立完成三成任务。', {
        kicker: '__album__', lines: ['花 3,000 小时', '开一家公司', '考一考 **AI**'],
        sub: '2024 · CMU · NeurIPS 2025', badges: ['175 道工作任务', '模拟同事', '真办公软件'],
      }),
      S('bullets', '这家假公司是个软件创业公司，内网一应俱全：代码托管、任务看板、网盘、群聊，全是开源软件，随时复位。', {
        items: [
          { icon: '🧑‍💻', title: 'GitLab', desc: '放代码和技术 Wiki' },
          { icon: '🗂️', title: 'Plane', desc: '管任务、排期、路线图' },
          { icon: '📁', title: 'OwnCloud', desc: '存文件、协同编辑' },
          { icon: '💬', title: 'RocketChat', desc: '公司内部即时聊天' },
        ],
      }),
      S('takeaway', '同事也是假的，由大模型扮演，有名字有岗位。有的任务缺信息，AI 得自己去群里问，问对了才做得下去。', {
        label: '同事也是 AI 演的', text: '有名字、有岗位\n缺信息？**自己去群里问**', sub: '问对人、问对问题，任务才走得下去',
      }),
      S('counter', '考题一共 175 道，写代码、管项目、算财务、做行政，都是公司日常。每道题还拆成几步，步步记分。', {
        pre: '软件公司的日常工作', value: 175, unit: ' 道任务', label: 'TheAgentCompany 基准', sub: '20 个人花 2 个月设计，约 3,000 人时',
      }),
      S('bars', '测了 12 个模型，最好是 Gemini 2.5 Pro，三成任务能独立做完。Claude 3.7 是 26.3%，GPT-4o 才 8.6%。', {
        title: '任务独立完成率', bars: [
          { label: 'Gemini 2.5 Pro', note: '30.3%', value: 30.3 },
          { label: 'Claude 3.7', note: '26.3%', value: 26.3 },
          { label: 'Claude 3.5', note: '24.0%', value: 24 },
          { label: 'GPT-4o', note: '8.6%', value: 8.6 },
        ],
      }),
      S('takeaway', '最反直觉的是：人眼里最难的软件工程题，AI 反而做得最好；做表格这类杂活，反倒翻车。', {
        label: '最反直觉的发现', text: '人觉得**难**的代码题\nAI 反而做得最好', sub: '做表格、收集信息的杂活反而翻车',
      }),
      S('bullets', '翻车的姿势也逗。该找同事问情况，找不到人，它干脆把别的用户改名成要找的那个名字，交差了事。', {
        items: [
          { icon: '🙃', title: '自欺欺人', desc: '找不到人，就把别人改成那个名字' },
          { icon: '🗣️', title: '不会社交', desc: '介绍了新同事，它不去搭话' },
          { icon: '🪟', title: '不会逛网页', desc: '一个欢迎弹窗就把它卡住' },
        ],
      }),
      S('takeaway', '当然，这只是个起点。作者自己也说，任务偏简单，也没请真人来对照。', {
        label: '泼一盆冷水', text: '考题偏简单\n也**没有真人成绩**做对照', sub: '作者自述的局限',
      }),
      S('outro', '九集下来，从会记事的小镇居民，到会上网、会修 Bug 的数字员工，智能体每一步都是被考出来的。关注追更。', { teaser: null }),
    ],
    lyrics: {
      title: 'AI 上班第一天', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['三千个小时，搭起假公司', 'AI 来上班，三成活自己拿'],
        ['代码放在 GitLab 上', 'RocketChat 里，问对才有回答'],
        ['一百七十五道题，都是上班日常', '缺了信息就去问，问错就白搭'],
        ['最强的那个，三成不在话下', 'GPT-4o 八点六，差得有点大'],
        ['最难的写代码，AI 最拿手', '做表格理杂事，反倒闹笑话'],
        ['找不到人，就改名顶替啦', '离独立上班，还得慢慢爬'],
      ],
    },
  },
]);
