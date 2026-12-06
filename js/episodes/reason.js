/* ============================================================
 * 宇宙狗 · 星球「AI 是怎么学会思考的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * 接在 llm 星球第 4 集（思维链）之后：投票、动手、用工具、画树、
 * 写检讨、改稿、逐步验证，最后是模型自己教自己。
 * ============================================================ */

addAlbum({
  id: 'reason', title: 'AI 是怎么学会思考的', sub: '从一步步推理，到自己给自己打草稿',
  color: '#3EC8F0', color2: '#B5F1FF', ink: '#06222B',
  planet: ['#CDF4FF', '#1FB6E8', '#062C3A'],
  blurb: '思维链之后：自我一致性、ReAct、思维树，把「想一想」变成练得出来的能力。',
});

addEpisodes([
  {
    id: 'self-consistency', album: 'reason', ep: 1, source: 'handwritten',
    title_zh: '多想几遍，投票定答案',
    title_en: 'Self-Consistency Improves Chain of Thought Reasoning in Language Models',
    arxiv: '2203.11171', year: 2022, venue: 'ICLR 2023', org: 'Google',
    authors: 'Xuezhi Wang, Jason Wei, Dale Schuurmans 等',
    score: 9.6, tags: ['reasoning', 'decoding', 'self-consistency'], likes: 41000,
    evidence: '同一道题多想几遍、答案投票，GSM8K 从 56.5% 提到 74.4%。',
    motivation: '思维链只走一条贪心路径，一步走错，后面全跟着错。',
    method: '同一道题采样多条推理路径，对最终答案做多数投票。',
    result: 'PaLM-540B 在 GSM8K 上从 56.5% 提升到 74.4%，四个模型全部提升。',
    conclusion: '不训练也能涨分，代价是更多的采样算力。',
    teaser: { label: '下一集', title: '边想边动手 · ReAct', album: 'reason' },
    scenes: [
      S('hook', '思维链让 AI 学会了想一步写一步，可它只走一条路，错了也不回头。Google 的办法很朴素：多想几遍，投票。', {
        kicker: '__album__', lines: ['别只想一遍', '**多想几遍**', '投票'],
        sub: '2022 · Google · Self-Consistency', badges: ['ICLR 2023', '思维链续集', 'GSM8K +17.9%'],
      }),
      S('compare', '以前的思维链，每道题只答一遍。听着稳，其实第一步想歪了，后面就一路错到底。', {
        left: { label: '思维链 · 只答一遍', icon: '🛤️', items: ['每步挑最保险的词', '一条路走到黑'] },
        right: { label: '自我一致性', icon: '🗳️', items: ['同一题答很多遍', '每遍思路不一样', '答案投票，多的赢'] },
      }),
      S('flow', '自我一致性就三步：照常用思维链提问；让模型把同一道题答上很多遍，每遍思路不同；最后数票，哪个答案最多就选它。', {
        nodes: ['🗣️ 思维链提问', '🔀 采样多条推理路径', '🗳️ 答案投票'], note: '不用训练，不用人工标注，也不用额外的模型',
      }),
      S('quad', '论文里有道题：骑车六十英里，中途停两回，问两停之间骑了多远？最保险的解法说四十，错了。换两条路走，都是二十五。', {
        label: '同一道题，三条路',
        cards: [
          { k: '题目', t: '骑行 60 英里，中途停两回，两停之间骑了多远？' },
          { k: '只答一遍', t: '60 − 20 = 40 ✗' },
          { k: '换一条路', t: '60 − 20 − 15 = 25 ✓' },
          { k: '再换一条', t: '先算出第二停在 45 英里，再减 20 = 25 ✓' },
        ], show: 4,
      }),
      S('counter', '小学数学题集 GSM8K 上，PaLM-540B 只答一遍是 56.5%，投票之后冲到 74.4%。', {
        value: 74.4, decimals: 1, unit: '%', label: 'GSM8K · PaLM-540B', sub: '只答一遍 56.5% → 投票 74.4%',
      }),
      S('bullets', '他们每道题采四十条路，简单数票就够。唯一的代价是算力：想得多了，花钱也多。作者建议先从五条、十条起步。', {
        items: [
          { icon: '🔢', title: '每题采 40 条路', desc: '结果取 10 次平均' },
          { icon: '🗳️', title: '简单数票就够', desc: '按概率加权，几乎没差别' },
          { icon: '💸', title: '代价是算力', desc: '想得多了，花钱也多' },
        ], note: '作者建议：先用 5 或 10 条路起步',
      }),
      S('takeaway', '还有个副产品：答案要是五花八门，说明模型自己也没底。作者说，它多少知道自己什么时候不会。', {
        label: '副产品', text: '答案五花八门\n= 模型自己**没底**', sub: '一个模型，当一群模型用',
      }),
      S('outro', '可不管投几遍票，模型还是在闭卷空想，记不清就编。下一集 ReAct：让 AI 边想边动手，自己去查。', { teaser: 'react' }),
    ],
    lyrics: {
      title: '多想几遍', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['思维链只答一遍，错了就全输', '多想几遍再投票，答案更靠得住'],
        ['自我一致性，一个模型无数分身', '同一道题，走出好几条路'],
        ['直觉说四十，两条路说二十五', '数一数谁票多，简单不用打分数'],
        ['五十六点五，是只答一遍', '七十四点四，是投票后的结局'],
        ['想得多了，钱包会跟着苦', '作者说先从五条、十条起步'],
      ],
    },
  },

  {
    id: 'react', album: 'reason', ep: 2, source: 'handwritten',
    title_zh: '边想边动手，别闭卷空想',
    title_en: 'ReAct: Synergizing Reasoning and Acting in Language Models',
    arxiv: '2210.03629', year: 2022, venue: 'ICLR 2023', org: 'Princeton / Google',
    authors: 'Shunyu Yao, Jeffrey Zhao, Dian Yu 等',
    score: 9.7, tags: ['agent', 'tool-use', 'reasoning'], likes: 46000,
    evidence: '让模型想法和动作交替进行，自己去查维基百科，少编造、更能干。',
    motivation: '思维链闭卷空想、不接触外部世界，容易产生事实幻觉和错误传播。',
    method: '提示模型交替写出「想法」和「动作」，动作结果作为观察返回，再接着推理。',
    result: 'ALFWorld 成功率 71%，高于用十万条专家示范训练的 BUTLER（37%）。',
    conclusion: '推理指导行动，行动反哺推理，是语言智能体走向实际任务的关键一步。',
    teaser: { label: '下一集', title: '自己学会用工具 · Toolformer', album: 'reason' },
    scenes: [
      S('hook', '思维链有个大漏洞：模型闭着眼空想，编出来的自己还信。答错的题里，56% 是瞎编的。解法：动手去查。', {
        kicker: '__album__', lines: ['别闭卷空想', '**边想边动手**'],
        sub: '2022 · Princeton · ReAct', badges: ['ICLR 2023', 'Reason + Act', 'ALFWorld 71%'],
      }),
      S('compare', '思维链只会想，记不清就编；只会动手也不行，闷头执行，不会盘算。ReAct 把两者串起来：想一句，做一步。', {
        left: { label: '思维链 · 只会想', icon: '💭', items: ['全凭记忆空想', '记不清就开始编', '错了停不下来'] },
        right: { label: 'ReAct · 想 + 做', icon: '🤝', items: ['想一句，做一步', '去外面查资料', '看完结果再想'] },
      }),
      S('loop', '它这么干活：先冒出一个想法，「我该搜谁」；做一个动作，去搜；返回的内容成为新的观察；看完再想下一步。', {
        nodes: ['💬 想法 Thought', '🖱️ 动作 Action', '👁️ 观察 Observation'], note: '想一句 → 做一步 → 看结果',
      }),
      S('bullets', '它能用的工具很简陋，就三样：搜一个词条；在页面里找一个词，像浏览器里的 Ctrl+F；交答案。', {
        items: [
          { icon: '🔍', title: '搜索 search', desc: '搜一个词条，返回开头 5 句' },
          { icon: '🔎', title: '查找 lookup', desc: '在页面里找某个词的下一句' },
          { icon: '✅', title: '作答 finish', desc: '交出最终答案' },
        ], note: '全部家当：一个简化的维基百科接口',
      }),
      S('bars', '作者抽查了两百条解题过程：思维链答错的题里，56% 是瞎编事实；ReAct 是零，每步都有资料托底。', {
        title: '答错的题里，瞎编占多少 · HotpotQA',
        bars: [{ label: '思维链 CoT', value: 56, note: '56%' }, { label: 'ReAct', value: 0, note: '0%' }],
      }),
      S('counter', '文字游戏 ALFWorld 里，ReAct 每类任务只看两个示范，成功率 71%；对手看了十万条专家示范，才 37%。', {
        value: 71, unit: '%', label: 'ALFWorld 文字游戏 · 成功率', sub: '示范训练的对手 37% · ReAct 最差一轮 48%',
      }),
      S('takeaway', '短板也有：想一步做一步，格式太死，推理容易原地打转。所以最好的方案是让 ReAct 和思维链轮着上场。', {
        label: '它的短板', text: '格式一死\n推理容易**原地打转**', sub: '最佳方案：ReAct 卡住，就切回思维链',
      }),
      S('outro', '会查资料了。可「想」和「做」的套路，还得人手写示范。能不能让它自己学会用工具？下一集，Toolformer。', { teaser: 'toolformer' }),
    ],
    lyrics: {
      title: '边想边动手', style: 'Boom Bap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['闭着眼睛空想，想不下去就编', '思维链答错的题，多半是瞎编'],
        ['想一句，做一步，结果看在眼里', 'ReAct 边想边做，随手查一遍'],
        ['搜索、查找、作答，就这三样', '像浏览器按 Ctrl+F，一页页翻'],
        ['每类两个示范，成功率七十一', '十万条示范训练，才三十七点'],
        ['可它格式太死，卡住了原地打转', '想和做轮着来，才是最好的答案'],
      ],
    },
  },

  {
    id: 'toolformer', album: 'reason', ep: 3, source: 'handwritten',
    title_zh: '自己教会自己用工具',
    title_en: 'Toolformer: Language Models Can Teach Themselves to Use Tools',
    arxiv: '2302.04761', year: 2023, venue: 'NeurIPS 2023', org: 'Meta AI',
    authors: 'Timo Schick, Jane Dwivedi-Yu, Roberto Dessì 等',
    score: 9.4, tags: ['tool-use', 'self-supervised', 'llm'], likes: 33000,
    evidence: '每个工具只给几个示例，模型自己标注数据、自己学会何时调用。',
    motivation: '大模型不会精确算术、不了解最新信息；已有的工具用法要么费人工，要么绑死在特定任务。',
    method: '让模型在文本里采样 API 调用并执行，只保留能降低后续损失的调用，再用它们微调。',
    result: '6.7B 的 Toolformer 在 ASDiv 上 40.4%，GPT-3 175B 为 14.0%。',
    conclusion: '用不用工具、何时用，可以交给模型自己判断，不靠人写规则。',
    teaser: { label: '下一集', title: '把草稿写成一棵树 · Tree of Thoughts', album: 'reason' },
    scenes: [
      S('hook', '能写文章、会答题的大模型，常常算不对一道算术题。Meta 的办法：不练大，递给它工具，让它自己学会用。', {
        kicker: '__album__', lines: ['大模型', '自己学会', '**用工具**'],
        sub: '2023 · Meta · Toolformer', badges: ['NeurIPS 2023', '5 种工具', '6.7B 的 GPT-J'],
      }),
      S('compare', '以前的方法，要么靠大量人工标注，要么把工具绑死在特定任务。Toolformer 不这样：每个工具几个例子，其余自己学。', {
        left: { label: '以前', icon: '🔗', items: ['靠大量人工标注', '工具绑死在特定任务'] },
        right: { label: 'Toolformer', icon: '🤖', items: ['每个工具几个例子', '自己标注训练数据', '自己决定何时调用'] },
      }),
      S('flow', '训练数据怎么来？让模型自己在网页文章里插入工具调用，比如「调计算器，735 除以 499」，然后真的执行。', {
        nodes: ['📄 网页文章', '✍️ 模型插入 API 调用', '▶️ 执行，拿回结果', '🔬 有帮助的才留下', '🏋️ 用它们微调模型'],
        note: '全程自监督，不要人工标注',
      }),
      S('takeaway', '最妙的是筛选标准：不看人的意见，看它帮没帮上忙。工具结果放进来，后面的字更好猜，就留下。', {
        label: '筛选标准', text: '有了这次调用\n后面的字**更好猜**', sub: '更好猜的调用留下，其余删掉；看的是「损失」降没降',
      }),
      S('bullets', '它学会五种工具：计算器、问答系统、维基百科搜索、机器翻译，还有日历。用哪个、何时用，都由它定。', {
        items: [
          { icon: '🧮', title: '计算器', desc: '只做加减乘除' },
          { icon: '📚', title: '问答 + 维基百科搜索', desc: '查事实、查资料' },
          { icon: '🌐', title: '翻译 + 日历', desc: '译成英文，知道今天几号' },
        ], note: '5 种工具，输入输出都得是文字',
      }),
      S('counter', '一个 67 亿参数的小模型，算术题做对 40.4%；大二十多倍的 GPT-3 只有 14%。几乎每道题它都按了计算器。', {
        value: 40.4, decimals: 1, unit: '%', label: 'ASDiv 算术题 · Toolformer', sub: 'GPT-3 175B 只有 14.0% · 97.9% 的题调了计算器',
      }),
      S('takeaway', '它也有局限：工具不能连着用，搜不到也不换词再搜。所以开放问答上，它还是输给了 GPT-3。', {
        label: '它的局限', text: '一次只能调一个工具\n搜不到，也**不会换个词**', sub: '开放问答上，仍然输给 GPT-3',
      }),
      S('outro', '工具让 AI 能往外伸手。可它脑子里的推理还是一条线，走错了不回头。下一集，思维树：把草稿写成一棵树。', { teaser: 'tree-of-thoughts' }),
    ],
    lyrics: {
      title: '自己学会用工具', style: 'Future Bass · 100 BPM', bpm: 100, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['会写文章答题，算术却常算错', 'Meta 递来工具，让它自己摸索'],
        ['每个工具，只给几个示例', '调用、执行、筛选，不用人来做'],
        ['后面的字好猜，这次调用留下', '后面的字难猜，果断删掉不多说'],
        ['GPT-3 大二十多倍，算术十四', '六十七亿的小模型，对了四成多'],
        ['一次只能调一个，搜索不会改', '换个词再搜？它还没学过'],
        ['用不用、何时用，它自己拿主意', '工具箱里五件家伙，自己摸索'],
      ],
    },
  },

  {
    id: 'tree-of-thoughts', album: 'reason', ep: 4, source: 'handwritten',
    title_zh: '把草稿写成一棵树',
    title_en: 'Tree of Thoughts: Deliberate Problem Solving with Large Language Models',
    arxiv: '2305.10601', year: 2023, venue: 'NeurIPS 2023', org: 'Princeton / Google DeepMind',
    authors: 'Shunyu Yao, Dian Yu, Jeffrey Zhao 等',
    score: 9.5, tags: ['reasoning', 'search', 'planning'], likes: 38000,
    evidence: '多想几个分支、自己打分、走错回头，24 点从 4% 到 74%。',
    motivation: '语言模型从左到右逐词生成，第一步想歪了也无法回头，更不会前瞻和试探。',
    method: '把推理拆成想法，每步生成多个候选，让模型给候选打分，再搜索、剪枝、回溯。',
    result: 'Game of 24：GPT-4 思维链 4%，思维树 74%；填字游戏词级正确率 60%。',
    conclusion: '把经典搜索和模型自查结合起来，让模型学会「慢思考」，代价是更多调用。',
    teaser: { label: '下一集', title: '失败了自己写检讨 · Reflexion', album: 'reason' },
    scenes: [
      S('hook', '让 GPT-4 玩 24 点：四个数凑出 24。思维链成功率只有 4%。把草稿写成一棵树呢？74%。', {
        kicker: '__album__', lines: ['草稿别写成一条线', '写成**一棵树**'],
        sub: '2023 · Princeton + DeepMind · Tree of Thoughts', badges: ['NeurIPS 2023', 'Game of 24', '4% → 74%'],
      }),
      S('compare', '思维链是一条线，一个词接一个词，从头写到尾。玩 24 点时，约六成的思维链第一步就走错了，可它停不下来。', {
        left: { label: '思维链 · 一条线', icon: '➡️', items: ['一个词接一个词', '第一步错，后面全错'] },
        right: { label: '思维树', icon: '🌳', items: ['每步想出几个候选', '自己给每支打分', '走不通就退回来'] },
      }),
      S('flow', '思维树这么玩：每步提出几个候选算式，让模型打分：能行、也许、不可能。只留最好的五个往下走，走不通就退回。', {
        nodes: ['🎲 4 9 10 13 → 24', '💭 提出几个候选算式', '⭐ 自己打分：能行吗', '✂️ 只留最好的 5 个', '✅ (10−4)×(13−9)'],
        note: '广度优先搜索 · 一共 3 步',
      }),
      S('counter', '同一个 GPT-4：直接作答 7.3%，思维链 4.0%，思维树 74%。思维链做一百遍挑最好，也才 49%。', {
        value: 74, unit: '%', label: 'Game of 24 · GPT-4', sub: '直接作答 7.3% · 思维链 4.0% · 做一百遍挑最好 49%',
      }),
      S('bullets', '它不挑题。写作文，先出五个提纲投票再写；玩填字，填不下去就退回换词。不用训练，现成的 GPT-4 就够。', {
        items: [
          { icon: '🧮', title: '24 点', desc: '三步算式，逐层筛选' },
          { icon: '✍️', title: '创意写作', desc: '先出 5 个提纲，投票再写' },
          { icon: '🔤', title: '填字游戏', desc: '走不通就退回，换一个词' },
        ], note: '不用训练，现成的 GPT-4 就够',
      }),
      S('bars', '填字游戏里做了减法：不许它退回重来，词的正确率从 60% 掉到 20%。会反悔，才是真的会想。', {
        title: '填字游戏 · 词的正确率',
        bars: [{ label: '完整思维树', value: 60, note: '60%' }, { label: '去掉回溯', value: 20, note: '20%' }],
      }),
      S('takeaway', '天下没有免费的午餐。树上每个节点都要生成、打分，调用多了，账单跟着涨。作者也说，GPT-4 擅长的题不必搜。', {
        label: '代价', text: '一条链生成一次\n一棵树的**每个节点**\n都要生成和打分', sub: '更准，但更慢、更贵',
      }),
      S('outro', '把草稿写成树，代价是调用变多。能不能省着点：失败了不重搜，复盘一下再来？下一集，Reflexion。', { teaser: 'reflexion' }),
    ],
    lyrics: {
      title: '把草稿写成树', style: 'Synthwave · 104 BPM', bpm: 104, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['思维链是一条线，错了不能悔', '六成样本第一步，就已经偏了位'],
        ['每一步多想几个，分支摆成树', '自己打分自己剪，走不通就退'],
        ['二十四点难题，思维链只有四', '思维树上走一遭，七十四才对'],
        ['填字去掉回溯，六十掉到二十', '会反悔的模型，才算真的会'],
        ['一条链生成一次，一棵树算几回', '更准也更贵，账单跟着往上飞'],
      ],
    },
  },

  {
    id: 'reflexion', album: 'reason', ep: 5, source: 'handwritten',
    title_zh: '失败了自己写检讨',
    title_en: 'Reflexion: Language Agents with Verbal Reinforcement Learning',
    arxiv: '2303.11366', year: 2023, venue: 'NeurIPS 2023', org: 'Northeastern / MIT / Princeton',
    authors: 'Noah Shinn, Federico Cassano, Edward Berman 等',
    score: 9.3, tags: ['agent', 'self-reflection', 'llm'], likes: 27000,
    evidence: '不改一个参数，把失败的教训写成文字存进记忆，下次再做对。',
    motivation: '语言智能体很难从试错中学习：传统强化学习需要大量样本和昂贵的微调。',
    method: 'Actor 做事，Evaluator 打分，Self-Reflection 模块把失败写成文字经验，存入记忆后重试。',
    result: 'ALFWorld 做对 134 关中的 130 关；HumanEval 上 91.0%，GPT-4 为 80.1%。',
    conclusion: '语言反馈能起到类似梯度的作用，是不改权重的「口头强化学习」。',
    teaser: { label: '下一集', title: '写完自己改 · Self-Refine', album: 'reason' },
    scenes: [
      S('hook', 'AI 智能体做错了，重来往往还是做不对，因为它不记事。这篇论文给它加了个习惯：失败先写检讨。', {
        kicker: '__album__', lines: ['失败了', '先写一份**检讨**'],
        sub: '2023 · Northeastern 等 · Reflexion', badges: ['NeurIPS 2023', '不改一个参数', 'HumanEval 91%'],
      }),
      S('flow', 'Reflexion 有三个角色：一个动手，一个打分只说对错；第三个最关键，盯着失败经过写下哪里错、怎么办。', {
        nodes: ['🎬 Actor：动手做事', '🧪 评委：对还是错', '📝 反思：哪里错了', '🧠 经验存进记忆'], note: '循环往复，直到做对',
      }),
      S('loop', '这段检讨会存进记忆，下次一起读进去。整个过程不改模型的任何一个参数，改的是它带在身上的记忆。', {
        nodes: ['🚶 试一次', '❌ 失败', '📝 写检讨', '🧠 存进记忆'], note: '不动权重，只动记忆 · 作者叫它「口头强化学习」',
      }),
      S('counter', '文字游戏 ALFWorld 里，带反思的智能体一路试错复盘，134 关做对 130 关；只重试不复盘的基线，六七轮就不动了。', {
        value: 130, unit: ' / 134', label: 'ALFWorld 做对的任务数', sub: '反思 12 轮之后 · 不复盘的基线六七轮后就不动了',
      }),
      S('bullets', '写代码时更实用：先给代码写几条测试，跑一遍。没过，就照报错写复盘再改。测试自己出，不看标准答案。', {
        items: [
          { icon: '🧪', title: '自己写测试', desc: '最多写 6 条单元测试' },
          { icon: '▶️', title: '跑一遍', desc: '看测试过不过' },
          { icon: '📝', title: '没过就复盘', desc: '想清楚哪里错了再改' },
        ], note: '测试由模型自己生成，不看标准答案',
      }),
      S('bars', '编程测试 HumanEval 上，GPT-4 加上反思，首次通过率 91%；不加是 80.1%。', {
        title: 'HumanEval 编程 · 首次通过率',
        bars: [{ label: '此前最好成绩', value: 65.8, note: '65.8%' }, { label: 'GPT-4', value: 80.1, note: '80.1%' }, { label: 'GPT-4 + Reflexion', value: 91, note: '91.0%' }],
      }),
      S('takeaway', '它不是万能的。测试写歪了，错的代码也全过，它就提前交卷，另一项编程测试上反而输给 GPT-4。', {
        label: '翻车现场', text: '测试写歪了\n错的代码也**全过**\n它就提前交卷', sub: 'MBPP 上 77.1%，略低于 GPT-4 的 80.1%',
      }),
      S('outro', '复盘是失败了重来一次。能不能不重来，写完当场自己改？下一集，Self-Refine：让模型自己给稿子挑毛病。', { teaser: 'self-refine' }),
    ],
    lyrics: {
      title: '失败写检讨', style: 'Jazz Rap · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['做错了重来一次，它常常还跌倒', '它不记事，教训转头就忘掉'],
        ['Actor 动手做事，评委只说对错', '反思的角色提笔：下次怎么搞'],
        ['检讨存进记忆，下次接着带', '权重一个不动，只换脑中的招'],
        ['一百三十四关，做对一百三十', '不复盘的基线，六七轮就抛锚'],
        ['自己写几条测试，跑一遍没过', '照报错写复盘，改了再交多妙'],
        ['HumanEval 九十一，GPT-4 八十', '可测试写歪了，它就提前把卷交'],
      ],
    },
  },

  {
    id: 'self-refine', album: 'reason', ep: 6, source: 'handwritten',
    title_zh: '写完自己改几遍',
    title_en: 'Self-Refine: Iterative Refinement with Self-Feedback',
    arxiv: '2303.17651', year: 2023, venue: 'NeurIPS 2023', org: 'CMU / Allen Institute for AI',
    authors: 'Aman Madaan, Niket Tandon, Prakhar Gupta 等',
    score: 9.2, tags: ['self-feedback', 'iteration', 'llm'], likes: 24000,
    evidence: '同一个模型写稿、挑毛病、改稿，7 个任务平均提升约 20 个点。',
    motivation: '大模型一次生成的输出未必最好，而以往的迭代修改要靠领域数据训练专门的修改模型。',
    method: '同一个模型先生成，再给自己的输出写反馈，再照着反馈修改，循环，最多 4 轮。',
    result: '7 个任务全部提升，平均绝对提升约 20%；但数学推理几乎没涨。',
    conclusion: '不训练也能让模型改好稿子，前提是它能看出自己哪里错了。',
    teaser: { label: '下一集', title: '一步一步验证 · Let\'s Verify', album: 'reason' },
    scenes: [
      S('hook', '给同事写邮件，第一稿是「快点把数据发我」。一看太冲了，改成「方便时请发我，谢谢」。人这么改稿，大模型也能。', {
        kicker: '__album__', lines: ['写完别急着交', '自己给自己', '**改稿**'],
        sub: '2023 · CMU + AI2 · Self-Refine', badges: ['NeurIPS 2023', '不用训练', '7 个任务'],
      }),
      S('loop', '方法叫 Self-Refine。同一个模型一人分饰三角：先写一稿，再挑毛病，照着改。改完再挑，最多四轮。', {
        nodes: ['✍️ 写初稿', '🔍 挑毛病', '🔧 照着改'], note: '同一个模型，一人分饰三角 · 最多 4 轮',
      }),
      S('quad', '用户说想打乒乓球，第一稿只会客套，一句乒乓球都没聊。改完变成：「这运动考验反应和手眼协调，你以前打过吗？」', {
        label: '一个例子 · 对话回复',
        cards: [
          { k: '用户', t: '我对打乒乓球很感兴趣。' },
          { k: '第一稿', t: '这肯定是社交、活动身体的好办法。' },
          { k: '反馈', t: '没聊到乒乓球，也没理解用户想要什么。' },
          { k: '改后', t: '这运动考验反应和手眼协调。你以前打过吗？' },
        ], show: 4,
      }),
      S('counter', '对话、代码、数学等七个任务上，改过的版本都更受人喜欢，平均比初稿高约 20 个点，还不用训练。', {
        value: 20, unit: '% 左右', pre: '7 个任务，改后都比初稿好', label: '平均绝对提升', sub: '不用训练数据，不用强化学习',
      }),
      S('bullets', '他们发现，反馈必须具体、能照着做。「别在循环里重复计算」有用；只说「提升一下效率」，效果大打折扣。', {
        items: [
          { icon: '🎯', title: '要具体', desc: '指出哪一句、哪段代码有问题' },
          { icon: '🔨', title: '要能照着做', desc: '直接说出改法' },
          { icon: '🌫️', title: '「再改好点」没用', desc: '泛泛而谈，提升就缩水' },
        ], note: '反馈的质量，决定改稿的质量',
      }),
      S('takeaway', '但数学题是例外，几乎没提升。因为模型看不出自己哪步错了：对 94% 的题，它的反馈都是「看起来都挺好」。', {
        label: '翻车现场', text: '数学题几乎没提升\n模型觉得\n「**看起来都挺好**」', sub: 'ChatGPT 的反馈里，94% 是这句话',
      }),
      S('bullets', '提升的大头在前几轮，越往后越少。这招还挑模型：小模型 Vicuna 连反馈都写不稳，让它改只会照抄。', {
        items: [
          { icon: '📉', title: '越往后，提升越少', desc: '大头都在前几轮' },
          { icon: '🐣', title: '弱模型学不来', desc: '13B 的 Vicuna 改不动' },
          { icon: '🎲', title: '不是多写几遍', desc: '写 4 稿，不如改 1 稿' },
        ], note: '得有人告诉它「这题错了」，数学上的提升才明显',
      }),
      S('outro', '自己改稿，卡在「看不出自己错了」。那就请人来，一步一步标对错。下一集：只看结果，还是看每一步？', { teaser: 'lets-verify' }),
    ],
    lyrics: {
      title: '写完自己改', style: 'Chill Pop · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['写完别急着交，先放一放', '自己给自己挑毛病，再回来'],
        ['第一稿太客套，重点一句没聊', '反馈写清哪里不好，改完才痛快'],
        ['同一个模型，写稿挑刺再改', '不用训练和强化，几轮下来出彩'],
        ['七个任务改完，平均高了二十点', '数学题却不动，它看不出错在哪'],
        ['只说「再改好点」，等于没说', '意见要具体，要能照着做出来'],
      ],
    },
  },

  {
    id: 'lets-verify', album: 'reason', ep: 7, source: 'handwritten',
    title_zh: '别只看答案，看每一步',
    title_en: "Let's Verify Step by Step",
    arxiv: '2305.20050', year: 2023, venue: 'arXiv 2023', org: 'OpenAI',
    authors: 'Hunter Lightman, Vineet Kosaraju, Yura Burda 等',
    score: 9.5, tags: ['process-supervision', 'reward-model', 'math'], likes: 29000,
    evidence: '评委模型每步都标对错，比只看答案更可靠：78.2% 对 72.4%。',
    motivation: '模型会「用错误的推理得到正确答案」，只看结果的监督信号分不清这种情况。',
    method: '标注员给解题的每一步标「对 / 错 / 中性」，用它训练过程监督奖励模型 PRM，与结果监督的 ORM 对比。',
    result: 'MATH 上 PRM 挑出的解答 78.2% 正确，ORM 为 72.4%，多数投票为 69.6%。',
    conclusion: '过程监督信号更精确、更易解释；但论文只训练评委，没训练解题模型。',
    teaser: { label: '下一集', title: '自己教自己推理 · STaR', album: 'reason' },
    scenes: [
      S('hook', '数学题答案蒙对了，过程却是错的，该不该给分？OpenAI 认真比了一场：只看结果，还是每一步都查。', {
        kicker: '__album__', lines: ['答案对了', '过程**错了**', '给不给分？'],
        sub: "2023 · OpenAI · Let's Verify Step by Step", badges: ['MATH 78.2%', '80 万条标注', 'PRM800K'],
      }),
      S('compare', '训练评委模型有两种教法。结果监督：只看最后答案对不对。过程监督：每一步都标，错在哪一步一目了然。', {
        left: { label: '结果监督 ORM', icon: '🎯', items: ['只看最后答案', '不知道哪步错了'] },
        right: { label: '过程监督 PRM', icon: '🪜', items: ['每一步都打标签', '对、错、中性', '精确标出错在哪一步'] },
      }),
      S('flow', '过程监督的数据只能靠人。标注员给每一步贴标签，攒了八十万条，训练出评委模型，数据叫 PRM800K。', {
        nodes: ['📄 模型写分步解答', '👤 标注员逐步贴标签', '🧑‍🏫 训练评委 PRM', '🗳️ 从一堆解答里挑'],
        note: '80 万条步骤级标注 · PRM800K',
      }),
      S('counter', '竞赛数学题集 MATH 上，评委从近两千份解答里挑一份：过程训练的挑出 78.2%，结果训练的 72.4%。', {
        value: 78.2, decimals: 1, unit: '%', label: 'MATH · 评委挑出的最佳解答', sub: '结果监督 72.4% · 多数投票 69.6%',
      }),
      S('takeaway', '为什么更好？作者的解释是「功劳归谁」。一道错题，结果监督只知道「错了」；过程监督知道错在第几步。', {
        label: '结果监督 vs 过程监督', text: '只知道「错了」\n还是知道**第几步**错了', sub: '信号越精确，评委越可靠',
      }),
      S('bullets', '专挑「有说服力的错解」拿给人标，数据效率高了 2.6 倍。过程监督还有个副产品：鼓励模型走人认可的思路，更对齐。', {
        items: [
          { icon: '🎣', title: '专挑有说服力的错解', desc: '主动学习，数据效率 ×2.6' },
          { icon: '🧭', title: '顺带更对齐', desc: '奖励「人认可的思路」' },
          { icon: '🎁', title: '数据全公开', desc: 'PRM800K 已开源' },
        ], note: '作者称之为「负的对齐税」',
      }),
      S('takeaway', '当然，这篇只练评委，不练做题。而且数学题答案好核对，换个领域，每一步对错，人还标得动吗？', {
        label: '边界', text: '这篇只练评委\n**不练做题的模型**', sub: '数学之外，每一步对错还标得动吗？',
      }),
      S('outro', '评委练好了，做题的模型还没练。下一集回到 2022 年的斯坦福：让模型用自己写的推理，教自己做题。STaR。', { teaser: 'star' }),
    ],
    lyrics: {
      title: '一步一步验证', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['答案蒙对了，过程却离谱', '这样的解答，到底该不该给分数'],
        ['结果监督，只看最后一步', '过程监督，每一步都盯住'],
        ['八十万条标注，标出对与错', '训练出一个评委，眼睛不模糊'],
        ['MATH 题集，近两千份解答', '过程评委挑出，七十八点二的路'],
        ['专挑有说服力的错解来标', '效率乘二点六，省下人工的苦'],
        ['只练评委，不练做题的模型', '数学之外，还得一步一步去补'],
      ],
    },
  },

  {
    id: 'star', album: 'reason', ep: 8, source: 'handwritten',
    title_zh: '自己教自己推理',
    title_en: 'STaR: Bootstrapping Reasoning With Reasoning',
    arxiv: '2203.14465', year: 2022, venue: 'NeurIPS 2022', org: 'Stanford',
    authors: 'Eric Zelikman, Yuhuai Wu, Jesse Mu 等',
    score: 9.3, tags: ['reasoning', 'bootstrapping', 'finetuning'], likes: 21000,
    evidence: '自己写推理，答对的喂给自己，小模型追平 30 倍大的 GPT-3。',
    motivation: '要让模型写推理，要么人工构造大量推理数据，要么只用少样本提示而牺牲准确率。',
    method: '生成推理并只保留答案正确者用于微调，循环迭代；做错的题给出正确答案作提示，倒推出推理再训练。',
    result: 'GPT-J 6B 在 CommonsenseQA 上 72.5%，30 倍大的 GPT-3 为 73.0%；GSM8K 从 3.1% 到 10.7%。',
    conclusion: '模型可以用自己生成的推理训练自己，推理能力由此「练」进模型，而不只在提示里。',
    teaser: { label: '星球完结', title: '下一颗星球，敬请期待', album: 'reason' },
    scenes: [
      S('hook', '思维链要靠人写示例，模型才能照猫画虎。斯坦福这篇说：示例十个就够，其余推理让模型自己写，再喂给自己。', {
        kicker: '__album__', lines: ['推理是', '自己**写**出来的', '再**喂**给自己'],
        sub: '2022 · Stanford · STaR', badges: ['NeurIPS 2022', 'GPT-J 6B', 'CQA 72.5%'],
      }),
      S('loop', 'STaR 的循环：给模型十个带推理的示例，让它给近万道题写推理和答案。答对的留下当教材，微调，再循环。', {
        nodes: ['✍️ 写推理和答案', '✅ 答对的留下', '🏋️ 微调模型', '🔁 再来一遍'], note: '起点：10 个带推理的示例',
      }),
      S('flow', '可循环很快卡住：难题做不对，永远学不会。作者的招数叫「合理化」：把正确答案塞给它，让它倒着推出推理。', {
        nodes: ['🙁 难题做不对，卡住', '💡 把答案当提示', '🔙 让它倒着推出推理', '📚 去掉提示再训练'],
        note: '合理化 rationalization',
      }),
      S('quad', '比如：结账前，葡萄放哪儿？把答案「购物车」当提示，它倒着推：结账前放东西的地方，不就是购物车？', {
        label: '一个例子 · 合理化',
        cards: [
          { k: '题目', t: '结账前，你会把葡萄放在哪儿？' },
          { k: '提示', t: '正确答案：购物车' },
          { k: '倒推的推理', t: '结账前放东西的地方，购物车最合适' },
          { k: '训练时', t: '去掉提示，当作它自己想出来的' },
        ], show: 4,
      }),
      S('counter', '60 亿参数的 GPT-J 练完，常识推理正确率 72.5%；大三十倍的 GPT-3 是 73%，几乎打平。', {
        value: 72.5, decimals: 1, unit: '%', label: '常识推理 CommonsenseQA · GPT-J', sub: 'GPT-3 直接微调 73.0% · 参数是它的 30 倍',
      }),
      S('bars', '同一个 GPT-J：只给思维链示例 36.6%，直接训练答案 60.0%，STaR 68.8%，加倒推 72.5%。', {
        title: 'CommonsenseQA 正确率 · 同一个 GPT-J',
        bars: [{ label: '只给思维链示例', value: 36.6, note: '36.6%' }, { label: '直接微调答案', value: 60, note: '60.0%' }, { label: 'STaR', value: 68.8, note: '68.8%' }, { label: 'STaR + 合理化', value: 72.5, note: '72.5%' }],
      }),
      S('takeaway', '作者说，这是第一个让预训练模型循环「自我改进」的技术。门槛是：模型得先有点底子，GPT-2 就不行。', {
        label: '门槛', text: '模型得先**有点底子**\nGPT-2 就带不动', sub: '作者称：首个让预训练模型迭代自我改进的方法',
      }),
      S('outro', '这颗星球完结了：从投票、查资料、画树，到自己教自己。下一个问题：连对错都不用人标，它能自己进化吗？', { teaser: null }),
    ],
    lyrics: {
      title: '自己教自己', style: 'House · 120 BPM', bpm: 120, beat: 'house', lineSecs: 2.9,
      lines: [
        ['思维链示例，十个就够', '剩下的推理，让它自己写下去'],
        ['答对的推理，留下来当教材', '微调完再一遍，一轮比一轮有力'],
        ['难题做不对，循环卡住', '把答案当提示，倒着推一句'],
        ['六十亿的小模型，七十二点五', '三十倍的 GPT-3，七十三而已'],
        ['不靠人写推理，模型教自己', '推理练进参数里，这才是硬道理'],
      ],
    },
  },
]);
