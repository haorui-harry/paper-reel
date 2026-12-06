/* ============================================================
 * 宇宙狗 · 星球「AI 的眼睛和耳朵」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * ============================================================ */

addAlbum({
  id: 'multimodal', title: 'AI 的眼睛和耳朵', sub: '看图、听声音、开口说话',
  color: '#5FDC7A', color2: '#C8F7C9', ink: '#06210B',
  planet: ['#DDFBDD', '#3FC55A', '#07330F'],
  blurb: 'CLIP、ViT、Whisper、Flamingo：语言模型怎么长出视觉和听觉。',
});

addEpisodes([
  {
    id: 'vit', album: 'multimodal', ep: 1, source: 'handwritten',
    title_zh: '把图片切成词来读',
    title_en: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale',
    arxiv: '2010.11929', year: 2020, venue: 'ICLR 2021', org: 'Google',
    authors: 'Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov 等',
    score: 9.8, tags: ['vit', 'transformer', '视觉'], likes: 76000,
    evidence: '不用卷积，图片切成小块当词读，数据够大就反超 CNN。',
    motivation: '视觉一直靠卷积网络，Transformer 能不能直接拿来读图？',
    method: '图片切成 16×16 像素的小块，当词向量喂给 Transformer。',
    result: '大数据预训练后，ImageNet 上达到 88.55%，训练算力还比对手少。',
    conclusion: '卷积不是必需的：数据够大，模型自己就能悟出该看什么。',
    teaser: { label: '下一集', title: '用文字教 AI 看图 · CLIP', album: 'multimodal' },
    scenes: [
      S('hook', 'Transformer 读文字是一把好手，可图片上没有词，怎么读？Google 的办法简单粗暴：切。切成小块，每一块当一个词。', {
        kicker: '__album__', lines: ['把一张图', '**切成词**来读'], sub: '2020 · Google · ICLR 2021', badges: ['ViT', '16×16 像素', '88.55%'],
      }),
      S('compare', '在那之前，看图是卷积网络的天下。它像拿着放大镜一格一格地扫，先找边线，再拼成形状，这套习惯是刻在骨子里的。', {
        left: { label: '卷积网络 CNN', icon: '🔍', items: ['局部一层层拼到全局', '天生带图像直觉'] },
        right: { label: 'ViT · 视觉 Transformer', icon: '🧩', items: ['小块一起看', '规则从数据里学'] },
      }),
      S('flow', 'ViT 不这么干。它把图片切成 16 乘 16 像素的小方块，每块拉直变成一串数字，就像一个词的词向量，再标上每块的位置。', {
        nodes: ['🖼️ 一张图', '✂️ 16×16 像素一块', '🧮 每块变成一串数字', '📍 标上位置', '🗣️ 交给 Transformer 读'], note: 'ViT · Vision Transformer',
      }),
      S('takeaway', '然后整张图就成了一句话，交给标准的 Transformer，结构一行不改。代价是：模型不再天生懂图像，得自己从数据里悟。', {
        label: '代价', text: '不再天生懂图像\n全靠**自己从数据里悟**', sub: '数据少，翻车；数据多，反超',
      }),
      S('compare', '数据少的时候，它真翻车了。只用 ImageNet 训练，ViT 被 CNN 压着打。可数据一大，形势就倒过来。', {
        left: { label: '数据少', icon: '📉', items: ['ViT 输给 CNN'] },
        right: { label: '数据大', icon: '📈', items: ['ViT 反超 CNN'] },
      }),
      S('counter', 'Google 搬出家底：3 亿张图。喂到这个量，ViT 在 ImageNet 上冲到 88.55%，训练花的算力还比对手少得多。', {
        pre: '数据喂饱以后', value: 88.55, decimals: 2, unit: '%', label: 'ImageNet · ViT-H/14', sub: '预训练数据 JFT-300M，约 3 亿张图',
      }),
      S('chain', '后面的 CLIP、BLIP-2、LLaVA，用的眼睛都是 ViT。Transformer 从此不只读字，也能看。', {
        nodes: ['ViT', 'CLIP', 'BLIP-2', 'LLaVA'], label: '这个星球里反复出现的「眼睛」',
      }),
      S('outro', '眼睛是有了，可它只会认训练过的那几类东西，换个说法就不认得。下一篇：CLIP，让 AI 边看图边认字。', { teaser: 'clip' }),
    ],
    lyrics: {
      title: '把图切成词', style: 'Boom Bap · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['卷积拿着放大镜，一格一格扫', 'ViT 把图切块，一字一字咬'],
        ['十六乘十六，一块就是一个词', '标上位置，整图送进编码器'],
        ['结构一行不改，照搬过来', '数据少了翻车，被卷积按着踩'],
        ['三亿张图喂饱，它才醒过来', '八十八点五五，算力还省下来'],
        ['CLIP 和 LLaVA，眼睛都是它', '读字的 Transformer，也会看画'],
      ],
    },
  },

  {
    id: 'clip', album: 'multimodal', ep: 2, source: 'handwritten',
    title_zh: '用文字教 AI 看图',
    title_en: 'Learning Transferable Visual Models From Natural Language Supervision',
    arxiv: '2103.00020', year: 2021, venue: 'ICML 2021', org: 'OpenAI',
    authors: 'Alec Radford, Jong Wook Kim, Chris Hallacy 等',
    score: 9.9, tags: ['clip', 'zero-shot', '多模态'], likes: 82000,
    evidence: '4 亿图文对练出来，零样本追平专门训练的 ResNet-50。',
    motivation: '视觉模型只会认预先标好的类别，想认新东西就得重新标数据。',
    method: '用 4 亿对图文做对比学习，类名写成句子就能当分类器。',
    result: '零样本 ImageNet 76.2%，追平用了 128 万张标注图的 ResNet-50。',
    conclusion: '自然语言是更宽的监督来源，视觉模型也能像语言模型一样迁移。',
    teaser: { label: '下一集', title: '68 万小时喂出好耳朵 · Whisper', album: 'multimodal' },
    scenes: [
      S('hook', '一个模型，一张 ImageNet 训练图都没见过，认图准确率却追平了苦练 128 万张图的 ResNet-50。它只是读了网上 4 亿对图文。', {
        kicker: '__album__', lines: ['一张训练图没看过', '**追平**专门训练的模型'], sub: '2021 · OpenAI · ICML 2021', badges: ['4 亿图文对', '零样本', 'CLIP'],
      }),
      S('compare', '以前训视觉模型，像发答题卡：答案就那几个格子。想认新东西？重新标数据，重新训。', {
        left: { label: '以前 · 贴标签', icon: '🏷️', items: ['类别提前定死', '认新东西，重新标数据'] },
        right: { label: 'CLIP · 读配文', icon: '💬', items: ['从图旁的文字里学', '不用人标类别'] },
      }),
      S('flow', 'CLIP 不玩这套。网上现成的图文它全收：图片、文字各进一个编码器，压成一串数字。训练就玩连连看，哪句话配这张图？', {
        nodes: ['🖼️ 图片编码器', '💬 文字编码器', '🔗 配对 → 拉近', '✂️ 不配对 → 推远'], note: '对比学习 · 网上 4 亿对图文',
      }),
      S('takeaway', '妙处在怎么用。想让 CLIP 认猫？不用再训练。写一句「一张猫的照片」，编码后和图片比相似度就行。分类器是现写的。', {
        label: '零样本分类', text: '分类器不用训练\n**拿一句话现写**', sub: '零样本：这个任务，一张训练图都不用',
      }),
      S('counter', '结果，在 ImageNet 上零样本拿到 76.2%，和用了 128 万张标注图的 ResNet-50 打平。', {
        value: 76.2, decimals: 1, unit: '%', label: 'ImageNet · 零样本', sub: 'ResNet-50 用了 128 万张标注图',
      }),
      S('bullets', '它还考了 30 多个数据集：读图里的字，认视频里的动作，猜照片在哪儿拍的。大多不用专门训练，就能跟练过的模型掰手腕。', {
        items: [
          { icon: '🔤', title: 'OCR', desc: '图片里的文字' },
          { icon: '🏃', title: '动作识别', desc: '视频里在做什么' },
          { icon: '📍', title: '地理定位', desc: '照片拍自哪里' },
        ], note: '考了 30 多个数据集 · 基本不用专门训练',
      }),
      S('takeaway', '还有意外收获。只在 ImageNet 上练出来的模型，换个风格就容易掉链子。CLIP 稳得多，这个差距它最多缩小了 75%。', {
        label: '意外收获', text: '换个画风，别家掉链子\nCLIP **稳得多**', sub: '这个「鲁棒性差距」最多缩小 75%',
      }),
      S('outro', '会看会认了，可 AI 还听不见。下一篇：Whisper，68 万小时网上音频，喂出一个接近真人的听写员。', { teaser: 'whisper' }),
    ],
    lyrics: {
      title: '拿配文当老师', style: 'Chill Pop · 84 BPM', bpm: 84, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['以前贴标签，类别早定死', 'CLIP 读配文，四亿对当老师'],
        ['图片进编码器，文字也进编码器', '配对拉近，不配对拉开距离'],
        ['想让它认猫，不用再学习', '一句「猫的照片」，当分类器'],
        ['一张训练图没用，零样本上阵', '追平 ResNet-50，七十六点二分'],
        ['三十多个数据集，不练也能上', '换个画风不掉链，鲁棒性强'],
      ],
    },
  },

  {
    id: 'whisper', album: 'multimodal', ep: 3, source: 'handwritten',
    title_zh: '68 万小时喂出好耳朵',
    title_en: 'Robust Speech Recognition via Large-Scale Weak Supervision',
    arxiv: '2212.04356', year: 2022, venue: 'arXiv 2022', org: 'OpenAI',
    authors: 'Alec Radford, Jong Wook Kim, Tao Xu 等',
    score: 9.4, tags: ['whisper', '语音识别', 'asr'], likes: 48000,
    evidence: '68 万小时网上音频，零样本听写逼近真人。',
    motivation: '语音识别在干净数据上媲美人类，换个场景错误率却比人高得多。',
    method: '网上收 68 万小时音频配现成字幕，用现成架构训练。',
    result: '零样本不微调，别的数据集上比 LibriSpeech 模型少错 55.2%。',
    conclusion: '架构不用新，把又多又杂的数据喂够，鲁棒性就上来了。',
    teaser: { label: '下一集', title: '3 秒，学会你的声音 · VALL-E', album: 'multimodal' },
    scenes: [
      S('hook', '2015 年就有人宣布，语音识别赶上了人类。可一走出安静的朗读室，错误率还是比人高得多。OpenAI 问：会不会是数据喂得太少？', {
        kicker: '__album__', lines: ['早说「赶上人类」', '一出门还是**听不准**'], sub: '2022 · OpenAI · Whisper', badges: ['68 万小时', '弱监督', '零样本'],
      }),
      S('compare', '以前的语音数据，干净、标准、人工核对过，就是少。Whisper 反着来：从网上收音频和现成字幕，多、杂、没人核对。', {
        left: { label: '以前的数据', icon: '✅', items: ['人工核对过', '干净，但量少'] },
        right: { label: 'Whisper · 弱监督', icon: '🌐', items: ['网上的音频 + 现成字幕', '多、杂、没人逐条核对'] },
      }),
      S('bullets', '收了多少？68 万小时。其中 11.7 万小时是英语以外的 96 种语言，另有 12.5 万小时的翻译数据。', {
        items: [
          { icon: '⏱️', title: '68 万小时', desc: '从网上收来的音频' },
          { icon: '🌍', title: '11.7 万小时', desc: '英语以外的 96 种语言' },
          { icon: '🔁', title: '12.5 万小时', desc: '翻译数据' },
        ],
      }),
      S('flow', '模型没有黑科技，架构是现成的，一点没改。它把每段声音看成一张图来听，听完一个字一个字往外写。', {
        nodes: ['🎙️ 音频切成 30 秒', '📊 转成频谱图', '👂 编码器：听', '✍️ 解码器：写'], note: '现成的 Transformer 编码器-解码器',
      }),
      S('bullets', '脏数据有脏的麻烦。网上很多字幕不是人写的，是别的识别器生成的。这种得挑出来删掉，不然模型学一口机器腔。', {
        items: [
          { icon: '🤖', title: '机器写的字幕', desc: '别的识别器生成的' },
          { icon: '🔤', title: '一眼认出来', desc: '全大写、没标点' },
          { icon: '🧹', title: '删', desc: '免得学成「机器腔」' },
        ], note: '弱监督：字幕没人逐条核对',
      }),
      S('counter', '效果，不微调，零样本直接考。和一个 LibriSpeech 分数相近的监督模型比，到了另外 12 个数据集上，Whisper 平均少错 55.2%。', {
        pre: '不微调，零样本', value: 55.2, decimals: 1, unit: '%', label: '其它数据集上，平均少犯的错', sub: '对手：LibriSpeech 上分数相近的监督模型',
      }),
      S('takeaway', '最有意思的是跟人比。只练过朗读的模型，一出门错误率差不多是人的两倍。Whisper 零样本，准确度和抗干扰都逼近真人。', {
        label: '跟真人比一比', text: '只练朗读的模型\n一出门错误率约是人的**两倍**', sub: 'Whisper 零样本：准确度、稳定性都逼近真人',
      }),
      S('outro', '耳朵有了，嘴呢？下一篇：VALL-E，只要 3 秒录音，就用你的声音念出任何一句话。', { teaser: 'valle' }),
    ],
    lyrics: {
      title: '弱监督的耳朵', style: 'Trap · 96 BPM', bpm: 96, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['说好的赶上人类，一出门就露馅', '朗读室里满分，换个场景听不全'],
        ['别人养数据，挑得干干净净', '网上扒音频，六十八万小时听'],
        ['九十六种语言，十一万七千时', '机器字幕删掉，免得学成机器式'],
        ['零样本上考场，一字没背过', '换十二个考场，错误少了一半多'],
        ['只练朗读的，出门错两倍', 'Whisper 逼近真人，这耳朵才对'],
      ],
    },
  },

  {
    id: 'valle', album: 'multimodal', ep: 4, source: 'handwritten',
    title_zh: '3 秒，学会你的声音',
    title_en: 'Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers',
    arxiv: '2301.02111', year: 2023, venue: 'arXiv 2023', org: 'Microsoft',
    authors: 'Chengyi Wang, Sanyuan Chen, Yu Wu 等',
    score: 8.9, tags: ['语音合成', 'tts', '语言模型'], likes: 31000,
    evidence: '只要 3 秒录音，零样本合成出你的声音。',
    motivation: '以前的语音合成，没见过的新声音就学不像，泛化差。',
    method: '声音编成离散编号，说话变成语言模型的续写，3 秒录音当提示。',
    result: '零样本就比之前的系统更自然、更像，还保留了情绪和环境音。',
    conclusion: '说话也可以是语言建模任务，数据一大，上下文学习就冒出来了。',
    teaser: { label: '下一集', title: '32 个例子，现学现卖 · Flamingo', album: 'multimodal' },
    scenes: [
      S('hook', '只要 3 秒你的录音，AI 就能用你的嗓音，念出任何一句话。一个从没听过的新声音，它也不用再训练。这是微软的 VALL-E。', {
        kicker: '__album__', lines: ['听你 **3 秒**', '就用你的声音开口'], sub: '2023 · Microsoft · VALL-E', badges: ['6 万小时', '7000 多人', '零样本'],
      }),
      S('compare', '以前的语音合成，想学一个新声音，得录上不少样本专门微调。没见过的人，一开口就不像了。', {
        left: { label: '以前的语音合成', icon: '🎙️', items: ['新声音，专门录样本微调', '没见过的人，开口不像'] },
        right: { label: 'VALL-E', icon: '⚡', items: ['3 秒录音当提示', '不训练、不微调'] },
      }),
      S('flow', '思路是把说话变成写作文。声音先过一个音频编解码器，压成一串离散编号，相当于声音的「词」。剩下的，交给语言模型往下续写。', {
        nodes: ['🎙️ 一段声音', '🗜️ 音频编解码器', '🔢 离散的声音编号', '🤖 语言模型：往下续写'], note: '把「说话」当成「写作文」',
      }),
      S('chain', '用的时候像填提示词。前面放 3 秒录音的编号，定下是谁的嗓音；再放要念的文字。模型续写出来的编号，解码出来就是这句话。', {
        nodes: ['📼 3 秒录音', '📝 要念的文字', '🤖 续写编号', '🔊 解码成声音'], label: '声纹提示 + 文本提示 → 新语音',
      }),
      S('counter', '它凭什么会？靠数据。6 万小时英语语音，7000 多个说话人，比以前的系统多出几百倍。', {
        value: 6, unit: ' 万小时', label: '英语语音 · 7000 多个说话人', sub: '比现有系统多几百倍',
      }),
      S('bullets', '练大了，冒出些没教过的本事。录音里有回音、说话的人在生气，合出来的声音也带回音、也生气。同一句话多念几遍，语调各不相同。', {
        items: [
          { icon: '🏚️', title: '环境音一并保留', desc: '回音也跟着来' },
          { icon: '😠', title: '情绪也跟着学', desc: '提示里在生气，合成也生气' },
          { icon: '🎵', title: '每遍念得不一样', desc: '同一句话，多种语调' },
        ], note: '论文说的「上下文学习」能力',
      }),
      S('takeaway', '论文自己点了风险：这技术能冒充任何人说话。作者说可以配一个检测器，分辨哪段是合成的。', {
        label: '作者提的风险', text: '能模仿任何人的嗓音\n也可能被拿来**冒充**', sub: '作者的建议：配一个「合成音检测器」',
      }),
      S('outro', '到这儿，能看、能听、能说了。可它们还是各管一摊，能不能装进同一个脑子？下一篇：Flamingo。', { teaser: 'flamingo' }),
    ],
    lyrics: {
      title: '三秒学会你', style: 'R&B · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['三秒的录音，放进提示里', '没见过的新声音，照样学得像你'],
        ['声音切成编号，一个一个码', '语言模型接手，像写作文往下'],
        ['六万小时语音，七千多人说过话', '数据多几百倍，这才学会表达'],
        ['回音它会学，生气它也会', '一句念上几遍，语调各有味'],
        ['技术像双刃剑，作者也提醒', '配一个检测器，别让人乱冒名'],
      ],
    },
  },

  {
    id: 'flamingo', album: 'multimodal', ep: 5, source: 'handwritten',
    title_zh: '32 个例子，现学现卖',
    title_en: 'Flamingo: a Visual Language Model for Few-Shot Learning',
    arxiv: '2204.14198', year: 2022, venue: 'NeurIPS 2022', org: 'DeepMind',
    authors: 'Jean-Baptiste Alayrac, Jeff Donahue, Pauline Luc 等',
    score: 9.2, tags: ['flamingo', '少样本', '视觉语言'], likes: 39000,
    evidence: '冻住语言模型插新层，32 个例子就赢了专门微调。',
    motivation: '想让多模态模型干新活，通常得专门收集数据微调一遍。',
    method: '冻住语言模型，层间插门控交叉注意力，用图文交错网页训练。',
    result: '16 个任务刷新少样本纪录，其中 6 个赢过微调模型。',
    conclusion: '看几个例子就会的多模态模型可行，但它也继承了语言模型的毛病。',
    teaser: { label: '下一集', title: '两头冻住，只训中间 · BLIP-2', album: 'multimodal' },
    scenes: [
      S('hook', '不用训练，只看 32 个带答案的例子，它就在 6 个任务上，赢了那些用上千倍数据专门训练的模型。DeepMind 管它叫 Flamingo。', {
        kicker: '__album__', lines: ['只看 **32 个例子**', '不训练，就赢了「专门训练」'], sub: '2022 · DeepMind · NeurIPS 2022', badges: ['少样本学习', '800 亿参数', '图文交错'],
      }),
      S('compare', '以前想让模型干新活，得收上千条标注，专门微调一次。Flamingo 不用：例子直接写进输入，像考前看几道例题，4 个就行。', {
        left: { label: '以前 · 微调', icon: '🔧', items: ['收上千条标注', '每个任务训一次'] },
        right: { label: 'Flamingo · 提示', icon: '📝', items: ['例子写进输入', '最少 4 个就能起步', '模型参数不用改'] },
      }),
      S('flow', '怎么做？拿来一个练好的语言模型，整个冻住。在层与层之间插进新零件，叫门控交叉注意力，专门负责看图。', {
        nodes: ['❄️ 语言模型冻住', '👁️ 视觉编码器也冻住', '🧩 层间插新层', '🚪 门控交叉注意力', '🔥 只训练新加的部分'], note: '底座：700 亿参数的 Chinchilla',
      }),
      S('takeaway', '门控是个巧劲儿。新层的输出先乘一个数，这个数一开始是 0。所以刚开工时，模型和原来一模一样，之后才慢慢睁眼，训练稳得多。', {
        label: '门控的巧劲儿', text: '新层一上来等于**不存在**\n再慢慢学会睁眼', sub: '起步时，输出和原模型一模一样',
      }),
      S('chain', '光有结构还不够。它读的是 4300 万个网页，图文交错，原样保留。读着读着，就学会了「图后面接什么字」。', {
        nodes: ['🌐 4300 万个网页', '📜 图文原样交错', '📖 接着往下写'], label: '训练数据：MultiModal MassiveWeb',
      }),
      S('counter', '最大的 Flamingo-80B，底座是 700 亿参数的语言模型。训练时每段最多见 5 张图，用的时候却能连看 32 张。', {
        value: 32, unit: ' 张图', label: '推理时，一口气能连着看', sub: '训练时每段最多 5 张，照样能推广',
      }),
      S('takeaway', '它也有软肋。作者自己写了：它继承了语言模型的老毛病，有时不看图，凭直觉瞎猜。例子一多，成本也涨。', {
        label: '作者承认的软肋', text: '偶尔**不看图**，凭直觉瞎猜\n例子一多，成本也涨', sub: '论文的说法：幻觉，和没有根据的猜测',
      }),
      S('outro', 'Flamingo 冻住了语言模型，可新层还得从零练。能不能两头都冻住，只练中间一小块？下一篇：BLIP-2。', { teaser: 'blip-2' }),
    ],
    lyrics: {
      title: '三十二个例子', style: 'House · 118 BPM', bpm: 118, beat: 'house', lineSecs: 2.9,
      lines: [
        ['三十二个例子，不用再训练', '六项任务上，把微调的都赢遍'],
        ['语言模型冻住，一层也不动', '中间插上新层，专门负责看懂'],
        ['门控一开始是零，新层等于没有', '慢慢学会睁眼，训练稳稳向前走'],
        ['四千三百万网页，图文交错着排', '图后面接啥字，读着读着就明白'],
        ['训练看五张，用的时候三十二张', '少样本学习，Flamingo 登场'],
      ],
    },
  },

  {
    id: 'blip-2', album: 'multimodal', ep: 6, source: 'handwritten',
    title_zh: '两头冻住，只训中间',
    title_en: 'BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models',
    arxiv: '2301.12597', year: 2023, venue: 'ICML 2023', org: 'Salesforce',
    authors: 'Junnan Li, Dongxu Li, Silvio Savarese 等',
    score: 9.3, tags: ['blip-2', 'q-former', '视觉语言'], likes: 42000,
    evidence: '图像模型、语言模型全冻住，只用 Q-Former 搭桥。',
    motivation: '视觉和语言一起从头训练，成本高得越来越离谱。',
    method: '两头模型都冻住，中间用 1.88 亿参数的 Q-Former 搭桥。',
    result: '零样本 VQAv2 比 Flamingo80B 高 8.7%，可训练参数少 54 倍。',
    conclusion: '冻住的现成模型接起来就很能打，还顺带听懂了文字指令。',
    teaser: { label: '下一集', title: 'GPT-4 写教材，教 AI 看图 · LLaVA', album: 'multimodal' },
    scenes: [
      S('hook', '图像模型是现成的，语言模型也是现成的，为什么不直接接上？Salesforce 说：中间差一座桥。他们的桥，只有 1.88 亿参数。', {
        kicker: '__album__', lines: ['眼睛现成，嘴也现成', '中间差**一座桥**'], sub: '2023 · Salesforce · ICML 2023', badges: ['Q-Former', '1.88 亿参数', '可训练参数少 54 倍'],
      }),
      S('compare', '多模态模型越训越贵：从像素到文字，一大堆参数从头练。BLIP-2 抠门到家，图像模型冻住，语言模型也冻住。', {
        left: { label: '以前 · 一起训', icon: '💸', items: ['视觉和语言一起练', '越训越贵'] },
        right: { label: 'BLIP-2', icon: '🧊', items: ['图像模型：冻住', '语言模型：冻住', '只练中间'] },
      }),
      S('flow', '中间这座桥叫 Q-Former。你可以把它想成一群记者，围着图像模型不停发问，最后只带 32 条摘要出去，给语言模型用。', {
        nodes: ['🖼️ 冻住的图像模型', '❓ 32 个提问向量', '📄 32 条视觉摘要', '🗣️ 冻住的语言模型'], note: 'Q-Former · 1.88 亿参数',
      }),
      S('bullets', '训练分两步。先对着图文对，练图和文配不配、对不对得上、能不能照图说话。再接上语言模型，教它把摘要翻译成对方听得懂的输入。', {
        items: [
          { icon: '🎯', title: '第一阶段', desc: '图文对比、图文匹配、照图生文' },
          { icon: '🔌', title: '第二阶段', desc: '接上冻结的语言模型，学生成' },
        ], note: '图像模型和语言模型全程冻结，只训 Q-Former',
      }),
      S('counter', '结果有多省？零样本看图问答，比 Flamingo 80B 还高 8.7%，可训练的参数却少了 54 倍。', {
        value: 54, unit: ' 倍', label: '可训练参数更少', sub: '零样本 VQAv2 还高 8.7%',
      }),
      S('chain', '训练账单也漂亮。最大的那版，用一台 16 卡的 A100 机器，第一阶段不到 6 天，第二阶段不到 3 天。', {
        nodes: ['🖥️ 一台 16 卡 A100', '⏱️ 第一阶段 < 6 天', '⏱️ 第二阶段 < 3 天'], label: '最大模型的预训练账单',
      }),
      S('takeaway', '更妙的是接上会聊天的语言模型之后，它突然听得懂指令了。让它讲讲图里的知识点，它能一步一步推理。', {
        label: '白捡的本事', text: '接上会聊天的语言模型\n它就**听得懂指令**了', sub: '看图讲知识、看图对话，都没专门教',
      }),
      S('outro', 'BLIP-2 会看图说话了。可作者也承认，喂几个例子让它现学，不管用。下一篇：LLaVA，请 GPT-4 批量写教材，教它聊天。', { teaser: 'llava' }),
    ],
    lyrics: {
      title: '两头冻住', style: 'Jazz Rap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['图像模型现成，语言模型现成', '中间架一座桥，两头冻成冰'],
        ['三十二个提问，围着图像跑', '只带三十二条摘要，往外捎'],
        ['先对图文对齐，再接上大脑', '桥只有一点八八亿，真轻巧'],
        ['看图问答零样本，高了八点七', '训练参数少了五十四倍，真稀奇'],
        ['接上会聊天的，突然开窍', '听得懂指令，一步步把理推到'],
        ['喂几个例子现学，它不灵', 'LLaVA 接棒，下一集再听'],
      ],
    },
  },

  {
    id: 'llava', album: 'multimodal', ep: 7, source: 'handwritten',
    title_zh: 'GPT-4 写教材，教 AI 看图',
    title_en: 'Visual Instruction Tuning',
    arxiv: '2304.08485', year: 2023, venue: 'NeurIPS 2023 Oral', org: 'UW-Madison / Microsoft Research',
    authors: 'Haotian Liu, Chunyuan Li, Qingyang Wu 等',
    score: 9.4, tags: ['llava', '指令微调', '开源'], likes: 51000,
    evidence: '让看不见图的 GPT-4 写教材，教模型看图聊天。',
    motivation: '语言模型靠机器生成的指令数据变听话，多模态这边还没人试。',
    method: '把图翻成描述和位置框，让 GPT-4 写出 15.8 万条指令数据。',
    result: 'Science QA 上 92.53% 新纪录，聊天得分达 GPT-4 的 85.1%。',
    conclusion: '视觉指令微调这条路走得通，数据、模型和代码全部公开。',
    teaser: { label: '下一集', title: '一口气读 1000 万 token · Gemini 1.5', album: 'multimodal' },
    scenes: [
      S('hook', '想教 AI 看图聊天，得有人写十几万条对话。谁写？他们让 GPT-4 写。可那时的 GPT-4，根本看不见图。', {
        kicker: '__album__', lines: ['GPT-4 **看不见图**', '却写出了看图教材'], sub: '2023 · LLaVA · NeurIPS 2023 Oral', badges: ['视觉指令微调', '15.8 万条数据', '开源'],
      }),
      S('flow', '先把图翻译成文字：一段描述图里有什么，一组框标出东西在哪儿。GPT-4 读着就像看见了图，照着写对话、描述和推理题。', {
        nodes: ['🖼️ 一张图', '💬 文字描述 + 位置框', '🤖 纯文字版 GPT-4', '📚 对话 / 描述 / 推理题'], note: '人只手写了几个示范例子',
      }),
      S('bars', '这样攒出 15.8 万条看图指令数据：对话 5.8 万条，看图描述 2.3 万条，复杂推理 7.7 万条。', {
        title: '15.8 万条数据，都是什么', bars: [
          { label: '复杂推理', note: '7.7 万条', value: 100 },
          { label: '对话', note: '5.8 万条', value: 75 },
          { label: '看图描述', note: '2.3 万条', value: 30 },
        ],
      }),
      S('chain', '模型简单得出奇。眼睛是 CLIP 的视觉编码器，脑子是开源的 Vicuna，中间就一层线性层，把图片特征翻译成词向量。', {
        nodes: ['👁️ CLIP 视觉编码器', '📐 一层线性层', '🗣️ Vicuna 语言模型', '🎓 指令微调'], label: 'LLaVA 的结构，就这么简单',
      }),
      S('counter', '效果：在科学问答考卷 Science QA 上，微调后拿到 90.92%。再请 GPT-4 复核，两边答案不一致时重新裁决，冲到 92.53%。', {
        value: 92.53, decimals: 2, unit: '%', label: 'Science QA · LLaVA + GPT-4 裁决', sub: 'LLaVA 单独微调 90.92% · 当时的新纪录',
      }),
      S('takeaway', '评分也出了新招。开放式看图聊天没有标准答案，怎么打分？请 GPT-4 当裁判，对比两边回答。LLaVA 拿到 GPT-4 的 85.1%。', {
        label: '没有标准答案，怎么打分', text: '请 **GPT-4 当裁判**\n相对得分 85.1%', sub: '参照物：GPT-4 自己的回答',
      }),
      S('bullets', '作者也没回避：它可能一本正经地编造图里没有的东西。所以数据、模型、代码全开源，请大家一起挑毛病。', {
        items: [
          { icon: '🐛', title: '也会编造', desc: '输出不一定有图有据' },
          { icon: '🌍', title: '全部开源', desc: '数据、模型、代码' },
          { icon: '🔧', title: '请大家挑毛病', desc: '让社区一起改进' },
        ],
      }),
      S('outro', '眼睛和嘴终于接进了一个脑子，还学会了听指令。可它一次只能看一张图。一次看十个小时的视频行不行？下一篇：Gemini 1.5。', { teaser: 'gemini-15' }),
    ],
    lyrics: {
      title: 'GPT-4 写教材', style: 'Lo-fi 说唱 · 86 BPM', bpm: 86, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['想教它看图聊天，谁来写对话', 'GPT-4 来动笔，可它看不见画'],
        ['先把图翻成字，描述加位置框', '它读着就像看见，教材写了一筐'],
        ['十五万八千条，全由它来出题', 'CLIP 配 Vicuna，线性层连起'],
        ['科学问答九十二点五三', '裁判还是 GPT-4，答案再核一遍'],
        ['开放聊天没标准，GPT-4 来批', '对着它的答案，拿到八十五点一'],
        ['它也会编造，作者没藏', '数据模型代码，全开源亮堂'],
      ],
    },
  },

  {
    id: 'gemini-15', album: 'multimodal', ep: 8, source: 'handwritten',
    title_zh: '一口气读 1000 万 token',
    title_en: 'Gemini 1.5: Unlocking multimodal understanding across millions of tokens of context',
    arxiv: '2403.05530', year: 2024, venue: 'arXiv 2024', org: 'Google DeepMind',
    authors: 'Gemini Team, Petko Georgiev, Ving Ian Lei 等',
    score: 9.3, tags: ['gemini', '长上下文', '多模态'], likes: 44000,
    evidence: '一次读 1000 万 token，文字音频视频都能大海捞针。',
    motivation: '模型一次能读的内容有限，长文档、长视频、长音频装不下。',
    method: '混合专家架构的多模态模型，把上下文拉到 1000 万 token。',
    result: '1000 万 token 内的大海捞针找回率超过 99%，100 万时是 99.7%。',
    conclusion: '整本书、整个代码库都能直接塞进去；但检索好，不代表什么都好。',
    teaser: { label: '关注追更', title: 'AI 的眼睛和耳朵 · 完结', album: 'multimodal' },
    scenes: [
      S('hook', '别的模型，一次读一二十万个 token 就到顶。Gemini 1.5 Pro 读了 1000 万个。资料堆里藏一句话，它 99% 以上都能找回来。', {
        kicker: '__album__', lines: ['一口气读 **1000 万**', '个 token 不带忘'], sub: '2024 · Google DeepMind', badges: ['多模态', '大海捞针', '混合专家'],
      }),
      S('bars', '1000 万 token 是多少？大约 700 万个英文单词，或 107 小时的音频，或 10.5 小时的视频。文字、声音、画面，它原生都认。', {
        title: '约 1000 万 token，一次装得下', bars: [
          { label: '文本', note: '约 700 万个单词', value: 100 },
          { label: '视频', note: '约 10.5 小时', value: 99 },
          { label: '音频', note: '约 107 小时', value: 97 },
        ],
      }),
      S('flow', '怎么证明？玩大海捞针。把一句话藏进上百万 token 的资料里，让模型找出来。文字、音频、视频，挨个测。', {
        nodes: ['📚 塞进一大堆资料', '📌 藏一句话进去', '🔎 让模型找出来', '✅ 文字、音频、视频'], note: '大海捞针实验 Needle in a Haystack',
      }),
      S('counter', '读文字的时候，到 100 万 token 找回率 99.7%；拉到 1000 万，还有 99.2%。', {
        value: 99.2, decimals: 1, unit: '%', label: '文字 · 读满 1000 万 token 的找回率', sub: '读到 100 万 token 时是 99.7%',
      }),
      S('takeaway', '记性这么好，用法就变了。不用再把资料切碎、检索、拼凑，整本书、整个代码库、上百小时的录音，直接塞进去问。', {
        label: '记性好，用法就变了', text: '不用切碎了再检索\n**整个代码库直接塞进去**', sub: '整本文档、几小时视频、上百小时音频',
      }),
      S('bullets', '最惊人的是学语言。把一本 500 页的语法书和一本词典塞进上下文，它就学会了翻译一种巴布亚小语种，水平跟照着学的人差不多。', {
        items: [
          { icon: '📖', title: '500 页语法书', desc: '整本放进上下文' },
          { icon: '📘', title: '一本词典', desc: '同样放进上下文' },
          { icon: '🗣️', title: 'Kalamang', desc: '巴布亚小语种，不到 200 人会说' },
        ], note: '翻译水平：和照着同样材料学的人差不多',
      }),
      S('bars', '藏一根针好找，一次藏 100 根、要全找出来，找回率就掉到六七成了。谷歌自己也说：这是最简单的测法，别高兴太早。', {
        title: '「多根针」：一次藏 100 根，要全找出来', bars: [
          { label: '读满 12.8 万 token', note: '约 70%', value: 70 },
          { label: '读满 100 万 token', note: '60% 以上', value: 61 },
        ],
      }),
      S('outro', 'ViT 给了它眼睛，Whisper 和 VALL-E 给了它耳朵和嘴，Flamingo 它们把这一切接进一个脑子。这个星球到这里完结，关注追更。', { teaser: null }),
    ],
    lyrics: {
      title: '一千万个 token', style: 'Synthwave · 120 BPM', bpm: 120, beat: 'house', lineSecs: 2.9,
      lines: [
        ['一千万个 token，一口气读完', '大海里藏根针，它一眼就看见'],
        ['七百万个单词，十小时半的戏', '一百零七小时声音，装进脑子里'],
        ['读到一百万，几乎没落下', '再读十倍长，依然顶呱呱'],
        ['五百页语法，词典也一起', '不到两百人的话，学得一样齐'],
        ['一根针好找，百根有点难找', '谷歌自己说，别急着叫好'],
      ],
    },
  },
]);
