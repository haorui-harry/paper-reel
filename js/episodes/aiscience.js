addAlbum({
  id: 'aiscience', title: 'AI for Science', sub: '算法正在改写科学发现',
  color: '#4D8DFF', color2: '#9CC2FF', ink: '#fff',
  planet: ['#CFE0FF', '#2F6FE8', '#0A1F52'],
  blurb: 'AlphaGo、AlphaFold、GraphCast：AI 不只聊天，它开始做科学。',
});

// 剧集按故事顺序编号。没有 arXiv 编号的论文（Nature 原文）写 url，不写 arxiv。
addEpisodes([
  {
    // Nature 529, 484–489 (2016)。正文数字取自 DeepMind 公开的论文 PDF 与 Nature 页面摘要。
    id: 'alphago', album: 'aiscience', ep: 1, source: 'handwritten',
    title_zh: '围棋，被 AI 攻破', title_en: 'Mastering the game of Go with deep neural networks and tree search',
    url: 'https://www.nature.com/articles/nature16961',
    year: 2016, venue: 'Nature 2016', org: 'Google DeepMind',
    authors: 'David Silver, Aja Huang, Chris J. Maddison 等',
    score: 10.0, tags: ['强化学习', '围棋'], likes: 96000,
    evidence: '网络加搜索，首次在完整棋盘围棋上胜过职业棋手。',
    motivation: '围棋变化太多，局面好坏又难以评估，电脑一直下不过职业棋手。',
    method: '策略网络学高手落子，价值网络判断局面，再用搜索把两者合起来。',
    result: '对其它围棋程序胜率 99.8%，并以 5 比 0 击败欧洲冠军樊麾。',
    conclusion: '神经网络给搜索装上了直觉，为 AlphaZero 等后续工作铺路。',
    teaser: { label: '下一集', title: '不看棋谱，自己跟自己下', album: 'aiscience' },
    scenes: [
      S('hook', '都以为 AI 要在围棋上赢过职业棋手，至少还得等十年。结果 2015 年 10 月，欧洲冠军樊麾连输五局。', {
        kicker: '__album__', lines: ['再等**十年**？', '它已经赢了'],
        sub: '2016 · Nature · Google DeepMind', badges: ['5 比 0', '99.8% 胜率', '3000 万个局面'],
      }),
      S('compare', '围棋难在哪？变化多到算不完，而且一个局面谁占优，很难说清。以前的电脑靠硬算几千局；AlphaGo 换了个思路：学会看局面。', {
        left: { label: '以前的电脑围棋', icon: '🎲', items: ['每步随机往下算几千局', '算得多，看不懂局面'] },
        right: { label: 'AlphaGo', icon: '🧠', items: ['策略网络：该下哪', '价值网络：谁占优'] },
      }),
      S('flow', '训练分两步。先看高手棋谱，练一个策略网络，猜高手会下哪；再自己跟自己下，练一个价值网络，判断谁的赢面大。', {
        nodes: ['📚 学高手棋谱', '🎯 策略网络', '🔁 自己跟自己下', '⚖️ 价值网络'], note: '一个挑落子，一个判输赢',
      }),
      S('bullets', '光看棋谱，它能猜中 57% 的高手落子；再自己跟自己下过，一步都不往后算，就能赢过当时最强的开源围棋软件。', {
        items: [
          { icon: '📖', title: '猜中 57% 的高手落子', desc: '只靠棋谱训练的策略网络' },
          { icon: '🔁', title: '不搜索也能赢', desc: '胜过当时最强的开源围棋软件' },
        ],
      }),
      S('chain', '最后把直觉和计算合起来。往前推演时，策略网络挑出值得试的走法，价值网络直接给局面打分，不用每条路都下到终局。', {
        nodes: ['🌳 往前推演', '🎯 挑走法', '⚖️ 评局面', '🔁 反复模拟'], label: '蒙特卡洛树搜索 + 两个网络',
      }),
      S('counter', '它跟其它围棋程序下了 495 局，赢了 494 局。然后就是开头那一幕：面对欧洲冠军，五局全胜。', {
        value: 99.8, decimals: 1, unit: '%', label: '对其它围棋程序的胜率', sub: '495 局赢了 494 局 · 对欧洲冠军 5 比 0',
      }),
      S('takeaway', '这篇论文的要点就一句：让网络学会看局面，再用搜索往前算。这个配方后来一路走到了 AlphaZero。', {
        label: '划重点', text: '先学会**看局面**\n再往前算', sub: '神经网络给搜索装上了直觉',
      }),
      S('outro', '可它还是先学了人类的棋谱。要是连棋谱都不给，它自己能学会吗？下一篇：AlphaZero。', { teaser: 'alphazero' }),
    ],
    lyrics: {
      title: '直觉加计算', style: 'Boom Bap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['围棋这座大山，以为还要爬十年', '欧洲冠军五局，输得干净又体面'],
        ['三千万个局面，看高手怎么落子', '自己跟自己下，练出判断的尺子'],
        ['一个挑走法，一个来判断局面', '直觉加上搜索，才算看得深远'],
        ['四百九十五局，只输了一局', '五比零赢下欧洲冠军，没有退路'],
        ['先学会看局面，再往前算几步', 'AlphaZero 接过配方，继续赶路'],
      ],
    },
  },

  {
    // arXiv 1712.01815（预印本，2017-12）。数字取自 arXiv 版正文与表 1、表 S3。
    id: 'alphazero', album: 'aiscience', ep: 2, source: 'handwritten',
    title_zh: '不看棋谱，自己跟自己下', title_en: 'Mastering Chess and Shogi by Self-Play with a General Reinforcement Learning Algorithm',
    arxiv: '1712.01815',
    year: 2017, venue: 'Science 2018', org: 'Google DeepMind',
    authors: 'David Silver, Thomas Hubert, Julian Schrittwieser 等',
    score: 9.7, tags: ['self-play', '强化学习'], likes: 52000,
    evidence: '只知规则，自己跟自己下，24 小时赢过世界冠军程序。',
    motivation: '最强的棋类引擎靠专家手调评估、开局库和残局库，人类成本很高。',
    method: '只给规则，从随机走子开始自对弈，用搜索结果更新神经网络。',
    result: '24 小时内在国象、将棋、围棋达到超人水平，并击败世界冠军程序。',
    conclusion: '同一个算法通吃多种棋类，自我博弈成了通用的学习配方。',
    teaser: { label: '下一集', title: '连规则都不告诉它', album: 'aiscience' },
    scenes: [
      S('hook', '不给棋谱，不开局库，只知道规则，从乱走开始。24 小时后，它下赢了三种棋的世界冠军程序。', {
        kicker: '__album__', lines: ['不看棋谱', '只跟**自己**下'],
        sub: '2017 预印本 · Google DeepMind', badges: ['24 小时', '国象 · 将棋 · 围棋', '对 Stockfish 零败'],
      }),
      S('compare', '以前的电脑棋手，是人一点点教出来的：评估函数靠专家调，开局库靠人整理。AlphaZero 把这些全删了，只留下规则，自己跟自己下。', {
        left: { label: '以前的引擎', icon: '🔧', items: ['专家手调的评估函数', '人整理的开局库', '预先算好的残局库'] },
        right: { label: 'AlphaZero', icon: '🌱', items: ['只给规则', '从随机乱走开始', '自己跟自己下'] },
      }),
      S('loop', '循环很简单：自己下一盘，下完拿胜负反过来修正神经网络，再下一盘。几千万盘下来，乱走变成了大师。', {
        nodes: ['🎲 自己下一盘', '🔍 搜索加评估', '🧠 更新网络'], note: '没有人类棋谱',
      }),
      S('counter', '有多快？国际象棋，训练 4 小时它就超过了 Stockfish，2016 年的世界冠军程序。将棋不到两小时，围棋 8 小时。', {
        value: 4, unit: ' 小时', label: '国际象棋 · 训练到超过 Stockfish', sub: '将棋不到 2 小时 · 围棋 8 小时', pre: '从乱走开始',
      }),
      S('bars', '正式比赛，对 Stockfish 下 100 局，每步一分钟，它一局都没输。对手开着 64 个线程，它只用一台机器、4 块 TPU。', {
        title: '100 局 · 每步 1 分钟', bars: [
          { label: '执白 · 赢', value: 25, note: '25 局' },
          { label: '执白 · 和棋', value: 25, note: '25 局' },
          { label: '执黑 · 赢', value: 3, note: '3 局' },
          { label: '执黑 · 和棋', value: 47, note: '47 局' },
        ],
      }),
      S('takeaway', '更夸张的是，它每秒只看 8 万个局面，对手是 7000 万个。它不是算得更快，是把时间花在值得算的地方。', {
        label: '不是更快，是更准', text: '对手每秒看 **7000 万**个局面\n它只看 **8 万**个', sub: '作者说：这更像人的搜索方式',
      }),
      S('bullets', '它还自己摸出了人类的招法：网上最流行的 12 个开局，它一个不落全下出来了，从每个开局往后，都赢了 Stockfish。', {
        items: [
          { icon: '♟️', title: '12 个最常见开局', desc: '没人教，自己全下出来了' },
          { icon: '🔁', title: '从每个开局往后算', desc: '都赢了 Stockfish' },
        ],
      }),
      S('outro', '下棋行，因为规则是清楚的。可现实世界没人给你规则，怎么办？下一篇：MuZero。', { teaser: 'muzero' }),
    ],
    lyrics: {
      title: '自己跟自己下', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['棋谱开局库，统统都不给它', '只知道规则，从乱下开始出发'],
        ['自己跟自己下，下完就复盘一遍', '几千万盘以后，乱走的成了神仙'],
        ['不看人类棋谱，只跟自己过招', '二十四小时，三个棋盘全放倒'],
        ['国象四个小时，将棋不到两小时', '围棋八个小时，旧版本也被逆袭'],
        ['它每秒看八万，对手七千万', '不是一味硬算，是把眼光放远'],
      ],
    },
  },

  {
    // arXiv 1911.08265 v2（预印本 2019-11，后发表于 Nature 588, 604–609）。数字取自 arXiv 版正文与表 1。
    id: 'muzero', album: 'aiscience', ep: 3, source: 'handwritten',
    title_zh: '连规则都不告诉它', title_en: 'Mastering Atari, Go, Chess and Shogi by Planning with a Learned Model',
    arxiv: '1911.08265',
    year: 2019, venue: 'Nature 2020', org: 'Google DeepMind',
    authors: 'Julian Schrittwieser, Ioannis Antonoglou, Thomas Hubert 等',
    score: 9.6, tags: ['planning', '学习模型'], likes: 48000,
    evidence: '不知道规则也能往前想，只预测奖励、策略和价值。',
    motivation: '树搜索依赖已知的规则或模拟器，现实环境的规则往往没有。',
    method: '学一个模型，只预测奖励、策略和价值三样，再用它做树搜索。',
    result: '不知道规则也追平了 AlphaZero，57 款 Atari 游戏刷新纪录。',
    conclusion: '模型不必复刻世界，只学对决策有用的部分，就能用来规划。',
    teaser: { label: '下一集', title: '五十年的难题，AI 解了', album: 'aiscience' },
    scenes: [
      S('hook', 'AlphaZero 很强，可有个前提：规则得写给它。机器人、真实世界哪有现成的规则？MuZero 说：那我连规则也自己学。', {
        kicker: '__album__', lines: ['连规则', '都**不告诉它**'],
        sub: '2019 预印本 · Google DeepMind', badges: ['57 款 Atari 游戏', '不知道规则', '刷新最强纪录'],
      }),
      S('compare', 'AlphaZero 往前推演，靠模拟器告诉它棋盘变成什么样。MuZero 没有模拟器，就在脑子里想象下一步会怎样。', {
        left: { label: 'AlphaZero', icon: '📜', items: ['规则写进模拟器', '推演时模拟器走一步'] },
        right: { label: 'MuZero', icon: '💭', items: ['不知道规则', '用学来的模型想象未来'] },
      }),
      S('bullets', '想象什么？它不追求还原画面，只预测三件事：会得多少奖励，下一步该怎么走，最后能不能赢。', {
        items: [
          { icon: '🍬', title: '奖励', desc: '这一步得几分' },
          { icon: '🕹️', title: '策略', desc: '下一步往哪走' },
          { icon: '🏆', title: '价值', desc: '最后能不能赢' },
        ],
      }),
      S('flow', '模型从数据里学出来，再照常做树搜索：在想象里往前推，挑最好的那步去走。走完拿真实结果修正模型。', {
        nodes: ['👁️ 看到画面', '💭 模型往前想', '🌳 树搜索挑动作', '🎯 真的走一步', '🔁 用结果修正模型'], note: '奖励、策略、价值，三样一起学',
      }),
      S('counter', '围棋、国象、将棋，它不知道规则，却追平了知道规则的 AlphaZero。到了 57 款 Atari 游戏上，直接刷新纪录。', {
        value: 57, unit: ' 款游戏', label: 'Atari · 刷新最强纪录', sub: '其中 42 款超过此前的最强方法',
      }),
      S('bars', '代价还更小。之前的纪录保持者看了 375 亿帧画面，训了 5 天；MuZero 只看 200 亿帧，12 小时。', {
        title: 'Atari 上的训练量', bars: [
          { label: 'MuZero', value: 53, note: '200 亿帧 · 12 小时' },
          { label: '此前的最强方法', value: 100, note: '375 亿帧 · 5 天' },
        ],
      }),
      S('takeaway', '记住这个取舍：模型不必复刻整个世界，只要预测对决策有用的东西。真实世界没有现成规则，它冲的就是这个。', {
        label: 'MuZero 的取舍', text: '模型不必**复刻世界**\n只要**对决策有用**', sub: '原文：没有要求隐状态能还原原始画面',
      }),
      S('outro', '不过在 Atari 里，想得越久涨分有限，作者猜是模型不够准。除了下棋打游戏，AI 还能做什么？下一篇：AlphaFold。', { teaser: 'alphafold' }),
    ],
    lyrics: {
      title: '在脑子里想象', style: 'Dream Pop · 90 BPM', bpm: 90, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['没人告诉它规则，世界是个谜', '它在心里想象，一步一步往前移'],
        ['会得几分奖励，下一步往哪走', '最后输还是赢，三件事想象就够'],
        ['不知道规则，也一样能规划', '只预测有用的，世界不必复刻它'],
        ['五十七款游戏，分数刷到新高', '围棋国象将棋，没规则也难不倒'],
        ['对手看了五天，三百七十五亿帧', '它只看两百亿帧，十二小时走完'],
      ],
    },
  },

  {
    // Nature 596, 583–589 (2021)，开放获取。数字取自 Nature 页面正文。
    id: 'alphafold', album: 'aiscience', ep: 4, source: 'handwritten',
    title_zh: '五十年的难题，AI 解了', title_en: 'Highly accurate protein structure prediction with AlphaFold',
    url: 'https://www.nature.com/articles/s41586-021-03819-2',
    year: 2021, venue: 'Nature 2021', org: 'Google DeepMind',
    authors: 'John Jumper, Richard Evans, Alexander Pritzel 等',
    score: 10.0, tags: ['蛋白质折叠', 'alphafold'], likes: 112000,
    evidence: '凭序列预测蛋白质结构，多数时候媲美实验结果。',
    motivation: '实验解析一个蛋白质结构要数月到数年，折叠问题悬了 50 多年。',
    method: '把同源序列比对和注意力网络结合，直接输出原子的三维坐标。',
    result: 'CASP14 盲测中主链偏差中位数 0.96 Å，第二名是 2.8 Å。',
    conclusion: '多数情况下媲美实验结构，结构生物学从此多了 AI 这件工具。',
    teaser: { label: '下一集', title: '一分钟，预报十天天气', album: 'aiscience' },
    scenes: [
      S('hook', '一个悬了五十多年的生物学难题，AI 给出了原子级精度的答案。多数情况下，它算得跟实验室测出来的一样准。', {
        kicker: '__album__', lines: ['五十年的难题', '算到了**原子级**'],
        sub: '2021 · Nature · Google DeepMind', badges: ['0.96 Å', 'CASP14 盲测', '50 多年'],
      }),
      S('flow', '蛋白质是一串氨基酸，像一根绳子，折成特定的三维形状去执行功能。实验弄清一个形状，要花几个月到几年。', {
        nodes: ['🧵 一串氨基酸', '🌀 折成三维形状', '⚙️ 形状决定功能', '🔬 实验解析：数月到数年'], note: '已知结构约 10 万种，已知序列数十亿条',
      }),
      S('chain', '难点在哪？只给你这串氨基酸的顺序，让你推它折成什么形状。这个问题悬了 50 多年，以前的方法离原子级精度都差得远。', {
        nodes: ['🧵 氨基酸序列', '❓ 怎么折', '🧊 三维结构'], label: '蛋白质折叠问题',
      }),
      S('compare', 'AlphaFold 的办法：不只看这一条序列，还去数据库里找它的亲戚，把同家族的序列排在一起，一起喂给网络。', {
        left: { label: '只看一条序列', icon: '🧵', items: ['信息太少，很难猜'] },
        right: { label: '连同家族一起看', icon: '🧬', items: ['数据库里找同源序列', '排成多序列比对'] },
      }),
      S('bullets', 'Evoformer 让序列和两两关系反复通气，形成对结构的猜测；再由结构模块直接吐出原子的三维坐标。', {
        items: [
          { icon: '🔁', title: 'Evoformer', desc: '序列和残基对反复交换信息' },
          { icon: '🧊', title: '结构模块', desc: '直接输出所有重原子的三维坐标' },
        ],
      }),
      S('counter', '2020 年的国际盲测上，它的主链偏差中位数是 0.96 埃，第二名是 2.8 埃。一个碳原子才 1.4 埃宽。', {
        value: 0.96, decimals: 2, unit: 'Å', label: 'CASP14 · 主链偏差（中位数）', sub: '第二名 2.8 Å · 碳原子宽约 1.4 Å', pre: '盲测 CASP14 · 2020 年',
      }),
      S('takeaway', '它也有短板。如果一个结构域的形状，几乎全靠跟复合体里别的链贴在一起才成立，它就预测得差很多。', {
        label: '局限', text: '不是万能的\n**复合体**里的「桥」还不准', sub: '同源多聚体倒是常常很准',
      }),
      S('outro', '论文里说，预测一个结构只要几分钟到几小时，这项工作后来拿了诺贝尔化学奖。分子算完了，大气呢？下一篇：GraphCast。', { teaser: 'graphcast' }),
    ],
    lyrics: {
      title: '把绳子折好', style: 'Future Bass · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['氨基酸连成串，要折成什么形状', '这一悬，就是五十多年的时光'],
        ['去数据库找亲戚，把序列排一排', '进化的线索，就这样摆上台来'],
        ['把绳子折好，不用再等几年', '零点九六埃，多数时候媲美实验'],
        ['一个碳原子，大约一点四埃宽', '偏差比这还小，敢跟实验室比肩'],
        ['不是样样准，复合体里还犯难', '预测几分钟，给实验室省时间'],
      ],
    },
  },

  {
    // arXiv 2212.12794（预印本 2022-12，后发表于 Science 382, 1416–1421）。数字取自 arXiv 版 v2 正文。
    id: 'graphcast', album: 'aiscience', ep: 5, source: 'handwritten',
    title_zh: '一分钟，预报十天天气', title_en: 'GraphCast: Learning skillful medium-range global weather forecasting',
    arxiv: '2212.12794',
    year: 2022, venue: 'Science 2023', org: 'Google DeepMind',
    authors: 'Remi Lam, Alvaro Sanchez-Gonzalez, Matthew Willson 等',
    score: 9.6, tags: ['天气预报', 'gnn'], likes: 41000,
    evidence: '一分钟报出十天全球天气，九成目标胜过业务王牌。',
    motivation: '数值预报靠加算力变准，却没法直接从历史天气数据里学习。',
    method: '把地球格点连成图，用图神经网络从再分析数据学 6 小时后的天气。',
    result: '不到一分钟给出十天预报，1380 个检验目标里 90% 胜过 HRES。',
    conclusion: '机器学习能学到大气的复杂动力学，极端天气也报得更好。',
    teaser: { label: '下一集', title: 'AI 重写了排序算法', album: 'aiscience' },
    scenes: [
      S('hook', '算一遍未来十天的全球天气，最强的业务预报系统要算大约一小时。DeepMind 的 GraphCast，不到一分钟。', {
        kicker: '__album__', lines: ['十天的全球天气', '**不到一分钟**'],
        sub: '2022 预印本 · Google DeepMind', badges: ['0.25° 分辨率', '90.3% 目标胜出', 'Science 2023'],
      }),
      S('compare', '传统做法叫数值预报：把大气物理写成方程，让超级计算机一步步解。它很准，但再多历史数据也用不上。', {
        left: { label: '数值预报', icon: '🧮', items: ['大气物理写成方程', '超算一步一步解', '用不上历史数据'] },
        right: { label: 'GraphCast', icon: '📈', items: ['直接从历史数据学', '图神经网络', '单个 TPU，不到一分钟'] },
      }),
      S('flow', 'GraphCast 换了个思路：不写方程，把地球切成一百多万个格点连成图，让图神经网络从历史数据里学天气怎么变。', {
        nodes: ['🌐 一百多万个格点', '🔗 连成一张图', '🧠 图神经网络', '📚 从历史数据学规律'], note: '每个格点 227 个变量',
      }),
      S('chain', '用法很朴素：把当前和六小时前的天气喂进去，它吐出六小时后的天气；再接着往下喂，一步步滚出十天。', {
        nodes: ['⏱️ 当前', '⏪ 6 小时前', '🤖 预测', '➡️ 6 小时后'], label: '自回归 · 一步步滚出 10 天',
      }),
      S('counter', '它用了 1979 到 2017 年共 39 年的历史天气，训练大约四周。然后在 1380 个检验目标上，90% 赢过了传统系统。', {
        value: 90.3, decimals: 1, unit: '%', label: '1380 个检验目标上超过 HRES', sub: '开发数据 1979–2017 · 训练约 4 周', pre: '对手：最强的业务预报系统',
      }),
      S('bullets', '分辨率是 0.25 度，赤道上一个格子大约 28 公里见方。每个格子 227 个变量，从地表一直铺到高空。', {
        items: [
          { icon: '🗺️', title: '0.25° 网格', desc: '赤道上约 28 公里一格' },
          { icon: '📊', title: '227 个变量', desc: '5 个地表变量 + 6 个 × 37 层' },
        ],
      }),
      S('takeaway', '热带气旋、极端气温这类极端事件，它也报得更好。当然分辨率比传统系统粗，作者说这只是目前装得下的版本。', {
        label: '不止是平均分', text: '平均更**准**\n极端天气也报得更**好**', sub: '0.25° 仍比传统系统的 0.1° 粗',
      }),
      S('outro', '下棋、算分子、报天气，学的都是已有的规律。要是答案根本不存在，要它发现一个呢？下一篇：AlphaDev。', { teaser: 'alphadev' }),
    ],
    lyrics: {
      title: '一分钟，报十天', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['预报未来十天，超算要花一小时', '它一个 TPU，不到一分钟完事'],
        ['把大气写成方程，超算日夜加班', '历史数据再多，也只能靠边站'],
        ['把地球连成图，让格点手拉手', '历史天气喂进去，十天全都有'],
        ['三十九年数据，训练大约四周', '一千三百八十项，九成赢过对手'],
        ['台风的路径，极端的冷暖', '它也报得更准，把对手甩在后面'],
      ],
    },
  },

  {
    // Nature 618, 257–263 (2023)，开放获取。这篇没有 arXiv 版本，数字取自 Nature 页面正文。
    id: 'alphadev', album: 'aiscience', ep: 6, source: 'handwritten',
    title_zh: 'AI 重写了排序算法', title_en: 'Faster sorting algorithms discovered using deep reinforcement learning',
    url: 'https://www.nature.com/articles/s41586-023-06004-9',
    year: 2023, venue: 'Nature 2023', org: 'Google DeepMind',
    authors: 'Daniel J. Mankowitz, Andrea Michi, Anton Zhernov 等',
    score: 9.2, tags: ['排序算法', 'alphadev'], likes: 33000,
    evidence: '把找算法变成游戏，AI 发现的排序已进入 LLVM 标准库。',
    motivation: '排序等基础算法每天被调用万亿次，已高度优化，人很难再改进。',
    method: '拼汇编指令做成单人游戏，用 AlphaZero 式搜索加神经网络来玩。',
    result: '找到更短的小排序算法，五个数排序最多快 70%，已并入 LLVM。',
    conclusion: '把发现问题变成玩游戏，AI 能发现人类没想到的算法。',
    teaser: { label: '下一集', title: '让大模型写奖励函数', album: 'aiscience' },
    scenes: [
      S('hook', '每天被调用几万亿次的小排序代码，十多年没人改得更快。一个 AI 从零改写了它，还进了数百万开发者的代码库。', {
        kicker: '__album__', lines: ['教科书里的排序', '被 **AI** 改写了'],
        sub: '2023 · Nature · Google DeepMind', badges: ['最多快 70%', 'LLVM 标准库', 'AlphaZero 的延伸'],
      }),
      S('flow', '他们把找算法变成一个单人游戏：每步选一条最底层的 CPU 指令，拼出排序程序。规则很狠：必须排对，指令还要尽量少。', {
        nodes: ['🎮 单人游戏', '🧩 每步选一条 CPU 指令', '✅ 必须排对', '⚡ 指令越少越好'], note: '用的是最底层的汇编指令',
      }),
      S('bullets', '来玩的是 AlphaDev，AlphaZero 的延伸：还是神经网络加搜索，棋盘换成了指令。而且一步都不能错。', {
        items: [
          { icon: '♟️', title: 'AlphaZero 的延伸', desc: '神经网络引导树搜索' },
          { icon: '🧩', title: '棋盘换成指令', desc: '表示基于 Transformer' },
          { icon: '☠️', title: '一步都不能错', desc: '错一条，整个算法可能作废' },
        ],
      }),
      S('counter', '结果，三个数、五个数的排序，它找到了更省指令的写法。改成库里的实际代码后，给五个数排序最多快了 70%。', {
        value: 70, unit: '%', label: '给 5 个数排序的提速', sub: '超过 25 万个元素的大数组，约快 1.7%', pre: '从零开始，没人教',
      }),
      S('chain', '听着不起眼？大数组排到最后，全靠这种小段代码反复干活。它被并进了主流标准库，这些代码十多年来第一次被改。', {
        nodes: ['🧩 AI 找到汇编算法', '↩️ 改写成 C++', '📦 并入标准库', '🌍 数百万开发者'], label: '从 AI 的发现到日常代码',
      }),
      S('bullets', '它是怎么赢的？摸出两个小套路，交换走法和复制走法，各省掉一条指令。跟随机搜索比，试过的程序少了几个数量级。', {
        items: [
          { icon: '🔀', title: '交换走法', desc: '排序网络少一条指令' },
          { icon: '📋', title: '复制走法', desc: '再少一条指令' },
        ], note: '最坏情况：1200 万个程序 vs 31 万亿',
      }),
      S('takeaway', '它的舞台还很小，只是几个数的小程序。但作者说，理论上它不限于排序，别的函数也能这样找。', {
        label: '野心', text: '把找算法\n变成一局**游戏**', sub: '作者：理论上还能推广到排序之外的函数',
      }),
      S('outro', '强化学习会找算法，但得有人告诉它什么叫好，这就是奖励函数。让大模型来写奖励，行不行？下一篇：Eureka。', { teaser: 'eureka' }),
    ],
    lyrics: {
      title: '把算法变成游戏', style: 'Electro · 104 BPM', bpm: 104, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['排序这门课，教科书第一页', '十多年没人改动，它改写了情节'],
        ['把指令当棋子，一条一条地摆', '排错一步就作废，必须又对又快'],
        ['找算法这件事，变成一局游戏', '一条条拼指令，拼出最短的距离'],
        ['交换和复制走法，各省一条指令', '五个数排序，速度最多提七成'],
        ['小到五个数，也值得认真对待', '进了标准库，开发者用得开怀'],
      ],
    },
  },

  {
    // arXiv 2310.12931 v2（2023-10 提交，ICLR 2024）。数字取自 arXiv 版摘要与正文。
    id: 'eureka', album: 'aiscience', ep: 7, source: 'handwritten',
    title_zh: '让大模型写奖励函数', title_en: 'Eureka: Human-Level Reward Design via Coding Large Language Models',
    arxiv: '2310.12931',
    year: 2023, venue: 'ICLR 2024', org: 'NVIDIA 等',
    authors: 'Yecheng Jason Ma, William Liang, Guanzhi Wang 等',
    score: 9.3, tags: ['奖励设计', 'llm'], likes: 29000,
    evidence: '让 GPT-4 写奖励函数，八成任务胜过人类专家。',
    motivation: '强化学习靠奖励函数打分，而奖励函数一直得靠人凭经验反复试。',
    method: 'GPT-4 读写环境的源码生成候选奖励，训练打分后经奖励反思迭代。',
    result: '29 个环境里 83% 胜过人类专家，首次让仿真机器手快速转笔。',
    conclusion: '奖励设计可以交给会写代码的大模型，人还能用大白话插手。',
    teaser: { label: '下一集', title: 'AI 找出 220 万种新材料', album: 'aiscience' },
    scenes: [
      S('hook', '教机器人转笔，最难的不是算法，是写奖励：怎么用一段代码告诉它什么叫转得好？NVIDIA 干脆让 GPT-4 来写。', {
        kicker: '__album__', lines: ['让 AI 写奖励', '给 **AI** 打分'],
        sub: '2023 · NVIDIA 等 · ICLR 2024', badges: ['29 个环境', '83% 胜过人类专家', '平均提升 52%'],
      }),
      S('flow', '强化学习的套路是：你定一个奖励函数，给每次尝试打分，它自己往高分学。可奖励怎么写？以前全靠工程师凭经验反复试。', {
        nodes: ['🤖 尝试一个动作', '🍬 奖励函数打分', '📈 往高分方向学'], note: '奖励函数，以前得人来写',
      }),
      S('bullets', 'Eureka 把环境源代码和任务描述丢给 GPT-4，让它一口气写出十几个候选奖励，再逐个拿去真的训练，看谁学得最好。', {
        items: [
          { icon: '📄', title: '读源代码', desc: '环境源码和任务描述当上下文' },
          { icon: '✍️', title: '写出候选奖励', desc: '不用模板，也不用专门提示' },
          { icon: '🏃', title: '真训一遍', desc: '看哪个奖励学得最好' },
        ],
      }),
      S('loop', '没写好？把训练统计喂回去，让它做复盘，论文叫奖励反思。然后改一改再来一轮，把好的留下来继续进化。', {
        nodes: ['✍️ 写奖励', '🏃 训练打分', '📝 奖励反思', '🔁 留好再来'], note: '演化搜索',
      }),
      S('counter', '结果：在 29 个环境、10 种机器人上，83% 的任务里，它写的奖励比人类专家的好，平均提升 52%。', {
        value: 83, unit: '%', label: '任务上超过人类专家', sub: '29 个环境 · 10 种机器人 · 平均提升 52%',
      }),
      S('takeaway', '最漂亮的是转笔。五指机器手快速转笔，靠人手写奖励以前做不成。Eureka 配上循序渐进的训练，第一次在仿真里转成了。', {
        label: '转笔', text: '人写不出的奖励\n**GPT-4** 写出来了', sub: '模拟的 Shadow Hand 首次快速转笔',
      }),
      S('bullets', '人还能插手。你用大白话提一句要求，它就照着改奖励，而且不用重新训练大模型。', {
        items: [
          { icon: '🗣️', title: '人提一句', desc: '按人的意思改奖励' },
          { icon: '🚫', title: '不用更新模型', desc: '大模型一个参数都不动' },
        ],
      }),
      S('outro', '不过它只管写奖励，学动作还是得靠强化学习一遍遍试。那能不能让 AI 直接去找新材料？下一篇：GNoME。', { teaser: 'gnome' }),
    ],
    lyrics: {
      title: 'AI 给 AI 打分', style: 'Trap · 108 BPM', bpm: 108, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['机器人学转笔，得有人说好坏', '这段打分代码，最磨人的脑袋'],
        ['把源码当课本，把任务说个分明', '十几个奖励，GPT-4 一次写成'],
        ['AI 写好了奖励，AI 去训练', '谁好谁留下，一轮一轮地选'],
        ['二十九个环境，十种机器人来考', '八成任务里，比人类专家写得好'],
        ['五根手指转笔，仿真里转得欢', '从前写不出的奖励，有了答案'],
      ],
    },
  },

  {
    // Nature 624, 80–85 (2023)，开放获取。数字取自 Nature 页面摘要与正文。
    id: 'gnome', album: 'aiscience', ep: 8, source: 'handwritten',
    title_zh: 'AI 找出 220 万种新材料', title_en: 'Scaling deep learning for materials discovery',
    url: 'https://www.nature.com/articles/s41586-023-06735-9',
    year: 2023, venue: 'Nature 2023', org: 'Google DeepMind',
    authors: 'Amil Merchant, Simon Batzner, Samuel S. Schoenholz 等',
    score: 9.5, tags: ['材料发现', 'gnome'], likes: 45000,
    evidence: '图网络筛材料，已知稳定晶体多了近十倍。',
    motivation: '新材料的组合多到没法挨个试，该算哪些一直靠化学家的直觉。',
    method: '生成候选结构，用图神经网络筛选，再由精确计算验证并回流训练。',
    result: '发现 220 万个稳定结构，新增 38.1 万种稳定晶体。',
    conclusion: '已知稳定材料扩了近乎一个数量级，但多数还等着实验合成。',
    teaser: { label: '关注追更', title: 'AI for Science · 完结', album: 'aiscience' },
    scenes: [
      S('hook', '此前所有研究加起来，找到约 4 万 8 千种稳定晶体。一个 AI 跑了几轮，名单扩到 42 万种，多了近十倍。', {
        kicker: '__album__', lines: ['已知的稳定材料', '多了**近十倍**'],
        sub: '2023 · Nature · Google DeepMind', badges: ['220 万个新结构', '736 个已被实验证实', 'GNoME'],
      }),
      S('flow', '找新材料为什么慢？组合多到没法挨个试，做实验又贵。改用物理计算来估也不便宜，该算哪些，全靠化学家的直觉。', {
        nodes: ['🧪 一个个试错', '💸 太贵太慢', '🧮 用第一性原理计算', '🤔 算哪些？靠直觉'], note: '可能的组合多到没法穷举',
      }),
      S('loop', 'GNoME 把它做成一个循环：生成候选结构，用图神经网络挑出看起来稳定的，交给精确计算验证；结果再拿回去训练网络。', {
        nodes: ['🎲 生成候选', '🧠 图网络筛选', '🔬 精确计算', '🔁 回流训练'], note: '主动学习 · 数据飞轮',
      }),
      S('curve', '循环转得越多，网络越准。论文发现，它的预测误差随数据量按幂律下降。到最后，挑出来的候选八成以上确实稳定。', {
        label: '预测随数据量按幂律改善', xLabel: '训练数据 →', yLabel: '误差', dots: 7,
      }),
      S('counter', '结果：220 万个新结构。去掉互相竞争的，新增 38 万种稳定晶体。其中 736 种，已经被独立的实验做出来了。', {
        value: 220, unit: ' 万个', label: '新发现的结构', sub: '去掉互相竞争的，新增 38.1 万种稳定晶体', pre: '比此前认为最稳定的还稳',
      }),
      S('bullets', '里面有不少反直觉的东西。比如层状材料，此前认为稳定的大约一千种，现在变成了五万多种。', {
        items: [
          { icon: '📚', title: '层状材料', desc: '约 1,000 种 → 约 52,000 种' },
          { icon: '🧪', title: '五种元素以上', desc: '训练集里没有，照样能算' },
          { icon: '🔋', title: '固体电解质', desc: '筛出候选，等实验验证' },
        ],
      }),
      S('takeaway', '泼一盆冷水：这 42 万种绝大多数只是算出来稳定，还等着做出来。AI 给的是一张值得试的清单，活还得实验室干。', {
        label: '泼一盆冷水', text: '算出来稳定\n不等于**做得出来**', sub: '736 个已被实验证实 · 其余还等着合成',
      }),
      S('outro', '这个专辑到这里完结啦。回头看：AI 先学会下棋，再学会算分子、报天气、写算法、找材料。下一步，它会不会自己提问？', { teaser: null }),
    ],
    lyrics: {
      title: '材料多了近十倍', style: 'Jazz Rap · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['稳定晶体四万八，是攒下的积累', 'AI 跑上几轮，数量多了近十倍'],
        ['候选结构生成，神经网络先筛', '验证的结果，再喂回下一轮来'],
        ['算一批，学一批，飞轮接着转', '两百二十万个结构，等着人来看'],
        ['数据越多越准，误差幂律地降', '挑出来的候选，八成以上稳当'],
        ['七百三十六种，实验早就做出来', '剩下的大多数，还等着实验室开'],
      ],
    },
  },
]);
