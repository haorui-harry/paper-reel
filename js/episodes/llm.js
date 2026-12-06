/* ============================================================
 * 宇宙狗 · 星球「大模型是怎么炼成的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * ============================================================ */

addAlbum({
  id: 'llm', title: '大模型是怎么炼成的', sub: '从 Transformer、BERT、GPT 到 DeepSeek',
  color: '#7C8CFF', color2: '#B7A6FF', ink: '#fff',
  planet: ['#B9C2FF', '#5B6BFF', '#141A5E'],
  blurb: '注意力、BERT、GPT、规模定律、RLHF、思维链、DeepSeek——大模型的十四个关键节点。',
});

addEpisodes([
  {
    id: 'transformer', album: 'llm', ep: 1, source: 'handwritten',
    title_zh: '注意力即一切', title_en: 'Attention Is All You Need',
    arxiv: '1706.03762', year: 2017, venue: 'NeurIPS 2017', org: 'Google',
    authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit 等 8 人',
    score: 10.0, tags: ['transformer', 'attention'], likes: 128000,
    evidence: '8 个人、8 块 GPU、3 天半，写出今天所有大模型的祖师爷。',
    motivation: '当时的模型一个词一个词往后传，读到后面忘了前面，还快不起来。',
    method: '谁也不按顺序传：每个词直接看整句话，谁重要就多关注谁。',
    result: '机器翻译刷了纪录，训练还比以前的模型省得多。',
    conclusion: '注意力成了后来所有大模型的地基。',
    teaser: { label: '下一集', title: '越大越强？规模定律', album: 'llm' },
    scenes: [
      S('hook', '今天所有大模型的祖师爷，是 8 个人在 2017 年写的一篇论文。他们只用了 8 块 GPU，训了三天半。', {
        kicker: '__album__', lines: ['所有大模型的', '**祖师爷**'],
        sub: '2017 · Google · 8 位作者', badges: ['8 块 P100', '3.5 天', '10.0 分'],
      }),
      S('compare', '在那之前，AI 读句子像排队传话：一个词一个词往后传，读到后面忘了前面，而且只能一个一个来，快不起来。', {
        left: { label: '以前 · RNN', icon: '🐢', items: ['一个词一个词往后传', '读到后面，忘了前面', '只能串行，快不起来'] },
        right: { label: 'Transformer', icon: '⚡', items: ['每个词直接看全部', '谁重要就关注谁', '全部并行计算'] },
      }),
      S('attention', '他们干了一件很野的事：把按顺序读完全扔掉，让每个词直接去看句子里的所有词，谁重要就多关注谁。这就是注意力。', {
        tokens: ['The', 'animal', "didn't", 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'tired'],
        from: 7, to: [1, 10], note: '“it” 应该关注谁？',
      }),
      S('figure', '整张架构图里，没有循环，没有卷积，全靠注意力。这也是标题那句狂言：注意力，即一切。', {
        src: 'assets/figures/fig-001.webp', caption: '论文原图 · Vaswani 等《Attention Is All You Need》Figure 1', origin: 'top',
      }),
      S('figure', '拆开看，核心是多头注意力：同一个句子，从好几个角度同时看。', {
        src: 'assets/figures/fig-003.webp', caption: '论文原图 · 同一篇论文 Figure 2 · 多头注意力', origin: 'center',
      }),
      S('bullets', '再配两个小零件：位置编码，偷偷告诉模型谁先谁后；残差连接，让网络堆得再深也不容易训崩。', {
        items: [
          { icon: '📍', title: '位置编码', desc: '谁先谁后，写进向量里' },
          { icon: '🧷', title: '残差连接 + LayerNorm', desc: '堆得再深，也不训崩' },
        ],
      }),
      S('counter', '效果有多炸？机器翻译直接刷新纪录：英德 28.4 BLEU，英法 41.0，训练成本还比当时的冠军低得多。', {
        value: 28.4, decimals: 1, unit: 'BLEU', label: 'WMT 2014 · 英 → 德', sub: '英 → 法 41.0 BLEU · 单模型新纪录',
      }),
      S('chain', '更关键的是它能并行：以前要训几周的任务，现在几天搞定。这条路后来走出了 BERT、GPT，还有你今天用的每一个聊天机器人。', {
        nodes: ['Transformer', 'BERT', 'GPT', 'ChatGPT', '你的 AI 助手'], label: '2017 → 今天',
      }),
      S('outro', '那问题来了：模型是不是越大越聪明？下一篇，规模定律，Scaling Laws。', { teaser: 'scaling-laws' }),
    ],
    lyrics: {
      title: '注意力即一切', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.6,
      lines: [
        ['二零一七，谷歌八个人', '一篇论文，改写了模型的标准'],
        ['不再排队，一个字一个字传', '每个词抬头，看遍整句话的伙伴'],
        ['Attention，注意力，is all you need', '谁重要就多看，谁无关就放低'],
        ['多头去看，位置编码记心里', '残差一连接，深到看不见底'],
        ['英德二十八点四，英法四十一', '八块卡训三天半，纪录全刷新'],
        ['BERT 和 GPT，都是我的后裔', '你今天用的聊天框，都流着这份记忆'],
      ],
    },
  },

  {
    id: 'scaling-laws', album: 'llm', ep: 2, source: 'handwritten',
    title_zh: '越大越强，还能提前算出来', title_en: 'Scaling Laws for Neural Language Models',
    arxiv: '2001.08361', year: 2020, venue: 'arXiv 2020', org: 'OpenAI',
    authors: 'Jared Kaplan, Sam McCandlish, Tom Henighan, Tom Brown 等',
    score: 9.6, tags: ['scaling', 'llm'], likes: 64000,
    evidence: '模型越大越强，而且强多少可以提前算出来。',
    motivation: '训练一次大模型要好几周，谁也说不准堆下去值不值。',
    method: '训了一百多个大小不一的模型，发现损失和参数、数据、算力是平滑的幂律关系。',
    result: '小模型的曲线，能提前算出大模型会强到什么程度。',
    conclusion: '规模定律成了后来「大力出奇迹」的行动指南。',
    teaser: { label: '下一集', title: '怎么让 AI 听懂人话', album: 'llm' },
    scenes: [
      S('hook', 'OpenAI 为什么敢押注「模型越大越强」？答案藏在这篇论文里：规模定律，Scaling Laws。', {
        kicker: '__album__', lines: ['越大', '**越强**？'], sub: '2020 · OpenAI', badges: ['参数', '数据', '算力'],
      }),
      S('bars', '他们训练了一大批大小不一的模型，改变参数量、数据量和算力，就为了看一件事：损失到底怎么变。', {
        title: '改变三个变量，观察损失', bars: [
          { label: '参数量', value: 92, note: '↑ 损失 ↓' },
          { label: '数据量', value: 84, note: '↑ 损失 ↓' },
          { label: '训练算力', value: 96, note: '↑ 损失 ↓' },
        ],
      }),
      S('curve', '结果出奇地干净：只要规模往上加，损失就沿着一条平滑的曲线往下滑，像滑滑梯一样。', {
        label: '幂律 Power Law', xLabel: '规模 →', yLabel: '损失', dots: 7,
      }),
      S('bullets', '更神奇的是：模型长什么样，层数、宽度、注意力头数，影响都不大。真正管用的就三样：参数、数据、算力。', {
        items: [
          { icon: '📐', title: '参数量', desc: '模型有多大' },
          { icon: '📚', title: '数据量', desc: '见过多少字' },
          { icon: '⚡', title: '训练算力', desc: '花了多少计算' },
        ], note: '模型形状（层数 / 宽度 / 头数）影响很弱',
      }),
      S('takeaway', '而且这种关系能用一个简单的公式写出来。这意味着：花大钱训练之前，先用小模型就能预测大模型会有多强。', {
        label: '这意味着', text: '大模型的表现\n可以**提前算出来**', sub: '小模型实验 → 外推大模型',
      }),
      S('counter', 'OpenAI 顺着这条路继续拉大，一年后交出了 GPT-3：1750 亿参数。整个行业从此进入军备竞赛。', {
        value: 1750, unit: ' 亿参数', label: 'GPT-3 · 2020', sub: '从此进入「军备竞赛」',
      }),
      S('compare', '不过两年后，DeepMind 的 Chinchilla 打了个补丁：同样的算力，别光把模型喂胖，参数和数据要一起长。', {
        left: { label: 'Gopher', items: ['2800 亿参数', '数据相对偏少'] },
        right: { label: 'Chinchilla', items: ['700 亿参数', '1.4 万亿 token', '同算力，效果更好'] },
      }),
      S('outro', '一句话记住它：大模型的性能，是可以被提前算出来的。下一篇：模型变大了，可它还只会接龙，怎么让它听懂人话？', { teaser: 'instructgpt' }),
    ],
    lyrics: {
      title: '越大越强', style: 'Synthwave · 100 BPM', bpm: 100, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['OpenAI 押了一注，模型越大就越强', '一批大小不一的模型，在训练场排成行'],
        ['参数、数据和算力，一样一样往上加', '损失顺着幂律，像滑滑梯一样往下滑'],
        ['层数、宽度、头数，长得怎么样不重要', '真正管用的三样，才写进一条公式'],
        ['先用小模型，算出大模型有多强', '一年后的 GPT-3，一千七百五十亿参数登场'],
        ['Chinchilla 补一句，别光把它喂胖', '参数和数据一起长，同样的算力更漂亮'],
      ],
    },
  },

  {
    id: 'instructgpt', album: 'llm', ep: 3, source: 'handwritten',
    title_zh: '13 亿参数，赢过 1750 亿', title_en: 'Training language models to follow instructions with human feedback',
    arxiv: '2203.02155', year: 2022, venue: 'arXiv 2022', org: 'OpenAI',
    authors: 'Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida 等',
    score: 9.4, tags: ['rlhf', 'alignment'], likes: 52100,
    evidence: '让模型听话，不靠更大的模型，靠人给回答打分。',
    motivation: '模型只会接着往下写，不懂得按人的要求回答。',
    method: '先请人写示范答案，再让人给回答排好坏，用打分训练一个「评委」模型。',
    result: '13 亿参数的 InstructGPT，在人打分时赢过 1750 亿的 GPT-3。',
    conclusion: '对齐靠的是人的反馈，不是参数量。',
    teaser: { label: '下一集', title: '一句咒语让模型会思考', album: 'llm' },
    scenes: [
      S('hook', '一个 13 亿参数的小模型，在人类评测里赢了大它 100 倍的 GPT-3。它靠的不是更博学，而是更听话。', {
        kicker: '__album__', lines: ['小 100 倍', '却**更讨人喜欢**'], sub: '2022 · OpenAI · InstructGPT', badges: ['1.3B vs 175B', 'RLHF'],
      }),
      S('compare', 'GPT-3 很博学，可你让它写封邮件，它可能接着编起故事来。因为它本质上只会一件事：把文字往下续。', {
        left: { label: 'GPT-3', icon: '📖', items: ['只会「续写」', '答非所问', '有时还胡说'] },
        right: { label: 'InstructGPT', icon: '✅', items: ['听懂指令再回答', '更真实', '更无害'] },
      }),
      S('loop', '解法分三步：先请人写示范答案，让模型照着学；再让人给回答排个好坏，练出一个「评委」；最后评委打分，模型用强化学习往高分学。', {
        nodes: ['① 示范学习 SFT', '② 训练评委 RM', '③ 强化学习 PPO'], note: '人类反馈强化学习',
      }),
      S('counter', '结果：1.3B 的 InstructGPT，在人类评测里显著胜过 175B 的 GPT-3。参数小了 100 倍，却更受欢迎。', {
        value: 100, unit: '× 更小', label: '1.3B 胜过 175B', sub: '人类评测中更受欢迎',
      }),
      S('takeaway', '这篇论文定下了后来所有对话 AI 的套路：预训练练内功，对齐练情商。你今天感觉 AI 懂礼貌、会拒绝，都是这一步的功劳。', {
        label: '从此的套路', text: '预训练练「内功」\n对齐练「**情商**」', sub: 'RLHF 成了所有对话 AI 的标配',
      }),
      S('outro', '会听话了，那会不会思考？下一篇：一句咒语，让模型的数学正确率提高三倍。', { teaser: 'cot' }),
    ],
    lyrics: {
      title: '更听话', style: 'Future Bass · 96 BPM', bpm: 96, beat: 'rap', lineSecs: 3.3,
      lines: [
        ['十三亿的小模型，赢了 GPT-3', '不是它更博学，而是它更懂你的心意'],
        ['你让它写邮件，它却接着编故事', '只会把文字往下续，答非所问还胡说'],
        ['先请人写示范，教它照着学一遍', '再让人给答案排序，练出一位评委'],
        ['最后强化学习，只朝高分往前飞', '参数小一百倍，评测里却把前辈击败'],
        ['预训练练内功，对齐练的是情商', 'AI 懂礼貌会拒绝，都从这一步生长'],
      ],
    },
  },

  {
    id: 'cot', album: 'llm', ep: 4, source: 'handwritten',
    title_zh: '让我们一步一步思考', title_en: 'Chain-of-Thought Prompting Elicits Reasoning in Large Language Models',
    arxiv: '2201.11903', year: 2022, venue: 'NeurIPS 2022', org: 'Google',
    authors: 'Jason Wei, Xuezhi Wang, Dale Schuurmans, Quoc Le 等',
    score: 9.5, tags: ['reasoning', 'prompting'], likes: 47000,
    evidence: '提示里加一句「让我们一步一步思考」，数学正确率提高三倍多。',
    motivation: '让模型读完题直接写答案，数学题老是算错。',
    method: '在几个示例里写出中间的推理步骤，模型就照着先推理再回答。',
    result: 'GSM8K 数学题上，正确率从 17.9% 提到 56.9%。',
    conclusion: '不用重新训练，一句话就能唤出大模型的推理能力。',
    teaser: { label: '下一集', title: '让 AI 做完形填空', album: 'llm' },
    scenes: [
      S('hook', '让大模型做数学题老出错？Google 发现，只要在提示词里加一句「让我们一步一步思考」，正确率就提高了三倍多。', {
        kicker: '__album__', lines: ['让我们', '**一步一步**', '思考'], sub: '2022 · Google · Chain-of-Thought', badges: ['GSM8K', '17.9% → 56.9%'],
      }),
      S('compare', '以前我们让模型读完题直接报答案。可数学题得打草稿，不列式子直接写结果，当然容易错。', {
        left: { label: '直接作答', icon: '🎲', items: ['题目 → 答案', '跳过推理', '全凭直觉'] },
        right: { label: '思维链', icon: '🪜', items: ['题目 → 步骤 → 答案', '先推理再回答', '一步步写出来'] },
      }),
      S('flow', '做法简单到离谱：在示例里把解题的中间步骤写出来。模型照猫画虎，就学会了先推理、再回答。', {
        nodes: ['📐 题目', '📝 写出中间步骤', '✅ 答案'], note: '只需改几个示例，不用重新训练',
      }),
      S('counter', '在小学数学题集 GSM8K 上，PaLM 540B 直接作答的正确率是 17.9%，加上思维链之后冲到 56.9%，超过当时专门微调的模型。', {
        value: 56.9, decimals: 1, unit: '%', label: 'GSM8K · PaLM 540B', sub: '直接作答 17.9% → 思维链 56.9%',
      }),
      S('bullets', '更妙的是，模型越大越受益：小模型的推理步骤常常不合逻辑，大模型才真正借着草稿把正确率带上去。', {
        items: [
          { icon: '🐜', title: '小模型', desc: '步骤像模像样，结果还是错' },
          { icon: '🐘', title: '大模型', desc: '步骤真正带动正确率' },
        ], note: '涌现能力：规模到一定程度才出现',
      }),
      S('takeaway', '从这篇开始，「让 AI 先想再答」成了标配。今天的推理模型，把这个「想」的过程训练进了模型里，源头就在这里。', {
        label: '先想，再答', text: '让模型把**思考过程**写出来', sub: '思维链 → 推理模型',
      }),
      S('outro', '会听话、会思考，靠的都是先读懂题目。可模型到底是怎么读懂一句话的？故事得倒回 Transformer 刚问世那会儿。下一篇：BERT。', { teaser: 'bert' }),
    ],
    lyrics: {
      title: '一步一步想', style: 'Lo-fi 说唱 · 84 BPM', bpm: 84, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['让大模型做数学，它总是出错', '不列式子直接写答案，全凭直觉赌一赌'],
        ['让我们一步一步，慢慢地思考', '把中间的每一步，都先写在草稿'],
        ['不用重新训练，只改几个示例', '照猫画虎，学会先推理再给出答案'],
        ['小学数学题集，十七点九到五十六点九', '正确率翻了三倍多，专门微调也被超过'],
        ['小模型瞎编推理，大模型是真的会', '今天的推理模型，源头就在这一句'],
      ],
    },
  },
,
  {
    id: 'bert', album: 'llm', ep: 5, source: 'handwritten',
    title_zh: '让 AI 做完形填空', title_en: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    arxiv: '1810.04805', year: 2018, venue: 'NAACL 2019', org: 'Google',
    authors: 'Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova',
    score: 9.9, tags: ['bert', '预训练'], likes: 98000,
    evidence: '挖空猜词、两边一起看，刷新 11 项 NLP 纪录。',
    motivation: '当时的语言模型只能单向阅读（从左到右或从右到左），读懂整句话、回答问题这类任务吃了亏。',
    method: '随机遮住 15% 的词元让模型猜回原词，再加一个「下一句预测」任务，预训练出深度双向的编码器。',
    result: '在 11 项 NLP 任务上刷新纪录：GLUE 得分从 GPT 的 72.8 升到 80.5，SQuAD v1.1 问答 F1 达到 93.2。',
    conclusion: '「预训练 + 微调」从此成了 NLP 的标准流程，BERT 成了后来大模型读懂语言的底子。',
    teaser: { label: '下一集', title: '看几个例子就上手', album: 'llm' },
    scenes: [
      S('hook', 'Transformer 问世一年多，江湖就分成了两派：一派接着往下写，另一派今天登场。它把句子挖几个空让模型猜，一口气刷爆 11 项纪录。', {
        kicker: '__album__', lines: ['蒙住几个词', '让模型**猜回来**'], sub: '2018 · Google · BERT', badges: ['11 项任务新纪录', 'NAACL 2019', '完形填空'],
      }),
      S('compare', 'GPT 那一派读句子，只能从左往右看，一边读一边猜下一个词。可要真正读懂一句话，光看前面不够，还得能往后看。', {
        left: { label: 'GPT · 只看左边', icon: '➡️', items: ['从左往右读', '只猜下一个词', '擅长接着写'] },
        right: { label: 'BERT · 两边都看', icon: '👀', items: ['左边右边一起看', '挖空了也能猜', '擅长读懂'] },
      }),
      S('flow', 'BERT 的做法特别像完形填空：随机把句子里 15% 的词盖住，让它根据前后文把原词猜回来。想猜对，左右两边都必须看懂。', {
        nodes: ['📜 一句完整的话', '🙈 盖住 15% 的词元', '🔍 结合前后文', '✅ 猜回原来的词'], note: '掩码语言模型 · 灵感来自完形填空',
      }),
      S('bullets', '还有个小心机：被选中的词，八成换成遮罩，一成换成随机词，一成原样保留。再加一道题：给两句话，判断它们在原文里是不是上下句。', {
        items: [
          { icon: '🎲', title: '八成遮住，各留一成', desc: '一成换成随机词，一成原样不动' },
          { icon: '🔗', title: '下一句预测', desc: '这两句话在原文里挨着吗？' },
        ], note: '两个任务一起预训练 · 约 33 亿词的语料',
      }),
      S('counter', '结果一出手就横扫：11 项 NLP 任务全部刷新纪录。语言理解综合榜 GLUE，从 GPT 的 72.8 冲到 80.5；阅读理解问答 SQuAD，F1 做到 93.2。', {
        value: 80.5, decimals: 1, unit: '%', label: 'GLUE 得分 · BERT-LARGE', sub: 'OpenAI GPT 是 72.8% · 一共 11 项任务刷新纪录',
      }),
      S('takeaway', '更省事的是：预训练做完，换个任务只要在上面加一层、微调一下。论文里的结果，一块 TPU 至多一小时就能复现。', {
        label: '从此的套路', text: '先**预训练**打地基\n再**微调**上岗', sub: '只需加一个输出层 · 所有任务共用一套参数',
      }),
      S('outro', '不过 BERT 擅长读懂，不擅长自己写。另一派一直死磕「往下写」，写出了新花样：不用再训练，看几个例子就能上手。下一篇：GPT-3。', { teaser: 'gpt-3' }),
    ],
    lyrics: {
      title: '完形填空', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['Transformer 出道，分成两个门派', '一个接着写，一个读明白'],
        ['挖空百分之十五，让它猜回原词', '左边右边一起看，读懂才算本事'],
        ['八成换遮罩，一成随机一成不变', '再猜下一句，是不是原文里面'],
        ['十一项任务，纪录一夜刷新', 'GLUE 冲到八十点五，问答封神'],
        ['先预训练打地基，再微调去上岗', '加一层，一块 TPU 一小时收场'],
        ['预训练加微调，全行业跟着做', '读懂了再答题，BERT 坐上王座'],
      ],
    },
  },

  {
    id: 'gpt-3', album: 'llm', ep: 6, source: 'handwritten',
    title_zh: '看几个例子就上手', title_en: 'Language Models are Few-Shot Learners',
    arxiv: '2005.14165', year: 2020, venue: 'NeurIPS 2020', org: 'OpenAI',
    authors: 'Tom B. Brown, Benjamin Mann, Nick Ryder 等',
    score: 9.8, tags: ['gpt', 'few-shot'], likes: 76000,
    evidence: '1750 亿参数，不做微调，看几个例子就能上手新任务。',
    motivation: '当时的做法要先预训练，再为每个任务收集几千到几十万条标注数据做微调；人却只需看几个例子或一句指令。',
    method: '训练 1750 亿参数的自回归语言模型，把任务说明和示例直接写进提示，分零样本、单样本、少样本三档评测，全程不更新参数。',
    result: '少样本设置下 TriviaQA 准确率 71.2%，超过同样闭卷作答的最佳微调模型；它写的新闻稿，人类只有约 52% 能认出是机器写的。',
    conclusion: '规模放大带来了「上下文学习」：不更新参数也能在提示里学新任务；但它在句子推断等任务上仍然吃力。',
    teaser: { label: '下一集', title: 'GPT-3 其实没喂饱', album: 'llm' },
    scenes: [
      S('hook', 'GPT-3 训练完，一个参数都没再动过，却会翻译、会答题、还会做算术。它学新任务的办法，跟你临场看说明书一模一样。', {
        kicker: '__album__', lines: ['不用训练', '看**几个例子**就上手'], sub: '2020 · OpenAI · GPT-3', badges: ['1750 亿参数', 'NeurIPS 2020', '不做微调'],
      }),
      S('compare', '在这之前，模型要学会一个新任务，得收集成千上万条标注数据，专门再训一遍。GPT-3 不这么干：把要干啥写给它，再举几个例子，它直接开答。', {
        left: { label: '以前 · 微调', icon: '🔧', items: ['每个任务一套标注数据', '成千上万条', '训完才能用'] },
        right: { label: 'GPT-3 · 提示', icon: '💬', items: ['任务写进提示词', '再举几个例子', '当场开答，不用训'] },
      }),
      S('flow', '他们试了三档：零样本，只给一句指令；单样本，给一个例子；少样本，给十个到一百个例子。结果每一档都灵，例子越多答得越好。', {
        nodes: ['0️⃣ 零样本', '1️⃣ 单样本', '📚 少样本'], note: '0 个 → 1 个 → 10~100 个例子 · 不更新参数',
      }),
      S('counter', '最亮眼的是知识问答：不给例子，它答对 64.3%；给几个例子，冲到 71.2%，超过了同样闭卷作答的最佳微调模型。', {
        value: 71.2, decimals: 1, unit: '%', label: 'TriviaQA · 少样本', sub: '零样本 64.3% → 单样本 68.0% → 少样本 71.2%',
      }),
      S('bars', '它还会举一反三：两位数加法能做全对，三位数也对八成，可位数一多就露馅。', {
        title: 'GPT-3 · 少样本算术正确率', bars: [
          { label: '两位数加法', note: '100%', value: 100 },
          { label: '三位数加法', note: '80.2%', value: 80.2 },
          { label: '五位数运算', note: '只有 9%~10%', value: 10 },
        ],
      }),
      S('takeaway', '它写的新闻短稿更吓人：找真人来判断是人写的还是机器写的，正确率只有 52%，跟抛硬币差不多。', {
        label: '机器写的新闻稿', text: '几乎\n**以假乱真**', sub: '人类只有 52% 认得出是机器写的',
      }),
      S('bullets', '它也有露馅的时候：让它判断一句话能不能推出另一句，基本靠瞎蒙；问它奶酪放进冰箱会不会化，这种生活常识也答不利索。', {
        items: [
          { icon: '⚖️', title: '弱项一 · 句子推断', desc: '一句话能不能推出另一句，换几种问法都不行' },
          { icon: '🧀', title: '弱项二 · 生活常识', desc: '物理世界里的事，它没什么概念' },
        ],
      }),
      S('outro', 'GPT-3 是够大。可 DeepMind 后来算了一笔账：这么大的模型，其实一直没喂饱。下一篇：Chinchilla。', { teaser: 'chinchilla' }),
    ],
    lyrics: {
      title: '看几个例子就上手', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['一千七百五十亿，参数堆到顶', '不训练不微调，当场就听懂指令'],
        ['零样本给指令，单样本给一道', '少样本十到百个，越多答得越好'],
        ['问答七十一点二，赢过微调老将', '写出一篇新闻稿，让人认不出模样'],
        ['加法两位全对，五位只剩一成', '推断句子靠瞎蒙，聪明还得慢慢长成'],
        ['GPT 不用教，例子摆在前头', '上下文里学一手，新任务也能上手'],
      ],
    },
  },

  {
    id: 'chinchilla', album: 'llm', ep: 7, source: 'handwritten',
    title_zh: 'GPT-3 其实没喂饱', title_en: 'Training Compute-Optimal Large Language Models',
    arxiv: '2203.15556', year: 2022, venue: 'NeurIPS 2022', org: 'DeepMind',
    authors: 'Jordan Hoffmann, Sebastian Borgeaud, Arthur Mensch 等',
    score: 9.3, tags: ['scaling', 'chinchilla'], likes: 38000,
    evidence: '700 亿参数配 4 倍数据，同算力反超 Gopher。',
    motivation: '此前大家一心把模型做大，多数模型的训练数据却停在约 3000 亿 token，算力很可能花错了地方。',
    method: '训练 400 多个 7000 万到 160 多亿参数的模型，用三种方法估计给定算力下参数量和数据量的最优配比。',
    result: '最优做法是参数和数据等比例增长。照此训练的 Chinchilla（700 亿参数、1.4 万亿 token）在 MMLU 上取得 67.5%，超过 Gopher。',
    conclusion: '「更大」不等于「更划算」，参数和数据要一起长；按新配方，1750 亿参数的模型该喂超过 4.2 万亿 token。',
    teaser: { label: '下一集', title: '大到一定程度，突然开窍', album: 'llm' },
    scenes: [
      S('hook', '一个 700 亿参数的模型，全面赢过了 2800 亿的对手。它靠的不是更大，而是被多喂了四倍的数据。它叫 Chinchilla，出自 DeepMind。', {
        kicker: '__album__', lines: ['更小', '却**更强**'], sub: '2022 · DeepMind · Chinchilla', badges: ['700 亿参数', '1.4 万亿 token', 'NeurIPS 2022'],
      }),
      S('bars', '算力涨十倍，老配方说模型放大 5.5 倍、数据只多给 1.8 倍。DeepMind 训了 400 多个模型，三种方法给出同一个答案：两个得一样涨。', {
        title: '算力每涨 10 倍，怎么分？', bars: [
          { label: '老配方 · 模型', note: '放大 5.5 倍', value: 55 },
          { label: '老配方 · 数据', note: '只多 1.8 倍', value: 18 },
          { label: '新配方 · 模型', note: '等比例增长', value: 50 },
          { label: '新配方 · 数据', note: '等比例增长', value: 50 },
        ],
      }),
      S('compare', '照这个配方，他们训了 Chinchilla：和 Gopher 花一样的算力，参数砍到四分之一，省下的全用来喂数据，一共喂了 1.4 万亿 token。', {
        left: { label: 'Gopher · 2800 亿参数', icon: '🐘', items: ['约 3000 亿 token', '模型大，数据少'] },
        right: { label: 'Chinchilla · 700 亿参数', icon: '🐭', items: ['1.4 万亿 token', '同算力，效果更好'] },
      }),
      S('counter', '按新配方一算，GPT-3 是真没喂饱：1750 亿参数的模型，本该喂超过 4.2 万亿 token，它只喂了 3000 亿。', {
        value: 4.2, decimals: 1, unit: ' 万亿 token', label: '1750 亿参数该喂多少', sub: 'GPT-3 实际只喂了 3000 亿 token',
      }),
      S('takeaway', 'Chinchilla 一出手，MMLU 做到 67.5%，比 Gopher 高出 7% 以上，模型还小了四倍，推理更便宜。一句话：参数和数据，得一起长。', {
        label: 'Chinchilla 的账', text: '别光把模型喂胖\n参数和数据**一起**长', sub: 'MMLU 上比 Gopher 高 7% 以上，推理还更便宜',
      }),
      S('outro', '配方找对了，接下来就是照着往上堆。可堆着堆着，Google 发现一件怪事：有些能力小模型一点不会，大到一定规模突然开窍。下一篇：涌现能力。', { teaser: 'emergent-abilities' }),
    ],
    lyrics: {
      title: '没喂饱', style: 'Chill Pop · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['别光把模型喂胖，先算一算账', '同样的算力，数据也要跟上'],
        ['四百个模型排队，把规律找', '参数翻一倍，数据也得跟着翻才好'],
        ['GPT-3 个头大，其实一直没吃饱', '该喂四点二万亿，只喂了三千亿，太少'],
        ['Chinchilla 七百亿，对手是它四倍', '一点四万亿喂下去，反而把对手击退'],
        ['MMLU 六十七点五，成绩刷新纪录', '配方写清楚，后来者都走这条路'],
      ],
    },
  },

  {
    id: 'emergent-abilities', album: 'llm', ep: 8, source: 'handwritten',
    title_zh: '大到一定程度，突然开窍', title_en: 'Emergent Abilities of Large Language Models',
    arxiv: '2206.07682', year: 2022, venue: 'TMLR 2022', org: 'Google',
    authors: 'Jason Wei, Yi Tay, Rishi Bommasani 等',
    score: 9.2, tags: ['emergence', 'scaling'], likes: 41000,
    evidence: '小模型不会、大模型突然会的能力，还预测不了。',
    motivation: '规模定律说损失随规模平滑下降，但有些任务的成绩并不平滑：长时间贴着随机水平，过了某个规模突然起飞。',
    method: '汇总多个模型家族的缩放曲线：横轴是训练算力，纵轴是任务成绩，找出「小模型接近随机、大模型远超随机」的任务。',
    result: 'MMLU 上，约 100 亿参数及以下的模型不比瞎猜好，放大到 700 亿到 2800 亿参数才明显超过随机；思维链提示也要约千亿参数才见效。',
    conclusion: '作者认为涌现意味着继续扩大规模可能带来更多能力，但为什么会涌现、下一项能力何时出现，目前还没有答案。',
    teaser: { label: '下一集', title: '涌现只是海市蜃楼？', album: 'llm' },
    scenes: [
      S('hook', '小模型去考 57 门学科的选择题，平均分跟瞎猜差不多。参数翻了好几倍，还是差不多。可再往上堆，分数突然蹿了起来。Google 把这叫作：涌现。', {
        kicker: '__album__', lines: ['一直**瞎猜**', '突然就会了'], sub: '2022 · Google · Emergent Abilities', badges: ['TMLR 2022', '像相变', '没法预测'],
      }),
      S('curve', '按规模定律，模型越大，损失就沿着一条平滑的曲线往下滑，很好预测。按理说，各项能力也该这样一点点长出来。', {
        label: '损失 · 平滑下降', xLabel: '模型规模 →', yLabel: '损失', dots: 7,
      }),
      S('bars', '可有些任务不按规矩来。MMLU 这张卷子，百亿参数以下的模型平均分不比瞎猜好；放大到几百亿、上千亿参数，才明显超过随机。', {
        title: 'MMLU · 57 门学科的平均成绩', bars: [
          { label: '≤ 100 亿参数', note: '不比瞎猜好', value: 10 },
          { label: '700~2800 亿参数', note: '明显超过随机', value: 72 },
        ],
      }),
      S('compare', '这样的例子他们找了一堆。思维链提示，小模型用了没什么用，到千亿参数左右才见效；听指令的微调也是，80 亿以下的模型反而越训越差。', {
        left: { label: '小模型', icon: '🐟', items: ['思维链：没啥用', '听指令微调：反而变差'] },
        right: { label: '大模型', icon: '🐋', items: ['思维链：约千亿参数才见效', '听指令微调：放大才管用'] },
      }),
      S('takeaway', '论文给了个定义：小模型身上看不到、大模型身上才出现的能力，就叫涌现能力。麻烦在于它没法外推，下一个版本会冒出什么，没人知道。', {
        label: '什么叫涌现', text: '小模型**不会**\n大模型**突然会了**', sub: '量变引起质变 · 没法靠小模型外推',
      }),
      S('bullets', '为什么会这样？作者承认，目前还没有让人信服的解释。他们只提了一种可能：有的题必须整串全对才给分，小模型那点进步，就被评分规则盖住了。', {
        items: [
          { icon: '❓', title: '原因还没搞清', desc: '缺少有说服力的解释' },
          { icon: '✂️', title: '一种可能', desc: '「完全匹配」的指标盖住了渐进的进步' },
        ], note: '换成交叉熵损失来看，小模型其实也在进步',
      }),
      S('outro', '话音刚落就有人不服。不到一年，斯坦福团队站出来问：你们看到的涌现，会不会只是海市蜃楼？下一篇：涌现是错觉吗？', { teaser: 'emergence-mirage' }),
    ],
    lyrics: {
      title: '突然开窍', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['参数翻了几十倍，成绩还是不意外', '一直贴着瞎猜线，像睡着没醒来'],
        ['可再往上加一截，突然蹿上了天', 'Google 给它起名，涌现就在一瞬间'],
        ['小模型完全不会，大模型突然会', '这样的能力，没法靠小模型外推'],
        ['思维链要够大，才比直接作答好', '听指令微调，八十亿以下反而更糟'],
        ['下一项能力，什么时候冒出来', '没人说得准，这才是最有趣的地带'],
      ],
    },
  },

  {
    id: 'emergence-mirage', album: 'llm', ep: 9, source: 'handwritten',
    title_zh: '涌现只是海市蜃楼？', title_en: 'Are Emergent Abilities of Large Language Models a Mirage?',
    arxiv: '2304.15004', year: 2023, venue: 'NeurIPS 2023', org: 'Stanford',
    authors: 'Rylan Schaeffer, Brando Miranda, Sanmi Koyejo',
    score: 9.0, tags: ['emergence', 'evaluation'], likes: 26000,
    evidence: '斯坦福团队：所谓涌现，多半是打分方式造出来的错觉。',
    motivation: '涌现的两个特征是「突然」和「不可预测」，但这两点只出现在特定的打分方式下，值得追问是不是量尺的问题。',
    method: '固定模型输出不变，只换打分方式：把「全对才算对」换成编辑距离、把「选中正确选项才算对」换成 Brier 分数，再看曲线是否平滑。',
    result: '换成分数连续的指标后，GPT-3 家族在两位数乘法和四位数加法上的成绩随规模平滑提升；BIG-Bench 上九成以上的涌现出现在两种打分方式下。',
    conclusion: '作者强调这并不证明模型不可能涌现，而是说此前宣称的涌现很可能是度量方式造成的；选指标和做统计同样重要。',
    teaser: { label: '下一集', title: '一张显卡，跑赢 GPT-3', album: 'llm' },
    scenes: [
      S('hook', '「涌现」火了还不到一年，斯坦福一个三人团队发了一篇论文，标题直接发问：大模型的涌现能力，是不是海市蜃楼？', {
        kicker: '__album__', lines: ['涌现', '是**海市蜃楼**吗？'], sub: '2023 · Stanford · NeurIPS 2023', badges: ['换一把尺子', '>92%', '曲线变平滑'],
      }),
      S('flow', '他们的想法很朴素：模型每个词猜对的概率，其实随规模平稳上涨。可打分规则要是「一整串全对才给分」，只要有一个词没学会，总分就是零。', {
        nodes: ['📈 猜对概率平稳上涨', '📏 整串全对才给分', '❌ 错一个词，整题零分', '🪤 看起来像突然开窍'], note: '不是模型突变，可能是打分太「一刀切」',
      }),
      S('compare', '那就换个尺子。别管全不全对，数一数错了几个词；别管选没选中，看看它给正确选项打了多少分。', {
        left: { label: '造出涌现的尺子', icon: '🪓', items: ['整串完全匹配才算对', '选中得分最高的选项才算对', '要么 0 要么 1'] },
        right: { label: '换一把尺子', icon: '📏', items: ['数一数错了几处', '看正确选项得了多少分', '分数连续变化'] },
      }),
      S('curve', '拿 GPT-3 家族实测两位数乘法、四位数加法：模型一个字没改，只换打分方式，那条「突然起飞」的曲线，立马变成一条平滑下滑的线。', {
        label: '换成编辑距离之后 · 越低越好', xLabel: '模型规模 →', yLabel: '编辑距离', dots: 7,
      }),
      S('counter', '他们又把 BIG-Bench 上宣称的涌现翻了个遍：九成以上的涌现，都出现在那两种一刀切的打分方式下。', {
        value: 92, decimals: 0, unit: '% 以上', label: 'BIG-Bench 上宣称的涌现', pre: '出现在两种「一刀切」的指标下', sub: 'Exact String Match · Multiple Choice Grade',
      }),
      S('takeaway', '听着像在拆台，但作者说得很克制：这不代表模型永远不会有涌现，只是以前那些证据，很可能是尺子造出来的。', {
        label: '一句话记住', text: '不是模型突然开窍\n可能是**尺子**太一刀切', sub: '作者的提醒：不是说不会涌现，是说证据不扎实',
      }),
      S('outro', '涌现是真是假，两边各说各理。对普通人来说还有个更实际的问题：这些模型，我什么时候能自己跑一个？下一篇：LLaMA。', { teaser: 'llama' }),
    ],
    lyrics: {
      title: '海市蜃楼', style: 'Trap · 92 BPM', bpm: 92, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['涌现刚一出名，斯坦福就来拆招', '不改一个字，只把打分的尺子换掉'],
        ['整串全对才算对，一个错就归零', '小模型的点滴进步，全被这一刀切平'],
        ['换一把连续的尺子，突变消失无踪', '不是模型开了窍，是尺子太严不通融'],
        ['九成以上的涌现，出自同一类量法', '全对才给一分，错了就归零的关卡'],
        ['作者没把话说死，不是说它不会涌现', '只是说以前的证据，量得还不够周全'],
      ],
    },
  },

  {
    id: 'llama', album: 'llm', ep: 10, source: 'handwritten',
    title_zh: '一张显卡，跑赢 GPT-3', title_en: 'LLaMA: Open and Efficient Foundation Language Models',
    arxiv: '2302.13971', year: 2023, venue: 'arXiv 2023', org: 'Meta',
    authors: 'Hugo Touvron, Thibaut Lavril, Gautier Izacard 等',
    score: 9.6, tags: ['llama', 'open-source'], likes: 62000,
    evidence: '只用公开数据，130 亿参数就在多数基准上超过 GPT-3。',
    motivation: '按 Chinchilla 的发现，模型不必那么大；对推理而言，更小但训练更久的模型更便宜。同时此前多数顶尖模型依赖不公开或未说明的数据。',
    method: '只用公开数据训练 7B 到 65B 四个模型，小模型喂 1 万亿 token，大模型喂 1.4 万亿 token，不掺任何私有数据。',
    result: 'LLaMA-13B 比 GPT-3 小十倍以上，却在多数基准上胜出，可在单张 V100 上推理；65B 在常识推理上除一个任务外全部超过 Chinchilla-70B。',
    conclusion: '不用私有数据也能练出顶尖模型；开放权重让更多人在自己的机器上研究和微调大模型。',
    teaser: { label: '下一集', title: '70 亿参数，以小博大', album: 'llm' },
    scenes: [
      S('hook', 'Meta 做了个 130 亿参数的模型，个头只有 GPT-3 的十分之一，成绩却在多数基准上反超，推理只靠一张显卡。而且，它开放了。', {
        kicker: '__album__', lines: ['小 **10 倍**', '反超 **GPT-3**'], sub: '2023 · Meta · LLaMA', badges: ['只用公开数据', '单张显卡能跑', '7B ~ 65B'],
      }),
      S('compare', 'Chinchilla 建议，100 亿参数的模型喂 2000 亿 token 就够。LLaMA 喂得更狠：70 亿的模型喂了 1 万亿 token，成绩还在涨，推理还更便宜。', {
        left: { label: 'Chinchilla 的建议', icon: '💊', items: ['100 亿参数 · 2000 亿 token', '追求训练最划算'] },
        right: { label: 'LLaMA 的选择', icon: '🏃', items: ['70 亿参数 · 1 万亿 token', '成绩还在涨，推理更便宜'] },
      }),
      S('quad', '数据全是公开的：网页、代码、维基、书籍、论文，一共约 1.4 万亿 token。之前的顶尖模型，多少都掺了不公开的私货。', {
        label: '预训练数据配比 · 约 1.4 万亿 token', cards: [
          { k: '67%', t: 'Common Crawl 网页' }, { k: '15%', t: 'C4 网页' }, { k: '4.5%', t: 'GitHub 代码' }, { k: '13.5%', t: '维基、书籍、arXiv、StackExchange' },
        ], show: 4,
      }),
      S('counter', '结果惊掉一排下巴：130 亿的 LLaMA，在多数基准上赢了 1750 亿的 GPT-3，个头小了十倍还多，一张 V100 显卡就能跑。', {
        value: 10, decimals: 0, unit: '× 更小', label: 'LLaMA-13B vs GPT-3 175B', sub: '多数基准上反超 · 单张 V100 就能推理',
      }),
      S('bullets', '它也不是样样都赢：MMLU 这一项，LLaMA 比 Chinchilla 低了几个百分点，作者猜是书喂得少。稍微做点指令微调，就提到了 68.9。', {
        items: [
          { icon: '📚', title: '短板 · MMLU', desc: '65B 拿 63.4，Chinchilla 是 67.5' },
          { icon: '🗣️', title: '补一补 · 指令微调', desc: 'MMLU 升到 68.9' },
        ], note: '作者猜：书和论文喂得太少',
      }),
      S('outro', '开放这道口子一开就收不住了。同一年，Mistral AI 又往前迈了一步：只用 70 亿参数，就赢了大它近一倍的模型。下一篇：Mistral 7B。', { teaser: 'mistral-7b' }),
    ],
    lyrics: {
      title: '一张显卡就跑', style: 'Lo-fi 说唱 · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['网页代码和论文，全是公开的料', '一点四万亿 token，私货一点没掺到'],
        ['别看只有一百三十亿，个头小十倍', '多数基准上，它把 GPT-3 击退'],
        ['一张 V100 显卡，就能把它跑起来', '开放给研究社区，人人拆开看明白'],
        ['小的模型多喂饭，成绩还在往上蹿', '推理还更便宜，这笔账很划算'],
        ['MMLU 差了几分，书喂得太少', '指令微调一下，六十八点九，刚刚好'],
      ],
    },
  },

  {
    id: 'mistral-7b', album: 'llm', ep: 11, source: 'handwritten',
    title_zh: '70 亿参数，以小博大', title_en: 'Mistral 7B',
    arxiv: '2310.06825', year: 2023, venue: 'arXiv 2023', org: 'Mistral AI',
    authors: 'Albert Q. Jiang, Alexandre Sablayrolles, Arthur Mensch 等',
    score: 9.1, tags: ['mistral', 'efficiency'], likes: 34000,
    evidence: '70 亿参数，全面超过 Llama 2 13B，还赢了 34B。',
    motivation: '模型越大，推理越贵、越慢；实际部署既要效果好，又要延迟低，需要小而强的模型。',
    method: '70 亿参数；分组查询注意力让解码更快、更省显存，滑动窗口注意力让每个词元只看前 4096 个词元，靠层层叠加看得更远。',
    result: 'MMLU 60.1% 对 Llama 2 13B 的 55.6%，GSM8K 52.2% 对 34.3%；在推理、理解和 STEM 上相当于三倍以上规模的 Llama 2 模型。',
    conclusion: '作者认为语言模型对知识的压缩比此前想的更强，模型能力、训练成本、推理成本是三个维度，小模型还有很大空间。',
    teaser: { label: '下一集', title: '72B 打平 5 倍大的对手', album: 'llm' },
    scenes: [
      S('hook', '一个 70 亿参数的小模型，在所有评测上赢了大它近一倍的 Llama 2 13B。做数学、写代码，连 340 亿的前辈都不是对手。它叫 Mistral 7B。', {
        kicker: '__album__', lines: ['只有 **70 亿**', '却赢了 **13B**'], sub: '2023 · Mistral AI · Mistral 7B', badges: ['Apache 2.0 开放', '滑动窗口注意力', '分组查询注意力'],
      }),
      S('compare', '先看硬成绩：考综合知识 MMLU，Mistral 7B 拿到 60.1%，Llama 2 13B 是 55.6%。小学数学 GSM8K，一个 52.2%，一个 34.3%。', {
        left: { label: 'Llama 2 13B', icon: '🦙', items: ['MMLU 55.6%', 'GSM8K 34.3%', 'HumanEval 18.9%'] },
        right: { label: 'Mistral 7B', icon: '💨', items: ['MMLU 60.1%', 'GSM8K 52.2%', 'HumanEval 30.5%'] },
      }),
      S('attention', '它凭什么？第一招，滑动窗口注意力：每个词不再回看全文，只看前面 4096 个词元，窗口以外的就不管了。', {
        tokens: ['The', 'cat', 'sat', 'on', 'the', 'mat', 'and', 'saw', 'the', 'dog'], from: 9, to: [6, 7, 8], note: '每个词只看前面 W 个词元 · 图里 W=3',
      }),
      S('bullets', '只看这么近，会不会丢了前文？不会。窗口一层层往后传，理论上能看到大约 13 万个词元之前。第二招是分组查询注意力，解码更快、更省显存。', {
        items: [
          { icon: '🪜', title: '窗口叠着窗口', desc: '32 层 × 4096，理论上约 13 万 token' },
          { icon: '🚀', title: '第二招 · GQA', desc: '吞吐更高，适合实时应用' },
        ], note: '窗口固定，缓存就不会越堆越大',
      }),
      S('counter', '作者还算了笔账：论推理、理解和 STEM，Mistral 7B 的成绩，相当于一个比它大三倍以上的 Llama 2。', {
        value: 3, decimals: 0, unit: '× 以上', label: '相当于多大的 Llama 2？', pre: '推理 · 理解 · STEM', sub: '论知识储备只有 1.9 倍 · 参数少，装不下',
      }),
      S('takeaway', '作者在结论里说了句有野心的话：模型能压缩的知识，比我们以为的多得多。别光盯着训练成本，推理成本也得算，这是三个维度的账。', {
        label: '作者的结论', text: '模型能压缩的知识\n比我们以为的**多得多**', sub: '模型能力 × 训练成本 × 推理成本',
      }),
      S('outro', '开源小模型这么能打，阿里巴巴也没闲着。一口气放出 100 多个模型，从 5 亿参数到 720 亿，总有一款适合你。下一篇：Qwen2.5。', { teaser: 'qwen25' }),
    ],
    lyrics: {
      title: '70 亿的逆袭', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['七十亿的小不点，站上擂台', '一百三十亿的 Llama 2，被它掀了下来'],
        ['滑动窗口注意力，只看前面四千', '三十二层叠起来，能望到十三万之前'],
        ['分组查询注意力，推理快人一步', '缓存省下来，批次塞得更多不辛苦'],
        ['三倍大的 Llama 2，才追得上它的推理', '知识只有一点九倍，装不下太多记忆'],
        ['模型能压缩的知识，比想象中更密', '小模型的天地，才刚刚开启'],
      ],
    },
  },

  {
    id: 'qwen25', album: 'llm', ep: 12, source: 'handwritten',
    title_zh: '72B 打平 5 倍大的对手', title_en: 'Qwen2.5 Technical Report',
    arxiv: '2412.15115', year: 2024, venue: 'arXiv 2024', org: '阿里巴巴',
    authors: 'Qwen 团队 · An Yang, Baosong Yang, Beichen Zhang 等',
    score: 9.2, tags: ['qwen', 'open-weight', 'post-training'], likes: 45000,
    evidence: '18 万亿 token 预训练，72B 对标 5 倍大的 Llama 3。',
    motivation: '开源模型要在有限成本下覆盖不同场景，上一代 Qwen2 在长文本生成、结构化数据、指令遵循等方面还有短板。',
    method: '用上一代模型给数据打分过滤，补数学和代码数据，重配领域比例；后训练先做 100 多万样本的监督微调，再做 DPO 和 GRPO 两阶段强化学习。',
    result: '72B-Instruct 的 MATH 83.1%、Arena-Hard 81.2%，都高于 Llama-3.1-405B 的 73.8% 和 69.3%，与约大五倍的 Llama-3-405B 相当。',
    conclusion: '数据规模与配比，加上两阶段强化学习，让更小的开放权重模型追平了数倍大的对手；它还衍生出数学、代码、推理等专用模型。',
    teaser: { label: '下一集', title: '考进前 10% 的 AI', album: 'llm' },
    scenes: [
      S('hook', '阿里巴巴一口气放出了 100 多个模型，从 5 亿参数到 720 亿，全都开放权重。最大的那个，个头只有对手的五分之一，成绩却打了个平手。', {
        kicker: '__album__', lines: ['100 多个模型', '一次**全部放出**'], sub: '2024 · 阿里巴巴 · Qwen2.5', badges: ['0.5B~72B · 七个尺寸', '18 万亿 token', '开放权重'],
      }),
      S('counter', '先拼的是数据。上一代 Qwen2 喂了 7 万亿 token，Qwen2.5 直接干到 18 万亿。而且不是随便堆，是让上一代模型当质检员，好的留下，差的扔掉。', {
        value: 18, decimals: 0, unit: ' 万亿 token', label: 'Qwen2.5 · 预训练数据量', sub: '上一代 Qwen2 是 7 万亿 token',
      }),
      S('bullets', '重点是往数学和代码上使劲，还造了一批合成题。网上电商、娱乐这类模板文太多，科技、学术这类干货太少？那就调比例，干货多喂点。', {
        items: [
          { icon: '🧮', title: '数学 + 代码', desc: '把专用模型的数据并了进来' },
          { icon: '🤖', title: '合成数据', desc: '让大模型出题，再用奖励模型筛' },
          { icon: '⚖️', title: '重调配比', desc: '模板文少喂，科技学术多喂' },
        ],
      }),
      S('flow', '预训练完，还有三道后处理：先拿 100 多万条样本做监督微调，再做离线强化学习，最后上在线强化学习，让模型的回答越来越合人的胃口。', {
        nodes: ['📝 监督微调', '🔌 离线 RL · DPO', '⚡ 在线 RL · GRPO'], note: '监督微调用 100 多万条样本 · 再做两阶段强化学习',
      }),
      S('compare', '效果怎么样？数学基准 MATH，72B 的 Qwen 拿到 83.1%，405B 的 Llama 是 73.8%。考察对话偏好的 Arena-Hard，也是 81.2% 对 69.3%。', {
        left: { label: 'Llama-3.1-405B', icon: '🦙', items: ['MATH 73.8', 'Arena-Hard 69.3'] },
        right: { label: 'Qwen2.5-72B', icon: '🐯', items: ['MATH 83.1', 'Arena-Hard 81.2'] },
      }),
      S('chain', '这一家子还特别能生：数学专用、代码专用、主打反思的 QwQ，都是从它身上长出来的。', {
        nodes: ['Qwen2.5', 'Qwen2.5-Math', 'Qwen2.5-Coder', 'QwQ', '多模态模型'], label: '一个底座 · 长出一大家子',
      }),
      S('outro', '开源阵营追得这么凶，前面那个标杆到底有多强？它就是 GPT-4：会看图、会考试，可怎么练出来的，一个字都不说。', { teaser: 'gpt-4' }),
    ],
    lyrics: {
      title: '十八万亿', style: 'Future Bass · 104 BPM', bpm: 104, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['一百多个模型，从五亿到七百二十亿', '通通开放权重，总有一个适合你'],
        ['数据从七万亿，加到十八万亿', '让上一代当质检，差的统统不理'],
        ['数学代码使劲加，合成题自己编', '模板文少喂点，科技学术排前面'],
        ['一百万条微调，DPO 再 GRPO', '七百二十亿的旗舰，对标五倍大的对手'],
        ['数学八十三点一，对手七十三点八', 'Arena-Hard 八十一，回答更招人夸'],
        ['Math、Coder、QwQ，同出一个底座长', '开源这一仗，Qwen 打得漂亮'],
      ],
    },
  },

  {
    id: 'gpt-4', album: 'llm', ep: 13, source: 'handwritten',
    title_zh: '考进前 10% 的 AI', title_en: 'GPT-4 Technical Report',
    arxiv: '2303.08774', year: 2023, venue: 'arXiv 2023', org: 'OpenAI',
    authors: 'OpenAI · Josh Achiam, Steven Adler 等',
    score: 9.7, tags: ['gpt-4', 'multimodal'], likes: 91000,
    evidence: '会看图会考试，律师考进前 10%，怎么练的没说。',
    motivation: '在超大规模的训练上没法对模型做大量针对性调参，需要一套跨规模都能预测表现的基础设施和优化方法。',
    method: '基于 Transformer 预训练（预测下一个词元），再用 RLHF 做后训练；用算力小一千到一万倍的小模型拟合规模定律，训练结束前登记预测。',
    result: '模拟统一律师考试成绩进入前 10%（GPT-3.5 是后 10%），MMLU 86.4%；人类评估中 70.2% 的提示更偏好 GPT-4 的回答。',
    conclusion: 'GPT-4 会考试、会看图，但仍会一本正经地胡编、上下文有限、不会从经验中学习；出于竞争和安全的考虑，报告没有公开技术细节。',
    teaser: { label: '下一集', title: '不教，让它自己学会思考', album: 'llm' },
    scenes: [
      S('hook', 'OpenAI 发了个模型，模拟律师考试考进前 10%。可它有多大、用了多少卡、喂了什么数据，报告里一个字都没写。它就是 GPT-4。', {
        kicker: '__album__', lines: ['律师考试', '考进**前 10%**'], sub: '2023 · OpenAI · GPT-4', badges: ['能看图', 'MMLU 86.4%', '参数量保密'],
      }),
      S('counter', '先说考试。上一代 GPT-3.5 考模拟律师考试，成绩在垫底的 10%；GPT-4 一跃进了前 10%。', {
        value: 10, decimals: 0, unit: '%', label: '模拟律师考试 · 前 10%', sub: '上一代 GPT-3.5 还在后 10%',
      }),
      S('compare', '别的考试也一样碾压：57 门学科综合考 MMLU，从 70.0 提到 86.4。真人来评：七成的提示，大家更喜欢 GPT-4 的回答。', {
        left: { label: 'GPT-3.5', icon: '📝', items: ['MMLU 70.0%', '律师考试 后 10%', '只读文字'] },
        right: { label: 'GPT-4', icon: '🧠', items: ['MMLU 86.4%', '律师考试 前 10%', '还能看图'] },
      }),
      S('chain', '它还多了双眼睛。你丢一张梗图，让它一格一格讲笑点在哪，它能给你说明白。', {
        nodes: ['🖼️ 梗图进来', '🧠 GPT-4', '😂 逐格讲笑点', '🔤 只输出文字'], label: '梗图：充电口插了个老式接头',
      }),
      S('takeaway', '还记得规模定律吗？OpenAI 这次先用小模型摸清规律，训练还没结束，就把 GPT-4 的部分成绩登记成了预测，事后看相当准。', {
        label: '这次的新花样', text: '用**小模型**\n提前**算出**大模型的成绩', sub: '小一千到一万倍算力 · 训练结束前就登记预测',
      }),
      S('bullets', '它也不是神仙：会一本正经地编事实，有时轻信用户明显的假话，知识停在 2021 年 9 月。考竞赛编程，成绩排在人类后 5%。', {
        items: [
          { icon: '🤥', title: '还会胡编', desc: '一本正经，有时还轻信假话' },
          { icon: '📅', title: '截止 2021 年 9 月', desc: '也不会从经验里学习' },
          { icon: '💻', title: '竞赛编程翻车', desc: 'Codeforces 排在后 5%' },
        ],
      }),
      S('outro', '它只告诉你考了多少分，不告诉你怎么练的。两年后，DeepSeek 撬开了推理模型的黑箱：不靠人教，自己做题也能学会思考。下一篇：DeepSeek-R1。', { teaser: 'deepseek-r1' }),
    ],
    lyrics: {
      title: '前 10%', style: 'Cinematic Pop · 90 BPM', bpm: 90, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['前百分之十，GPT-4 考得多漂亮', '后百分之十，GPT-3.5 还在张望'],
        ['五十七门学科，八十六点四', '还能看懂梗图，把笑点一一指'],
        ['多大规模，多少张卡，一个字不讲', '只说用小模型，提前把成绩猜上了榜'],
        ['它还会胡编，一本正经不脸红', '竞赛编程排后百分之五，不是门门都通'],
        ['七成的提示，人更爱它的回答', '考试的高手，黑箱里开出的花'],
      ],
    },
  },

  {
    id: 'deepseek-r1', album: 'llm', ep: 14, source: 'handwritten',
    title_zh: '不教，让它自己学会思考', title_en: 'DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning',
    arxiv: '2501.12948', year: 2025, venue: 'Nature 2025', org: 'DeepSeek',
    authors: 'DeepSeek-AI · Daya Guo, Dejian Yang, Haowei Zhang 等',
    score: 9.8, tags: ['reasoning', 'rl', 'deepseek'], likes: 88000,
    evidence: '不给人工示范，纯强化学习也能练出推理，15.6% 到 77.9%。',
    motivation: '此前的推理能力提升依赖大量人工标注的思维链数据；怎样有效地扩大推理时的计算，仍是一个开放问题。',
    method: '以 DeepSeek-V3-Base 为基础做强化学习（GRPO），奖励只看答案对不对、格式对不对；再经冷启动、拒绝采样微调和全场景强化学习得到 R1。',
    result: 'R1-Zero 的 AIME 2024 pass@1 从 15.6% 升至 77.9%；R1 达到 79.8%，MATH-500 为 97.3%，Codeforces 评分 2029、超过 96.3% 的人类选手。',
    conclusion: '推理能力可以纯靠强化学习被激发出来；把 R1 的推理数据蒸馏给小模型，比直接对小模型做强化学习效果更好、更省算力。',
    scenes: [
      S('hook', '不给一道人工写好的解题步骤，只告诉它答对了有奖。几千轮下来，一个模型自己学会了反思和验算，竞赛数学成绩从 15.6% 涨到 77.9%。', {
        kicker: '__album__', lines: ['没人教', '它自己**学会思考**'], sub: '2025 · DeepSeek · DeepSeek-R1', badges: ['Nature 2025', '纯强化学习', '15.6% → 77.9%'],
      }),
      S('loop', '做法简单粗暴：拿一堆数学题、代码题，让模型自己写解题过程。写完对答案，对了给分，错了不给。再用强化学习，把它往高分那边推。', {
        nodes: ['📝 出一道题', '🤖 自己写过程', '✅ 对答案给分', '📈 往高分学'], note: '只看答案对不对、格式对不对',
      }),
      S('takeaway', '练到中途出现了怪事：模型解一道题解到一半，忽然写了句「等等，等等，这里有个可以标记的顿悟点」，然后把思路推翻重来。这可没人教过它。', {
        label: '顿悟时刻', text: '「等等，等等，\n这里有个**顿悟点**」', sub: '没人教它反思，它自己学会了',
      }),
      S('counter', '几千轮下来，AIME 竞赛数学的正确率从 15.6% 涨到 77.9%。再加上一点冷启动数据练成正式版 R1，冲到 79.8%，和 OpenAI 的 o1 打了个平手。', {
        value: 77.9, decimals: 1, unit: '%', label: 'AIME 2024 · 纯强化学习', sub: '15.6% → 77.9% · 正式版 R1 是 79.8%',
      }),
      S('compare', '更实在的是它没藏着：模型全开放了。把 R1 写的 80 万条解题过程喂给一个 320 亿的小模型，比直接对小模型做强化学习还强。', {
        left: { label: '直接对小模型做 RL', icon: '🏋️', items: ['Qwen-32B · 训了 1 万多步', 'AIME 47.0%'] },
        right: { label: '蒸馏 R1 的解题过程', icon: '🎓', items: ['Qwen2.5-32B · 只做微调', 'AIME 72.6%'] },
      }),
      S('bullets', '它也有毛病：只会中英文，别的语言容易串；调用函数、多轮对话，还不如上一代；给几个示例反而拖后腿，直接说问题就好。', {
        items: [
          { icon: '🌏', title: '中英以外容易串语言', desc: '用别的语言提问，可能用英文回答' },
          { icon: '🧩', title: '日常活儿不如上一代', desc: '函数调用、多轮对话、JSON 输出' },
          { icon: '📄', title: '别给它举例子', desc: '少样本提示反而拖后腿，直接说问题' },
        ],
      }),
      S('outro', '从 8 块 GPU 训三天半的 Transformer，到自己学会思考的 R1，这条路走了八年。关注宇宙狗，下一篇论文再见。', { teaser: null }),
    ],
    lyrics: {
      title: '顿悟时刻', style: 'Trap · 124 BPM', bpm: 124, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['不给一道示范，只给一道题', '答对就有奖，让它自己去推理'],
        ['十五点六到七十八，AIME 的成绩', '没人写一行步骤，它自己悟出逻辑'],
        ['等等，等等，这里有个顿悟点', '推倒重来一遍，没人教它这么办'],
        ['加上冷启动数据，R1 冲到七十九点八', '和 o1 打了个平手，权重开放随便拿'],
        ['蒸馏八十万条，小模型也开窍', '比自己硬练，七十二点六比四十七高'],
        ['记住别举例子，直接把问题说清', 'R1 一顿猛想，答案自己现形'],
      ],
    },
  },
]);
