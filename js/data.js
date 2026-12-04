/* ============================================================
 * PaperReel · 内容数据
 * ------------------------------------------------------------
 * 每个「剧集」= 一篇论文的 60~100 秒口语化讲解。
 * 字段对齐 daily-paper-reader 论文页的 frontmatter（Step 4 速览 + Step 6 精读）：
 *   title_zh / evidence / tldr / motivation / method / result / conclusion
 * scenes[].n = 解说词（给 TTS），scenes[].v = 画面参数（给渲染器）
 * ============================================================ */

const ALBUMS = {
  llm: {
    id: 'llm', title: '大模型是怎么炼成的', sub: '从 Transformer 到推理模型',
    color: '#6C8CFF', color2: '#B388FF', glow: 'rgba(108,140,255,.45)', emoji: '🧠', glyph: '炼', ink: '#fff',
  },
  paint: {
    id: 'paint', title: 'AI 是怎么学会画画的', sub: 'GAN → 扩散 → Stable Diffusion',
    color: '#FF8A5B', color2: '#FFD36E', glow: 'rgba(255,138,91,.45)', emoji: '🎨', glyph: '画', ink: '#1B1206',
  },
  today: {
    id: 'today', title: '今日新鲜论文', sub: '2026-12-03 · 来自 arXiv',
    color: '#2ED3B7', color2: '#7BE0AD', glow: 'rgba(46,211,183,.45)', emoji: '📰', glyph: '新', ink: '#06201A',
  },
};

// 场景构造器：type / narration / visual
const S = (t, n, v = {}) => ({ t, n, v });

const EPISODES = [
  /* ===================== 专辑一：大模型是怎么炼成的 ===================== */
  {
    // 本集的 evidence / tldr / motivation / method / result / conclusion 直接取自
    // daily-paper-reader 生成的论文页 docs/201706/12/1706.03762v1-attention-is-all-you-need.md；
    // 解说词（scenes[].n）为 PaperReel 自行撰写。
    id: 'transformer', album: 'llm', ep: 1, source: 'handwritten',
    title_zh: '注意力即一切', title_en: 'Attention Is All You Need',
    arxiv: '1706.03762', year: 2017, venue: 'NeurIPS 2017', org: 'Google',
    authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit 等 8 人',
    score: 10.0, tags: ['transformer', 'attention'], likes: 128000, comments: 2048,
    evidence: '提出Transformer纯注意力架构，显著提升并行化与翻译质量。',
    dprPage: 'https://ziwenhahaha.github.io/daily-paper-reader/#/201706/12/1706.03762v1-attention-is-all-you-need',
    tldr: '本研究针对传统序列转导模型依赖复杂循环或卷积神经网络、计算效率低且难以并行化的问题，提出了 Transformer 架构。该架构完全摒弃了循环和卷积，仅依靠自注意力机制实现编码器-解码器连接。实验证明，Transformer 在机器翻译任务上不仅取得了 SOTA 性能，还显著提升了训练效率和并行化能力，并能良好推广至语法解析等其他任务。',
    motivation: '传统的循环和卷积神经网络在处理长序列时存在计算效率低和难以并行化的问题。',
    method: '提出了一种名为 Transformer 的新架构，完全基于注意力机制，彻底取代了循环和卷积结构。',
    result: '在 WMT 2014 英德和英法翻译任务中均刷新了 BLEU 得分纪录，且训练成本大幅降低。',
    conclusion: 'Transformer 证明了仅靠注意力机制即可实现卓越的序列建模能力，并具有极强的通用性和高效性。',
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
        src: 'assets/figures/fig-001.webp', caption: '论文 Figure 1 · daily-paper-reader 自动提取', origin: 'top',
      }),
      S('figure', '拆开看，核心是多头注意力：同一个句子，从好几个角度同时看。', {
        src: 'assets/figures/fig-003.webp', caption: '论文 Figure 2 · Multi-Head Attention', origin: 'center',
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
      title: '注意力即一切', style: 'Lo-fi 说唱 · 88 BPM', lineSecs: 3.6,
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
    title_zh: '神经网络语言模型的规模定律', title_en: 'Scaling Laws for Neural Language Models',
    arxiv: '2001.08361', year: 2020, venue: 'arXiv 2020', org: 'OpenAI',
    authors: 'Jared Kaplan, Sam McCandlish, Tom Henighan, Tom Brown 等',
    score: 9.6, tags: ['scaling', 'llm'], likes: 64000, comments: 1130,
    evidence: '提出规模定律：性能随参数、数据、算力平滑提升，且与模型形状关系很弱。',
    tldr: '研究了语言模型性能随参数量、数据集大小和训练算力扩展的变化规律，发现损失随规模呈幂律下降，且对模型结构细节（深度、宽度等）不敏感。',
    motivation: '在投入巨额算力训练大模型之前，人们并不清楚「规模」与「性能」之间是否存在可预测的规律。',
    method: '训练一大批不同参数量、数据量与训练算力的语言模型，拟合损失与规模之间的幂律关系。',
    result: '性能随参数量、数据量和算力平滑、可预测地提升（幂律），而与网络形状（层数、宽度、头数）关系很弱。',
    conclusion: '大模型性能可以被外推预测，这为后来「堆规模」的军备竞赛提供了理论依据。',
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
      S('counter', 'OpenAI 照着这条曲线一路拉满，一年后交出了 GPT-3：1750 亿参数。整个行业从此进入军备竞赛。', {
        value: 175, unit: ' 亿参数', label: 'GPT-3 · 2020', sub: '从此进入「军备竞赛」',
      }),
      S('compare', '不过两年后，DeepMind 的 Chinchilla 打了个补丁：同样的算力，别光把模型喂胖，参数和数据要一起长。', {
        left: { label: 'Gopher', items: ['2800 亿参数', '数据相对偏少'] },
        right: { label: 'Chinchilla', items: ['700 亿参数', '1.4 万亿 token', '同算力，效果更好'] },
      }),
      S('outro', '一句话记住它：大模型的性能，是可以被提前算出来的。下一篇：模型变大了，可它还只会接龙，怎么让它听懂人话？', { teaser: 'instructgpt' }),
    ],
  },
  {
    id: 'instructgpt', album: 'llm', ep: 3, source: 'handwritten',
    title_zh: '用人类反馈训练模型听话', title_en: 'Training language models to follow instructions with human feedback',
    arxiv: '2203.02155', year: 2022, venue: 'arXiv 2022', org: 'OpenAI',
    authors: 'Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida 等',
    score: 9.4, tags: ['rlhf', 'alignment'], likes: 52100, comments: 980,
    evidence: '提出 InstructGPT 与三阶段 RLHF，1.3B 模型在人类评测中胜过 175B GPT-3。',
    tldr: 'GPT-3 虽然强大，但往往不听指令、输出不真实或有害。InstructGPT 用「示范学习 → 奖励模型 → 强化学习」三步对齐，使 1.3B 模型在人类评测中优于 175B GPT-3。',
    motivation: '增大模型并不能让模型更好地「遵循用户意图」，输出仍可能不帮忙、不真实甚至有害。',
    method: '三阶段对齐：人类示范做监督微调（SFT），人类排序训练奖励模型（RM），再用 PPO 强化学习。',
    result: '1.3B 的 InstructGPT 在人类评测中显著优于 175B 的 GPT-3，同时更真实、更无害。',
    conclusion: '对齐（alignment）是独立于能力的另一个维度，RLHF 从此成为对话模型的标配。',
    teaser: { label: '下一集', title: '一句咒语让模型会思考', album: 'llm' },
    scenes: [
      S('hook', '一个 13 亿参数的小模型，在人类评测里赢了大它 100 倍的 GPT-3。它靠的不是更博学，而是更听话。', {
        kicker: '__album__', lines: ['小 100 倍', '却**更讨人喜欢**'], sub: '2022 · OpenAI · InstructGPT', badges: ['1.3B vs 175B', 'RLHF'],
      }),
      S('compare', 'GPT-3 很博学，可你让它写封邮件，它可能接着编起故事来。因为它本质上只会一件事：把文字往下续。', {
        left: { label: 'GPT-3', icon: '📖', items: ['只会「续写」', '答非所问', '有时还胡说'] },
        right: { label: 'InstructGPT', icon: '✅', items: ['听懂指令再回答', '更真实', '更无害'] },
      }),
      S('loop', 'OpenAI 的解法叫 RLHF，分三步：先请人写示范答案，教模型照着学；再让模型写多个答案，由人来排序，训练一个评委模型；最后让模型不断作答，评委打分，用强化学习往高分方向学。', {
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
  },
  {
    id: 'cot', album: 'llm', ep: 4, source: 'handwritten',
    title_zh: '思维链提示激发大模型推理', title_en: 'Chain-of-Thought Prompting Elicits Reasoning in Large Language Models',
    arxiv: '2201.11903', year: 2022, venue: 'NeurIPS 2022', org: 'Google',
    authors: 'Jason Wei, Xuezhi Wang, Dale Schuurmans, Quoc Le 等',
    score: 9.5, tags: ['reasoning', 'prompting'], likes: 47000, comments: 862,
    evidence: '只需在少样本示例中写出中间推理步骤，即可大幅提升大模型在数学与常识推理任务上的表现。',
    tldr: '提出思维链提示（Chain-of-Thought）：在少样本示例中加入中间推理步骤，使大模型在算术、常识和符号推理任务上显著提升，且该能力随模型规模涌现。',
    motivation: '直接预测答案的方式难以完成需要多步推理的任务。',
    method: '在提示的示例中写出完整的中间推理步骤，引导模型在作答前先生成推理链。',
    result: '在 GSM8K 上，PaLM 540B 的准确率从 17.9% 提升到 56.9%，超过当时专门微调的模型。',
    conclusion: '思维链是一种随规模涌现的能力，为后来的推理模型奠定了思路。',
    teaser: { label: '下一专辑', title: 'AI 是怎么学会画画的', album: 'paint' },
    scenes: [
      S('hook', '让大模型做数学题老出错？Google 发现，只要在提示词里加一句「让我们一步一步思考」，正确率就提高了三倍多。', {
        kicker: '__album__', lines: ['让我们', '**一步一步**', '思考'], sub: '2022 · Google · Chain-of-Thought', badges: ['GSM8K', '17.9% → 56.9%'],
      }),
      S('compare', '以前我们让模型读完题直接报答案。可数学题得打草稿，不列式子直接写结果，当然容易错。', {
        left: { label: '直接作答', icon: '🎲', items: ['题目 → 答案', '跳过推理', '全凭直觉'] },
        right: { label: '思维链', icon: '🪜', items: ['题目 → 步骤 → 答案', '先推理再回答', '一步步写出来'] },
      }),
      S('flow', '做法简单到离谱：在示例里把解题的中间步骤写出来。模型照猫画虎，就学会了先推理、再回答。', {
        nodes: ['📐 题目', '📝 中间步骤 · 每一步都写出来', '✅ 答案'], note: '只需改几个示例，不用重新训练',
      }),
      S('counter', '在小学数学题集 GSM8K 上，PaLM 540B 直接作答的正确率是 17.9%，加上思维链之后冲到 56.9%，超过当时专门微调的模型。', {
        value: 56.9, decimals: 1, unit: '%', label: 'GSM8K · PaLM 540B', sub: '直接作答 17.9% → 思维链 56.9%',
      }),
      S('bullets', '更妙的是，模型越大越受益。小模型只是瞎编推理，大模型是真的在推理。', {
        items: [
          { icon: '🐜', title: '小模型', desc: '步骤像模像样，结果还是错' },
          { icon: '🐘', title: '大模型', desc: '步骤真正带动正确率' },
        ], note: '涌现能力：规模到一定程度才出现',
      }),
      S('takeaway', '从这篇开始，「让 AI 先想再答」成了标配。今天的推理模型，把这个「想」的过程训练进了模型里，源头就在这里。', {
        label: '先想，再答', text: '让模型把**思考过程**写出来', sub: '思维链 → 推理模型',
      }),
      S('outro', '第一季到这里就完结啦。下一个专辑：AI 是怎么学会画画的。文字搞定了，图像又该怎么办？', { teaser: 'gan' }),
    ],
  },

  /* ===================== 专辑二：AI 是怎么学会画画的 ===================== */
  {
    id: 'gan', album: 'paint', ep: 1, source: 'handwritten',
    title_zh: '生成对抗网络', title_en: 'Generative Adversarial Nets',
    arxiv: '1406.2661', year: 2014, venue: 'NeurIPS 2014', org: 'Université de Montréal',
    authors: 'Ian Goodfellow, Jean Pouget-Abadie, Mehdi Mirza, Bing Xu, David Warde-Farley, Sherjil Ozair, Aaron Courville, Yoshua Bengio',
    score: 10.0, tags: ['gan', 'generative'], likes: 88000, comments: 1512,
    evidence: '提出生成对抗网络：生成器与判别器互相博弈，开创了生成模型的新范式。',
    tldr: '提出生成对抗网络（GAN）：同时训练生成器 G 与判别器 D，G 尽量生成以假乱真的数据，D 尽量分辨真假，二者在极小极大博弈中共同进步。',
    motivation: '深度学习在判别任务上成功，但生成复杂高维数据一直很困难。',
    method: '生成器与判别器对抗训练：G 把噪声映射为样本，D 判断样本真假，交替优化直到 G 的输出无法被 D 区分。',
    result: '在 MNIST、TFD 和 CIFAR-10 上验证了框架的可行性与潜力。',
    conclusion: 'GAN 开创了对抗生成范式，影响了此后近十年的图像生成研究。',
    teaser: { label: '下一集', title: '从噪点里显影 · 扩散模型', album: 'paint' },
    scenes: [
      S('hook', '2014 年，Ian Goodfellow 在一次朋友聚会后想到了一个点子：让两个神经网络互相欺骗。当晚，代码就跑通了。', {
        kicker: '__album__', lines: ['让两个 AI', '**互相欺骗**'], sub: '2014 · GAN · Goodfellow 等', badges: ['造假者', '鉴定师'],
      }),
      S('compare', '这个点子叫生成对抗网络，GAN。就像两个玩家：一个造假者，负责画假画；一个鉴定师，负责分辨真假。', {
        left: { label: '造假者 Generator', icon: '🎨', items: ['负责画假画', '想骗过鉴定师'] },
        right: { label: '鉴定师 Discriminator', icon: '🔍', items: ['分辨真假', '想抓出造假者'] },
      }),
      S('loop', '造假者每次被识破，就精进一点；鉴定师每次被骗，也升级一点。几万回合下来，造假者画的东西，人眼已经分不出真假。', {
        nodes: ['🎨 造假者作画', '🔍 鉴定师判真假', '🔁 双方升级'], note: '对抗训练',
      }),
      S('bullets', '这一招太通用了：换脸、老照片上色，还有那个很有名的网站「这个人不存在」，背后都是 GAN。', {
        items: [
          { icon: '🕵️', title: '这个人不存在的', desc: 'thispersondoesnotexist.com' },
          { icon: '🖼️', title: '老照片修复 / 上色', desc: 'GAN 的经典应用' },
          { icon: '🔄', title: '换脸与超分辨率', desc: '同一套思想' },
        ],
      }),
      S('takeaway', '不过 GAN 有个老毛病：训练不稳定，爱走极端，经常只学会画那么几种样子。', {
        label: '老毛病', text: '训练不稳定\n**模式坍塌**：翻来覆去只会那几招', sub: '这个难题，要等六年后的另一篇论文',
      }),
      S('outro', '不用对抗，改用慢工出细活。下一篇：扩散模型，Stable Diffusion 的祖师爷。', { teaser: 'ddpm' }),
    ],
  },
  {
    id: 'ddpm', album: 'paint', ep: 2, source: 'handwritten',
    title_zh: '去噪扩散概率模型', title_en: 'Denoising Diffusion Probabilistic Models',
    arxiv: '2006.11239', year: 2020, venue: 'NeurIPS 2020', org: 'Google Research',
    authors: 'Jonathan Ho, Ajay Jain, Pieter Abbeel',
    score: 10.0, tags: ['diffusion', 'generative'], likes: 73000, comments: 1288,
    evidence: '提出 DDPM：通过学习逐步去噪生成图像，训练稳定、效果媲美 GAN，奠定扩散模型基础。',
    tldr: 'DDPM 把生成建模为逐步去噪：前向过程向图像不断加噪，训练网络预测噪声并反向逐步去噪，从而生成高质量图像。',
    motivation: 'GAN 训练不稳定、容易模式坍塌；需要一种训练更稳定、生成质量同样高的方法。',
    method: '定义逐步加噪的前向过程，训练网络在每一步预测噪声，推理时从纯噪声出发反向逐步去噪。',
    result: '在 CIFAR10 等数据集上取得当时最先进的生成质量，与 GAN 相当。',
    conclusion: '扩散模型以稳定的训练和优秀的生成质量，成为此后图像与视频生成的主流范式。',
    teaser: { label: '下一集', title: '压缩才是生产力 · 潜空间扩散', album: 'paint' },
    scenes: [
      S('hook', '现在所有 AI 画图工具，Midjourney、Stable Diffusion，地基都是 2020 年的这篇论文：去噪扩散模型。', {
        kicker: '__album__', lines: ['从一团噪点里', '**显影**出一张图'], sub: '2020 · DDPM · Ho, Jain, Abbeel', badges: ['扩散模型', 'NeurIPS 2020'],
      }),
      S('flow', '思路特别反直觉：先往一张清楚的图上加噪声，一步比一步模糊，直到变成一锅纯噪点。', {
        nodes: ['🖼️ 清晰的图', '🌫️ 加一点噪', '🌫️🌫️ 再加一点', '⬜ 纯噪点'], note: '前向过程 · 逐步加噪',
      }),
      S('noise', '然后训练一个网络，学会把这过程倒着走：每次去掉一点点噪声。推理时从随机噪点开始，像照片在显影液里慢慢浮现。', {
        label: '反向去噪 · 从噪点显影', steps: 6,
      }),
      S('compare', '它不像 GAN 那样要两个网络互搏，训练稳得多，画面也丰富。唯一的代价是慢，要一步步迭代几十上百步。', {
        left: { label: 'GAN', items: ['两个网络互搏', '训练不稳定', '画面容易单一'] },
        right: { label: '扩散模型', items: ['训练稳定', '画面丰富', '但推理慢'] },
      }),
      S('takeaway', '扩散模型从此接管了图像生成，还搬进了视频生成。今天的 Sora、可灵，底层都是这套「加噪再去噪」的思想。', {
        label: '扩散无处不在', text: '图像 → 视频 → 3D', sub: 'Sora、可灵、Veo 都建立在扩散思想之上',
      }),
      S('outro', '可是在像素上一步步去噪太贵了。怎么把它变快、变小，跑进每个人的显卡？下一篇：潜空间扩散。', { teaser: 'ldm' }),
    ],
    lyrics: {
      title: '从噪点里显影', style: 'Chill Pop · 92 BPM', lineSecs: 3.4,
      lines: [
        ['往一张照片，撒一把雪', '再撒一把，直到看不出原本的一切'],
        ['可你反过来走，轻轻吹一口气', '轮廓慢慢浮现，像显影液里的奇迹'],
        ['一步一步去噪，不着急', '几十步以后，是一张全新的画集'],
        ['GAN 互相欺骗，扩散慢工出细活', 'Sora 和可灵，都从这团噪点走过'],
      ],
    },
  },
  {
    id: 'ldm', album: 'paint', ep: 3, source: 'handwritten',
    title_zh: '用潜扩散模型做高分辨率图像合成', title_en: 'High-Resolution Image Synthesis with Latent Diffusion Models',
    arxiv: '2112.10752', year: 2022, venue: 'CVPR 2022', org: 'LMU Munich / Runway',
    authors: 'Robin Rombach, Andreas Blattmann, Dominik Lorenz, Patrick Esser, Björn Ommer',
    score: 9.8, tags: ['diffusion', 'stable-diffusion'], likes: 61000, comments: 1074,
    evidence: '把扩散过程搬到压缩后的潜空间，并用交叉注意力引入文本条件，是 Stable Diffusion 的直接源头。',
    tldr: 'Latent Diffusion 先用 VAE 把图像压到潜空间，再在潜空间中做扩散，并用交叉注意力接入文本等条件，大幅降低计算量，实现高分辨率文生图。',
    motivation: '在像素空间直接做扩散计算量巨大，难以在有限算力下训练和推理。',
    method: '用自编码器把图像压缩到潜空间，在潜空间中进行去噪扩散，并用交叉注意力注入文本条件。',
    result: '计算量大幅下降，同时保持高质量的高分辨率图像合成效果。',
    conclusion: 'LDM 让扩散模型走向实用，直接催生了开源的 Stable Diffusion。',
    teaser: { label: '下一专辑', title: '今日新鲜论文 · 2026-12-03', album: 'today' },
    scenes: [
      S('hook', 'Stable Diffusion 为什么能在一张消费级显卡上跑？答案就俩字：压缩。', {
        kicker: '__album__', lines: ['**压缩**', '才是生产力的关键'], sub: '2022 · Latent Diffusion · CVPR 2022', badges: ['潜空间', 'Stable Diffusion 之源'],
      }),
      S('flow', '在像素上做扩散，像在 4K 图上一格一格修，太贵。Latent Diffusion 先用编码器把图片压进一个很小的潜空间，细节没了，但意思都在。', {
        nodes: ['🖼️ 像素图', '🗜️ 编码器', '✨ 潜空间 · 去噪在这里', '🔓 解码器', '🖼️ 高清图'], note: '压缩后再扩散',
      }),
      S('bullets', '他们还加了一个关键设计：用文字控制生成。文本编码后，通过交叉注意力指挥图像该往哪去。这就是文生图的标准姿势。', {
        items: [
          { icon: '📝', title: '文本编码', desc: '把提示词变成向量' },
          { icon: '🎛️', title: '交叉注意力', desc: '用文字「指挥」画面' },
          { icon: '🎯', title: '文生图', desc: '从此成为标准姿势' },
        ],
      }),
      S('counter', '计算量降了一个数量级以上，画质几乎不打折。2022 年 8 月，基于它的 Stable Diffusion 开源发布。', {
        value: 10, unit: '× 以上', label: '计算量大幅下降', sub: '2022 年 8 月 · Stable Diffusion 开源',
      }),
      S('takeaway', 'AI 画图从此从实验室飞进了每个人的电脑。回看这三集：GAN 教会机器画，扩散让它又稳又好，潜空间让它人人可用。', {
        label: '三集小结', text: 'GAN 会画\n扩散画好\n**潜空间人人可用**', sub: '关注专辑，每天刷一篇论文',
      }),
      S('outro', '这个专辑完结啦。接下来，看看今天的 arXiv 上又有什么新鲜论文。', { teaser: 'gpl' }),
    ],
  },

  /* ============== 专辑三：今日新鲜论文（真实 arXiv，2026-12-02 提交） ============== */
  {
    id: 'gpl', album: 'today', ep: 1, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '接地策略学习：让操作电脑的 AI 先看屏幕再动手', title_en: 'Grounded Policy Learning for Computer Use Agents',
    arxiv: '2612.04357', year: 2026, venue: 'arXiv · 2026-12-02', org: 'Hyunseo Yang, Byungwoo Jeon, Jinheon Baek, Jinwoo Shin',
    score: 9.2, tags: ['agent', 'computer-use', 'rl'], likes: 9400, comments: 216,
    evidence: 'AI 操作电脑时常「不看屏幕瞎点」，GPL 用反事实状态对的强化学习，把 OSWorld 成功率从 37.6% 提到 48.0%。',
    tldr: '电脑操作 Agent 常做出「看似合理却对不上当前屏幕」的动作，因为人类演示里几乎每步都成功。GPL 用强化学习奖励与当前屏幕匹配的动作，并用反事实状态对逼模型真的去看屏幕。',
    motivation: '在人类演示上做模仿学习时，几乎每个动作都会成功，Agent 可以不看屏幕、只凭指令和上一步就猜出下一步。',
    method: 'GPL：用强化学习奖励与当前屏幕匹配的动作；构造「反事实状态对」——指令与历史动作不变，只改动截图中的一个界面元素或屏幕描述中的一句话。',
    result: '仅用 1K 条 AgentNet 演示，Qwen3.5-9B 在 OSWorld-Verified 的成功率从 37.6% 提升到 48.0%；UI-Venus-2-9B 从 63.6% 提升到 68.3%；并提出 CUASense 基准。',
    conclusion: 'Agent 的低级失误往往源于训练数据太「顺」，显式的接地奖励与反事实训练能有效纠正。',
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
      title: '别闭眼乱点', style: 'Lo-fi 说唱 · 88 BPM', lineSecs: 3.4,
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
    title_zh: '多入口攻击：Agent 的安全取决于最薄弱的入口', title_en: 'Multi Surface Attack: An Agent Is Only as Safe as Its Weakest Surface',
    arxiv: '2612.04309', year: 2026, venue: 'arXiv · 2026-12-02', org: 'Md Touhidul Islam, Khan Thamid Hasan 等',
    score: 8.8, tags: ['security', 'agent', 'prompt-injection'], likes: 7100, comments: 188,
    evidence: '同一句恶意提示词换一个攻击面，攻击成功率相对提升最高 100%；多入口同时攻击效果叠加。',
    tldr: '大模型 Agent 暴露在很多入口上：用户消息、系统提示词、工具输出、环境状态等。论文系统研究同一攻击经不同入口进入的效果，发现换一个更脆弱的入口可让攻击成功率相对提升最高 100%，并提出多入口攻击 MSA。',
    motivation: '已有研究通常只从单一或有限的入口注入恶意提示，没有把「入口」本身当作变量来研究。',
    method: '把同一句恶意提示词从 9 种攻击面分别送入 Agent，在 5 个大模型、4 个基准上对比；并研究多入口同时攻击的效果。',
    result: '换到更脆弱的入口可使攻击成功率相对提升最高 100%；多入口同时攻击可显著提升成功率，但并非入口越多越好。',
    conclusion: 'Agent 的安全性取决于最薄弱的入口，防护不能只盯着用户输入。',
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
  },
  {
    id: 'gcl', album: 'today', ep: 3, source: 'handwritten', submitted: '2026-12-02',
    title_zh: '生成式课程学习', title_en: 'Generative Curriculum Learning',
    arxiv: '2612.04319', year: 2026, venue: 'arXiv · 2026-12-02', org: 'Animesh Jha, Karthik Mohan, Maximilian Böther 等',
    score: 8.9, tags: ['curriculum', 'pretraining', 'synthetic-data'], likes: 5800, comments: 142,
    evidence: '给大模型「排课」一直不稳定：一种方法在一个语料上涨 6 个点，换一个语料就掉 6 个点。作者转向把课程写进数据里。',
    tldr: '课程学习在 LLM 预训练里效果互相矛盾。论文指出原因：现有方法拿现成语料硬排顺序，而语料本身不是为循序渐进设计的。于是提出「生成式课程学习」：先设计阶段，再为每个阶段生成数据。',
    motivation: '课程学习在强化学习和人类学习中很常见，但在大模型预训练里结果不一致，同一方法换个语料就从涨 6 个点变成掉 6 个点。',
    method: '先定义难度递进的阶段，再为每个阶段生成数据。例如把数学题按 1 到 7 年级的难度改写，按年级顺序训练。',
    result: '在 0.6B 与 1.7B 参数的模型上，按年级顺序训练在 GSM8K 和 MATH-500 pass@8 上比均匀采样高 3 到 6 个百分点，并在数学和代码上均成立。',
    conclusion: '用显式设计的进程来生成数据，是课程学习一个有潜力且未被充分探索的方向。',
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
  },
  {
    id: 'unwrite', album: 'today', ep: 4, source: 'handwritten', submitted: '2026-12-02',
    title_zh: 'Unwrite：从线性注意力的记忆里删除一条记录', title_en: 'Unwrite: Deleting Records from Linear Attention Memory without Replay',
    arxiv: '2612.04321', year: 2026, venue: 'arXiv · 2026-12-02', org: 'Yihao Qiao, Sihao Hu',
    score: 8.6, tags: ['linear-attention', 'privacy', 'memory'], likes: 4300, comments: 96,
    evidence: '线性注意力把所有词揉进固定大小的状态，难以删除单条记录。Unwrite 在阅读时并行维护「跳过该记录」的状态副本，删除只需一次加法，约 1.4 毫秒。',
    tldr: '用户输入了错误或敏感信息后，模型助手需要能删除这条记录。Softmax 注意力可以直接丢弃对应的键值，但线性注意力没有逐条记录。Unwrite 让模型在阅读时同步维护一份「跳过该记录」的状态，并以低秩形式存下差异，删除时一次加法即可，效果等同完整重放。',
    motivation: '已有的补救要么需要重放该记录之后的全部内容，要么减去一个差值而漏掉记录对后续 token 的影响。',
    method: '在模型阅读时，用一份跳过该记录的状态副本同步前向，并将两个状态的差异以低秩形式存储；删除时一次加法完成。',
    result: '在三个线性注意力模型上效果与重放相当；在 Gated DeltaNet 1.3B 上，一次删除约 1.4 毫秒，比检查点重放快最多 739 倍。',
    conclusion: 'Unwrite 为线性注意力补上了「可删除」的能力，让「被遗忘」在新型架构上同样可行。',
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
  },
  {
    id: 'spatialdarwin', album: 'today', ep: 5, source: 'handwritten', submitted: '2026-12-02',
    title_zh: 'SpatialDarwin：让进化算法自己长出空间推理', title_en: 'SpatialDarwin: Harness Evolution for Spatial Reasoning',
    arxiv: '2612.04338', year: 2026, venue: 'arXiv · 2026-12-02', org: 'Shwetha Ram, Fabian Caba Heilbron, Pankaj Nathani',
    score: 8.7, tags: ['spatial-reasoning', 'evolution', 'vlm'], likes: 6600, comments: 171,
    evidence: '让 VLM 编码智能体自动进化空间推理「工具箱」，收敛到多视角几何经典流程，工具里出现了 SIFT、光流，逼近人类专家设计且 token 少 12 倍以上。',
    tldr: '前沿视觉语言模型的空间推理仍然薄弱，但问题多半出在推理流程而非感知。SpatialDarwin 让一个会写代码的 VLM 智能体，围绕冻结的模型自动进化空间推理工具箱；进化结果收敛到多视角几何的经典流程，工具中出现 SIFT 与光流。MMSI-Bench 上以少 12 倍以上的推理 token 取得 69.3%，逼近人类专家的 70.6%，并能零样本迁移到未见基准与模型。',
    motivation: '空间关系判断仍是视觉语言模型的短板；近期研究表明差距主要在推理流程，而不是看不清。',
    method: '一个 VLM 编码智能体在三种条件（仅提示词、提示词 + 工具、提示词 + 工具 + 代码）下，围绕冻结的策略模型进化空间推理工具箱。',
    result: '每种条件下都有提升；MMSI-Bench 上三次运行平均 69.3%，人类专家设计为 70.6%，而推理 token 少 12 倍以上；零样本迁移到 5 个未见基准和 5 个未见策略。',
    conclusion: '反映问题结构的推理流程可以自动进化得到，并且能跨模型、跨基准迁移。',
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
  },
];

/* ---------- 小工具 ---------- */
const Data = {
  albums: ALBUMS,
  list: EPISODES,
  byId(id) { return EPISODES.find(e => e.id === id); },
  album(id) { return ALBUMS[id]; },
  episodesOf(albumId) { return EPISODES.filter(e => e.album === albumId); },
  totalChars(ep) { return ep.scenes.reduce((s, x) => s + x.n.length, 0); },
  estSeconds(ep, cps = 4.4) { return Math.round(ep.scenes.reduce((s, x) => s + x.n.length / cps + 0.7, 0)); },
  formatCount(n) {
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w';
    return String(n);
  },
};
