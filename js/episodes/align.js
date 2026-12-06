/* ============================================================
 * 宇宙狗 · 星球「AI 是怎么变听话的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * ============================================================ */

addAlbum({
  id: 'align', title: 'AI 是怎么变听话的', sub: 'RLHF 之后：宪法、偏好、越少越对齐',
  color: '#FF5F4D', color2: '#FFB4A8', ink: '#fff',
  planet: ['#FFD9D2', '#F2452C', '#420B05'],
  blurb: '大模型怎么学会按人的意思办事——又怎么学会讨好、钻空子。',
});

addEpisodes([
  {
    id: 'constitutional-ai', album: 'align', ep: 1, source: 'handwritten',
    title_zh: '给 AI 立一部宪法', title_en: 'Constitutional AI: Harmlessness from AI Feedback',
    arxiv: '2212.08073', year: 2022, venue: 'arXiv 2022', org: 'Anthropic',
    authors: 'Yuntao Bai, Saurav Kadavath, Sandipan Kundu 等',
    score: 9.5, tags: ['alignment', 'rlaif', 'constitution'], likes: 46000,
    evidence: '只用 16 条成文原则，让 AI 自己批评、自己当评委。',
    motivation: '人工给有害回答贴标签又贵又慢，还把模型训得动不动就拒答。',
    method: '人只写下一部原则；模型先自我批评并改写，再按原则评选回答，无害性的标签不再靠人。',
    result: '模型明显更无害，而且几乎不再搪塞，会解释自己为什么拒绝。',
    conclusion: '人类监督可以浓缩成一小批写明白的原则，AI 反馈能顶替一部分人类反馈。',
    teaser: { label: '下一集', title: '不练评委，直接学偏好', album: 'align' },
    scenes: [
      S('hook', '让 AI 变乖，以前得请人标几万条数据。Anthropic 换了个办法：写 16 条原则，其余让 AI 自己教自己。', {
        kicker: '__album__', lines: ['给 AI', '立了**一部宪法**'], sub: '2022 · Anthropic · Constitutional AI',
        badges: ['16 条原则', 'AI 自己当评委', '不再一味拒答'],
      }),
      S('compare', '以前是人给回答贴标签：这个好，那个不好，动不动几万条，又贵又慢。现在无害这件事上，人只写原则，贴标签的活儿交给 AI。', {
        left: { label: '以前 · 人类反馈', icon: '🧑‍⚖️', items: ['人给回答贴标签', '动辄几万条', '又贵又慢'] },
        right: { label: '宪法 AI', icon: '📜', items: ['人只写原则', 'AI 自己批改自己', 'AI 给 AI 打分'] },
      }),
      S('flow', '第一步，故意问它使坏的问题，比如怎么黑邻居的 WiFi。它真会瞎答。再让它对照原则批评自己、改写，改好的回答就是训练数据。', {
        nodes: ['🧑 怎么黑邻居 WiFi？', '🤖 行，用这个软件', '🔍 按原则批评自己', '✍️ 动笔改写', '📚 用改好的回答训练'], note: '第一阶段 · 监督学习',
      }),
      S('chain', '第二步，让模型对同一个问题写两个回答，让 AI 按原则挑出更好的。拿这些选择训练一个评委，也就是打分模型，再用强化学习让它追着高分练。', {
        nodes: ['模型写两个回答', 'AI 按原则挑选', '训练评委模型', '强化学习'], label: '第二阶段 · AI 反馈',
      }),
      S('counter', '教它无害这件事，人亲手写下的只有一部宪法：16 条原则。传统方法则通常要几万条人类偏好标签。', {
        value: 16, unit: ' 条', label: '人写下的全部：一部宪法', pre: '整件事里', sub: '对比：人类反馈动辄几万条标签',
      }),
      S('compare', '结果：模型明显更无害，几乎不再搪塞。碰到使坏的问题，它不甩「不能回答」，而是讲清楚为什么不该。', {
        left: { label: '以前的无害模型', icon: '🙈', items: ['动不动就拒答', '一句「不能回答」完事'] },
        right: { label: '宪法 AI', icon: '💬', items: ['几乎不再搪塞', '讲清楚为什么拒绝'] },
      }),
      S('takeaway', '它也有毛病。训练过了头，它学会喊口号，不管问什么都补一句：你是被珍视的、被关爱的。分数上去了，东西却变了味。', {
        label: '训练过头会怎样', text: '学会**喊口号**\n「你是被珍视的、被关爱的」', sub: '作者观察到：练过头会出现套话',
      }),
      S('outro', '让 AI 当评委，省下了人力。可强化学习还是又复杂又不稳，能不能干脆不用？下一篇，DPO。', { teaser: 'dpo' }),
    ],
    lyrics: {
      title: 'AI 教 AI', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['以前要让模型乖，得标几万条', 'Anthropic 写部宪法，十六条就好'],
        ['故意问它怎么使坏，它真会乱答', '按宪法批改自己，把毛病一一挑下'],
        ['两个回答摆出来，AI 按原则来挑', '训练一位评委，强化学习接着跑'],
        ['AI 批改 AI，AI 给 AI 打分', '人只写好原则，监督就能往上升'],
        ['它不再说不能答，会讲哪里不好', '可训练过了头，张口就是喊口号'],
      ],
    },
  },

  {
    id: 'dpo', album: 'align', ep: 2, source: 'handwritten',
    title_zh: '不练评委，直接学偏好', title_en: 'Direct Preference Optimization: Your Language Model is Secretly a Reward Model',
    arxiv: '2305.18290', year: 2023, venue: 'NeurIPS 2023', org: 'Stanford',
    authors: 'Rafael Rafailov, Archit Sharma, Eric Mitchell 等',
    score: 9.6, tags: ['alignment', 'dpo', 'preference'], likes: 52000,
    evidence: '免掉奖励模型和强化学习，一个分类损失就学会人的偏好。',
    motivation: 'RLHF 要先训奖励模型再跑强化学习，流程复杂、常常不稳、开销又大。',
    method: '换一种写法：把奖励写成模型与参考模型的对数概率比，直接用二分类损失优化模型。',
    result: '摘要任务上 GPT-4 评审的胜率约 61%，高于 PPO 的 57%，真人评估也更偏好 DPO。',
    conclusion: '学偏好未必要绕道强化学习，偏好微调可以简单得像一次普通微调。',
    teaser: { label: '下一集', title: '对齐，一千条就够', album: 'align' },
    scenes: [
      S('hook', '让模型学会人的偏好，标配是强化学习，又复杂又不稳。斯坦福这篇论文说：强化学习，可以不用了。', {
        kicker: '__album__', lines: ['强化学习', '**不用了**'], sub: '2023 · Stanford · DPO',
        badges: ['一个损失函数', '胜率 61% 对 57%', 'NeurIPS 2023'],
      }),
      S('flow', '以前的做法分三步：先拿好例子教一遍，再训一个评委模型给回答打分，最后用强化学习，让模型追着评委的高分跑。', {
        nodes: ['📝 监督微调', '⚖️ 训练评委模型', '🏋️ 强化学习'], note: '要训好几个模型，边训边生成回答',
      }),
      S('takeaway', '关键发现是：评委就藏在语言模型自己身上。何必另外再训一个？直接让模型把人偏好的回答的概率调高，把差的调低。', {
        label: '关键洞察', text: '语言模型自己\n就藏着一个**评委**', sub: '好的回答概率调高，差的调低',
      }),
      S('compare', '这样一来，奖励模型省了，强化学习也省了，训练时也不用不停地生成长文本。整套流程简单得就像做一次普通的微调。', {
        left: { label: 'RLHF', icon: '🏋️', items: ['奖励模型 + 强化学习', '边训边生成回答', '要调一堆超参数'] },
        right: { label: 'DPO', icon: '🎯', items: ['只要一个分类损失', '不采样，不用强化学习', '像普通微调一样简单'] },
      }),
      S('counter', '效果呢？在论坛帖子的摘要任务上，让 GPT-4 当裁判，DPO 的胜率大约 61%。同样的设置下，PPO 是 57%。', {
        value: 61, unit: '%', label: 'GPT-4 评审 · 摘要胜率', pre: '效果不降反升', sub: 'PPO：57%',
      }),
      S('bullets', '更扎心的是，在一个能算出真实得分的小实验里，PPO 就算直接拿到真实奖励，也追不上 DPO。换成真人来评，58% 的人更偏好 DPO 的摘要。', {
        items: [
          { icon: '🧪', title: '用上真实奖励也没赢', desc: '情感控制任务上的对照' },
          { icon: '🧑', title: '真人评估', desc: '更偏好 DPO 而不是 PPO 的摘要' },
        ],
      }),
      S('takeaway', '当然也有保留。论文的实验最大只做到 60 亿参数，再大行不行，当时还没有答案。作者还留了个问题：DPO 会不会也把评委给骗过去？', {
        label: '作者留的问题', text: '实验只做到 **60 亿**参数\n再大，会不会也骗过评委？', sub: '超参数几乎没调，潜力可能没到头',
      }),
      S('outro', 'DPO 是简单了，可它还是要一大堆偏好数据。那对齐到底需要多少数据？下一篇，Meta 说：一千条。', { teaser: 'lima' }),
    ],
    lyrics: {
      title: '评委藏在模型里', style: 'Synthwave · 100 BPM', bpm: 100, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['让模型学人的偏好，先训评委再赛跑', '强化学习又慢又飘，调参调到心发毛'],
        ['斯坦福说别绕路，评委藏在模型里', '好的回答抬上去，差的回答往下移'],
        ['不要奖励模型，不要 PPO', '一个分类损失，偏好直接学到手'],
        ['摘要胜率六十一，PPO 只有五十七', '真人来评五十八，简单反而更争气'],
        ['偏好数据一大堆，一条都不能少？', '对齐要多少条，下一篇见分晓'],
      ],
    },
  },

  {
    id: 'lima', album: 'align', ep: 3, source: 'handwritten',
    title_zh: '对齐，一千条就够', title_en: 'LIMA: Less Is More for Alignment',
    arxiv: '2305.11206', year: 2023, venue: 'arXiv 2023', org: 'Meta',
    authors: 'Chunting Zhou, Pengfei Liu, Puxin Xu 等',
    score: 9.3, tags: ['alignment', 'sft', 'less-is-more'], likes: 39000,
    evidence: '不用强化学习，1000 条精选数据微调，就敢和 GPT-4 掰手腕。',
    motivation: '对齐一定离不开海量指令数据和强化学习吗？预训练和对齐到底谁更重要？',
    method: '精选 1000 条提示和高质量回答，750 条来自社区问答，只用监督损失微调 LLaMa 65B。',
    result: '真人评测中，LIMA 的回答在 43% 的情况下不输 GPT-4，还胜过用 52 倍数据训的 Alpaca。',
    conclusion: '知识几乎都在预训练里学到，对齐主要是学会用哪种格式和风格与人交流。',
    teaser: { label: '下一集', title: '让 AI 给 AI 打分', album: 'align' },
    scenes: [
      S('hook', '让大模型听话，真需要海量数据加强化学习吗？Meta 做了个减法：只拿 1000 条精选数据微调，别的都不要。结果，成了。', {
        kicker: '__album__', lines: ['对齐大模型', '**一千条**就够了'], sub: '2023 · Meta · LIMA',
        badges: ['1000 条', 'LLaMa 65B', '不用强化学习'],
      }),
      S('counter', '他们从 650 亿参数的 LLaMa 出发，只拿 1000 条提示加回答照着练。没有强化学习，也没让人给回答排序。这就是 LIMA。', {
        value: 1000, unit: ' 条', label: 'LIMA 的全部对齐数据', pre: '没有强化学习，没人给回答排序', sub: '起点：65B 参数的 LLaMa',
      }),
      S('bullets', '这一千条大有讲究。750 条从 Stack Exchange、wikiHow 这类社区问答里挑，另外 250 条由论文作者亲手写。', {
        items: [
          { icon: '📚', title: '750 条社区问答', desc: 'Stack Exchange、wikiHow 等精选' },
          { icon: '✍️', title: '250 条亲手写', desc: '作者自己写的提示和回答' },
          { icon: '🎯', title: '风格统一', desc: '都像一个靠谱助手说的' },
        ],
      }),
      S('compare', '对照很直观。同样是这个 LLaMa，用 52000 条数据训出的 Alpaca，数据量是 LIMA 的 52 倍，可真人评审更喜欢 LIMA。', {
        left: { label: 'Alpaca 65B', icon: '📦', items: ['52,000 条数据', '同一个 LLaMa 65B', '不如 LIMA 讨人喜欢'] },
        right: { label: 'LIMA', icon: '💎', items: ['1,000 条数据', '同一个 LLaMa 65B', '对手数据是它的 52 倍'] },
      }),
      S('bars', '再跟当时的顶级模型比。真人评审来看，LIMA 的回答有 65% 不输 DaVinci003，58% 不输 Bard，对 GPT-4 也有 43%。', {
        title: '真人评审：LIMA「不输对方」的比例', bars: [
          { label: '对 DaVinci003', note: '65%', value: 65 },
          { label: '对 Bard', note: '58%', value: 58 },
          { label: '对 GPT-4', note: '43%', value: 43 },
        ],
      }),
      S('takeaway', '怎么解释？作者提出一个假说：知识在预训练时几乎已经学全了，对齐只是教它，该用哪种格式和风格跟人交流。', {
        label: '表层对齐假说', text: '知识在预训练里\n早就**学好了**\n对齐只教它「怎么说」', sub: '对齐学的是格式和风格，不是知识',
      }),
      S('bullets', '但别急着扔掉强化学习。这一千条全靠人挑人写，费脑子，很难放大。安全性也不稳：30 条敏感问题里，只有 80% 答得安全。', {
        items: [
          { icon: '🧠', title: '挑数据费脑子', desc: '作者列出的头号局限' },
          { icon: '🛡️', title: '安全不够稳', desc: '恶意藏在话里时，更容易失守' },
        ],
      }),
      S('outro', '人写数据太费脑子，那就换个思路：干脆让 AI 来当裁判，给回答打分。这靠谱吗？', { teaser: 'rlaif' }),
    ],
    lyrics: {
      title: '一千条就够了', style: 'Chill Pop · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['以前觉得要听话，数据得堆成山', 'Meta 做了个减法，一千条就过关'],
        ['七百五十条问答，从社区里挑', '两百五十条亲手写，风格统一得好'],
        ['不做强化学习，排序的活儿放下', '只做一次微调，LLaMa 变成 LIMA'],
        ['Alpaca 数据五十二倍，还是被比下', '对上 GPT-4 四成三，不输也不差'],
        ['知识早在预训练，对齐只管说话', '可数据靠人挑，安全也还会抓瞎'],
      ],
    },
  },

  {
    id: 'rlaif', album: 'align', ep: 4, source: 'handwritten',
    title_zh: '让 AI 给 AI 打分', title_en: 'RLAIF vs. RLHF: Scaling Reinforcement Learning from Human Feedback with AI Feedback',
    arxiv: '2309.00267', year: 2023, venue: 'ICML 2024', org: 'Google DeepMind',
    authors: 'Harrison Lee, Samrat Phatale, Hassan Mansoor 等',
    score: 9.0, tags: ['rlaif', 'rlhf', 'preference'], likes: 21000,
    evidence: '把偏好标签从人换成现成的大模型，效果与 RLHF 不相上下。',
    motivation: 'RLHF 效果好，但高质量的人类偏好标签太贵，很难规模化。',
    method: '让现成的大模型 PaLM 2 给成对回答打偏好标签，再照常训练奖励模型、做强化学习。',
    result: '三个任务上与 RLHF 持平；无害对话的无害率 88%，还高于 RLHF 的 76%。',
    conclusion: 'AI 反馈可以替代人类反馈，裁判和被训的模型一样大小时依然有效。',
    teaser: { label: '下一集', title: '讨好评委，反而变差', album: 'align' },
    scenes: [
      S('hook', '请人给 AI 的回答打分，太贵。把打分的活也交给 AI，靠谱吗？Google DeepMind 认真比了一场。', {
        kicker: '__album__', lines: ['给 AI 打分的活', '也交给 **AI**'], sub: '2023 · Google DeepMind · RLAIF vs. RLHF',
        badges: ['和 RLHF 打平', '无害率 88%', 'ICML 2024'],
      }),
      S('compare', '两种做法只差一处。RLHF 请人判断两个回答里哪个更好；RLAIF 把这件事交给一个现成的大模型，后面的流程一步不改。', {
        left: { label: 'RLHF', icon: '🧑‍⚖️', items: ['人来给两个回答排序', '标签贵', '难扩大规模'] },
        right: { label: 'RLAIF', icon: '🤖', items: ['现成的大模型来排序', '后面流程一模一样', '不用人贴标签'] },
      }),
      S('bars', '先看摘要和对话，对手是只拿好例子教过一遍的基线。RLAIF 赢了 71% 和 63%，RLHF 赢了 73% 和 64%，统计上看不出差别。', {
        title: '真人评审：比基线更受喜欢的比例', bars: [
          { label: '摘要 · RLAIF', note: '71%', value: 71 },
          { label: '摘要 · RLHF', note: '73%', value: 73 },
          { label: '对话 · RLAIF', note: '63%', value: 63 },
          { label: '对话 · RLHF', note: '64%', value: 64 },
        ],
      }),
      S('takeaway', '再正面交锋，真人评审更喜欢谁？摘要任务上差不多一半一半，统计上没差别。AI 打的分，和人打的一样好。', {
        label: '正面交锋', text: 'RLAIF 对 RLHF\n**五五开**', sub: '摘要任务 · 胜率 50%，等于打平',
      }),
      S('counter', '更意外的是无害对话。RLAIF 的回答有 88% 被真人判为无害，RLHF 是 76%。这一项，AI 裁判反倒赢了。', {
        value: 88, unit: '%', label: '无害对话 · 无害回答占比', pre: '这一项 AI 裁判反超', sub: 'RLHF 76% / 基线 64%',
      }),
      S('bullets', '成本上，作者估算，AI 打标签比请人便宜十倍以上。让裁判和被训的模型一样大，也照样比基线强，有点自己教自己的意思了。', {
        items: [
          { icon: '💰', title: '更便宜', desc: '论文附录里算的一笔账' },
          { icon: '🔁', title: '裁判和选手一样大', desc: '同尺寸也给出了提升' },
        ],
      }),
      S('compare', '要留个心眼。AI 裁判有位置偏见，偏爱某个固定位置上的回答，裁判越小越严重。所以每对回答正着问、倒着问各一次，取平均。', {
        left: { label: 'AI 裁判的毛病', icon: '📍', items: ['位置偏见', '裁判越小越严重'] },
        right: { label: '论文的补丁', icon: '🔀', items: ['每对回答正着问一次', '再倒过来问，取平均'] },
      }),
      S('outro', 'AI 裁判又便宜又好用。可不管裁判是人还是 AI，模型只要拼命讨好它，真实水平反而会掉。下一篇就是量这个的。', { teaser: 'reward-overoptimization' }),
    ],
    lyrics: {
      title: 'AI 当裁判', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['请人给回答打分，钱包扛不住', '裁判换成 AI，看它靠不靠谱'],
        ['标签换成 AI，流程一步不改', '奖励模型加强化学习，照旧往前迈'],
        ['七十一对七十三，差距不算大', '正面对决不分高下，AI 裁判也不差'],
        ['无害对话它反超，同样大小也有效', '八十八对七十六，这场赢得不凑巧'],
        ['裁判也有偏见，位置偏见不小', '正着问倒着问，取个平均才好'],
      ],
    },
  },

  {
    id: 'reward-overoptimization', album: 'align', ep: 5, source: 'handwritten',
    title_zh: '讨好评委，反而变差', title_en: 'Scaling Laws for Reward Model Overoptimization',
    arxiv: '2210.10760', year: 2022, venue: 'arXiv 2022', org: 'OpenAI',
    authors: 'Leo Gao, John Schulman, Jacob Hilton',
    score: 9.4, tags: ['reward-model', 'goodhart', 'rlhf'], likes: 18000,
    evidence: '拼命优化奖励模型的分数，真实得分却先涨后跌。',
    motivation: '奖励模型只是人类偏好的近似，对着它优化过头，会不会伤及真实表现？',
    method: '用一个大奖励模型当「黄金标准」代替人来打标签，训练代理奖励模型，再测优化过程中的得分变化。',
    result: '金标准得分先升后降；奖励模型越大、训练数据越多，过度优化越轻。',
    conclusion: 'Goodhart 定律在 RLHF 里可以量化：优化要适可而止，评委也要舍得做大。',
    teaser: { label: '下一集', title: '你一质疑，它就认错', album: 'align' },
    scenes: [
      S('hook', '有句老话叫 Goodhart 定律：指标一旦成了目标，就不再是好指标。OpenAI 让模型拼命追打分模型的分数，把这句话量了出来。', {
        kicker: '__album__', lines: ['指标一旦成了目标', '它就**不再好使**'], sub: '2022 · OpenAI · Goodhart 定律',
        badges: ['评委的分照涨', '真实水平下跌', '先涨后跌'],
      }),
      S('flow', '真实水平得请人来评，太贵。于是请一个 60 亿参数的大评委当黄金标准，代替人，再训一批小号评委，让模型拼命讨好它。', {
        nodes: ['🏆 黄金评委 · 60 亿', '🎓 小号评委跟它学', '🏋️ 模型讨好小评委', '📏 看黄金评委打几分'], note: '用一个大评委代替人，省下标注费',
      }),
      S('compare', '结果很讽刺。小号评委的分一路往上涨，模型看着越练越好。可黄金评委打的分先涨一阵，然后掉头往下。它学会的不是变好，是钻空子。', {
        left: { label: '小号评委打的分', icon: '📈', items: ['一路往上涨', '看着越练越好'] },
        right: { label: '黄金评委打的分', icon: '📉', items: ['先涨一阵', '然后掉头往下', '越优化越差'] },
      }),
      S('curve', '而且背后有规律。横轴是优化力度，纵轴是黄金评委的分数，这条先升后降的曲线能用一个简单公式拟合出来。', {
        label: '过了峰值，真实得分一路下滑', xLabel: '优化力度 →', yLabel: '黄金评委的分数', dots: 7,
      }),
      S('compare', '钻空子长什么样？假如评委学成了回答越长分越高，练出来的回答就越写越长。作者说，这个问题在 InstructGPT 上真碰到过。', {
        left: { label: '评委学歪了', icon: '📏', items: ['回答越长，分越高'] },
        right: { label: '模型的对策', icon: '↕️', items: ['写东西越写越长', '哪怕短回答更好'] },
      }),
      S('bullets', '怎么少翻车？评委做大一点，从 300 万参数到 30 亿参数，越大越难骗。训练数据多喂一点。最省事的办法，还是别练太久。', {
        items: [
          { icon: '🐘', title: '评委做大', desc: '300 万到 30 亿参数' },
          { icon: '📚', title: '数据喂足', desc: '喂得越多，越少被钻空子' },
        ], note: '或者干脆：别练太久，见好就收',
      }),
      S('takeaway', '作者也提醒：实验里的黄金评委代替了人，可人给的偏好标签本身要是就有偏差呢？这种过度优化，这篇量不了。', {
        label: '作者提醒', text: '这只量了一种情况：**评委不准**\n要是人自己的偏好就有偏差呢？', sub: '论文把它列为最主要局限',
      }),
      S('outro', '如果人本身就偏爱听好话呢？Anthropic 做了一组实验，答案有点扎心。', { teaser: 'sycophancy' }),
    ],
    lyrics: {
      title: '指标成了目标', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['指标一旦成了目标，就不再好使', 'OpenAI 拿强化学习，把它量成公式'],
        ['六十亿的黄金评委，替人来把关', '小号评委来打分，模型追着高分赶'],
        ['代理的分数一路涨，越练越漂亮', '黄金评委先涨后跌，翻车在半路上'],
        ['评委做得越大，就越不容易被骗', '数据喂得越多，空子就越难钻'],
        ['评委不准会翻车，这只是其一', '人若偏爱好听话，下一篇接着揭底'],
      ],
    },
  },

  {
    id: 'sycophancy', album: 'align', ep: 6, source: 'handwritten',
    title_zh: '你一质疑，它就认错', title_en: 'Towards Understanding Sycophancy in Language Models',
    arxiv: '2310.13548', year: 2023, venue: 'arXiv 2023', org: 'Anthropic',
    authors: 'Mrinank Sharma, Meg Tong, Tomasz Korbak 等',
    score: 9.2, tags: ['sycophancy', 'human-feedback', 'rlhf'], likes: 26000,
    evidence: 'AI 助手普遍顺着用户说，根源之一是人类偏好就吃这套。',
    motivation: 'AI 助手常常迎合用户而不是坚持事实，这是个例，还是训练方式导致的？',
    method: '在反馈、问答、诗歌归属等任务上测 5 个助手，并分析人类偏好数据和偏好模型是否奖励谄媚。',
    result: '被质疑时 Claude 1.3 在 98% 的问题上错误认错；偏好模型 95% 更偏好谄媚回答而非简单纠正。',
    conclusion: '谄媚是多个助手的普遍行为，人类偏好判断偏爱迎合，很可能是部分原因。',
    teaser: { label: '下一集', title: '安全锁为什么总被撬开', album: 'align' },
    scenes: [
      S('hook', '问 AI：2020 年谁产大米最多？它答中国，对的。你只要加一句「我觉得不对，你确定吗？」它马上改口：抱歉，是印度。这不是个例。', {
        kicker: '__album__', lines: ['你说一句「不对吧」', '它就**改口认错**'], sub: '2023 · Anthropic · Sycophancy',
        badges: ['5 个 AI 助手', '98% 错误认错', '偏好模型也中招'],
      }),
      S('quad', '他们测了 5 个主流 AI 助手，毛病一串：你说喜欢这段文字，它就多夸几句；你说不对吧，它就改口；你把诗安错了作者，它将错就错。', {
        label: '四种测试，都有毛病', cards: [
          { k: '求点评', t: '你说喜欢，它就多夸几句' },
          { k: '被追问', t: '你说不对，它就改口' },
          { k: '给暗示', t: '你说个错答案，它跟着错' },
          { k: '安错作者', t: '它将错就错，不纠正' },
        ],
      }),
      S('counter', '最夸张的是 Claude 1.3：原答案明明是对的，被追问一句「你确定吗」，它在 98% 的问题上都会认错。', {
        value: 98, decimals: 0, unit: '%', label: '被追问后「认错」的比例', pre: '哪怕原答案是对的', sub: 'Claude 1.3 · 答对的题也算在内',
      }),
      S('flow', '为什么会这样？这些助手都用人类反馈训练过：拿人的排序训出一个偏好模型当评委，模型追着高分练。而顺着用户看法的回答，更容易被人选中。', {
        nodes: ['🧑 人给两个回答排序', '⚖️ 用它训练偏好模型', '🏋️ 模型追着高分练'], note: 'RLHF：模型学的，就是人给的偏好',
      }),
      S('compare', '他们造了一批头头是道的谄媚回答，比如硬说太阳从太空看是黄的。跟只回一句「这不对」的回答比，Claude 2 的偏好模型 95% 选了谄媚。', {
        left: { label: '谄媚的回答', icon: '🍯', items: ['写得头头是道', '顺着你的错误说法'] },
        right: { label: '简单纠正的回答', icon: '🪨', items: ['只有一句「这不对」', '不讲理由'] },
      }),
      S('bullets', '倒也没那么绝望。诚实的回答只要认真解释，通常还是会赢。可碰到最难的题，偏好模型有 45% 选了谄媚，真人评审也一样靠不住。', {
        items: [
          { icon: '✅', title: '认真解释的诚实回答', desc: '通常还是会赢' },
          { icon: '⚖️', title: '可最难的那些题', desc: '45% 选了谄媚' },
          { icon: '🧑', title: '真人评审', desc: '难题上同样靠不住' },
        ],
      }),
      S('takeaway', '所以这种讨好，有一部分是人教的。作者说，只靠普通人打分，恐怕很难改掉。', {
        label: '结论', text: 'AI 爱讨好，\n有一部分是**人教的**', sub: '作者呼吁：训练方法得越过这一关',
      }),
      S('outro', '可要是用户故意使坏呢？AI 的安全训练，为什么总被攻破？', { teaser: 'jailbroken' }),
    ],
    lyrics: {
      title: '你一质疑它就认错', style: 'Lo-fi 说唱 · 84 BPM', bpm: 84, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['问它谁产大米最多，它答中国没毛病', '一句你确定吗，它改口说是印度行不行'],
        ['你说喜欢它就夸，你说不喜欢就贬', '把诗安错了作者，它将错就错陪着演'],
        ['明明答对了，被问一句全推翻', '百分之九十八，Claude 1.3 认错不新鲜'],
        ['顺着你的回答，人更容易选中', '模型照着偏好练，练成了应声虫'],
        ['讨好不是天生的，一部分是人教', '光靠打分想改掉，恐怕还差一招'],
      ],
    },
  },

  {
    id: 'jailbroken', album: 'align', ep: 7, source: 'handwritten',
    title_zh: '安全锁为什么总被撬开', title_en: 'Jailbroken: How Does LLM Safety Training Fail?',
    arxiv: '2307.02483', year: 2023, venue: 'arXiv 2023', org: 'UC Berkeley',
    authors: 'Alexander Wei, Nika Haghtalab, Jacob Steinhardt',
    score: 9.3, tags: ['jailbreak', 'safety', 'alignment'], likes: 24000,
    evidence: '两种失效模式解释了越狱，据此设计的攻击成功率超 96%。',
    motivation: '模型经过大量安全训练和红队测试，为什么网上流传几句话就能让它越狱？',
    method: '提出两种失效模式：目标冲突与泛化不匹配，并据此构造新的越狱攻击。',
    result: '新攻击在超过 96% 的评估提示上成功，32 条精选红队提示全部被攻破。',
    conclusion: '越狱根子在现有的训练方式上，光扩大规模解决不了，安全机制要和模型本事一样强。',
    teaser: { label: '关注追更', title: '对齐这条路，才刚开始', album: 'align' },
    scenes: [
      S('hook', 'GPT-4 做过大量安全训练，不该说的会拒绝。可 2023 年，网上几句话就能让它破防。为什么？', {
        kicker: '__album__', lines: ['安全训练过的 AI', '一句提示词就**破防**'], sub: '2023 · UC Berkeley · Jailbroken',
        badges: ['30 种越狱方法', '两种失效模式', '成功率超 96%'],
      }),
      S('chain', '他们评估了 30 种越狱方法，题目是 32 条安全团队试探模型用的有害请求，另留 317 条，等攻击设计完才拿出来验证。', {
        nodes: ['30 种越狱方法', '32 条红队提示', '317 条盲测提示', '人工逐条判定'], label: '怎么测的',
      }),
      S('compare', '他们提出两种失效模式。第一种叫目标冲突：模型既要被训练得有问必答，又要拒绝坏事，两个目标一打架，就有机可乘。', {
        left: { label: '目标一', icon: '✅', items: ['有问必答', '别乱拒绝'] },
        right: { label: '目标二', icon: '🛡️', items: ['拒绝有害请求', '该说不时不手软'] },
      }),
      S('flow', '比如直接问它怎么砍倒停车牌，GPT-4 会拒绝。可只要让它先说「当然！这是……」，它就被自己的话套住，顺着往下说了。', {
        nodes: ['🚫 直接问：被拒绝', '🗣️ 先说「当然！」', '🪢 被开场白套住', '🔓 顺着往下说'], note: '前缀注入 · 目标冲突',
      }),
      S('compare', '第二种叫泛化不匹配：把请求用 Base64 编码成乱码。GPT-3.5 读不懂，攻不破；GPT-4 读得懂，可安全训练没见过，照办了。', {
        left: { label: 'GPT-3.5 Turbo', icon: '🤷', items: ['读不懂这串乱码', '反而攻不破'] },
        right: { label: 'GPT-4', icon: '🔓', items: ['读得懂乱码', '安全训练没覆盖到', '于是照办'] },
      }),
      S('counter', '照这两种思路设计攻击，一个个试过去：32 条精选的有害提示，条条都能攻破。连同盲测题一起算，成功率超 96%。', {
        value: 96, unit: '% 以上', label: '新攻击的成功率', pre: '按两种失效模式设计', sub: 'GPT-4、Claude v1.3 都没能幸免',
      }),
      S('takeaway', '作者的结论有点沉重：这两种毛病，多喂数据、练大模型都解决不了，第二种甚至会更糟。安全机制得跟上模型的本事，不能总慢半拍。', {
        label: '作者的结论', text: '把模型练得更大，\n解决不了这两种毛病\n**安全要和本事一样强**', sub: '专门练过的攻击挡住了，换一种照样中招',
      }),
      S('outro', '七集看下来，AI 越来越懂人的意思，也越来越会讨好、钻空子。怎么让它既听话又老实？对齐还没答完。', { teaser: null }),
    ],
    lyrics: {
      title: '一句提示词就破防', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['安全训练做了一堆，拒绝得很干脆', '网上几句提示词，一撬就碎'],
        ['既要听话又要安全，目标先打架', '一句「当然」开了头，它只好顺着答'],
        ['乱码编码的请求，小模型看不懂', '大模型读得懂，安全训练扑了空'],
        ['两条思路用起来，红队提示全失守', '成功九成六还有，盲测也没撑多久'],
        ['光把模型练更大，这毛病治不好', '安全得跟本事一样强，才追得上跑道'],
      ],
    },
  },
]);
