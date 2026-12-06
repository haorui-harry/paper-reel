/* ============================================================
 * 宇宙狗 · 星球「今日新鲜论文」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * ============================================================ */

addAlbum({
  id: 'today', title: '今日新鲜论文', sub: 'arXiv 新论文 · 每日更新',
  color: '#4FE3C1', color2: '#A8F5DD', ink: '#06201A',
  planet: ['#C3FFF0', '#13B493', '#05352D'],
  blurb: '刚刚发布的新工作，当天讲给你听。',
});

addEpisodes([
  {
    id: 'gpl', album: 'today', ep: 1, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '让 AI 先看屏幕再动手', title_en: 'Grounded Policy Learning for Computer Use Agents',
    arxiv: '2612.04357', year: 2026, venue: 'arXiv · 2026-12-02', org: '', authors: 'Hyunseo Yang, Byungwoo Jeon, Jinheon Baek 等', 
    score: 9.2, tags: ['agent', 'computer-use', 'rl'], likes: 9400,
    evidence: 'AI 操作电脑总是不看屏幕瞎点，作者教它先看再动。',
    motivation: '模仿人类操作学出来的 Agent，不看屏幕也能猜出下一步。',
    method: '用强化学习奖励和当前屏幕对得上的动作，再构造只改一处界面的「反事实」训练对。',
    result: '只用了 1000 条演示，OSWorld 成功率从 37.6% 提到 48.0%。',
    conclusion: '训练数据太「顺」，Agent 就学会偷懒；逼它看屏幕才靠得住。',
    teaser: { label: '下一集', title: '换个入口，攻击翻倍', album: 'today' },
    scenes: [
      S('hook', 'AI 帮你操作电脑，为什么会闭着眼睛乱点？今天的这篇论文找到了病根。', {
        kicker: '__album__', lines: ['AI 操作电脑', '为何**闭眼乱点**？'], sub: 'arXiv 2612.04357 · 12 月 2 日提交', badges: ['Computer Use Agent', '强化学习'],
      }),
      S('flow', '现在训练这类 AI 的数据，大多是人类操作的录屏。问题来了：人操作的时候，几乎每一步都能成功。', {
        nodes: ['🎥 人类演示录屏', '✅ 几乎每一步都成功', '🤖 模型：不看屏幕也能猜下一步'], note: '模仿学习留下的漏洞',
      }),
      S('compare', '于是模型学成了「根据上一步猜下一步」，而不是「先看清屏幕」。动作看着合理，却对不上当前画面。论文管这叫「不接地」。', {
        left: { label: '看似合理', icon: '🤏', items: ['动作符合任务逻辑', '却对不上当前屏幕'] },
        right: { label: '真正接地', icon: '👀', items: ['先看屏幕', '动作与画面匹配'] },
      }),
      S('bullets', '他们的方法叫 GPL，接地策略学习：用强化学习，奖励那些和当前屏幕对得上的动作。更妙的是，他们构造了「反事实状态对」：指令和历史动作完全一样，只有屏幕不一样。想拿奖励？你必须真的看屏幕。', {
        items: [
          { icon: '🎯', title: '接地奖励', desc: '动作与当前屏幕匹配才加分' },
          { icon: '🔀', title: '反事实状态对', desc: '指令不变，只改一个界面元素' },
          { icon: '🧪', title: '新基准 CUASense', desc: '衡量「屏幕变了，动作变不变」' },
        ],
      }),
      S('counter', '效果很直接：只用一千条演示，在 OSWorld-Verified 上，成功率从 37.6% 提升到 48.0%。', {
        value: 48.0, decimals: 1, unit: '%', label: 'OSWorld-Verified · Qwen3.5-9B', sub: '37.6% → 48.0%，仅用 1K 演示',
      }),
      S('takeaway', '这篇论文提醒我们：AI Agent 的很多低级失误，不是能力不够，而是训练数据太顺，让它学会了偷懒。', {
        label: '划重点', text: '不是能力不够\n是数据太「顺」，让它学会了**偷懒**', sub: '以上为解读，结论以论文为准',
      }),
      S('outro', 'AI 学会看屏幕了，可它的安全问题才刚开始。下一篇：同一句恶意指令，换个入口，攻击成功率最多翻一倍。', { teaser: 'msa' }),
    ],
    lyrics: {
      title: '别闭眼乱点', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['你让它点鼠标，它却闭着眼', '指令猜下一步，屏幕根本没看一眼'],
        ['人类演示太顺，每一步都成功', '模型学会偷懒，把画面当成空气'],
        ['GPL 给奖励，动作要对得上屏', '反事实的一对，只换一个按钮也要分清'],
        ['一千条演示，三十七提到四十八', '先看再动手，才是真的会干活'],
      ],
    },
  },

  {
    id: 'msa', album: 'today', ep: 2, source: 'handwritten', submitted: '2026-12-02',
    title_zh: 'Agent 的安全，看最弱的入口', title_en: 'Multi Surface Attack: An Agent Is Only as Safe as Its Weakest Surface',
    arxiv: '2612.04309', year: 2026, venue: 'arXiv · 2026-12-02', org: '', authors: 'Md Touhidul Islam, Khan Thamid Hasan 等', 
    score: 8.8, tags: ['security', 'agent', 'prompt-injection'], likes: 7100,
    evidence: '同一句恶意提示，换个入口塞进去，攻击成功率最多翻一倍。',
    motivation: '已有研究只从单一入口注入恶意提示，没把「入口」当变量研究。',
    method: '同一句恶意提示从 9 种入口分别送进 Agent，在 5 个模型、4 个基准上对比。',
    result: '换到更脆弱的入口，攻击成功率相对提升最高 100%；多入口同时攻击还会叠加。',
    conclusion: 'Agent 的安全取决于最薄弱的入口，不能只盯着用户输入。',
    teaser: { label: '下一集', title: '把课程写进数据里', album: 'today' },
    scenes: [
      S('hook', '同一句恶意指令，只是换了个入口塞给 AI，攻击成功率最多能翻一倍。', {
        kicker: '__album__', lines: ['换个入口', '攻击**翻倍**'], sub: 'arXiv 2612.04309 · 12 月 2 日提交', badges: ['Agent 安全', '9 种攻击面'],
      }),
      S('bullets', '给大模型装上工具、让它当 Agent，它就不只读你发的消息了：系统提示词、工具返回的结果、环境状态，全都是入口。论文把这些叫「攻击面」。', {
        items: [
          { icon: '💬', title: '用户消息', desc: '最常见的入口' },
          { icon: '🧩', title: '系统提示词 / 工具输出', desc: '容易被忽视的入口' },
          { icon: '🌐', title: '环境状态', desc: 'Agent 独有的入口' },
        ], note: '共 9 种攻击面',
      }),
      S('flow', '以前的研究通常只测一个入口。这篇论文把同一句恶意提示词，挨个从 9 种攻击面塞进去，在 5 个大模型、4 个基准上做对比。', {
        nodes: ['📝 同一句恶意提示词', '🔀 9 种攻击面', '🧪 5 个模型 × 4 个基准', '📊 对比成功率'], note: '把「入口」当成变量',
      }),
      S('counter', '结论是：换到更脆弱的入口，攻击成功率相对提升最高 100%。', {
        value: 100, unit: '%', label: '攻击成功率 · 相对提升', sub: '相较于基准入口',
      }),
      S('takeaway', '更麻烦的是，多个入口同时攻击，效果会叠加。但也不是入口越多越狠，它们之间会互相影响。', {
        label: '注意', text: '入口越多，**不一定**越狠', sub: '入口之间会正面或负面地相互作用',
      }),
      S('outro', '做 Agent 的人记住了：别只防用户输入，工具返回的内容一样能下指令。下一篇：给 AI 排课学习，为什么一直不靠谱？', { teaser: 'gcl' }),
    ],
    lyrics: {
      title: '最薄弱的入口', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['同一句恶意指令，只是换了个入口', '攻击的成功率，最高能翻上一倍'],
        ['用户消息、系统提示、工具返回的结果', '环境状态也是门，一共九种攻击面'],
        ['五个大模型，四个基准上对比', '把入口当成变量，挨个塞进去试'],
        ['换到更脆弱的入口，成功率往上抬', 'Agent 有多安全，看最薄弱的那扇门'],
        ['多个入口一起攻击，效果会叠加', '但不是越多越狠，它们会互相影响'],
      ],
    },
  },

  {
    id: 'gcl', album: 'today', ep: 3, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '把课程写进数据里', title_en: 'Generative Curriculum Learning',
    arxiv: '2612.04319', year: 2026, venue: 'arXiv · 2026-12-02', org: '', authors: 'Animesh Jha, Karthik Mohan, Haakon Mongstad 等', 
    score: 8.9, tags: ['curriculum', 'pretraining', 'synthetic-data'], likes: 5800,
    evidence: '给大模型「排课」时灵时不灵？作者干脆把课程写进数据里。',
    motivation: '课程学习在大模型预训练里时灵时不灵：换个语料就从涨 6 个点变成掉 6 个点。',
    method: '先定好难度递进的阶段，再给每个阶段生成数据，比如把数学题按 1 到 7 年级改写。',
    result: '0.6B 和 1.7B 的模型按年级顺序训练，数学成绩比均匀采样高 3 到 6 个点。',
    conclusion: '与其对现成数据排课，不如把课程设计直接变成生成数据的方法。',
    teaser: { label: '下一集', title: '跟 AI 说错话，能撤回吗', album: 'today' },
    scenes: [
      S('hook', '给 AI 排课学习，听起来很美好，但一直不靠谱：一种方法在一个语料上涨 6 个点，换一个语料就掉 6 个点。', {
        kicker: '__album__', lines: ['给 AI 排课', '为何一直**不靠谱**？'], sub: 'arXiv 2612.04319 · 12 月 2 日提交', badges: ['课程学习', '合成数据'],
      }),
      S('compare', '课程学习，先简单的后难的，在强化学习和人类学习里都好用。可在大模型预训练里，各家研究结果互相打架。', {
        left: { label: '语料 A', icon: '📈', items: ['+6 个百分点'] },
        right: { label: '语料 B', icon: '📉', items: ['−6 个百分点'] },
      }),
      S('takeaway', '他们找出了原因：以前的方法是拿现成的语料硬排顺序。可语料本身不是为循序渐进设计的，某一阶段需要的材料，它里面可能根本没有。本末倒置了。', {
        label: '问题出在哪', text: '在旧数据上**排序**\n不如为新阶段**造新数据**', sub: '现有方法：把课程强加在语料之上',
      }),
      S('flow', '那就反过来：把课程直接写进数据里。先设计好阶段，再为每个阶段生成数据。比如把数学题按 1 到 7 年级的难度改写，按年级顺序学。', {
        nodes: ['📐 设计难度阶段', '🧪 为每个阶段生成数据', '📚 按顺序训练'], note: '生成式课程学习',
      }),
      S('counter', '结果：在 0.6B 和 1.7B 的模型上，按年级顺序训练比均匀采样高 3 到 6 个百分点，数学和代码上都成立。', {
        value: 6, unit: ' pp', label: 'GSM8K / MATH-500', sub: '相较均匀采样提升 3~6 个百分点',
      }),
      S('outro', '很有启发的一个转向：与其在旧数据上排序，不如为新阶段造新数据。下一篇：你跟 AI 说错了一句话，能撤回吗？', { teaser: 'unwrite' }),
    ],
    lyrics: {
      title: '把课程写进数据里', style: 'Jazz Rap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.3,
      lines: [
        ['给 AI 排课学习，听起来很美好', '一个语料涨六点，换一个就掉六点'],
        ['先简单后困难，人类学习里很好用', '可在大模型预训练，各家结果互相打架'],
        ['拿现成的语料，硬排一个顺序', '某一阶段要的材料，里面可能没有'],
        ['先设计阶段，再为每个阶段造数据', '数学题按年级改写，从一年级到七年级'],
        ['按顺序训练，高三到六个百分点', '与其给旧数据排序，不如去造新数据'],
      ],
    },
  },

  {
    id: 'unwrite', album: 'today', ep: 4, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '让 AI 忘掉一条记忆', title_en: 'Unwrite: Deleting Records from Linear Attention Memory without Replay',
    arxiv: '2612.04321', year: 2026, venue: 'arXiv · 2026-12-02', org: '', authors: 'Yihao Qiao, Sihao Hu', 
    score: 8.6, tags: ['linear-attention', 'privacy', 'memory'], likes: 4300,
    evidence: 'AI 的记忆删不掉一条记录？Unwrite 让删除只要一次加法。',
    motivation: '想删掉一条记录，要么重放后面的全部内容，要么减去差值却漏掉它对后文的影响。',
    method: '阅读时并行维护一份「跳过这条记录」的状态副本，差异用低秩形式存下来。',
    result: '效果和重放相当；1.3B 模型上删一条只要约 1.4 毫秒，比重放快最多 739 倍。',
    conclusion: '线性注意力补上了「可删除」，被遗忘权在新架构上也能落地。',
    teaser: { label: '下一集', title: 'AI 自己重新发明了经典算法', album: 'today' },
    scenes: [
      S('hook', '你跟 AI 助手说错了一句话，或者不小心发了隐私，能撤回吗？', {
        kicker: '__album__', lines: ['跟 AI 说错的', '那句话，**能撤回吗**？'], sub: 'arXiv 2612.04321 · 12 月 2 日提交', badges: ['线性注意力', '可删除记忆'],
      }),
      S('compare', '传统的注意力机制好办：把那条记录的「钥匙和值」删掉就行。但线性注意力不一样：它把所有词揉进一个固定大小的状态里，根本没有逐条记录，想删都找不到。', {
        left: { label: 'Softmax 注意力', icon: '🗂️', items: ['逐条存放', '删掉对应的键和值'] },
        right: { label: '线性注意力', icon: '🥣', items: ['全部揉进一个状态', '找不到逐条记录'] },
      }),
      S('compare', '已有的补救办法，要么「重放」，把那条记录之后的内容全部重读一遍，太贵；要么存一个差值再减掉，但会漏掉这条记录对后面内容的影响。', {
        left: { label: '重放 Replay', icon: '🔁', items: ['之后的全部重读', '太贵'] },
        right: { label: '减差值', icon: '➖', items: ['便宜', '但漏掉对后续的影响'] },
      }),
      S('flow', '这篇论文的 Unwrite：让模型在阅读时，并行维护一份「跳过这条记录」的状态副本，把两者的差异用低秩形式存起来。要删的时候，一次加法搞定。', {
        nodes: ['📖 模型阅读', '👻 影子副本 · 跳过该记录', '📦 低秩存下差异', '🗑️ 删除 = 一次加法'], note: '不需要原文，也不需要存档',
      }),
      S('counter', '效果与完整重放相当，而且快得多：一次删除大约 1.4 毫秒，比检查点重放快最多 739 倍。', {
        value: 739, unit: '×', label: '比检查点重放更快', sub: 'Gated DeltaNet 1.3B · 单次删除约 1.4 ms',
      }),
      S('outro', '「被遗忘权」越来越重要，这篇给线性注意力补上了「可删除」这一课。下一篇：让 AI 自己进化出空间推理，它重新发明了教科书。', { teaser: 'spatialdarwin' }),
    ],
    lyrics: {
      title: '撤回那句话', style: 'Ambient Pop · 76 BPM', bpm: 76, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['跟 AI 说错了一句话，或是发了隐私', '能撤回吗，能删除吗，它还会记得吗'],
        ['传统注意力，删掉钥匙和值就行', '线性注意力揉成一团，找不到逐条记录'],
        ['重放要把后面全部重读一遍，太贵', '减掉差值是便宜，却漏掉对后面的影响'],
        ['阅读时留一份影子副本，跳过这条记录', '差异低秩地存起来，删除只要一次加法'],
        ['一次删除一点四毫秒，快七百三十九倍', '被遗忘的权利，新型架构也能给'],
      ],
    },
  },

  {
    id: 'spatialdarwin', album: 'today', ep: 5, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '进化算法，自己长出空间推理', title_en: 'SpatialDarwin: Harness Evolution for Spatial Reasoning',
    arxiv: '2612.04338', year: 2026, venue: 'arXiv · 2026-12-02', org: '', authors: 'Shwetha Ram, Fabian Caba Heilbron, Pankaj Nathani', 
    score: 8.7, tags: ['spatial-reasoning', 'evolution', 'vlm'], likes: 6600,
    evidence: '不教方法，让进化算法自己长出看图判断空间关系的本事。',
    motivation: '判断空间关系还是视觉语言模型的短板，差距在推理流程，而不是看不清。',
    method: '让一个会写代码的 VLM 智能体，围绕冻结的策略模型进化出一套空间推理工具箱。',
    result: 'MMSI-Bench 平均 69.3%，逼近人类专家设计的 70.6%，推理 token 少 12 倍以上。',
    conclusion: '反映问题结构的推理流程可以自动进化出来，还能跨模型、跨基准迁移。',
    teaser: { label: '明天见', title: '每天 3 分钟，刷懂一篇论文', album: 'today' },
    scenes: [
      S('hook', '让 AI 自己进化出空间推理的方法，结果它重新发明了教科书里的经典算法。', {
        kicker: '__album__', lines: ['AI 自己进化', '**重新发明**了教科书'], sub: 'arXiv 2612.04338 · 12 月 2 日提交', badges: ['空间推理', '进化算法'],
      }),
      S('compare', '现在的多模态大模型看图很行，但「A 在 B 的左边还是后面」这种空间关系还是容易错。有意思的是：问题多半出在推理流程，而不是看不清。', {
        left: { label: '不是感知问题', icon: '👁️', items: ['证据其实看到了'] },
        right: { label: '是流程问题', icon: '🧩', items: ['组合证据的方式不对'] },
      }),
      S('flow', 'SpatialDarwin 的做法：让一个会写代码的 VLM 智能体，围绕一个冻结的模型，自动进化出空间推理工具箱，可以改提示词、造工具、写代码。', {
        nodes: ['🤖 会写代码的智能体', '🧰 进化推理工具箱', '❄️ 冻结的策略模型'], note: '提示词 / 工具 / 代码 三种条件',
      }),
      S('bullets', '进化出来的方案，不约而同收敛到了多视角几何的经典流程。造出来的工具里，出现了 SIFT 特征匹配、光流，这些计算机视觉的老手艺。', {
        items: [
          { icon: '📷', title: '多视角几何流程', desc: '进化结果不约而同收敛' },
          { icon: '🔑', title: 'SIFT 特征匹配', desc: '经典视觉老手艺' },
          { icon: '🌊', title: '光流', desc: '又是一件老手艺' },
        ],
      }),
      S('counter', '在 MMSI-Bench 上，它用少了 12 倍以上的推理 token，拿到 69.3%，逼近人类专家设计的 70.6%。', {
        value: 69.3, decimals: 1, unit: '%', label: 'MMSI-Bench · 三次运行平均', sub: '人类专家 70.6% · 推理 token 少 12× 以上',
      }),
      S('takeaway', 'AI 自己走了一遍人类几十年的路，而且走得挺像。更可贵的是，这套方法还能零样本迁移到没见过的基准和模型上。', {
        label: '划重点', text: 'AI 自己走完了\n人类**几十年**的路', sub: '零样本迁移到 5 个未见基准、5 个未见模型',
      }),
      S('outro', '今天的论文就刷到这里。关注专辑，每天三分钟，刷懂一篇论文。明天见！', { teaser: null }),
    ],
    lyrics: {
      title: '重新发明教科书', style: 'Electro · 110 BPM', bpm: 110, beat: 'house', lineSecs: 3.0,
      lines: [
        ['看图它很在行，左右前后却总答错', '问题不在眼睛，而在推理的流程'],
        ['一个会写代码的智能体，一个冻结的模型', '进化一个工具箱：提示、工具和代码'],
        ['进化出来的方案，收敛到经典的流程', 'SIFT 和光流，计算机视觉的老手艺'],
        ['六十九点三，逼近专家的七十点六', '推理 token 少十二倍，走完几十年的路'],
        ['没见过的基准，没见过的模型', '零样本迁移，这条路它自己走通'],
      ],
    },
  },
,
]);
