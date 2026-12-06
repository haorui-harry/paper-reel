/* ============================================================
 * 宇宙狗 · 星球「AI 是怎么学会画画的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * ============================================================ */

addAlbum({
  id: 'paint', title: 'AI 是怎么学会画画的', sub: 'GAN → 扩散 → DiT → ControlNet',
  color: '#FF9A62', color2: '#FFD36E', ink: '#1B1206',
  planet: ['#FFD2B0', '#F0622C', '#4A1706'],
  blurb: '从 GAN 的猫鼠游戏，到扩散模型一步步把噪点变成高清图，再到听指挥的可控生成。',
});

addEpisodes([
  {
    id: 'gan', album: 'paint', ep: 1, source: 'handwritten',
    title_zh: '一个造假，一个打假', title_en: 'Generative Adversarial Nets',
    arxiv: '1406.2661', year: 2014, venue: 'NeurIPS 2014', org: 'Université de Montréal',
    authors: 'Ian Goodfellow, Jean Pouget-Abadie, Mehdi Mirza, Bing Xu, David Warde-Farley, Sherjil Ozair, Aaron Courville, Yoshua Bengio',
    score: 10.0, tags: ['gan', 'generative'], likes: 88000,
    evidence: '让两个网络互相较量：一个造假，一个打假，假货越来越真。',
    motivation: '让 AI 凭空画出一张从没见过的图，比认图难得多。',
    method: '生成器负责造假，判别器负责打假，两边在对抗里一起变强。',
    result: '生成出来的数字、人脸和物体图片，已经能骗过打假的那个网络。',
    conclusion: '对抗训练从此成了生成模型的一条主线。',
    teaser: { label: '下一集', title: '从噪点里显影 · 扩散模型', album: 'paint' },
    scenes: [
      S('hook', '2014 年，蒙特利尔的一群研究者提出了一个疯狂的想法：让两个神经网络互相欺骗，结果它们学会了画图。', {
        kicker: '__album__', lines: ['让两个 AI', '**互相欺骗**'], sub: '2014 · GAN · Goodfellow 等', badges: ['造假者', '鉴定师'],
      }),
      S('compare', '这个点子叫生成对抗网络，GAN。就像两个玩家在过招：一个是造假者，负责凭空画出假图；一个是鉴定师，负责分辨真图和假图。', {
        left: { label: '造假者 Generator', icon: '🎨', items: ['负责画假画', '想骗过鉴定师'] },
        right: { label: '鉴定师 Discriminator', icon: '🔍', items: ['分辨真假', '想抓出造假者'] },
      }),
      S('loop', '造假者每次被识破，就精进一点；鉴定师每次被骗，也升级一点。这样来回博弈，造假者生成的数字、人脸和物体图片越来越像真的。', {
        nodes: ['🎨 造假者作画', '🔍 鉴定师判真假', '🔁 双方升级'], note: '对抗训练',
      }),
      S('bullets', '这一招太通用了：后来的人脸生成、换脸，还有那个很有名的网站「这个人不存在」，背后都是 GAN。', {
        items: [
          { icon: '🕵️', title: '这个人不存在', desc: 'thispersondoesnotexist.com' },
          { icon: '🙂', title: '人脸生成', desc: 'StyleGAN 系列用的也是它' },
          { icon: '🎬', title: '换脸视频', desc: '深度伪造也多用它' },
        ],
      }),
      S('takeaway', '后来的研究者发现，GAN 有个老毛病：训练不稳定，爱走极端，经常翻来覆去只学会画那么几种样子，术语叫「模式坍塌」。', {
        label: '老毛病', text: '训练不稳定\n**模式坍塌**：翻来覆去只会那几招', sub: '这个难题，要等六年后的另一篇论文',
      }),
      S('outro', '不用对抗，改用慢工出细活。六年之后，有人换了一条路：先加噪点，再去噪点。', { teaser: 'ddpm' }),
    ],
    lyrics: {
      title: '造假者与鉴定师', style: 'Boom Bap · 90 BPM', bpm: 90, beat: 'rap', lineSecs: 3.3,
      lines: [
        ['蒙特利尔的深夜，冒出一个念头', '让两个网络互相欺骗，斗到最后'],
        ['一个造假者，负责画出假画', '一个鉴定师，负责分辨真假'],
        ['每次被识破，就精进一点', '每次被骗到，也跟着升级一点'],
        ['数字、人脸，画得分不出真假', '这个人不存在的网站，用的就是它'],
        ['可它有个老毛病，训练不稳定', '模式坍塌，翻来覆去只会那几招'],
      ],
    },
  },

  {
    id: 'ddpm', album: 'paint', ep: 2, source: 'handwritten',
    title_zh: '噪点里长出一张图', title_en: 'Denoising Diffusion Probabilistic Models',
    arxiv: '2006.11239', year: 2020, venue: 'NeurIPS 2020', org: 'Google Research',
    authors: 'Jonathan Ho, Ajay Jain, Pieter Abbeel',
    score: 10.0, tags: ['diffusion', 'generative'], likes: 73000,
    evidence: '先往图上加噪点，再教 AI 一步步去掉，它就学会了凭空画图。',
    motivation: '怎么让 AI 从一团随机噪声里，画出一张清楚的图？',
    method: '训练一个网络专门学着去掉一点噪点；连去一千次，噪声就成了图。',
    result: '图片质量赶上了当时最好的一批方法，训练过程也平稳得多。',
    conclusion: '扩散模型从此成了 AI 绘画的主流路线。',
    teaser: { label: '下一集', title: '压缩才是生产力 · 潜空间扩散', album: 'paint' },
    scenes: [
      S('hook', 'Stable Diffusion 这些 AI 画图工具，地基里都有 2020 年的这篇论文：去噪扩散模型。它的思路特别反直觉：不直接画，先学会擦噪点。', {
        kicker: '__album__', lines: ['从一团噪点里', '**显影**出一张图'], sub: '2020 · DDPM · Ho, Jain, Abbeel', badges: ['扩散模型', 'NeurIPS 2020'],
      }),
      S('flow', '思路特别反直觉：先往一张清楚的图上加噪声，一步比一步模糊，直到变成一锅纯噪点。', {
        nodes: ['🖼️ 清晰的图', '🌫️ 加一点噪', '🌫️🌫️ 再加一点', '⬜ 纯噪点'], note: '前向过程 · 逐步加噪',
      }),
      S('noise', '然后训练一个网络，学会把这过程倒着走：每次只去掉一点点噪声。生成新图时，从一团随机噪点开始，像照片在显影液里慢慢浮现。', {
        label: '反向去噪 · 从噪点显影', steps: 6,
      }),
      S('compare', '它不用两个网络互搏，训练过程平稳得多。代价是慢：论文里生成一张图，要来来回回去噪 1000 步。', {
        left: { label: 'GAN', items: ['两个网络互搏', '训练不稳定', '画面容易单一'] },
        right: { label: '扩散模型', items: ['训练稳定', '画面丰富', '但推理慢'] },
      }),
      S('takeaway', '扩散模型从此接管了图像生成，后来又被搬进了视频生成。今天很多 AI 视频工具，底层还是这套「加噪再去噪」。', {
        label: '扩散无处不在', text: '**加噪再去噪**\n图像如此，视频也如此', sub: '后来很多视频生成模型沿用同一套思想',
      }),
      S('outro', '可是在像素上一步步去噪太贵了。怎么把它变快、变小，跑进每个人的显卡？下一篇：潜空间扩散。', { teaser: 'ldm' }),
    ],
    lyrics: {
      title: '从噪点里显影', style: 'Chill Pop · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.4,
      lines: [
        ['往一张照片，撒一把雪', '再撒一把，直到看不出原本的一切'],
        ['可你反过来走，轻轻吹一口气', '轮廓慢慢浮现，像显影液里的奇迹'],
        ['一步一步去噪，不着急', '一千步以后，是一张全新的画集'],
        ['GAN 互相欺骗，扩散慢工出细活', '视频生成也从这团噪点走过'],
      ],
    },
  },

  {
    id: 'ldm', album: 'paint', ep: 3, source: 'handwritten',
    title_zh: 'Stable Diffusion 的源头', title_en: 'High-Resolution Image Synthesis with Latent Diffusion Models',
    arxiv: '2112.10752', year: 2022, venue: 'CVPR 2022', org: 'LMU Munich / Runway',
    authors: 'Robin Rombach, Andreas Blattmann, Dominik Lorenz, Patrick Esser, Björn Ommer',
    score: 9.8, tags: ['diffusion', 'stable-diffusion'], likes: 61000,
    evidence: '把去噪搬到压缩后的小空间里，省下大量算力，还能画出高清大图。',
    motivation: '在像素上一步步去噪，太费算力，普通显卡跑不动。',
    method: '先用自编码器把图压小，在压缩后的空间里去噪，再用文字控制内容。',
    result: '用少得多的算力，做出了当时一流的图像质量。',
    conclusion: 'Stable Diffusion 就是按这篇论文做出来的开源版本。',
    teaser: { label: '下一集', title: '把画画变成接龙', album: 'paint' },
    scenes: [
      S('hook', 'Stable Diffusion 为什么能在一张消费级显卡上跑？答案就俩字：压缩。', {
        kicker: '__album__', lines: ['**压缩**', '才是生产力的关键'], sub: '2022 · Latent Diffusion · CVPR 2022', badges: ['潜空间', 'SD 的源头'],
      }),
      S('flow', '在像素上做扩散，等于在原图的每个点上一步步修，太贵。Latent Diffusion 先用编码器把图片压进一个很小的潜空间，细节没了，但意思都在。', {
        nodes: ['🖼️ 像素图', '🗜️ 编码器', '✨ 潜空间里去噪', '🔓 解码器', '🖼️ 高清图'], note: '压缩后再扩散',
      }),
      S('bullets', '他们还加了一个关键设计：用文字控制生成。文本编码后，通过交叉注意力指挥图像该往哪去。这就是文生图的标准姿势。', {
        items: [
          { icon: '📝', title: '文本编码', desc: '把提示词变成向量' },
          { icon: '🎛️', title: '交叉注意力', desc: '用文字「指挥」画面' },
          { icon: '🎯', title: '文生图', desc: '从此成为标准姿势' },
        ],
      }),
      S('compare', '算力省了一大截，画质几乎不打折。2022 年 8 月，按这篇论文做的 Stable Diffusion 开源发布，一张消费级显卡就能跑。', {
        left: { label: '以前 · 像素上扩散', icon: '🐢', items: ['在原图上一步步去噪', '算力吃紧', '普通显卡跑不动'] },
        right: { label: '潜扩散 · 压缩后再去噪', icon: '⚡', items: ['压小了再去噪', '算力省一大截', '消费级显卡能跑'] },
      }),
      S('takeaway', 'AI 画图从此从实验室飞进了每个人的电脑。到这里，扩散这条线先按下不表：另一拨人走了一条更怪的路——不画图，把图当成一串文字来「写」。', {
        label: '换个思路', text: '扩散先讲到这儿\n**另一拨人**：把图当文字写', sub: '下一站：DALL·E',
      }),
      S('outro', '把时间拨回 2021 年，OpenAI 走的是另一条路：让模型像写文章一样，把一张图一个词一个词地「写」出来。', { teaser: 'dalle' }),
    ],
    lyrics: {
      title: '压缩才是生产力', style: 'House · 124 BPM', bpm: 124, beat: 'house', lineSecs: 2.9,
      lines: [
        ['Stable Diffusion，一张显卡就能跑', '答案只有两个字：压缩'],
        ['在像素上做扩散，像高清图上一格格修', '先压进一个很小的潜空间，再去噪'],
        ['细节没了，但意思都在', '算力省下一大截，画质几乎不变'],
        ['文字变成向量，交叉注意力来指挥', '你说一句，它画一幅，文生图的标准姿势'],
        ['GAN 教会机器画，扩散让它又稳又好', '潜空间让它人人可用，飞进每台电脑'],
      ],
    },
  },

  {
    id: 'dalle', album: 'paint', ep: 4, source: 'handwritten',
    title_zh: '把画画变成接龙', title_en: 'Zero-Shot Text-to-Image Generation',
    arxiv: '2102.12092', year: 2021, venue: 'ICML 2021', org: 'OpenAI',
    authors: 'Aditya Ramesh, Mikhail Pavlov, Gabriel Goh 等',
    score: 9.6, tags: ['text-to-image', 'autoregressive'], likes: 66000,
    evidence: '120 亿参数的 Transformer，像写文章一样把图写出来。',
    motivation: '此前的文生图靠复杂结构和辅助技巧，在小数据集上训练，画面常有变形、摆放不合逻辑的问题。',
    method: 'dVAE 把每张图压成 32×32 的图像词元，再用 120 亿参数 Transformer 对文字和图像词元做自回归建模。',
    result: '零样本评测 MS-COCO，真人评比中 90% 认为它比此前模型更真实，还涌现出概念组合、图生图能力。',
    conclusion: '数据和模型规模够大，简单的自回归 Transformer 就能有灵活的文生图能力，代价是图偏糊。',
    teaser: { label: '下一集', title: '给扩散模型装上导航', album: 'paint' },
    scenes: [
      S('hook', '写一句「穿圣诞毛衣的小刺猬在遛狗」，AI 还真能画出来。2021 年，OpenAI 的 DALL·E，办法简单得出人意料。', {
        kicker: '__album__', lines: ['不画，', '一个词一个词地**写**'], sub: '2021 · OpenAI · DALL·E', badges: ['120 亿参数', '2.5 亿图文对', 'ICML 2021'],
      }),
      S('compare', '在那之前，文生图多半靠专门设计的 GAN，还在小数据集上比高低。画出来的东西经常变形，位置乱放。', {
        left: { label: '以前的做法', icon: '🎭', items: ['专门设计的复杂结构', '各种辅助技巧', '在小数据集上比高低'] },
        right: { label: 'DALL·E', icon: '🤖', items: ['一个 Transformer', '拼数据量和规模', '没见过的题也敢答'] },
      }),
      S('flow', 'DALL·E 的想法：别堆技巧，把数据和模型都做大。第一步，把图压成一张网格，每格算一个「视觉词」，一张图变成 1024 个词。', {
        nodes: ['🖼️ 一张 256×256 的图', '🗜️ 压成 32×32 网格', '🔤 每格一个视觉词', '✅ 一共 1024 个词'], note: '词表有 8192 种',
      }),
      S('chain', '第二步，把这些图像词接在文字后面，交给 120 亿参数的 Transformer 做接龙。训练数据是从网上收集的 2.5 亿对图文。', {
        nodes: ['📝 你的那句话', '🔤 图像词 1', '🔤 图像词 2', '…', '🔤 图像词 1024'], label: '文字和图像词，一条序列接到底',
      }),
      S('bullets', '更意外的是，没人专门教，模型自己冒出了本事：把不搭边的概念组合到一起，在图里写字，有时还能把猫的照片改画成草图。', {
        items: [
          { icon: '🎹', title: '概念组合', desc: '一只手风琴做的貘' },
          { icon: '💡', title: '在图里写字', desc: '霓虹灯牌写着 backprop' },
          { icon: '✏️', title: '图生图', desc: '同一只猫，改画成草图' },
        ],
      }),
      S('counter', '拿 COCO 来考它，它训练时没见过 COCO 的标注，这叫零样本。真人评比里，九成时候大家觉得它比原来的冠军更像真的。', {
        value: 90, unit: '%', label: '真人觉得 DALL·E 更真实', sub: '对手 DF-GAN 是在 COCO 上训练过的 · DALL·E 零样本',
      }),
      S('takeaway', '不过它也有短板：压缩得太狠，图偏糊。而且论文里的图，每张都是先生成 512 张，再用 CLIP 挑出来的。', {
        label: '短板', text: '图偏糊\n每张都是 **512 张里挑 1 张**', sub: '换个思路：不接龙了，用扩散模型',
      }),
      S('outro', '作者的结论：规模一大，本事自己长出来。可图偏糊、还得挑。要又写实又听话，就得换条路：给扩散模型装上导航。', { teaser: 'glide' }),
    ],
    lyrics: {
      title: '把画画变成接龙', style: 'Boom Bap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['一句小刺猬穿毛衣遛狗', '它一个词一个词往下凑'],
        ['先把图片压成格子', '每格挑个词，凑成一首诗'],
        ['一百二十亿参数，把画画变接龙', '文字排在前，图像词紧紧跟从'],
        ['没人教它把概念混着搭', '手风琴做的貘，它也画啦'],
        ['COCO 没学过，照样上考场', '十次有九次，人夸它更像'],
        ['只是图有点糊，还得挑一挑', '更清楚的路，要往扩散找'],
      ],
    },
  },

  {
    id: 'glide', album: 'paint', ep: 5, source: 'handwritten',
    title_zh: '给扩散模型装上导航', title_en: 'GLIDE: Towards Photorealistic Image Generation and Editing with Text-Guided Diffusion Models',
    arxiv: '2112.10741', year: 2021, venue: 'ICML 2022', org: 'OpenAI',
    authors: 'Alex Nichol, Prafulla Dhariwal, Aditya Ramesh 等',
    score: 9.3, tags: ['diffusion', 'classifier-free-guidance'], likes: 42000,
    evidence: '无分类器引导，让扩散模型写实又贴题，真人评测胜过 DALL·E。',
    motivation: '此前的文生图模型能组合概念，却画不出照片级的写实图；扩散模型画得逼真，只差会听话。',
    method: '训练文字条件的扩散模型，用无分类器引导：带着提示词和空着提示词各预测一次，再沿两者之差外推。',
    result: '真人更喜欢无分类器引导；GLIDE 写实度 87%、贴题度 69% 胜过 DALL·E，微调后能用文字修图。',
    conclusion: '无分类器引导让扩散模型学会听话，文字修图从这里起步；造假风险让作者只公开了小模型。',
    teaser: { label: '下一集', title: '想画得好，先读懂话', album: 'paint' },
    scenes: [
      S('hook', 'DALL·E 有 120 亿参数。同一年，OpenAI 又训了个 35 亿参数的扩散模型，真人评测里图反而更受欢迎。它叫 GLIDE。', {
        kicker: '__album__', lines: ['不用外请评委，', '**自己给自己**引路'], sub: '2021 · OpenAI · GLIDE', badges: ['35 亿参数', '无分类器引导', 'ICML 2022'],
      }),
      S('compare', '扩散模型能画出照片级的图，靠的是「引导」：每去噪一步，都有个声音提醒它往目标靠。可怎幺用文字引导？GLIDE 比了两种。', {
        left: { label: 'CLIP 引导', icon: '🧭', items: ['请 CLIP 当打分员', '还得训一个带噪版', '每一步看 CLIP 脸色'] },
        right: { label: '无分类器引导', icon: '🎯', items: ['不请外援', '模型自己引导自己', '采样时一题算两遍'] },
      }),
      S('flow', '无分类器引导：训练时时不时清空提示词，让模型带着字、空着字都学会去噪。采样时两个预测一减，差值就是提示词的方向。', {
        nodes: ['📝 带字：预测一次', '⬜ 空字：再预测一次', '➖ 两个预测相减', '🎯 顺着差值推'], note: '全程不需要额外的分类器',
      }),
      S('bullets', '那 CLIP 引导呢？分数刷得高，可真人评审不买账：论写实、论贴题，都更爱无分类器引导。作者猜，它是在钻 CLIP 的空子。', {
        items: [
          { icon: '📈', title: 'CLIP 分数刷得高', desc: '但真人觉得不够真实' },
          { icon: '👍', title: '无分类器引导胜出', desc: '写实和贴题，真人都更爱' },
          { icon: '🤔', title: '作者的猜测', desc: 'CLIP 引导可能是在骗过 CLIP' },
        ],
      }),
      S('counter', '跟老大哥比呢？参数少了一大截，训练算力差不多，真人觉得 GLIDE 更写实的时候，占了 87%。', {
        value: 87, unit: '%', label: '真人评审更偏爱 GLIDE 的写实度', sub: '论贴题也赢了 69% · DALL·E 开着 CLIP 挑图也没追上',
      }),
      S('chain', '他们还微调它学会了补图：抹掉一块，写句话，它就照着补上，光影都接得上。加幅画，添个茶几，再摆瓶花，一句话一步。', {
        nodes: ['🛋️ 客厅', '🖼️ 墙上一幅画', '🪑 前面加个茶几', '🌷 茶几上一瓶花'], label: '一句话，改一步',
      }),
      S('takeaway', '作者也没回避风险：它会大大降低造假和深度伪造的门槛。所以公开的，只是过滤数据训的小模型。', {
        label: '作者提醒', text: '造假、深度伪造\n**门槛被大大拉低**', sub: '公开的只是过滤数据训的小模型',
      }),
      S('outro', 'GLIDE 画得写实了，可它读提示词的网络，是跟着模型从头学的。换个思路：直接请一位现成的大语言模型来读题呢？', { teaser: 'imagen' }),
    ],
    lyrics: {
      title: '自己给自己引路', style: 'Trap · 100 BPM', bpm: 100, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['扩散模型会画，就差一个向导', 'GLIDE 说不必，引导我自己造'],
        ['训练时把提示词悄悄清空', '带字不带字，两种都得通'],
        ['采样时算两遍，一个有字一个空', '一减就是方向，顺着它冲'],
        ['CLIP 引导把分数刷得很漂亮', '可真人一评，无分类器引导更强'],
        ['三十五亿对上一百二十亿', '真人更爱 GLIDE，八成七'],
        ['抹掉一块，写句话来补', '光影都对得上，造假别马虎'],
      ],
    },
  },

  {
    id: 'imagen', album: 'paint', ep: 6, source: 'handwritten',
    title_zh: '想画得好，先读懂话', title_en: 'Photorealistic Text-to-Image Diffusion Models with Deep Language Understanding',
    arxiv: '2205.11487', year: 2022, venue: 'NeurIPS 2022', org: 'Google Research',
    authors: 'Chitwan Saharia, William Chan, Saurabh Saxena 等',
    score: 9.4, tags: ['text-to-image', 'diffusion'], likes: 47000,
    evidence: '读懂话比会画更重要：放大语言模型，比放大扩散模型管用。',
    motivation: '文生图模型读懂复杂文字的能力不足；以往的文本编码器只在图文对上训练，见过的文字有限。',
    method: '冻结的 T5-XXL 编码提示词，级联的扩散模型逐级放大到 1024×1024；用动态阈值化支撑大引导权重。',
    result: '零样本 COCO FID 7.27；DrawBench 真人评测中，画质和贴题度都胜过 DALL·E 2、GLIDE 等模型。',
    conclusion: '放大语言模型比放大扩散模型更划算；但画人像仍吃力，加上数据隐患，作者没有对外开放。',
    teaser: { label: '下一集', title: 'U-Net 换成 Transformer', album: 'paint' },
    scenes: [
      S('hook', 'AI 画的图不够真、还不贴题，问题出在哪？谷歌的答案有点意外：不是不会画，是没读懂话。它叫 Imagen。', {
        kicker: '__album__', lines: ['不是不会画，', '是**没读懂话**'], sub: '2022 · Google · Imagen', badges: ['FID 7.27', '1024×1024', 'NeurIPS 2022'],
      }),
      S('flow', 'Imagen 的流水线：提示词先交给冻结的大语言模型读题，变成一串向量。扩散模型照着画张小图，再一级一级放大到 1024 乘 1024。', {
        nodes: ['📝 你的提示词', '🧠 冻结的大模型读题', '🎨 先画 64×64 小图', '🔍 放大到 256×256', '🔍 放大到 1024×1024'], note: '读题的模型一个参数都不改',
      }),
      S('compare', '以前的读题网络，都是跟着图文数据一起学的。Imagen 请来的这位叫 T5，只在纯文本上预训练过，一张图都没见过。', {
        left: { label: '以前的文本编码器', icon: '🖼️', items: ['跟着图文对一起训练', '见过的文字有限', '个头也不大'] },
        right: { label: 'Imagen：冻结的 T5-XXL', icon: '📚', items: ['只在纯文本上预训练', '46 亿参数', '权重冻住不动'] },
      }),
      S('takeaway', '关键发现：把读题的模型放大，比把画图的模型放大管用得多。读题的模型越大，图不仅更贴题，还更逼真。', {
        label: '关键发现', text: '放大**读题的**\n比放大画画的更管用', sub: '读题模型越大，图越真、也越贴题',
      }),
      S('counter', '评分叫 FID，看生成的图离真实照片多近，越低越好。Imagen 没在 COCO 上训过，零样本就做到 7.27，比 GLIDE 和 DALL·E 2 都低。', {
        value: 7.27, decimals: 2, unit: 'FID', label: 'COCO 零样本 · 越低越好', sub: 'GLIDE 12.24 · DALL·E 2 10.39',
      }),
      S('quad', '他们还出了张新考卷 DrawBench，专考数数、位置、写字。真人评测里，Imagen 对上 DALL·E 2 和 GLIDE，画质和贴题都更受欢迎。', {
        label: 'DrawBench · 新考卷', cards: [{ k: '数数', t: '一只猫，两条狗' }, { k: '位置', t: '谁在谁的左边' }, { k: '写字', t: '招牌上写 Deep Learning' }, { k: '怪事', t: '一匹马骑着宇航员' }],
      }),
      S('takeaway', '它也有软肋：画人不拿手。加上训练数据有隐患，作者干脆不对外开放，代码和演示都不放。', {
        label: '软肋', text: '画人不拿手\n**代码和模型都不公开**', sub: '作者的理由：训练数据有隐患',
      }),
      S('outro', 'Imagen 把「读题」推到了台前。可画图的还是那个卷积 U-Net。要是整个换成 Transformer，行不行？', { teaser: 'dit' }),
    ],
    lyrics: {
      title: '先读懂话', style: 'Lo-fi Pop · 84 BPM', bpm: 84, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['图不够真，也别急着怪画笔', '谷歌说，先看它有没有读懂题'],
        ['请来一位只会读书的语言模型', '没见过一张图，却最懂你的指令'],
        ['它负责读懂，扩散负责画', '小图放大，一层一层往上加'],
        ['放大读题的，比放大画画的强', '读懂了，画面自然又真又像'],
        ['七点二七，零样本的成绩单', '没在 COCO 练过，也站上顶端'],
        ['画人不拿手，也没对外开放', '可读懂话这条路，从此被点亮'],
      ],
    },
  },

  {
    id: 'dit', album: 'paint', ep: 7, source: 'handwritten',
    title_zh: 'U-Net 换成 Transformer', title_en: 'Scalable Diffusion Models with Transformers',
    arxiv: '2212.09748', year: 2022, venue: 'ICCV 2023', org: 'UC Berkeley',
    authors: 'William Peebles, Saining Xie',
    score: 9.9, tags: ['dit', 'transformer'], likes: 58000,
    evidence: '扩散模型的 U-Net，可以直接换成 Transformer，还更好扩展。',
    motivation: '所有扩散模型都用卷积 U-Net 当骨干，却没人验证过这种结构偏好是不是必需的。',
    method: '把 VAE 潜变量切成图块送入 Transformer，用 adaLN-Zero 块注入时间步和类别条件，在潜空间做扩散。',
    result: '计算量更高的 DiT 一致取得更低 FID；DiT-XL/2 在 ImageNet 256×256 上 FID 2.27，512×512 上 3.04。',
    conclusion: 'U-Net 的归纳偏置并非必需，扩散模型也能继承 Transformer 的可扩展性，可以继续放大。',
    teaser: { label: '下一集', title: '让 AI 照着草稿画', album: 'paint' },
    scenes: [
      S('hook', '到 2022 年，几乎所有扩散模型都长着同一颗大脑：U-Net。两位作者偏要问：非它不可吗？换成 Transformer 行不行？', {
        kicker: '__album__', lines: ['扩散模型的 U-Net，', '**非它不可吗？**'], sub: '2022 · UC Berkeley · DiT', badges: ['Transformer', 'FID 2.27', 'ICCV 2023'],
      }),
      S('flow', '他们的模型叫 DiT：用现成的压缩网络把图压进潜空间，切成小方块，每块当成一个词，交给 Transformer 预测噪声。', {
        nodes: ['🖼️ 一张图', '🗜️ VAE 压进潜空间', '✂️ 切成小图块', '🔤 每块当成一个词', '🤖 Transformer 预测噪声'], note: '潜空间用的是现成的 Stable Diffusion VAE',
      }),
      S('compare', '图块切得越小，词就越多：边长减半，词数翻两番。作者把图块大小和模型大小各扫了一遍，看怎幺加计算量最划算。', {
        left: { label: '图块大', icon: '⬜', items: ['词少', '算得省', '效果差一截'] },
        right: { label: '图块小', icon: '🔲', items: ['词多', '边长减半，词数翻两番', '效果更好'] },
      }),
      S('bullets', '怎幺告诉它「第几步、画哪类」？四种喂法里 adaLN-Zero 赢了：用条件去调每层的缩放和偏移，一开始每个块都什幺都不做。', {
        items: [
          { icon: '🎛️', title: 'adaLN-Zero', desc: '条件去调制每层的缩放和偏移' },
          { icon: '0️⃣', title: '从「什么都不做」起步', desc: '每个块先当成恒等函数' },
          { icon: '📉', title: '又准又省', desc: '同样步数，FID 约为另一种喂法的一半' },
        ],
      }),
      S('curve', '关键发现：不管把模型加深加宽，还是把图块切小，只要 Transformer 的计算量上去了，FID 就往下掉，12 个模型都这样。', {
        label: '计算量越大，FID 越低', xLabel: '模型的计算量（Gflops）→', yLabel: 'FID ↓', dots: 12,
      }),
      S('counter', '拉到最大的 DiT-XL，在 ImageNet 256 乘 256 上跑出 2.27 的 FID，把此前所有扩散模型都比了下去。', {
        value: 2.27, decimals: 2, unit: 'FID', label: 'DiT-XL/2 · ImageNet 256×256 · 越低越好', sub: '此前最好是 3.60 · 512×512 上做到 3.04',
      }),
      S('takeaway', '还有个反直觉的点：参数量不是关键，计算量才是。小模型哪怕采样时多走几步，也追不上大模型。', {
        label: '记住这句', text: '参数多不多不是关键\n**计算量够不够才是**', sub: '多采样几步，补不回模型算力的差距',
      }),
      S('outro', '论文结尾，作者留了个尾巴：DiT 可以当文生图模型的现成骨干。可你只能用一句话哄它。想让它照着草稿来画呢？', { teaser: 'controlnet' }),
    ],
    lyrics: {
      title: '换一颗大脑', style: 'Boom Bap · 96 BPM', bpm: 96, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['U-Net 当了这么多年主角', '换成 Transformer，照样能跑'],
        ['潜空间切成块，每块当一个词', '预测噪声，交给注意力去处理'],
        ['图块切得越小，词就翻着涨', '算力往上加，FID 往下降'],
        ['别数参数，要看计算量', '小模型多跑几步，也追不上'],
        ['二点二七，ImageNet 上放光芒', '再往大了训，还会继续变强'],
      ],
    },
  },

  {
    id: 'controlnet', album: 'paint', ep: 8, source: 'handwritten',
    title_zh: '让 AI 照着草稿画', title_en: 'Adding Conditional Control to Text-to-Image Diffusion Models',
    arxiv: '2302.05543', year: 2023, venue: 'ICCV 2023', org: 'Stanford',
    authors: 'Lvmin Zhang, Anyi Rao, Maneesh Agrawala',
    score: 9.7, tags: ['controlnet', 'controllable-generation'], likes: 64000,
    evidence: '锁住大模型、外挂一份副本，一张草图就能指挥它画画。',
    motivation: '文字提示很难精确控制画面的构图、姿态和形状，往往要反复改提示词碰运气。',
    method: '锁定原模型参数，训练一份编码器副本，用权重和偏置都初始化为零的「零卷积」把副本接回原模型。',
    result: '边缘、深度、人体姿态、分割图、涂鸦都能控制 Stable Diffusion；单张 3090Ti 训 5 天，效果与工业模型难分高下。',
    conclusion: '大模型学会了听空间条件指挥，还能直接迁移到社区模型上；零卷积是保住原模型能力的关键。',
    teaser: { label: '下一集', title: '一步出图', album: 'paint' },
    scenes: [
      S('hook', '你不会画画？没关系。勾几笔轮廓，或者摆个骨架，AI 就照着画出来。这一招叫 ControlNet。', {
        kicker: '__album__', lines: ['你负责**涂鸦**，', 'AI 负责画好'], sub: '2023 · Stanford · ControlNet', badges: ['Stable Diffusion', '零卷积', 'ICCV 2023'],
      }),
      S('loop', '在此之前，想控制构图只能反复改提示词：改一句，看一眼，不对再改。文字说不清「谁站在哪、手怎幺摆」。', {
        nodes: ['✍️ 改提示词', '🖼️ 生成一批图', '🤨 不对劲', '🔁 再改一轮'], note: '只靠文字，构图说不清',
      }),
      S('compare', '那直接微调整个模型呢？也不稳妥。单个任务最多也就十万张数据，Stable Diffusion 却是几十亿张图喂大的，容易把老本吃光。', {
        left: { label: 'Stable Diffusion 见过的', icon: '🏦', items: ['数十亿张图'] },
        right: { label: '单个任务的数据', icon: '🤏', items: ['通常十万张上下', '差了五万倍', '硬训容易过拟合、忘本'] },
      }),
      S('flow', 'ControlNet 的办法：原模型一动不动，旁边外挂一个学徒。把 Stable Diffusion 的编码器复制一份去训，原版锁死。', {
        nodes: ['🔒 原模型：锁死不动', '📋 复制一份编码器', '🎓 副本拿去训练', '🔗 用零卷积接回去', '🖼️ 照着条件出图'], note: '锁着的部分不用算梯度，训练又快又省显存',
      }),
      S('takeaway', '接头是关键：一层 1 乘 1 的卷积，权重和偏置全从零开始。训练第一步外挂件等于不存在，之后才慢慢长大，学会听指挥。', {
        label: '零卷积', text: '权重和偏置\n**全都从零开始**', sub: '第一步：外挂件等于不存在，之后再慢慢长出来',
      }),
      S('bullets', '能接的条件五花八门：边缘线、深度图、人体骨架、涂鸦。更妙的是，它不是慢慢学会的，而是训着训着突然开窍了。', {
        items: [
          { icon: '✏️', title: '边缘线 / 涂鸦', desc: '勾个轮廓就行' },
          { icon: '🧍', title: '人体骨架', desc: '摆个姿势，照着画' },
          { icon: '⛰️', title: '深度图 / 分割图', desc: '谁近谁远，哪块是哪块' },
        ], note: '「突然收敛」：通常不到一万步就开窍',
      }),
      S('counter', '工业级的深度图模型，是 A100 集群用上千万张图训的。一张 RTX 3090 Ti、20 万张样本训 5 天，培训过的评审也分不出来。', {
        value: 5, unit: ' 天', label: '一张 RTX 3090 Ti 训一个 ControlNet', sub: '20 万样本 · 工业模型：A100 集群、1200 万张以上',
      }),
      S('outro', '它让 AI 照着草图摆造型，训好了还能搬到别的模型上用。可老问题还在：出图慢，得一步步去噪。能一步到位吗？', { teaser: 'consistency-models' }),
    ],
    lyrics: {
      title: '照着草稿画', style: 'Chill Pop · 90 BPM', bpm: 90, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['你出一张草图，或者摆个姿势', 'AI 照着画，一点都不放肆'],
        ['文字说不清，谁在哪、手怎幺摆', '反复改提示词，全靠猜'],
        ['原模型锁死，旁边挂个学徒', '零卷积接头，从零开始起步'],
        ['训练某一步，它突然开了窍', '边缘、深度、骨架，全都听调'],
        ['五天，一张显卡就搞定', '和工业模型放一起，眼睛分不清'],
        ['外挂训好了，还能到处搬家', '社区的模型，插上就能画'],
      ],
    },
  },

  {
    id: 'consistency-models', album: 'paint', ep: 9, source: 'handwritten',
    title_zh: '一步出图', title_en: 'Consistency Models',
    arxiv: '2303.01469', year: 2023, venue: 'ICML 2023', org: 'OpenAI',
    authors: 'Yang Song, Prafulla Dhariwal, Mark Chen 等',
    score: 9.3, tags: ['consistency-model', 'fast-sampling'], likes: 38000,
    evidence: '把「一步步去噪」压成「一步出图」，还能用计算量换画质。',
    motivation: '扩散模型靠迭代采样生成样本，比单步生成模型多花 10 到 2000 倍计算量，难以实时应用。',
    method: '让网络对同一条去噪轨迹上相邻两点给出一致的输出；可蒸馏扩散模型，也可单独训练。',
    result: '一步生成在 CIFAR-10 上 FID 3.55、ImageNet 64×64 上 6.20；两步生成分别到 2.93 和 4.70，超过渐进蒸馏。',
    conclusion: '一致性模型是一类新的生成模型：一步快、多步更准，还能零样本修图；但单独训练时还比不过 GAN。',
    teaser: { label: '下一集', title: '把扩散的弯路拉直', album: 'paint' },
    scenes: [
      S('hook', '扩散模型什幺都好，就是慢：采样比一步出图的 GAN 多花 10 到 2000 倍算力。OpenAI 训了个新模型，一步就把噪声变成图。', {
        kicker: '__album__', lines: ['从噪声到图，', '**只算一次**'], sub: '2023 · OpenAI · Consistency Models', badges: ['一步生成', 'FID 3.55', 'ICML 2023'],
      }),
      S('chain', '先把扩散想象成一条路：一头是图，一头是纯噪声。采样就是从噪声那头一小步一小步挪回来，每步都得跑一遍网络。', {
        nodes: ['⬜ 纯噪声', '🌫️ 挪一小步', '🌫️ 再挪一小步', '🌫️ 还得再挪…', '🖼️ 清晰的图'], label: '扩散模型的采样：一小步一小步挪',
      }),
      S('takeaway', '一致性模型的想法：同一条路上的每个点，对应同一张图。训个网络，给它路上的哪个点，它都直接交出那张图。', {
        label: '一致性', text: '同一条路上的点\n**都对应同一张图**', sub: '给路上任意一点，直接跳回起点',
      }),
      S('loop', '怎幺训？拿路上相邻的两点问同一个网络，要求答案一样。老师可以是训好的扩散模型，这叫蒸馏；没老师也能直接在数据上训。', {
        nodes: ['🎲 一张图，加点噪', '🔁 相邻两点问两次', '📏 答案不一样就罚', '🔁 再来一轮'], note: '一致性蒸馏 CD · 一致性训练 CT',
      }),
      S('counter', 'CIFAR-10 上，一步生成的 FID 是 3.55，最接近的对手渐进蒸馏是 8.34。两步还能降到 2.93，比 DDPM 跑 1000 步还低。', {
        value: 3.55, decimals: 2, unit: 'FID', label: 'CIFAR-10 · 一步生成', sub: '两步 2.93 · DDPM 跑 1000 步是 3.17',
      }),
      S('compare', '多走几步，画质还能往上提，拿计算量换质量。作者也实话实说：单独训练的版本，还比不过 GAN。', {
        left: { label: '一步', icon: '⚡', items: ['FID 3.55', '最快'] },
        right: { label: '两步', icon: '⚡⚡', items: ['FID 2.93', '多算一次，质量更好'] },
      }),
      S('bullets', '老本行也没丢：它照样能零样本修图，黑白照上色，小图变大图，几笔涂鸦也能变成一张图。', {
        items: [
          { icon: '🎨', title: '黑白照上色', desc: '没专门训过' },
          { icon: '🔍', title: '小图变大图', desc: '32×32 放大到 256×256' },
          { icon: '🖌️', title: '几笔涂鸦出图', desc: '补全缺的一块也行' },
        ],
      }),
      S('outro', '一致性模型把出图压到了一两步。最后一把：Stable Diffusion 3 把扩散的弯路拉直，要跟 DALL·E 3 掰手腕。', { teaser: 'sd3' }),
    ],
    lyrics: {
      title: '一步到位', style: 'Trap · 118 BPM', bpm: 118, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['扩散像散步，一步一步挪', '算力多花十倍到两千倍那幺多'],
        ['同一条路上的点，同一张图', '不管从哪出发，都跳回最初'],
        ['相邻两点，答案要一致', '有老师叫蒸馏，没老师也能立'],
        ['一步三点五五，两步二点九三', '比一步一步跑一千步的还好看'],
        ['上色、补图、小图变大', '没专门学过，也不在话下'],
        ['比不过 GAN，作者也不藏', '可一步就出图，谁不心痒'],
      ],
    },
  },

  {
    id: 'sd3', album: 'paint', ep: 10, source: 'handwritten',
    title_zh: '把扩散的弯路拉直', title_en: 'Scaling Rectified Flow Transformers for High-Resolution Image Synthesis',
    arxiv: '2403.03206', year: 2024, venue: 'arXiv 2024', org: 'Stability AI',
    authors: 'Patrick Esser, Sumith Kulal, Andreas Blattmann 等',
    score: 9.5, tags: ['rectified-flow', 'mm-dit'], likes: 41000,
    evidence: '整流流拉直去噪路径，MM-DiT 让文字和图像双向交流。',
    motivation: '从数据到噪声的路径有很多种设计，弯路采样步数多；整流流虽是直线，却还没被证明适合大规模文生图。',
    method: '用 logit 正态分布采样时间步，侧重中间难度高的时刻；MM-DiT 让文字和图像词元各用一套权重，双向融合。',
    result: '新公式在排序中稳定领先；MM-DiT 优于 DiT、CrossDiT、UViT；放大到 80 亿参数后，GenEval 总分超过 DALL·E 3。',
    conclusion: '整流流加 MM-DiT 可以按可预测的趋势扩展，验证损失越低生成越好；作者表示会公开数据、代码和权重。',
    teaser: { label: '关注追更', title: 'AI 画画的故事，先讲到这里', album: 'paint' },
    scenes: [
      S('hook', '从一张清晰的图到一团噪声，走哪条路最近？Stability AI 给 Stable Diffusion 3 的答案是：直线。', {
        kicker: '__album__', lines: ['从图到噪声，', '**走直线**'], sub: '2024 · Stability AI · SD3', badges: ['Rectified Flow', 'MM-DiT', '80 亿参数'],
      }),
      S('compare', '以前的扩散模型，从图到噪声走的是弯路，只能一小步一小步挪，步数少了容易出错。整流流干脆连成一条直线。', {
        left: { label: '传统扩散', icon: '🌀', items: ['路径是弯的', '采样步数要多', '步数少了容易出错'] },
        right: { label: '整流流 Rectified Flow', icon: '📏', items: ['数据和噪声连成直线', '少走几步也稳'] },
      }),
      S('counter', '可整流流还没被证明，在大规模文生图上也行。作者做了次大盘点：61 种训练公式，在两个数据集上各训一遍。', {
        value: 61, unit: ' 种训练公式', label: '一个一个训，一个一个比', sub: '赢家：整流流 + logit 正态采样',
      }),
      S('takeaway', '赢的配方：整流流，加一个偏心的采样。训练时别把时间步均匀撒开，多在中间下功夫，因为两头好猜，中间最难。', {
        label: '赢家配方', text: '整流流\n+ 训练时**多练中间**的时间步', sub: 'logit 正态采样：中间多，两头少',
      }),
      S('flow', '结构也动了刀。DiT 把文字和图像的词混着处理。MM-DiT 给两边各配一套权重，只在算注意力时凑到一起。', {
        nodes: ['📝 文字：一套权重', '🖼️ 图像：另一套权重', '🤝 注意力时拼到一起', '🔁 信息双向流动'], note: '建立在 DiT 之上：各算各的，互相看得见',
      }),
      S('curve', '然后是拉规模。模型越大、训得越久，验证损失就平滑地往下掉，损失越低，真人评比越好。视频上的初步实验也一样。', {
        label: '越大越好，而且能提前算出来', xLabel: '模型规模 →', yLabel: '验证损失', dots: 7,
      }),
      S('counter', '最大的模型有 80 亿参数。考「听没听懂话」的 GenEval 上，它 0.74，当时最会读题的 DALL·E 3 是 0.67。', {
        value: 80, unit: ' 亿参数', label: '最大的模型', sub: 'GenEval 总分 0.74 · DALL·E 3 是 0.67',
      }),
      S('takeaway', '回看这个星球：GAN 教会机器画，扩散让它又稳又好，Transformer 带它走向规模。', {
        label: '这个星球 · 一条线', text: 'GAN 教会机器画\n扩散让它又稳又好\n**Transformer 带它走向规模**', sub: 'ControlNet 听指挥 · 一致性模型提速 · SD3 拉直路径',
      }),
      S('outro', 'AI 学会画画的来龙去脉，你已经刷完了。关注追更，下颗星球见。', { teaser: null }),
    ],
    lyrics: {
      title: '走直线', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['从清晰的图到一团噪声', '哪条路最好？走直线最省'],
        ['六十一种公式，挨个上操场', '偏心的采样，排在最前一行'],
        ['中间那一段，最难也最该练', '多撒一些时间步，在中间'],
        ['文字一套权重，图像一套权重', '注意力里碰头，信息双向流动'],
        ['模型越来越大，损失平滑下降', '视频上的初步实验，也一样'],
        ['八十亿参数，考读题它最强', '压过 DALL·E 3，整流流登场'],
      ],
    },
  },
]);
