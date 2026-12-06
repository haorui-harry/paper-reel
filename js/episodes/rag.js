/* ============================================================
 * 宇宙狗 · 星球「大模型是怎么查资料的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * 解说词为宇宙狗自行撰写；画面与解说里的数字均核对自论文正文。
 * ============================================================ */

addAlbum({
  id: 'rag', title: '大模型是怎么查资料的', sub: '检索增强：先找证据，再开口',
  color: '#B48CFF', color2: '#E2D2FF', ink: '#fff',
  planet: ['#EBDDFF', '#A56BFF', '#260A4A'],
  blurb: '别让模型硬背答案：先检索、再回答，还有百万字的长上下文。',
});

addEpisodes([
  {
    id: 'dpr', album: 'rag', ep: 1, source: 'handwritten',
    title_zh: '搜索不再数关键词', title_en: 'Dense Passage Retrieval for Open-Domain Question Answering',
    arxiv: '2004.04906', year: 2020, venue: 'EMNLP 2020', org: 'Facebook',
    authors: 'Vladimir Karpukhin, Barlas Oğuz, Sewon Min 等',
    score: 9.6, tags: ['retrieval', 'dense-retrieval', '双编码器'], likes: 58000,
    evidence: '用向量比意思，稠密检索大幅赢过关键词匹配。',
    motivation: '关键词匹配听不懂同义改写，答案明明在库里却检索不到。',
    method: '两个 BERT 把问题和段落各编成向量，按点积找最相近的段落。',
    result: '自然问题上前 20 条命中率 78.4%，远高于 BM25 的 59.1%。',
    conclusion: '检索更准，最终答题也更准，为检索增强生成打下地基。',
    teaser: { label: '下一集', title: '开卷考试：RAG', album: 'rag' },
    scenes: [
      S('hook', '你问指环王里的大坏蛋是谁，答案段落里写的却是反派 villain。老式搜索只会数关键词，一个词对不上，就找不到。', {
        kicker: '__album__', lines: ['老式搜索', '**数关键词**'],
        sub: '2020 · Facebook · EMNLP 2020', badges: ['DPR', '稠密检索', 'Top-20 命中 78.4%'],
      }),
      S('compare', '以前的主流办法叫 BM25，数关键词出现几次。DPR 换了个思路：把问题和段落都变成一串数字，也就是向量，意思相近，向量就挨得近。', {
        left: { label: '关键词匹配 BM25', icon: '🔤', items: ['数词出现了几次', '换个说法就抓瞎'] },
        right: { label: '稠密检索 DPR', icon: '🧭', items: ['文字变成向量', '意思近，向量就近'] },
      }),
      S('flow', '具体做法：两个 BERT，一个读问题，一个读段落，各吐出一个向量。维基百科被切成 2100 万段，提前算好向量，存进索引。', {
        nodes: ['❓ 问题 → 问题编码器', '📄 段落 → 段落编码器', '🧭 找最接近的向量'], note: '维基百科 2100 万段 · 每段 100 词',
      }),
      S('bullets', '怎么训？一批 128 道题，每题配一段含答案的文字。同批里别的问题的段落，顺手当成错误答案，再补一段很像却没有答案的干扰项。', {
        items: [
          { icon: '🎯', title: '一题一段', desc: '每题配一段含答案的文字' },
          { icon: '👥', title: '同批当错例', desc: '别的问题的段落，拿来做反例' },
          { icon: '🧲', title: '加一个干扰项', desc: '关键词很像，却没有答案' },
        ], note: '一批 128 题 · 批内负例',
      }),
      S('counter', '效果如何？自然问题上，前 20 条结果里找到答案的比例，BM25 是 59.1%，DPR 是 78.4%。只用 1000 道题训练，就已经赢过 BM25。', {
        value: 78.4, decimals: 1, unit: '%', label: '自然问题 · 前 20 条命中',
        sub: 'BM25 59.1% → DPR 78.4% · 只用 1000 题训练',
      }),
      S('takeaway', '从此找资料不再比字面，而是比意思。不过检索器只会挑出段落，不会回答。', {
        label: '记住它', text: '检索，从**数词**\n变成了**比意思**', sub: '稠密检索 · Dense Retrieval',
      }),
      S('outro', '那能不能让它自己查资料，再开口回答？下一篇：RAG，检索增强生成。', { teaser: 'rag' }),
    ],
    lyrics: {
      title: '数关键词不如比意思', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['问指环王里，大坏蛋究竟是谁', '答案写的是反派，关键词对不上位'],
        ['别再数词，把意思变成向量', '挨得近的就是答案，管它说法像不像'],
        ['检索不数词，检索比的是意思', '找证据这件事，从此换了新方式'],
        ['一个 BERT 读问题，一个读文章', '两千一百万段，提前排进索引行'],
        ['一百二十八道题，互相当错例', '再添一段像的，偏偏不含谜底'],
        ['百分之七十八点四，前二十里有答案', '只用一千道题，就把老办法甩远'],
      ],
    },
  },

  {
    id: 'rag', album: 'rag', ep: 2, source: 'handwritten',
    title_zh: '开卷考试赢过闭卷', title_en: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    arxiv: '2005.11401', year: 2020, venue: 'NeurIPS 2020', org: 'Facebook',
    authors: 'Patrick Lewis, Ethan Perez, Aleksandra Piktus 等',
    score: 9.8, tags: ['rag', 'retrieval', 'open-domain-qa'], likes: 72000,
    evidence: '开卷考试：先检索再生成，换索引就能更新知识。',
    motivation: '参数里的知识难更新、难追溯出处，还会产生幻觉。',
    method: 'DPR 检索维基百科段落，BART 据此生成答案，两者端到端微调。',
    result: '自然问题上 44.5 分，超过闭卷的 110 亿参数 T5（36.6 分）。',
    conclusion: '知识可以放在模型之外，换掉索引就能更新。',
    teaser: { label: '下一集', title: '一百段资料一起看', album: 'rag' },
    scenes: [
      S('hook', '同样是自然问题问答：闭卷的 T5，110 亿参数，最好成绩 36.6 分；开卷的 RAG，生成器只有 4 亿参数，考 44.5 分。', {
        kicker: '__album__', lines: ['**开卷**考试', '赢过闭卷'],
        sub: '2020 · Facebook · NeurIPS 2020', badges: ['检索器 + 生成器', '维基百科 2100 万段', '44.5 vs 36.6'],
      }),
      S('compare', '大模型的知识都背在参数里，像闭卷考试：改起来要重新训练，说错了也查不到出处。RAG 的主意很朴素：让它开卷，先查资料，再写答案。', {
        left: { label: '闭卷 · 只靠参数', icon: '🧠', items: ['知识背在参数里', '改知识要重训', '查不到出处', '容易一本正经胡说'] },
        right: { label: '开卷 · 参数 + 检索', icon: '📖', items: ['外挂一个向量索引', '先查，再写答案', '换索引就更新知识'] },
      }),
      S('flow', '结构就两件套：检索器是上一篇的 DPR，从维基百科找段落；生成器是 BART，把问题和段落拼起来写答案。两部分一起微调，索引不动。', {
        nodes: [
          { sub: '维基百科 2100 万段的向量索引', text: '🔍 检索器 DPR' },
          { sub: 'top-K 个相关段落', text: '📄 检索结果' },
          { sub: '问题和段落拼在一起，写答案', text: '✍️ 生成器 BART' },
        ], note: '两部分端到端微调 · 文档索引固定不动',
      }),
      S('compare', '检索回一堆段落后，还有个选择：整段答案只看同一篇，还是每写一个词都能换一篇参考？两种它都试了，各有所长。', {
        left: { label: 'RAG-Sequence', icon: '📑', items: ['整段答案看同一篇'] },
        right: { label: 'RAG-Token', icon: '🔀', items: ['每写一个词', '都可以换一篇参考'] },
      }),
      S('counter', '最妙的是，换知识不用重新训练。他们挑了 82 位两年间换过人的领导人：配哪年的索引，就答对哪年的，正确率七成上下。', {
        pre: '82 位换过人的领导人', value: 70, unit: '%', label: '索引和年代对上时的正确率',
        sub: '对不上时，只剩 12% 或 4%',
      }),
      S('takeaway', '这就是开卷的好处：模型不必什么都知道，只要会查。查到了哪几段，也都摆在那里，方便你核对。', {
        label: '开卷的好处', text: '知识不用全背下来\n**配一本能翻的书**', sub: '参数记忆 + 可替换的外部记忆',
      }),
      S('outro', 'RAG 把检索和生成接到了一起。那参考资料给到一百段，模型吃得下吗？下一篇：FiD。', { teaser: 'fid' }),
    ],
    lyrics: {
      title: '开卷考试', style: 'Boom Bap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['知识背在参数里，像闭卷的考生', '改一处要重训，说错了没出处可认'],
        ['先查维基百科，再提笔写答案', '检索器加生成器，两个一起练'],
        ['开卷考试，赢过闭卷的死记', '一本可以翻的书，换掉就更新知识'],
        ['八十二位领导人，两年里换了人', '索引轻轻一换，答案跟着更新'],
        ['闭卷的 T5，一百一十亿参数', '开卷四亿参数，分数还高出好几步'],
        ['查到了哪一段，翻出来就能核对', '检索增强生成，记住这个开卷的智慧'],
      ],
    },
  },

  {
    id: 'fid', album: 'rag', ep: 3, source: 'handwritten',
    title_zh: '一百段资料一起看', title_en: 'Leveraging Passage Retrieval with Generative Models for Open Domain Question Answering',
    arxiv: '2007.01282', year: 2020, venue: 'EACL 2021', org: 'Facebook',
    authors: 'Gautier Izacard, Edouard Grave',
    score: 9.3, tags: ['rag', 'open-domain-qa', 'generative-qa'], likes: 36000,
    evidence: '一百段资料一起看，生成式模型擅长拼凑多方线索。',
    motivation: '闭卷的生成模型靠巨大参数存知识，又贵又不够准。',
    method: '编码器逐段独立编码，解码器把所有段落的表示合起来生成答案。',
    result: '段落数从 10 加到 100，准确率持续上升；自然问题 51.4 分。',
    conclusion: '生成式模型善于综合多段证据，参考资料越多答得越准。',
    teaser: { label: '下一集', title: '读过的都记住', album: 'rag' },
    scenes: [
      S('hook', '给模型的参考资料，从 10 段加到 100 段，会发生什么？答案：越给越准。而且方法简单到就一句话。', {
        kicker: '__album__', lines: ['参考资料', '给到 **一百段**'],
        sub: '2020 · Facebook · EACL 2021', badges: ['Fusion-in-Decoder', 'T5', '计算量线性增长'],
      }),
      S('bars', '只改一个变量：检索回多少段。结果很干脆，从 10 段加到 100 段，TriviaQA 涨了 6 个点，自然问题涨了 3.5 个点，还在涨。', {
        title: '段落数 10 → 100 · 准确率提升', bars: [
          { label: 'TriviaQA', note: '+6 个点', value: 100 },
          { label: '自然问题', note: '+3.5 个点', value: 58 },
        ],
      }),
      S('compare', '难在哪？一百段拼成超长输入，计算量平方增长。FiD 让编码器逐段单独读，只在解码器里合起来看，计算量变成线性。', {
        left: { label: '全拼在一起', icon: '🧱', items: ['100 段连成超长输入', '注意力两两配对', '计算量平方增长'] },
        right: { label: 'FiD 的做法', icon: '🧩', items: ['编码器逐段单独读', '解码器合起来看', '计算量线性增长'] },
      }),
      S('flow', '名字就叫解码器里融合：问题配上每段资料，各走各的编码器；解码时再对所有段落一起做注意力。', {
        nodes: ['🔍 检索 100 个段落', '📥 编码器逐段读', '🧩 全部表示拼起来', '📤 解码器一起看'],
        note: 'Fusion-in-Decoder · 融合只发生在解码器',
      }),
      S('counter', '效果：自然问题上，FiD 大模型拿到 51.4 分。同一张榜上，上一篇的 RAG 是 44.5，更早的 DPR 是 41.5。', {
        value: 51.4, decimals: 1, unit: ' EM', label: '自然问题 · FiD-large',
        sub: '同一张榜：DPR 41.5 → RAG 44.5 → FiD 51.4',
      }),
      S('takeaway', '为什么吃得下？作者的判断是：只会从段落里抄答案的模型，十几段就到顶了；生成式模型善于把好几段的线索拼到一起。', {
        label: '作者的判断', text: '抽取式只会**抄**\n生成式擅长**拼**线索', sub: '多数抽取式模型，10~20 段就到顶',
      }),
      S('outro', '资料给足了，可模型一次能读的终究有限。能不能把读过的都记住，想用时再翻出来？下一篇：Memorizing Transformers。', { teaser: 'memorizing-transformers' }),
    ],
    lyrics: {
      title: '一百段一起看', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['参考给到一百段，答得越来越好看', 'Trivia 涨六点，自然问题三点五不慢'],
        ['一百段拼一起，算力平方往上飙', '编码各读各的，解码再一起瞧'],
        ['解码器里融合，名字就是方法', '单独编码，合起来回答'],
        ['只会抄答案的，十几段就封顶', '生成式会拼线索，段越多它越带劲'],
        ['自然问题榜上，五十一点四领先', 'RAG 四十四点五，DPR 四十一点五靠边'],
        ['参考资料给足了，一次能读的有限', '读过的能不能记住，接着往下看'],
      ],
    },
  },

  {
    id: 'memorizing-transformers', album: 'rag', ep: 4, source: 'handwritten',
    title_zh: '给注意力配个记忆库', title_en: 'Memorizing Transformers',
    arxiv: '2203.08913', year: 2022, venue: 'ICLR 2022', org: 'Google',
    authors: 'Yuhuai Wu, Markus N. Rabe, DeLesley Hutchins 等',
    score: 8.9, tags: ['long-context', 'memory', 'knn-attention'], likes: 28000,
    evidence: '给注意力外挂一个不回传梯度的大记忆库。',
    motivation: '注意力窗口短，长文里靠前定义的函数、人名、引理都看不见。',
    method: '一层注意力加上 kNN 检索，可查外部记忆里存着的旧键值对。',
    result: '困惑度随记忆增大下降但收益递减，小模型追平 5 倍参数的模型。',
    conclusion: '记忆不回传梯度，所以能做得很大，还能补装到现成模型上。',
    teaser: { label: '下一集', title: '答案放中间就看不见', album: 'rag' },
    scenes: [
      S('hook', '模型读长文有个短板：只盯眼前 512 个 token，更早写了什么都看不见。Google 的办法：读过的先存着，要用再捞。', {
        kicker: '__album__', lines: ['读过的', '**先存着**', '要用再捞'],
        sub: '2022 · Google · ICLR 2022', badges: ['kNN 注意力', '记忆扩到 262K token', '不回传梯度'],
      }),
      S('compare', '普通注意力只看眼前这段，更早的看不见。这篇论文在靠近顶部的一层加了个外部记忆：读过的以键值对存进去，随时能捞。', {
        left: { label: '普通注意力', icon: '👀', items: ['只看眼前这段', '更早的，看不见'] },
        right: { label: '外挂记忆库', icon: '🗄️', items: ['存下读过的键值对', '随时捞回来用', '记忆不回传梯度'] },
      }),
      S('flow', '怎么捞？拿当前的查询，去记忆库做近似最近邻搜索，捞出最像的 32 条，再和眼前内容合并。搜得不全也没关系。', {
        nodes: ['📖 算出当前查询', '🗄️ 外部记忆库', '🔎 捞出最像的 32 条', '⚖️ 与眼前内容合并'],
      }),
      S('takeaway', '关键一步：梯度不往记忆里传，旧内容不用重算，记忆就能做得很大。数学论文数据上，扩到 262K 个 token，困惑度还在降。', {
        label: '关键一步', text: '记忆**不回传梯度**\n所以能做得**很大**', sub: '单块 TPU · 记忆扩到 262K token',
      }),
      S('counter', '效果：带 8K 记忆的小模型，困惑度追平参数量 5 倍的大模型。预训练好的模型也能补装：微调 10 万步，差距全部补齐。', {
        pre: '带 8K 记忆的小模型', value: 5, unit: '×', label: '追平 5 倍参数的大模型',
        sub: '预训练好的模型，微调 10 万步也能补齐差距',
      }),
      S('bullets', '那它到底在捞什么？作者翻了检索记录：多是函数名、变量名、人名这类少见的词；数学证明里，它专门回头找前面定义的引理。', {
        items: [
          { icon: '🏷️', title: '少见的词', desc: '人名、引用、函数名' },
          { icon: '💻', title: '代码', desc: '前面定义的函数和变量' },
          { icon: '📐', title: '数学证明', desc: '回头找前面定义的引理' },
        ], note: '手动检查 10 个引理预测，8 次找对了定义',
      }),
      S('outro', '读过的，它记住了。可反过来，一次塞给它几十篇文档，每一篇都看得一样仔细吗？下一篇：Lost in the Middle。', { teaser: 'lost-in-the-middle' }),
    ],
    lyrics: {
      title: '先存着，要用再捞', style: 'Trap · 100 BPM', bpm: 100, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['注意力窗口短，读完后面忘前面', '读过的先存起来，别让它走远'],
        ['用近似最近邻，去记忆库里捞一捞', '最像的三十二条，和眼前内容合好'],
        ['梯度不往记忆传，存一次就够', '记忆做得越大，读起长文越不发愁'],
        ['带八 K 记忆的小模型，不声不响', '追平五倍参数的大模型，一点不慌'],
        ['函数、变量、引理，捞的都是旧定义', '读过的不会白读，需要时就翻出来救急'],
        ['现成的预训练模型，也能补装记忆', '微调十万步，差距补齐不费力'],
      ],
    },
  },

  {
    id: 'lost-in-the-middle', album: 'rag', ep: 5, source: 'handwritten',
    title_zh: '答案放中间，模型就看不见', title_en: 'Lost in the Middle: How Language Models Use Long Contexts',
    arxiv: '2307.03172', year: 2023, venue: 'TACL 2023', org: 'Stanford University',
    authors: 'Nelson F. Liu, Kevin Lin, John Hewitt 等',
    score: 9.4, tags: ['long-context', 'evaluation', 'position-bias'], likes: 46000,
    evidence: '答案放开头结尾都行，放中间模型就看不见。',
    motivation: '模型号称能读很长的上下文，却没人系统测过它用得好不好。',
    method: '给 10 到 30 篇文档，只挪动含答案那篇的位置，观察正确率。',
    result: '20 篇下 GPT-3.5：放开头 75.8%，中间 53.8%，不到闭卷 56.1%。',
    conclusion: '性能随答案位置呈 U 形，评估长上下文必须考虑位置。',
    teaser: { label: '下一集', title: '该查才查的 Self-RAG', album: 'rag' },
    scenes: [
      S('hook', '同一批资料，答案放开头，模型答得不错；挪到中间，正确率掉 20 多个点，甚至比不给资料还差。', {
        kicker: '__album__', lines: ['答案一放到', '**中间**', '模型就看不见'],
        sub: '2023 · Stanford · TACL 2023', badges: ['U 形曲线', 'GPT-3.5-Turbo', '20 篇文档'],
      }),
      S('flow', '斯坦福做了个干净的实验：给模型一个问题，再给 20 篇维基段落，只有一篇有答案。然后只改一件事：把有答案那篇挪来挪去。', {
        nodes: ['❓ 一个问题', '📚 20 篇，1 篇有答案', '🔀 只挪这一篇', '📊 看正确率怎么变'],
        note: '多文档问答 · 10 / 20 / 30 篇文档',
      }),
      S('bars', 'GPT-3.5 的成绩：答案在第 1 篇，75.8%；挪到第 10 篇，53.8%；放到最后一篇，回到 63.2%。一条 U 形曲线。', {
        title: 'GPT-3.5 · 答案放在第几篇', bars: [
          { label: '第 1 篇', note: '75.8%', value: 100 },
          { label: '第 10 篇 · 中间', note: '53.8%', value: 71 },
          { label: '第 20 篇 · 末尾', note: '63.2%', value: 83 },
        ],
      }),
      S('counter', '不给文档、全凭记忆，它有 56.1%；只给那一篇有答案的文档，能到 88.3%。资料明明在手边，却因为放错了位置，用不上。', {
        pre: 'GPT-3.5-Turbo', value: 88.3, decimals: 1, unit: '%', label: '只给有答案的那一篇',
        sub: '闭卷 56.1% · 20 篇且答案在中间时 53.8%',
      }),
      S('bullets', '扎心的是，让模型在一堆键值对里查一个键，纯字面匹配，放中间照样会错。问答里，加长过窗口的模型也是首尾好、中间差。', {
        items: [
          { icon: '🔑', title: '连查字典都会错', desc: '键值检索：只做精确匹配，放中间也错' },
          { icon: '📏', title: '长窗口不等于会用', desc: '加长过窗口的模型，同样首尾好、中间差' },
          { icon: '🧠', title: '「序列位置效应」', desc: '人记列表，也是首尾记得牢' },
        ], note: '心理学里叫首因效应和近因效应',
      }),
      S('takeaway', '所以，多给资料未必有用。真实问答里，检索文档从 20 篇加到 50 篇，GPT-3.5 只多对约 1.5 个百分点。作者的提醒：最相关的放最前。', {
        label: '实用提醒', text: '资料不是越多越好\n**放在哪**也很重要', sub: '把最相关的排在最前面',
      }),
      S('outro', '那能不能让模型自己拿主意：什么时候该查资料，查回来的东西靠不靠谱？下一篇：Self-RAG。', { teaser: 'self-rag' }),
    ],
    lyrics: {
      title: '看不见中间', style: 'Synthwave · 96 BPM', bpm: 96, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['二十篇文档，答案只有一篇', '挪到不同位置，正确率就变脸'],
        ['放开头，放结尾，答得又快又准', '一挪到中间，掉得比闭卷还狠'],
        ['Lost in the middle，看不见中间', '首尾记得牢，中间像隔了一层帘'],
        ['不给文档，它闭卷也有五十六点一', '只给对的一篇，八十八点三没问题'],
        ['查个键值都翻车，长窗口也没用', '人记列表也这样，首尾最出众'],
        ['资料不是越多越好，放哪儿很重要', '最相关的排前面，中间别放宝'],
      ],
    },
  },

  {
    id: 'self-rag', album: 'rag', ep: 6, source: 'handwritten',
    title_zh: '该查才查，写完自查', title_en: 'Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection',
    arxiv: '2310.11511', year: 2023, venue: 'ICLR 2024', org: 'University of Washington / Allen Institute for AI',
    authors: 'Akari Asai, Zeqiu Wu, Yizhong Wang 等',
    score: 9.3, tags: ['rag', 'self-reflection', 'factuality'], likes: 39000,
    evidence: '模型自己决定何时检索，写完还给自己打分。',
    motivation: '传统 RAG 不问需不需要就检索，还会用上跑题的段落。',
    method: '用四种反思 token，让模型学会按需检索，并评价证据和自身输出。',
    result: '7B 和 13B 模型在多个任务上超过 ChatGPT 及其检索增强版本。',
    conclusion: '检索和自查都能训进模型，推理时还能调节检索频率。',
    teaser: { label: '下一集', title: '先画地图，再答全貌', album: 'rag' },
    scenes: [
      S('hook', '给 ChatGPT 加上检索，准确率不升反降：事实核查任务上，从 70.1 掉到 54.7。查资料不是越多越好，得该查才查。', {
        kicker: '__album__', lines: ['**该查**才查', '写完再自查'],
        sub: '2023 · 华盛顿大学 · ICLR 2024', badges: ['反思 token', '7B / 13B', '按需检索'],
      }),
      S('compare', '传统 RAG 不管需不需要，每次都查一堆塞进来，跑题也照用。Self-RAG 让模型自己判断：查不查，查的靠谱吗，写的有依据吗。', {
        left: { label: '传统 RAG', icon: '📥', items: ['不问需不需要，每次都查', '固定塞回几段', '跑题的也照用'] },
        right: { label: 'Self-RAG', icon: '🪞', items: ['先判断：要不要查', '查回来的先打分', '写完再给自己打分'] },
      }),
      S('quad', '怎么学会？给词表加四个特殊记号，叫反思 token。模型每写一句就给自己打分，分低的候选直接淘汰。', {
        label: '四种反思 token', show: 4, cards: [
          { k: 'Retrieve', t: '这一句，要不要查资料？' },
          { k: 'IsRel', t: '查到的，和问题相关吗？' },
          { k: 'IsSup', t: '写的这句，有依据吗？' },
          { k: 'IsUse', t: '回答有用吗？五档打分' },
        ],
      }),
      S('flow', '训练分三步：请 GPT-4 当老师标一批反思 token；蒸馏出一个批评者模型；再用它给语料插满记号，教会生成器。', {
        nodes: [
          { sub: 'GPT-4 当老师', text: '🎓 先标一批' },
          { sub: '蒸馏', text: '🧐 训出批评者模型' },
          { sub: '插满反思 token 后照着学', text: '✍️ 训练生成器' },
        ], note: '批评者和 GPT-4 的判断，多数类别超九成一致',
      }),
      S('counter', '回到开头：ChatGPT 不查 70.1，加检索掉到 54.7。Self-RAG 的 7B 小模型，72.4。冷知识问答上，它也赢了加检索的 ChatGPT。', {
        value: 72.4, decimals: 1, unit: '%', label: '事实核查 · Self-RAG 7B',
        sub: 'ChatGPT 不查 70.1% · 加检索 54.7%',
      }),
      S('bullets', '好处很实在：该查时查得准，每句能附上出处，查多查少也能调。不过作者承认，它仍会写出引用撑不住的句子。', {
        items: [
          { icon: '🎛️', title: '检索频率可调', desc: '一个阈值，想多查少查都行' },
          { icon: '📌', title: '每句都给出处', desc: '引用精确率也更高' },
          { icon: '⚠️', title: '作者承认', desc: '仍可能写出引用撑不住的句子' },
        ],
      }),
      S('outro', '有些问题没有唯一答案，比如「这批资料整体讲了什么」。检索几段片段答不了。怎么办？下一篇：GraphRAG。', { teaser: 'graphrag' }),
    ],
    lyrics: {
      title: '该查才查', style: 'Future Bass · 94 BPM', bpm: 94, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['不管问什么，先塞几段再说话', '写首诗也查百科，跑题了也不管它'],
        ['加四个记号，边写边打分', '查不查，相关吗，有据吗，真不真'],
        ['请 GPT-4 当老师，给语料插标签', '批评者学会打分，生成器跟着练'],
        ['该查才查，写完再自查', '反思 token 一打，跑题的全拿下'],
        ['事实核查这一关，不查七十点一还算像样', '一加检索五十四点七，越帮越忙'],
        ['Self-RAG 七 B，七十二点四到位', '该查才查，该自查就自查，不白费'],
      ],
    },
  },

  {
    id: 'graphrag', album: 'rag', ep: 7, source: 'handwritten',
    title_zh: '先画地图，再答全貌', title_en: 'From Local to Global: A Graph RAG Approach to Query-Focused Summarization',
    arxiv: '2404.16130', year: 2024, venue: 'arXiv 2024', org: 'Microsoft',
    authors: 'Darren Edge, Ha Trinh, Newman Cheng 等',
    score: 9.0, tags: ['graphrag', 'knowledge-graph', 'summarization'], likes: 34000,
    evidence: '先建知识图谱再回答，专治「整体讲了什么」。',
    motivation: '「资料整体讲了什么」这类全局问题，检索几段片段答不了。',
    method: '大模型先建实体图谱、给各社区写摘要，回答时各摘要先答再汇总。',
    result: '全面性和多样性都大幅胜过向量 RAG，但直接性不如它。',
    conclusion: '全局问题要先建索引；代价是索引贵，且只在两个语料上验证过。',
    teaser: { label: '下一集', title: '一口气读两百万 token', album: 'rag' },
    scenes: [
      S('hook', '问 AI：这批资料主要讲了什么？普通 RAG 当场卡壳，因为它只会检索回几小段。微软的办法：先通读，画张地图。', {
        kicker: '__album__', lines: ['整份资料', '讲了**什么**？'],
        sub: '2024 · Microsoft', badges: ['知识图谱', '社区摘要', 'Map-Reduce'],
      }),
      S('compare', '普通 RAG 像钓鱼：抛出问题，钓回几段最像的。可「主要主题是什么」这种问题，答案散在各处，钓哪段都不对。GraphRAG 改成织网。', {
        left: { label: '向量 RAG', icon: '🎣', items: ['找和问题最像的几段', '适合「谁、何时、多少」', '答不了「全貌」问题'] },
        right: { label: 'GraphRAG', icon: '🕸️', items: ['先建知识图谱', '按社区写摘要', '汇总后再回答'] },
      }),
      S('flow', '第一步建索引：资料切成小块，让大模型逐块抽出实体和关系，连成知识图谱；再把图谱切成一个个社区，各写一份摘要。', {
        nodes: ['📄 资料切成小块', '🧠 抽出实体和关系', '🕸️ 连成知识图谱', '👥 切成社区写摘要'],
        note: '社区检测用 Leiden 算法 · 摘要自底向上',
      }),
      S('chain', '回答分两步：每个社区摘要各答一版，再打个有帮助程度的分；零分的丢掉，剩下的汇总成最终答案。', {
        nodes: ['🗺️ 各答一版', '💯 打分', '🧹 丢掉 0 分的', '📦 汇总答案'], label: '回答：Map → Reduce',
      }),
      S('counter', '效果：两个百万 token 量级的语料，由另一个大模型当裁判。比全面性，GraphRAG 对普通 RAG 的胜率都在七成以上。', {
        pre: '大模型当裁判 · 两两对比', value: 72, unit: '% 以上', label: '全面性胜率 · 对向量 RAG',
        sub: '播客、新闻两个语料，各档都在 72%~79%',
      }),
      S('bullets', '代价也明摆着：给播客语料建索引，就跑了 281 分钟。作者也坦承，论回答直接不如普通 RAG；而且只在两个语料上验证过。', {
        items: [
          { icon: '🐢', title: '建索引很贵', desc: '播客语料，建索引 281 分钟' },
          { icon: '🎯', title: '不够直接', desc: '「直接性」一项，输给普通 RAG' },
          { icon: '🧪', title: '只验证了两个语料', desc: '各约百万 token，裁判是大模型' },
        ],
      }),
      S('outro', '一句话：局部找片段，全局看地图。可模型一次能读的终究有限，能不能不换模型，把窗口拉到 200 万 token？下一篇：LongRoPE。', { teaser: 'longrope' }),
    ],
    lyrics: {
      title: '先画地图', style: 'Phonk · 104 BPM', bpm: 104, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['问整份资料讲了啥，普通 RAG 卡壳', '只会钓回几段，全貌它没辙'],
        ['让大模型通读，抽实体连成图谱', '切成一个个社区，摘要一层层往上铺'],
        ['问题进来，每个社区各答一份', '没帮助的丢掉，汇总成最终结论'],
        ['局部找片段，全局看地图', 'GraphRAG 一出手，主题不再模糊'],
        ['大模型当裁判，先比谁更全面', '胜率七成以上，一路领先'],
        ['建索引两百八十一分钟，钱包得备好', '论直接不如普通 RAG，作者自己招了'],
      ],
    },
  },

  {
    id: 'longrope', album: 'rag', ep: 8, source: 'handwritten',
    title_zh: '一口气读两百万 token', title_en: 'LongRoPE: Extending LLM Context Window Beyond 2 Million Tokens',
    arxiv: '2402.13753', year: 2024, venue: 'ICML 2024', org: 'Microsoft Research',
    authors: 'Yiran Ding, Li Lyna Zhang, Chengruidong Zhang 等',
    score: 9.1, tags: ['long-context', 'rope', 'position-encoding'], likes: 31000,
    evidence: '不动模型主体，把上下文窗口拉到 2048K token。',
    motivation: 'LLaMA2 的窗口只有 4096 个 token，直接外推到更长会性能大掉。',
    method: '搜索各维度不均匀的插值系数，微调到 256K，再插值到 2048K。',
    result: '只微调 1000 步，4K 到 2048K 的找密码准确率不低于 90%。',
    conclusion: '不换模型就能拥有超长窗口，短文本成绩也能调回来。',
    teaser: { label: '明天见', title: '先找证据，再开口', album: 'rag' },
    scenes: [
      S('hook', 'LLaMA2 一次只能读 4096 个 token。微软不动模型主体，把窗口拉到超过 200 万 token，微调只用 1000 步。', {
        kicker: '__album__', lines: ['窗口从 4K', '拉到 **2048K**'],
        sub: '2024 · Microsoft · ICML 2024', badges: ['只微调 1000 步', '找密码准确率 ≥ 90%', '短文本也保住'],
      }),
      S('compare', '难在哪？窗口外的位置模型没见过，硬拉长会乱。常见办法叫位置插值：把新位置按比例压回见过的范围。LongRoPE 说：别一刀切。', {
        left: { label: '硬拉长', icon: '💥', items: ['新位置没见过', '数值乱掉，难收敛', '超长文本也太少'] },
        right: { label: '位置插值', icon: '🗜️', items: ['把新位置压回见过的范围', 'LongRoPE：别一刀切'] },
      }),
      S('bullets', '他们发现两种不均匀：每个维度该压的程度不一样；越靠前的位置，越该少压。这些系数靠进化搜索，不微调就能先拉长 8 倍。', {
        items: [
          { icon: '📐', title: '维度不同，压得不同', desc: '每个维度，各找各的系数' },
          { icon: '📍', title: '位置不同，压得不同', desc: '越靠前的位置，越少压' },
          { icon: '🧬', title: '系数靠进化搜索', desc: '不微调就能先拉长 8 倍' },
        ],
      }),
      S('flow', '然后两步走：先搜系数，微调 1000 步到 256K；再重搜一次，直接拉到 2048K，不用再训练。', {
        nodes: ['🔍 按 256K 搜系数', '🔧 微调 1000 步', '🔍 再搜一次系数', '🚀 拉到 2048K'],
        note: '训练文本长度不超过 256K',
      }),
      S('counter', '怎么证明真读进去了？把五位数密码藏进长文让它找。别的模型过了 128K 就找不到，它从 4K 到 2048K，准确率都在 90% 以上。', {
        pre: '把五位数的密码藏进长文', value: 90, unit: '% 以上', label: '找密码准确率 · LLaMA2',
        sub: '4K → 2048K 全程 ≥ 90%',
      }),
      S('takeaway', '窗口拉长后，短文本会变笨，所以又做了一次回调。不过 Mistral 版到 2048K 时，找密码只剩六成。', {
        label: '短板也在', text: '窗口拉到 2048K\n**短文本**也别落下', sub: 'Mistral 版到 2048K 时，掉到 60%',
      }),
      S('outro', '八集看完一条线：先学会找证据，再学会管住证据，最后把窗口撑大。检索增强这条路，还在往前走。关注追更。', { teaser: null }),
    ],
    lyrics: {
      title: '一口气读到两百万', style: 'Lo-fi 说唱 · 94 BPM', bpm: 94, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['窗口只有四 K，读不了长文章', '一拉拉到 2048K，两百万 token 在望'],
        ['位置插值像压缩，把新位置往回挤', '每个维度压多少，不该一刀切到底'],
        ['先搜系数，微调一千步', '再搜一次，两百万不用再苦读'],
        ['LongRoPE，把窗口一路拉长', '长文找密码九成，短文本也不慌'],
        ['五位数的密码，藏进长文里', '别的模型过了 128K，就再也找不着你'],
        ['Mistral 撑到 1800K，最后掉到六十', '窗口越拉越长，考验才刚刚开始'],
      ],
    },
  },
]);
