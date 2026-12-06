/* ============================================================
 * 宇宙狗 · 星球「更小、更快、更省」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * 解说和画面里的数字均取自论文原文（arXiv 编号见各集 arxiv 字段）。
 * ============================================================ */

addAlbum({
  id: 'efficient', title: '更小、更快、更省', sub: '微调、压缩、加速：人人跑得起的大模型',
  color: '#C9D3EA', color2: '#F2F6FF', ink: '#0B1224',
  planet: ['#EAF0FF', '#8794B8', '#0D1329'],
  blurb: 'LoRA、蒸馏、FlashAttention、MoE、Mamba：把大模型塞进一张显卡。',
});

addEpisodes([
  {
    // 1910.01108：小 40% / 快 60% / 保留 97%；参数 110M → 66M；iPhone 7 Plus 快 71%、207 MB；8 块 V100 约 90 小时
    id: 'distilbert', album: 'efficient', ep: 1, source: 'handwritten',
    title_zh: '砍掉四成，几乎不变笨', title_en: 'DistilBERT, a distilled version of BERT: smaller, faster, cheaper and lighter',
    arxiv: '1910.01108', year: 2019, venue: 'NeurIPS 2019 Workshop', org: 'Hugging Face',
    authors: 'Victor Sanh, Lysandre Debut, Julien Chaumond 等',
    score: 9.0, tags: ['distillation', 'bert', '轻量化'], likes: 36000,
    evidence: '把 BERT 砍掉四成参数，保住 97% 的本事，速度快六成。',
    motivation: 'BERT 这类大模型动辄上亿参数，手机等边缘设备跑起来很吃力，训练的能耗也不低。',
    method: '让层数减半的学生在预训练阶段模仿老师，同时用蒸馏、掩码语言建模和余弦距离三种损失训练。',
    result: '模型比 BERT 小 40%、快 60%，GLUE 上保住 97% 的表现；在 iPhone 7 Plus 上比 BERT 快 71%，模型 207 MB。',
    conclusion: '在预训练阶段蒸馏，得到的是通用的轻量模型，而不只是单个任务的小模型；它也成了边缘设备的可行选项。',
    scenes: [
      S('hook', '把 BERT 砍掉四成，本事还能留住九成七？2019 年，Hugging Face 靠一招「蒸馏」做到了。', {
        kicker: '__album__', lines: ['给 **BERT**', '蒸一份小杯的'], sub: '2019 · Hugging Face · DistilBERT', badges: ['小 40%', '快 60%', '保住 97%'],
      }),
      S('compare', '蒸馏听着玄乎，其实就是让小模型拜师。老师填一个空，不只报出答案，还把每个候选词有几成把握，一股脑告诉学生。', {
        left: { label: '普通训练', icon: '📝', items: ['只看标准答案', '对就是对，错就是错'] },
        right: { label: '蒸馏', icon: '🎓', items: ['老师给出全部候选的概率', '连「陪跑的答案」也学'] },
      }),
      S('flow', '以前也有人蒸馏，但大多是针对单个任务，教出个「专科生」。他们偏在预训练阶段就蒸，教出一个「全科生」，之后想干什么再微调。', {
        nodes: ['🎓 老师：BERT', '📄 海量无标注文本', '🧪 预训练时边蒸边学', '✨ 通用的 DistilBERT'], note: '不用等下游任务，先把通用的本事蒸进来',
      }),
      S('bullets', '学生怎么搭？从老师身上隔层取一层，层数减半。训练时同时盯三样：像老师、会填空，连内部向量的方向也跟老师对齐。', {
        items: [
          { icon: '🧬', title: '隔层继承', desc: '层数减半，从老师初始化' },
          { icon: '🎯', title: '三重损失', desc: '像老师、会填空、方向对齐' },
        ],
      }),
      S('counter', '考一考就知道了：九项语言理解测试，小模型保住了老师九成七的表现。参数从 1.1 亿降到 6600 万。', {
        value: 97, unit: '%', label: '保住 BERT 的语言理解能力', sub: 'GLUE 九项任务 · 参数 1.1 亿 → 6600 万',
      }),
      S('takeaway', '更实在的是它能装进手机。在一台 iPhone 7 Plus 上，它比 BERT 快了 71%，整个模型两百多兆。', {
        label: '能装进口袋', text: '手机上比 BERT\n快 **71%** · 模型 207 MB', sub: '训练也便宜：8 块 V100，约 90 小时',
      }),
      S('outro', '小模型省了推理的账，可新问题跟着来：每来一个新任务，还得把整个模型复制一份重新微调。能不能只动一丁点参数？下一篇：LoRA。', { teaser: 'lora' }),
    ],
    lyrics: {
      title: '小模型拜师', style: 'Chill Pop · 88 BPM', bpm: 88, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['大模型胖得跑不动，手机直冒汗', '砍掉四成再上路，轻巧又灵便'],
        ['老师交出一整张，概率的答卷', '连陪跑的词也不藏，全教给你看'],
        ['蒸馏蒸馏，拜师就拜在预训练', '九成七的本事，六成的身段'],
        ['不等下游的任务，预训练就蒸它一遍', '隔一层取一层，学生站上讲台前面'],
        ['手机上一跑，快了七成一不一般', '两百多兆的身板，塞进口袋不算难'],
      ],
    },
  },

  {
    // 2106.09685：可训练参数少 10,000 倍 / 显存少 3 倍；r = 1 或 2，d 高达 12,288；350GB → 35MB；100 个约 354GB vs 约 35TB；1.2TB → 350GB；快 25%
    id: 'lora', album: 'efficient', ep: 2, source: 'handwritten',
    title_zh: '微调只训万分之一', title_en: 'LoRA: Low-Rank Adaptation of Large Language Models',
    arxiv: '2106.09685', year: 2021, venue: 'ICLR 2022', org: 'Microsoft',
    authors: 'Edward J. Hu, Yelong Shen, Phillip Wallis 等',
    score: 9.7, tags: ['lora', '微调', 'peft'], likes: 72000,
    evidence: '冻结大模型，只训两个小矩阵：可训练参数少一万倍，显存省三倍。',
    motivation: '全量微调要为每个任务存一整套参数，GPT-3 这种千亿级模型根本存不起、部署不起。',
    method: '冻结预训练权重，在旁边并上一对低秩矩阵，用它们的乘积表示权重的改动量，微调时只训练这对小矩阵。',
    result: '在 GPT-3 175B 上，可训练参数减少一万倍，训练显存从 1.2TB 降到 350GB，效果与全量微调持平或更好。',
    conclusion: '微调带来的权重改动其实很低秩，一对小矩阵就够；一个共享的底座可以挂上许多任务专属的小插件。',
    scenes: [
      S('hook', '想给 GPT-3 做微调？每做一个任务，就得复制一份 1750 亿参数的模型。微软说：大模型一个字都别动，只训旁边两个小矩阵。', {
        kicker: '__album__', lines: ['大模型', '**一个字都别动**'], sub: '2021 · Microsoft · LoRA', badges: ['可训练参数 ÷10,000', '显存 ÷3', '不掉点'],
      }),
      S('flow', '凭什么这么省？他们的猜想是：微调虽然动静大，权重的「改动量」其实很简单，两个瘦长的矩阵一乘就能表示。', {
        nodes: ['🧊 原权重 · 冻结', '➕ 旁边并上 A 和 B', '✖️ A × B = 改动量', '🔥 只训练 A 和 B'], note: '秩 r = 1 或 2 就够',
      }),
      S('counter', '有多简单？GPT-3 里的权重矩阵，满配有一万两千二百八十八维；LoRA 在中间只留一维或两维的窄通道，就够用了。', {
        pre: 'GPT-3 的权重矩阵，满配的维度', value: 12288, label: '满配有这么大', sub: 'LoRA 的秩 r = 1 或 2 就够',
      }),
      S('bullets', '好处马上就来。每个任务只存一个小插件：原来 350 GB，现在 35 MB。推理时还能把小矩阵加回去，一点不耽误速度。', {
        items: [
          { icon: '🔌', title: '小插件', desc: '每个任务 35 MB，原来 350 GB' },
          { icon: '🧩', title: '可合并', desc: '加回原权重，推理零延迟' },
          { icon: '📚', title: '一百个任务', desc: '约 354 GB，原来约 35 TB' },
        ],
      }),
      S('compare', '省了这么多，效果呢？从 BERT 系模型到 GPT-3，LoRA 都和全量微调打平，有的还更好。在 GPT-3 上，可训练参数少了整整一万倍。', {
        left: { label: '全量微调', icon: '🐘', items: ['每个任务动用全部参数'] },
        right: { label: 'LoRA', icon: '🐭', items: ['可训练参数少 10,000 倍', '效果持平或更好'] },
      }),
      S('takeaway', '训练时的显存，也从 1.2 TB 降到了 350 GB。这意味着以前租不起的机器，现在租得起了。', {
        label: '训练显存', text: '1.2 TB\n降到 **350 GB**', sub: 'GPT-3 175B · 训练还快了四分之一',
      }),
      S('outro', '微调的账省了，可模型本身还是个庞然大物，每个字都要过一遍全部参数。能不能参数照加、计算不加？下一篇：Switch Transformer。', { teaser: 'switch-transformer' }),
    ],
    lyrics: {
      title: '一万倍', style: 'Future Bass · 102 BPM', bpm: 102, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['一千七百五十亿，一动也不动', '两个小矩阵相乘，改动装在其中'],
        ['秩只取一或二，照样能微调成功', '一万倍的精简，少得让人心动'],
        ['LoRA LoRA，插件随手换着用', '大模型纹丝不动，小矩阵立了大功'],
        ['每个任务三十五兆，轻轻松松', '一百个一起存，三个半 G 就够用'],
        ['全量微调的成绩，它照样能打平', '推理时一合并，速度照旧往前冲'],
      ],
    },
  },

  {
    // 2101.03961：k=1 路由；最高 7×；64 专家七分之一时间；1.6T / 2048 专家 / 395B；101 种语言；SQuAD 87.7 vs 89.6（论文只说 smaller，没给参数比，所以正文写定性）
    id: 'switch-transformer', album: 'efficient', ep: 3, source: 'handwritten',
    title_zh: '一个词，只找一个专家', title_en: 'Switch Transformers: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity',
    arxiv: '2101.03961', year: 2021, venue: 'JMLR 2022', org: 'Google',
    authors: 'William Fedus, Barret Zoph, Noam Shazeer',
    score: 9.2, tags: ['moe', '稀疏', 'scaling'], likes: 30000,
    evidence: '每个词只找一个专家，同样的算力，预训练最高快七倍。',
    motivation: '稠密模型每个输入都要用上全部参数，越大越贵；已有的混合专家又太复杂、通信贵、训练不稳。',
    method: '把 Transformer 的前馈层换成多个并列的专家，加一个路由器，每个 token 只发给一个专家，并用辅助损失保持负载均衡。',
    result: '同样计算资源下预训练速度最高提升七倍；64 个专家的模型用七分之一的时间追平 T5-Base；还训成了 1.6 万亿参数的模型。',
    conclusion: '参数量和计算量从此可以分开扩大：加参数不加算力。不过作者也发现，参数最多的模型未必样样更好。',
    scenes: [
      S('hook', '一个 1.6 万亿参数的模型，每读一个词，却只用得上其中很小的一部分。谷歌的招数：请一群专家，每个词只找一个。', {
        kicker: '__album__', lines: ['**1.6 万亿**参数', '每个词只请', '一位专家'], sub: '2021 · Google · Switch Transformer', badges: ['预训练最高快 7×', '同样的算力', '2048 位专家'],
      }),
      S('flow', '怎么做的？把 Transformer 里消化信息的前馈层复制成好多份，叫专家。再请一个路由器，把每个词分给最合适的那位。', {
        nodes: ['🔤 一个词进来', '🎲 路由器打分', '👉 选中一位专家', '🔧 只有它来处理', '➡️ 把结果送出去'], note: '每层都这样，每个词各走各的路',
      }),
      S('compare', '混合专家早就有了，只是以前每个词要找两位，又慢又容易训崩。Switch 做了个减法：只找一位。计算和通信都省了。', {
        left: { label: '以前的 MoE', icon: '👯', items: ['每个词找两位专家', '两位专家各算一遍', '容易训得不稳'] },
        right: { label: 'Switch', icon: '☝️', items: ['每个词只找一位', '计算和通信都更少', '训练更稳'] },
      }),
      S('loop', '可路由器容易偏心，得防着它把词都塞给同一位。于是加一条「负载均衡」的规矩：谁接的词少，就多分给它几个。', {
        nodes: ['⚖️ 看谁接的词多', '📈 冷清的加分', '🔀 重新分词', '🔁 下一个词'], note: '辅助损失：让各位专家的活儿一样多',
      }),
      S('counter', '效果有多猛？同样的算力，预训练速度最高快了七倍。64 位专家的版本，只用七分之一的时间，就追平了 T5-Base。', {
        value: 7, unit: '×', label: '预训练提速 · 同样的算力', sub: '64 位专家 · 七分之一的时间追平 T5-Base',
      }),
      S('takeaway', '它打开了一条新路：加专家就是加参数，算力几乎不变。一路加到两千多位专家，就是那个万亿模型。', {
        label: '参数算力分家', text: '专家随便加\n**算力几乎不变**', sub: '2048 位专家 · 1.6 万亿参数 · 101 种语言',
      }),
      S('compare', '不过作者自己也承认，参数最多不等于样样最好。万亿模型在一项问答测试上，反而输给了参数少得多的版本。', {
        left: { label: 'Switch-C · 1.6 万亿', items: ['SQuAD 87.7'] },
        right: { label: 'Switch-XXL · 3950 亿', icon: '👈', items: ['SQuAD 89.6', '参数少得多'] },
      }),
      S('outro', '路是省了，可注意力那张大表还在：文本越长，显存按平方往上涨。有没有办法别那么吃显存？下一篇：FlashAttention。', { teaser: 'flashattention' }),
    ],
    lyrics: {
      title: '每个词找一位专家', style: 'Trap · 100 BPM', bpm: 100, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['前馈层复制一排，专家各守一方', '路由器指路，一个词只找一位帮忙'],
        ['从前每个词找俩，计算跟着往上涨', '做减法只找一位，训练稳稳当当'],
        ['Switch Switch，专家尽管往里装', '算力原地不动，参数自己生长'],
        ['六十四位专家，只花七分之一时光', 'T5-Base 还在路上，它已经追平收场'],
        ['两千多位专家，凑出万亿的排场', '问答测试一比，小个子反而更风光'],
      ],
    },
  },

  {
    // 2205.14135：HBM 读写 40.3 → 4.4 GB；41.7 → 7.3 ms；FLOPs 66.6 → 75.2；BERT-large 快 15%；GPT-2 快 3×；上下文 4×、快 30%、困惑度好 0.7
    id: 'flashattention', album: 'efficient', ep: 4, source: 'handwritten',
    title_zh: '不是算得慢，是搬得慢', title_en: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness',
    arxiv: '2205.14135', year: 2022, venue: 'NeurIPS 2022', org: 'Stanford',
    authors: 'Tri Dao, Daniel Y. Fu, Stefano Ermon 等',
    score: 9.8, tags: ['attention', '长上下文', 'cuda'], likes: 58000,
    evidence: '注意力慢在搬运，不在计算：少读写显存，结果一字不差。',
    motivation: '自注意力的时间和内存随序列长度平方增长；近似注意力方法减少了计算量，却常常没有真正变快。',
    method: '把 Q、K、V 切成小块，从慢速显存搬进片上 SRAM，在片上分块完成 softmax 和矩阵乘，再用重算代替保存中间结果。',
    result: '显存读写大幅减少：GPT-2 medium 上一次注意力只读写 4.4GB，标准实现是 40.3GB；BERT-large 训练比 MLPerf 1.1 纪录快 15%。',
    conclusion: '关键不是少算，而是少搬：让算法「懂硬件」。作者认为这思路还能推广到注意力以外，代价是要手写 CUDA kernel。',
    scenes: [
      S('hook', '注意力为什么慢？大家都在想怎么少算一点。这篇论文说真凶是另一个：数据在显存里搬来搬去。算得更多，反而更快。', {
        kicker: '__album__', lines: ['注意力', '**不是算得慢**', '是搬得慢'], sub: '2022 · Stanford · FlashAttention', badges: ['Exact · 不做近似', 'GPT-2 训练快 3×', '内存线性增长'],
      }),
      S('compare', 'GPU 里有两级内存：显存大而慢，片上缓存小而快，速度差一个数量级。算力年年涨，内存没跟上，瓶颈就成了搬数据。', {
        left: { label: '显存 HBM', icon: '🏦', items: ['大，几十 GB', '相对慢'] },
        right: { label: '片上缓存 SRAM', icon: '⚡', items: ['一块 192 KB', '快一个数量级'] },
      }),
      S('chain', '标准算法算注意力，先把一张巨大的表写进显存，读出来做 softmax，再写回去，再读出来。序列越长，搬得越勤。', {
        nodes: ['📝 写入大表', '📖 读出', '⚙️ softmax', '📝 再写入', '📖 再读出'], label: '标准注意力 · 来回搬',
      }),
      S('flow', 'FlashAttention 换了个搬法：把查询、键、值切成小块，一块块搬进缓存，在里面一口气算完再写回去。那张大表全程不落地。', {
        nodes: ['✂️ Q、K、V 切块', '🚚 搬进高速缓存', '⚙️ 片上一次算完', '📤 只写回结果'], note: '反向传播时重算，不存中间结果',
      }),
      S('counter', '差多少？同一次注意力，标准实现读写 40.3 GB，FlashAttention 只要 4.4 GB。算得还多一些，用时却从 41.7 毫秒降到 7.3 毫秒。', {
        pre: 'GPT-2 medium · 同一次注意力计算的显存读写', value: 4.4, decimals: 1, unit: ' GB', label: 'FlashAttention', sub: '标准实现 40.3 GB · 用时 41.7 ms → 7.3 ms',
      }),
      S('bullets', '最要紧的是它没偷工减料：算的是精确注意力，结果和标准实现一样。放进训练，BERT-large 比当时的最快纪录还快 15%。', {
        items: [
          { icon: '🎯', title: '精确，不近似', desc: '结果和标准注意力相同' },
          { icon: '🏎️', title: 'BERT-large', desc: '训练比速度纪录快 15%' },
          { icon: '🚀', title: 'GPT-2', desc: '训练快三倍' },
        ],
      }),
      S('takeaway', '省下的显存，换成了更长的上下文。GPT-2 一次能读的字数拉长四倍，训练还是快三成，预测还更准。', {
        label: '显存换长度', text: '上下文拉长 **4×**\n训练还快 **30%**', sub: 'GPT-2 small · 困惑度还降低了 0.7',
      }),
      S('outro', '这一集没动模型，只动了「怎么算」。下一集更狠：每个数字都想少存一半，16 位砍到 8 位，行不行？', { teaser: 'llm-int8' }),
    ],
    lyrics: {
      title: '大表不落地', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['注意力为什么慢？不是算不完', '是一张大表进进出出，搬得人冒汗'],
        ['显存大而慢，缓存小而快得欢', '切成小块往里搬，一口气算完'],
        ['FlashAttention，少搬就能跑得远', '算的是精确注意力，结果一点不变'],
        ['四十点三 G 读写，四点四 G 办完', 'GPT-2 训练快三倍，BERT 快一成半'],
        ['一次读的字数，拉长了四倍看', '训练还快三成，预测更准不简单'],
      ],
    },
  },

  {
    // 2208.07339：内存减半；6.7B 相变；困惑度 12.45 / 14.59 / 19.08；离群值大到 20 倍；+600~1000% vs +0.1%；150k / 6 个维度 / 约 0.1%；99.9% 用 8 位；8×RTX 3090
    id: 'llm-int8', album: 'efficient', ep: 5, source: 'handwritten',
    title_zh: '几个怪数，差点毁了量化', title_en: 'LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale',
    arxiv: '2208.07339', year: 2022, venue: 'NeurIPS 2022', org: 'Facebook AI Research',
    authors: 'Tim Dettmers, Mike Lewis, Younes Belkada 等',
    score: 8.9, tags: ['quantization', 'int8', '推理'], likes: 24000,
    evidence: '权重压到 8 位，显存直接减半；难的是 67 亿参数以上别翻车。',
    motivation: '大模型推理太吃显存。此前的 8 位量化只在不到 3.5 亿参数的模型上研究过，更大的能不能不掉点还是悬案。',
    method: '向量级量化：给每个内积配一个独立的缩放常数；混合精度分解：把离群维度挑出来用 16 位算，其余用 8 位。',
    result: '1750 亿参数的模型转成 Int8 后无性能损失地推理；6.7B 起出现的离群值只占约 0.1% 的特征，却决定着表现。',
    conclusion: '量化失败不是因为位数不够，而是少数极端值把尺子撑大了。把离群值单独高精度处理，8 位就够用。',
    scenes: [
      S('hook', '大模型装不下？每个数从 16 位砍到 8 位，显存立减一半。可模型一大就翻车：过了 67 亿参数，普通 8 位量化会把模型压傻。', {
        kicker: '__album__', lines: ['16 位砍到', '**8 位**'], sub: '2022 · Facebook AI Research · LLM.int8()', badges: ['显存减半', '1750 亿参数不掉点', '67 亿是个坎'],
      }),
      S('bars', '翻车现场：模型一路放大，用最普通的 8 位量化，到了 130 亿参数，反而比 67 亿时更傻。', {
        title: '8 位量化后的困惑度（越低越好）', bars: [
          { label: '32 位 · 130 亿', note: '12.45', value: 65 },
          { label: 'Int8 · 67 亿', note: '14.59', value: 77 },
          { label: 'Int8 · 130 亿', note: '19.08', value: 100 },
        ],
      }),
      S('takeaway', '为什么？顺着查，发现了「离群值」：模型一大，某几个维度里冒出巨数，最大比别处大到 20 倍。', {
        label: '真凶：离群值', text: '模型一大\n某几个维度冒出**巨数**', sub: '幅度最大比别的维度大到 20 倍',
      }),
      S('chain', '量化是一把尺子量所有数。被巨数一撑，刻度变粗，其余的数全被舍成了零。', {
        nodes: ['巨数撑大范围', '刻度变粗', '小数被舍成零'], label: '一把尺子量所有数',
      }),
      S('compare', '这些怪数还特别重要。有个指标叫困惑度，模型越懵它越高。把怪数清零，它涨 600% 到 1000%；随机抹掉同样多的维度，只涨 0.1%。', {
        left: { label: '清零离群维度', icon: '💥', items: ['困惑度暴涨 600% 到 1000%', '注意力也乱了'] },
        right: { label: '随机清零同样多的维度', icon: '🍃', items: ['困惑度只升 0.1%', '几乎没感觉'] },
      }),
      S('counter', '它们有多少？67 亿参数的模型里，一段文字就有约 15 万个，可只挤在 6 个维度里，约占全部特征的 0.1%。', {
        value: 150000, unit: ' 个', label: '一段文字里的离群值', sub: '67 亿参数模型 · 只落在 6 个维度 · 约占 0.1%',
      }),
      S('flow', '解法来了：把这少数怪维度单独拎出来，照旧用 16 位算；其余 99.9% 的数用 8 位，各算各的，最后加在一起。', {
        nodes: ['🔍 找出离群维度', '🧮 这些用 16 位算', '🔢 其余用 8 位算', '➕ 两部分加起来'], note: '向量级量化 + 混合精度分解 = LLM.int8()',
      }),
      S('takeaway', '这么一拆，1750 亿参数的模型转成 8 位，效果一点不掉。一台插着 8 张 3090 的服务器就能跑。', {
        label: 'Int8 的结果', text: '1750 亿参数转成 8 位\n**效果一点不掉**', sub: '局限：67 亿参数以下，量化开销反而拖慢推理',
      }),
      S('outro', '8 位能保住效果，那就再狠一点：3 位、4 位行不行？直接四舍五入肯定不行。下一篇：GPTQ。', { teaser: 'gptq' }),
    ],
    lyrics: {
      title: '几个怪数', style: 'Trap · 92 BPM', bpm: 92, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['每个数十六位，砍成八位存下', '显存省了一半，大模型笑开了花'],
        ['模型一大就翻车，越压越是傻', '顺着查下去，几个怪数大得可怕'],
        ['十五万个离群值，挤在六个维度啦', '只占千分之一，别的数都不大'],
        ['Int8 Int8，怪数单独留下', '那几个用十六位，其余八位算完它'],
        ['一千七百五十亿，八位照样拿下', '八张 3090 一台机，大模型到了家'],
      ],
    },
  },

  {
    // 2210.17323：约 4 GPU 小时；OPT-175B 4.2h；困惑度 8.34 / 8.37 / 10.54；3 位 7.3e3 vs 8.68；63GB；5 张 80GB → 1 张 A100；230ms → 71ms（3.24×）
    id: 'gptq', album: 'efficient', ep: 6, source: 'handwritten',
    title_zh: '3 位量化，精度几乎不丢', title_en: 'GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers',
    arxiv: '2210.17323', year: 2022, venue: 'ICLR 2023', org: 'IST Austria / ETH Zurich',
    authors: 'Elias Frantar, Saleh Ashkboos, Torsten Hoefler 等',
    score: 9.2, tags: ['quantization', 'int4', '推理'], likes: 31000,
    evidence: '不用重训，约四个 GPU 小时把 1750 亿参数模型压到 3 或 4 位。',
    motivation: '千亿级模型的权重用 16 位存也要三百多 GB；重新训练来量化太贵，而简单的四舍五入在低位宽下会毁掉精度。',
    method: '逐层量化，每量化一个权重，就按二阶信息调整同行未量化的权重来补偿误差，并用批量更新和 Cholesky 分解提速、稳数值。',
    result: 'OPT-175B 量化到 4 位只损失 0.03 困惑度，直接四舍五入则掉 2.2；3 位模型约 63GB，能装进一张 80GB 的 A100。',
    conclusion: '压到 3 或 4 位不用重新训练，聪明地舍入并补偿误差就够。代价是当时缺少混合精度硬件，乘法本身并没有变快。',
    scenes: [
      S('hook', '8 位没掉点，那 3 位、4 位呢？直接四舍五入，3 位基本就废了。GPTQ 说：找对方法，1750 亿参数的模型，四小时压到 3 位。', {
        kicker: '__album__', lines: ['压到', '**3 位**', '几乎不掉点'], sub: '2022 · IST Austria / ETH Zurich · GPTQ', badges: ['约 4 GPU 小时', '1750 亿参数', '一张 A100 装下'],
      }),
      S('chain', '量化是什么？把每个权重挪到最近的格点上，位数越少，格子越稀。硬塞进去，误差就大了。', {
        nodes: ['⚖️ 原始权重', '📐 定好格点', '🎯 挪到最近格', '📉 位数少格越稀'], label: '量化 · 挪到格子上',
      }),
      S('flow', 'GPTQ 聪明在：每压一个权重都会有误差，它马上调整同一行里没压的邻居，把误差补回来。一个接一个，误差也摊平了。', {
        nodes: ['🎯 压一个权重', '⚖️ 量出误差', '🔧 调整同行邻居', '➡️ 下一个'], note: '压一个，补一个',
      }),
      S('bullets', '这法子以前就有，只是太慢。他们改了三处：所有行按同一顺序压、攒一批再更新、写法数值更稳，快了一千倍以上。', {
        items: [
          { icon: '🔄', title: '同一顺序', desc: '所有行按同一顺序量化' },
          { icon: '📦', title: '攒一批再更新', desc: '一次处理 128 列' },
          { icon: '🧮', title: '数值更稳', desc: 'Cholesky 重构' },
        ],
      }),
      S('counter', '效果看困惑度。1750 亿参数的模型压到 4 位，困惑度只从 8.34 变成 8.37；直接四舍五入，掉到 10.54，比小十倍的模型还差。', {
        pre: '4 位量化后的困惑度 · 越低越好', value: 8.37, decimals: 2, label: 'GPTQ · 原模型是 8.34', sub: '直接四舍五入：10.54',
      }),
      S('compare', '3 位更夸张：直接四舍五入，模型就崩了；GPTQ 压完，还能接着用，只是比 4 位差一些。', {
        left: { label: '直接四舍五入 · 3 位', icon: '💥', items: ['困惑度 7300', '基本崩溃'] },
        right: { label: 'GPTQ · 3 位', icon: '👌', items: ['困惑度 8.68', '仍可使用'] },
      }),
      S('takeaway', '压到 3 位的 OPT-175B 约 63 GB，塞进一张 80 GB 的 A100。原来要五张卡，现在一张；每生成一个字，从 230 毫秒降到 71 毫秒。', {
        label: '3 位的 OPT-175B', text: '5 张卡 → **1 张** A100\n每 token 230 ms → **71 ms**', sub: '提速约 3.25 倍 · 约 4.2 小时量化完成',
      }),
      S('outro', '注意，GPTQ 省的是搬运，不是乘法。模型是塞进一张卡了，可还是一个字一个字往外蹦。能不能一口气多蹦几个？下一篇：投机解码。', { teaser: 'speculative-decoding' }),
    ],
    lyrics: {
      title: '压一个，补一个', style: 'Lo-fi 说唱 · 86 BPM', bpm: 86, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['三位量化，直接舍入就输', '压一个补一个，误差当场就消除'],
        ['所有行同一顺序，一批批往前数', '一百二十八列一批，快了一千倍的路'],
        ['GPTQ GPTQ，压到三位不糊涂', '误差一边压一边补，聪明地舍入'],
        ['困惑度八点三四，压到八点三七', '四舍五入十点五四，小十倍的都不如'],
        ['不用重新训练，四个小时就出炉', '六十三 G 的模型，一张 A100 住'],
      ],
    },
  },

  {
    // 2211.17192：T5-XXL (11B) 2X-3X；EnDe T5-small (77M) 2.6X (temp=1) / 3.4X (temp=0)；CNNDM 2.3X / 3.1X；38 个词 9 次串行是图 1 里 97M 目标模型的例子（只进歌词，不挂在 T5 的数字下）；草稿小约两个数量级
    id: 'speculative-decoding', album: 'efficient', ep: 7, source: 'handwritten',
    title_zh: '小模型抢答，大模型批改', title_en: 'Fast Inference from Transformers via Speculative Decoding',
    arxiv: '2211.17192', year: 2022, venue: 'ICML 2023', org: 'Google Research',
    authors: 'Yaniv Leviathan, Matan Kalman, Yossi Matias',
    score: 9.3, tags: ['推理加速', 'decoding', '投机解码'], likes: 38000,
    evidence: '小模型先抢答，大模型一次批改：快两到三倍，输出一字不差。',
    motivation: '自回归模型解码 K 个 token 要串行运行 K 次；而大模型推理的瓶颈常在内存带宽，算力其实在闲着。',
    method: '小模型先生成 γ 个猜测，大模型并行验证，用「投机采样」决定接受几个；第一个被拒的猜测，由大模型按修正后的分布重新采样。',
    result: 'T5-XXL 上相对标准 T5X 实现快两到三倍，输出完全相同；英译德任务上，用 T5-small 做草稿模型提速 2.6 倍，贪心解码下 3.4 倍。',
    conclusion: '把处理器里的「投机执行」搬到随机采样上，用闲置算力换时间。草稿模型比目标小约两个数量级时效果最好；最坏时大模型的趟数也不更多。',
    scenes: [
      S('hook', '大模型为什么慢？因为它一次只吐一个词。写多少个词，就得把大模型跑多少遍。谷歌的招数：让小模型先抢答，大模型只管批改。', {
        kicker: '__album__', lines: ['小模型**抢答**', '大模型**批改**'], sub: '2022 · Google Research · 投机解码', badges: ['快 2~3×', '输出一字不差', '不用重训'],
      }),
      S('flow', '具体这么做：小模型一口气先猜几个词，大模型一次并行验证。猜对的直接留下，第一个猜错的由大模型改正，后面的作废。', {
        nodes: ['🐣 小模型连猜几个词', '🔍 大模型一次验证', '✅ 猜对的照单全收', '✏️ 错的大模型改'], note: '每一轮，大模型只跑一趟',
      }),
      S('takeaway', '妙在「批改标准」：小模型猜的词，大模型认可就留下；不认可，就按大模型的意思改。所以写出来的，和大模型亲自动笔一模一样。', {
        label: '投机采样', text: '小模型猜的，大模型**认不认**\n认下的留，不认的改', sub: '最终输出分布 = 大模型单独生成',
      }),
      S('compare', '那要是小模型全猜错呢？也不亏：大模型这一趟，照样能留下一个新词。所以大模型跑的趟数，最多和原来一样，绝不会更多。', {
        left: { label: '全猜对', icon: '🎉', items: ['一趟顶好几趟'] },
        right: { label: '全猜错', icon: '😅', items: ['大模型仍留一个词', '趟数不会更多'] },
      }),
      S('bullets', '为什么敢这么折腾？大模型推理慢，多半卡在搬数据上，计算单元其实在闲着。一次并行验证好几个词，正好把闲置的算力用起来。', {
        items: [
          { icon: '🚚', title: '瓶颈在搬数据', desc: '算力常常在闲着' },
          { icon: '🧮', title: '并行验证', desc: '闲置算力用起来' },
          { icon: '🐰', title: '草稿小两个数量级', desc: '通常效果最好' },
        ],
      }),
      S('counter', '实测：110 亿参数的 T5-XXL，配上 7700 万参数的小模型当草稿，英译德提速两到三倍。关键是，不用重新训练，模型一个字都没改。', {
        pre: 'T5-XXL 110 亿 + T5-small 草稿', value: 3.4, decimals: 1, unit: '×', label: '英译德 · 贪心解码提速', sub: '标准采样 2.6× · 摘要任务也有 3.1×',
      }),
      S('outro', '到这儿，变小的、变快的，全是围着 Transformer 修修补补。有没有人干脆换掉注意力，换个读得快、记得久的脑袋？下一篇：Mamba。', { teaser: 'mamba' }),
    ],
    lyrics: {
      title: '小模型抢答', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['大模型一次一个字，慢得让人无奈', '让小模型先抢答，草稿先摆上台'],
        ['大模型一趟批改，猜对的留下来', '第一个猜错的，亲手给它改'],
        ['投机解码，输出一点不改', '不是偷工减料，是闲置算力用起来'],
        ['就算全都猜错，大模型也不白来', '每趟至少留一个词，趟数不会更坏'],
        ['三十八个词，九趟就安排', '不重训不改架构，两三倍提速回来'],
      ],
    },
  },

  {
    // 2312.00752：吞吐量 5×；比标准 scan 快 20~40×；长度 256 训练 → 百万长度、4000×；其他方法不超过 2×；Mamba-3B 打平两倍大；验证到约 1.3B
    id: 'mamba', album: 'efficient', ep: 8, source: 'handwritten',
    title_zh: '把注意力扔掉', title_en: 'Mamba: Linear-Time Sequence Modeling with Selective State Spaces',
    arxiv: '2312.00752', year: 2023, venue: 'COLM 2024', org: 'CMU / Princeton',
    authors: 'Albert Gu, Tri Dao',
    score: 9.4, tags: ['mamba', 'ssm', 'architecture'], likes: 66000,
    evidence: '扔掉注意力，把上下文压进固定状态：吞吐量五倍，质量不打折。',
    motivation: '注意力的计算随序列长度平方增长，还得缓存全部上下文；此前的线性时间模型在语言上又比不过注意力。',
    method: '让状态空间模型的 Δ、B、C 参数变成输入的函数，并配上硬件感知的并行扫描：状态只在片上 SRAM 里算，不写回显存。',
    result: '推理吞吐量是同尺寸 Transformer 的五倍；在长度 256 上训练的模型，完美泛化到百万长度，是训练长度的四千倍。',
    conclusion: '线性时间模型第一次真正达到 Transformer 的质量。不过作者说明，实验只到较小的规模，更大尺寸上是否仍占优待验证。',
    scenes: [
      S('hook', 'Transformer 全靠注意力。Mamba 偏把它整个扔掉，换成一团不断更新的状态。每秒吐出的词是 Transformer 的五倍，质量还打平。', {
        kicker: '__album__', lines: ['把**注意力**', '整个**扔掉**'], sub: '2023 · CMU / Princeton · Mamba', badges: ['吞吐量 5×', '线性时间', '没有 Attention'],
      }),
      S('compare', '注意力的毛病是不压缩：读过的全得存着。Mamba 的底子叫「状态空间模型」，读过的压进固定大小的状态，边读边更新。', {
        left: { label: '注意力', icon: '🎒', items: ['上下文原样全存', '越读越重'] },
        right: { label: '状态空间模型', icon: '💼', items: ['压进固定大小的状态', '边读边更新'] },
      }),
      S('takeaway', '老问题是参数写死，对每个词一视同仁。Mamba 让参数跟着输入变，这招叫「选择」：该记的记，该忘的冲掉。', {
        label: '选择机制', text: '参数跟着**输入**变\n该记的记，该忘的**忘**', sub: '像 RNN 的门控：一句话决定留多少',
      }),
      S('bullets', '参数一动，卷积算法就用不上。解法还是 FlashAttention 那招：状态只在片上缓存里算，不往显存写。', {
        items: [
          { icon: '⚡', title: '扫描代替卷积', desc: '参数会变，就换一种算法' },
          { icon: '🧠', title: '状态留在片上缓存', desc: '不写回慢速显存' },
          { icon: '🔁', title: '反向时重算', desc: '和 FlashAttention 同一套思路' },
        ], note: 'Tri Dao：FlashAttention 与 Mamba 的共同作者',
      }),
      S('counter', '这么一弄，扫描比标准实现快二十到四十倍。推理不用缓存，一张卡能同时跑更多请求，吞吐量到了五倍。', {
        pre: '对比同尺寸 Transformer', value: 5, unit: '×', label: '推理吞吐量', sub: '高效扫描比标准实现快 20~40 倍',
      }),
      S('takeaway', '更吓人的在后面。一道合成任务，只用 256 长的序列训练，测试拉到一百万，四千倍，照样全对。别的方法最多两倍。', {
        label: '序列长度上的泛化', text: '训练：长度 **256**\n测试：**100 万** · 依然全对', sub: '四千倍 · 别的方法不超过 2 倍',
      }),
      S('compare', '语言模型上，30 亿参数的 Mamba 打平了两倍大的 Transformer。但作者承认：实验只到十几亿参数，再往上灵不灵，没人知道。', {
        left: { label: 'Mamba-3B', icon: '🐍', items: ['超过同尺寸 Transformer', '打平两倍大的'] },
        right: { label: '作者承认的局限', icon: '⚠️', items: ['只验证到约 13 亿参数', '更大规模待观察'] },
      }),
      S('outro', '架构换了，稀疏这条路没停。还记得 Switch Transformer 吗？那招「请专家」，后来做成了开源模型。下一篇：Mixtral。', { teaser: 'mixtral' }),
    ],
    lyrics: {
      title: '该记的记，该忘的忘', style: 'Synthwave · 104 BPM', bpm: 104, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['Transformer 的注意力，全用不上', '一团固定的状态，边读边想'],
        ['以前的参数是死的，谁来都一个样', '跟着输入变，该记的记该忘的忘'],
        ['Mamba Mamba，把注意力全扔光', '选择选择，重要的才装进行囊'],
        ['状态留在缓存里，不往显存装', '吞吐量到了五倍，读得又多又舒畅'],
        ['二百五十六的长度，训练只这一趟', '一百万来考试，四千倍照样不慌'],
      ],
    },
  },

  {
    // 2401.04088：8 专家选 2；47B / 13B；活跃参数少 5×；Table 2（按列排）MATH 28.4% vs 13.8%、HumanEval 40.2% vs 29.3%、MBPP 60.7% vs 49.8%、GSM8K 74.4% vs 69.6%；32K；passkey 100%；Apache 2.0
    id: 'mixtral', album: 'efficient', ep: 9, source: 'handwritten',
    title_zh: '八个专家，各管一摊？', title_en: 'Mixtral of Experts',
    arxiv: '2401.04088', year: 2024, venue: 'arXiv 2024', org: 'Mistral AI',
    authors: 'Albert Q. Jiang, Alexandre Sablayrolles, Antoine Roux 等',
    score: 9.3, tags: ['moe', '开源', 'mixtral'], likes: 52000,
    evidence: '47B 参数每个词只用 13B，数学和代码大幅超过 Llama 2 70B。',
    motivation: '想在推理成本不涨的前提下增加模型容量：稠密模型每加一份参数，每个词的计算都跟着涨。',
    method: '把每层的前馈块换成 8 个并列的专家，路由器对每个词取 logits 最高的两位，把两路输出加权相加。',
    result: '用少五倍的活跃参数，在几乎所有基准上超过或打平 Llama 2 70B：MATH 上 28.4% 对 13.8%，HumanEval 上 40.2% 对 29.3%。',
    conclusion: '稀疏专家让「容量」和「算力」脱钩。不过省的是计算不是显存，47B 权重一个不少；模型以 Apache 2.0 开源。',
    teaser: { label: '关注追更', title: '每天 3 分钟，刷懂一篇论文', album: 'efficient' },
    scenes: [
      S('hook', '一个开源模型，数学和代码把 Llama 2 70B 远远甩开。可它每读一个词，只动用 130 亿参数，只有对手的五分之一。', {
        kicker: '__album__', lines: ['**47B** 的身板', '每次只用 **13B**'], sub: '2024 · Mistral AI · Mixtral 8x7B', badges: ['8 位专家', 'Apache 2.0 开源', '32K 上下文'],
      }),
      S('flow', '怎么做到的？Mixtral 和 Mistral 7B 结构一样，只是每层摆了八个前馈专家，再加一个路由器：每个词来，只挑两位处理。', {
        nodes: ['🔤 一个词进来', '🎛️ 路由器打分', '✌️ 挑出两位专家', '➕ 两路输出加权相加'], note: '每一层、每一个词，都重新挑一次',
      }),
      S('quad', '所以参数有两本账：总共 47B，这是身家；每个词实际用的只有 13B，这才是花销。加专家，加的是身家，花销几乎不动。', {
        label: '两本账', cards: [{ k: '总参数', t: '47B' }, { k: '每个词用的', t: '13B' }, { k: '专家', t: '8 位' }, { k: '每词挑', t: '2 位' }],
      }),
      S('counter', '花了五分之一的算力，考出来什么样？数学基准 MATH 上 28.4%，对手 13.8%；代码基准 HumanEval 上 40.2%，对手 29.3%。', {
        pre: '活跃参数只有对手的五分之一', value: 28.4, decimals: 1, unit: '%', label: 'MATH 数学基准', sub: 'Llama 2 70B：13.8% · 活跃参数少 5 倍',
      }),
      S('takeaway', '大家以为会分出数学专家、代码专家。作者一查，没有：各领域的分工几乎一样。倒像语法在管事：代码里的缩进，总是交给同样几位。', {
        label: '路由器的偏好', text: '不看**领域**，更像看**语法**', sub: '连续的词常走同几位 · 缩进总是同几位',
      }),
      S('bullets', '上下文长度三万二。玩「大海捞针」，不管钥匙藏在哪，它都百分之百找得出来。', {
        items: [
          { icon: '📏', title: '32K 上下文', desc: '全长度稠密注意力' },
          { icon: '🔑', title: '大海捞针', desc: '检索准确率 100%' },
          { icon: '💬', title: '对话版', desc: '人工评测超过 GPT-3.5 Turbo' },
        ],
      }),
      S('compare', '不过得说清楚：省的是计算，不是显存，47B 的权重一个都不少。好在它开源，谁都能下载。', {
        left: { label: '省的是', icon: '✅', items: ['计算：每个词只用 13B'] },
        right: { label: '不省的是', icon: '⚠️', items: ['显存：47B 权重全要装'] },
      }),
      S('outro', '九集一个主线：大模型不必又大又贵。蒸一蒸、挂插件、请专家、少搬数据、压到三位、先猜后改、换脑袋。还能更省吗？换一颗星球继续。', { teaser: null }),
    ],
    lyrics: {
      title: '每个词只挑两位', style: 'Lo-fi 说唱 · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['八位专家站成一队', '每个词进来，只挑两位'],
        ['四十七 B 的身家，十三 B 的消费', '路由器随手一点，算力一点不亏'],
        ['数学考卷发下来，二十八点四不白费', '七十 B 的对手，十三点八，惭愧'],
        ['以为有数学专家，代码专家各一堆', '一查分工都差不多，语法才是指挥'],
        ['Mixtral，八位专家一位不浪费', '开源放出来，谁都能下载一回'],
      ],
    },
  },
]);
