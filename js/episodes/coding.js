/* ============================================================
 * 宇宙狗 · 星球「AI 是怎么学会写代码的」
 * ------------------------------------------------------------
 * 每集 = 一篇论文的 60~100 秒讲解。字段说明见 js/data.js。
 * 解说词和画面里的数字都核对自论文原文（arXiv 元数据 + PDF 全文）；
 * 没在论文里找到的数字一律不写。
 * ============================================================ */

addAlbum({
  id: 'coding', title: 'AI 是怎么学会写代码的', sub: '从补全一行，到独立修 Bug',
  color: '#F58AE0', color2: '#FFC9F2', ink: '#fff',
  planet: ['#FFDCF8', '#E84FC6', '#3B0A34'],
  blurb: 'Codex、AlphaCode、Copilot：程序员的新搭档，还是新的对手？',
});

addEpisodes([
  {
    // arXiv 2107.03374v2：HumanEval 164 题；Codex-12B pass@1 28.8%，GPT-J-6B 11.4%，
    // GPT 接近 0%；每题 100 次采样解出 70.2%；训练集 5400 万仓库、159 GB。
    id: 'codex', album: 'coding', ep: 1, source: 'handwritten',
    title_zh: 'AI 第一次学会写代码', title_en: 'Evaluating Large Language Models Trained on Code',
    arxiv: '2107.03374', year: 2021, venue: 'arXiv 2021', org: 'OpenAI',
    authors: 'Mark Chen, Jerry Tworek, Heewoo Jun 等',
    score: 9.6, tags: ['code', 'codex'], likes: 56000,
    evidence: '给 GPT 喂代码得到 Codex，并留下 HumanEval 这套代码考卷。',
    motivation: '写出来的代码对不对，没法靠文字相似度来衡量。',
    method: '用 GitHub 公开代码微调 GPT，以单元测试是否通过来评分。',
    result: 'HumanEval 一次写对 28.8%，采样百次解出 70.2%。',
    conclusion: '代码模型要用「跑得过测试」来评，Codex 成了 Copilot 的底子。',
    teaser: { label: '下一集', title: '写得出代码，算不出结果', album: 'coding' },
    scenes: [
      S('hook', '让 GPT-3 写代码，它交了白卷。OpenAI 没有接着堆文字，而是换了套教材：代码。', {
        kicker: '__album__', lines: ['写代码这道题', 'GPT-3 得了 **0 分**'],
        sub: '2021 · OpenAI · Codex', badges: ['GitHub 代码', 'HumanEval', 'Copilot 的底子'],
      }),
      S('compare', 'GPT 没专门学过写代码。Codex 的做法很直接：拿 GPT 打底，再用 GitHub 上的公开代码接着训，光 Python 文件就有 159 GB。', {
        left: { label: 'GPT', icon: '💬', items: ['没专门学过代码', 'HumanEval 接近 0 分'] },
        right: { label: 'Codex', icon: '🐍', items: ['在 GitHub 代码上微调', '5400 万个公开仓库', '筛完 159 GB'] },
      }),
      S('flow', '代码写得对不对，得跑一下才知道。他们手写了 164 道题，叫 HumanEval：给一段文字说明，让模型补全函数，测试全过才算对。', {
        nodes: ['📄 给签名和说明', '🤖 模型补函数体', '🧪 跑单元测试', '✅ 全过才算对'], note: 'HumanEval · 164 道手写题',
      }),
      S('counter', '成绩出来：120 亿参数的 Codex，一次就写对 28.8%。另一个模型 GPT-J 是 11.4%，GPT-3 是零。', {
        value: 28.8, decimals: 1, unit: '%', label: 'Codex-12B · HumanEval 一次写对', sub: 'GPT-J 11.4% · GPT-3 0%',
      }),
      S('bars', '一次写不对怎么办？那就写 100 次，只要有一份过了测试就算赢。这么一算，解题率冲到了 70.2%。', {
        title: 'HumanEval · 解出的题占比', bars: [
          { label: '一次采样', note: '28.8%', value: 28.8 },
          { label: '采样 100 次，挑一份过测试的', note: '70.2%', value: 70.2 },
        ],
      }),
      S('bullets', '毛病也不少。它学得特别费劲：读完几亿行代码，做题还不如一个上完入门课的学生。题目里的步骤一多，正确率就哗哗往下掉。', {
        items: [
          { icon: '🐢', title: '学得太费劲', desc: '几亿行代码，才学会这点' },
          { icon: '🪜', title: '步骤一多就掉链子', desc: '每多一步，通过率掉一大截' },
          { icon: '🔀', title: '张冠李戴', desc: '把操作安到错的变量上' },
        ], note: '作者的结论：远不如人类程序员省力',
      }),
      S('chain', '这篇论文还留了个彩蛋：一个量产版 Codex，就装在 GitHub Copilot 里。你今天敲代码时自动跳出来的那行建议，源头就在这儿。', {
        nodes: ['这篇论文', '量产版 Codex', 'GitHub Copilot', '你的编辑器'], label: '从论文到你的编辑器',
      }),
      S('outro', 'Codex 证明了模型能学会写代码。那不专门微调，只给模型看几个例子，能做到几分？下一篇，Google 紧跟着交了卷。', { teaser: 'program-synthesis' }),
    ],
    lyrics: {
      title: '从白卷到二十八点八', style: 'Boom Bap · 92 BPM', bpm: 92, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['让 GPT 写代码，它交了白卷', '换一套教材喂代码，分数开始出现'],
        ['一百六十四道题，测试通过才算对', '一次写对二十八点八，零分已成昨天'],
        ['一次没写对，别急着重来一遍', '采样一百次，七十点二能过关'],
        ['读完几亿行代码，仍然不够灵光', '题目的步骤一多，通过率就往下弯'],
        ['一个量产的版本，住进 Copilot', '你敲到一半的代码，它悄悄补全'],
      ],
    },
  },

  {
    // arXiv 2108.07732v1：模型 244M~137B；MBPP 974 题；少样本 59.6%，微调再涨约 10 个百分点；
    // 四轮对话 30% → 65%（错误减半）；模型基本猜不出程序输出。
    id: 'program-synthesis', album: 'coding', ep: 2, source: 'handwritten',
    title_zh: '写得出代码，算不出结果', title_en: 'Program Synthesis with Large Language Models',
    arxiv: '2108.07732', year: 2021, venue: 'arXiv 2021', org: 'Google',
    authors: 'Jacob Austin, Augustus Odena, Maxwell Nye 等',
    score: 8.9, tags: ['code', 'program-synthesis', 'scaling'], likes: 38000,
    evidence: '不微调代码，只看几个例子也能做对近六成入门题。',
    motivation: 'Codex 靠代码微调写程序，不做微调行不行？',
    method: '从 2.44 亿到 1370 亿参数，考 MBPP 与 MathQA-Python。',
    result: '不微调做对 59.6%，人给反馈四轮从 30% 到 65%。',
    conclusion: '会写程序不等于会执行，模型猜不出运行结果。',
    teaser: { label: '下一集', title: 'AI 闯进编程竞赛', album: 'coding' },
    scenes: [
      S('hook', 'Codex 是拿代码喂出来的。Google 紧跟着问了个问题：不做代码微调，直接拿题考大模型，它能撑到哪一步？', {
        kicker: '__album__', lines: ['不用专门训', '直接**开考**'],
        sub: '2021 · Google · MBPP', badges: ['974 道入门题', '244M → 137B', '59.6%'],
      }),
      S('flow', '他们出了套新题叫 MBPP，大多是最基础的编程题，一共 974 道，找会点 Python 的人来出，入门程序员就能做。', {
        nodes: ['👥 众包出题', '📝 说明 + 3 个测试', '🤖 模型照着写函数', '🧪 测试过了就算对'],
        note: 'MBPP · Mostly Basic Programming Problems',
      }),
      S('chain', '模型从 2.44 亿参数一路放大到 1370 亿，跨度将近三个数量级。规律很稳：模型每大一截，做对的题就多一截。', {
        nodes: ['244M', '8B', '68B', '137B'], label: '参数规模 · 跨近三个数量级',
      }),
      S('counter', '最大的模型只看几个例子，没在代码上微调过，就做对了 59.6%。再用其中 374 道题微调一下，还能再涨大约 10 个百分点。', {
        value: 59.6, decimals: 1, unit: '%', label: '137B · 不微调，只看几个例子', sub: '微调后再涨约 10 个百分点',
      }),
      S('loop', '更实用的是对话。模型写错了，人不动手，一句话点出哪里不对，它照着改。来回四轮，做对的比例从 30% 提到 65%，错误砍半。', {
        nodes: ['🤖 模型写一版', '👤 人说哪里不对', '🔧 模型照着改'], note: '四轮对话 · 30% → 65%',
      }),
      S('takeaway', '但有个发现很扎心：给它一段程序和一个输入，让它猜运行结果，连最大的模型也基本猜不对。它会写，却不像真的会在脑子里跑。', {
        label: '扎心的是', text: '写得出代码\n**算不出**运行结果', sub: '给了程序和输入，猜不出输出',
      }),
      S('bullets', '还揪出几个毛病：换个例题，成绩就大幅波动。偶尔还耍小聪明，题目让它判断某类整数，它直接写成：是 383 就返回对。', {
        items: [
          { icon: '🎲', title: '换例题就变脸', desc: '有的组合做对 60%，有的差很远' },
          { icon: '🙈', title: '钻测试的空子', desc: '输入是 383 就返回「对」' },
          { icon: '📦', title: '不算背题', desc: '和训练数据重合得很少' },
        ], note: '作者自己做的检查',
      }),
      S('outro', '入门题做顺了，可到了程序设计竞赛的赛场上呢？下一篇，DeepMind 让模型和人类选手同场竞技。', { teaser: 'alphacode' }),
    ],
    lyrics: {
      title: '算不出结果', style: 'Future Bass · 96 BPM', bpm: 96, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['九百七十四道题，都是入门关', '不做微调直接考，模型越大越好办'],
        ['只看几个例子，做对五十九点六', '再用几百道题微调，还能涨一小段'],
        ['模型第一版写错，人来提个醒', '四轮对话改下来，错误正好砍一半'],
        ['给它一段程序，再给一个输入', '最大的模型也猜不中，写得出算不到终点'],
        ['换个例题考它，成绩上下翻', '偶尔钻个空子，383 就算过关'],
      ],
    },
  },

  {
    // arXiv 2203.07814v1（发表于 Science）：模型 41B；每题最多一百万份采样，示例测试过滤掉约 99%，
    // 聚类后最多交 10 份；Codeforces 10 场比赛平均排进前 54.3%；验证集解出 34.2%（Table 5）。
    id: 'alphacode', album: 'coding', ep: 3, source: 'handwritten',
    title_zh: 'AI 闯进编程竞赛', title_en: 'Competition-Level Code Generation with AlphaCode',
    arxiv: '2203.07814', year: 2022, venue: 'Science 2022', org: 'DeepMind',
    authors: 'Yujia Li, David Choi, Junyoung Chung 等',
    score: 9.3, tags: ['code', 'alphacode', 'competition'], likes: 41000,
    evidence: '海量采样再筛选，AlphaCode 在 Codeforces 排进前 54.3%。',
    motivation: '竞赛题又长又绕，没有现成算法，AI 一向解不出几道。',
    method: '每题最多生成一百万份程序，过滤、聚类后只交 10 份。',
    result: 'Codeforces 十场比赛平均排进前 54.3%，验证集解出 34.2%。',
    conclusion: '采样量要指数增长才见涨，靠量堆出来的聪明太贵。',
    teaser: { label: '下一集', title: '70 亿参数，反超 700 亿', album: 'coding' },
    scenes: [
      S('hook', '让 AI 参加程序设计竞赛，它排进了前 54.3%。听着平平无奇？在它之前，这类题 AI 只能解出个位数百分比。', {
        kicker: '__album__', lines: ['AI 报名', '程序设计**竞赛**'],
        sub: '2022 · DeepMind · AlphaCode', badges: ['Codeforces', '每题最多交 10 份', '41B 参数'],
      }),
      S('compare', '竞赛题和写小函数不是一回事。题面又长又绕，没有现成算法可套；写完还要通过一组隐藏测试，跑得慢了也算错。', {
        left: { label: '写小函数', icon: '🔤', items: ['几句话的说明', '一个函数搞定', '思路比较直给'] },
        right: { label: '竞赛题', icon: '🏆', items: ['题面又长又绕', '要自己想算法', '隐藏测试，还卡时间'] },
      }),
      S('flow', 'AlphaCode 的打法很朴素：一份不行就写很多份。每题最多生成一百万份候选程序，先用题目里的示例测试筛一遍，能刷掉约 99%。', {
        nodes: ['📜 读题', '🎲 生成上百万份候选', '🧹 示例测试筛一遍', '🧩 按输出聚类', '📮 挑 10 份提交'],
        note: '一半用 Python，一半用 C++',
      }),
      S('bullets', '筛完还剩几千份，可每题最多只能交 10 次。他们又训了个小模型，给题目造新的输入，把输出一样的归成一堆，各挑一份交上去。', {
        items: [
          { icon: '🧪', title: '造新的输入', desc: '专门训了个出测试输入的模型' },
          { icon: '🧩', title: '输出相同归一簇', desc: '写法不同、行为一样的算一伙' },
          { icon: '📮', title: '大簇到小簇各选一', desc: '对的程序往往行为一致，堆最大' },
        ], note: '过滤 + 聚类：从一百万份到 10 份',
      }),
      S('counter', '结果，在 Codeforces 的十场比赛里，每场五千多人参加，AlphaCode 平均排进了前 54.3%，差不多是中游。论文说，这是头一回。', {
        value: 54.3, decimals: 1, unit: '%', pre: 'Codeforces · 10 场比赛 · 每场超过 5000 人',
        label: 'AlphaCode 的平均排名', sub: '模型 41B 参数 · 论文称「史上第一次」',
      }),
      S('bars', '采样越多，解出的题越多：一千份采样解出 21%，加到十万份是 31.8%，一百万份是 34.2%。', {
        title: '验证集解出的题 · 最多交 10 份', bars: [
          { label: '采样 1000 份', note: '21.0%', value: 21.0 },
          { label: '采样 10 万份', note: '31.8%', value: 31.8 },
          { label: '采样 100 万份', note: '34.2%', value: 34.2 },
        ],
      }),
      S('takeaway', '代价也写在论文里：采样越多，解出的题确实越多，可每往上提一点，采样量得成倍地涨，算力很快就不划算。', {
        label: '代价', text: '解题率每涨一点\n**采样量**要成倍地涨', sub: '论文的说法：成本很快变得难以为继',
      }),
      S('outro', '比赛是打完了，可这套打法靠的是海量采样和算力。想下载一个回家用，得等多久？下一篇，Meta 开源了 Code Llama。', { teaser: 'code-llama' }),
    ],
    lyrics: {
      title: '百万草稿选十份', style: 'Trap · 118 BPM', bpm: 118, beat: 'trap', lineSecs: 3.2,
      lines: [
        ['AI 闯进赛场，题目又长又绕', '一百万份草稿，答案里面挑'],
        ['示例测试先过筛，刷掉九成九', '剩下几千份草稿，按输出分成小岛'],
        ['每题最多交十份，多一份都不行', '大堆小堆各挑一个，凑成十张草稿'],
        ['排进前五四点三，五千人的考场', '不是冠军，可这是电脑头一遭'],
        ['采样一百万份，解出三十四点二', '还想再往上飘，算力先吃不消'],
      ],
    },
  },

  {
    // arXiv 2308.12950v3：基于 Llama 2 训练 500B token（Python 版再加 100B，Instruct 版再加约 5B）；
    // Table 2：HumanEval pass@1 Llama 2 70B 30.5%，Code Llama - Python 7B 38.4%；上下文 4096 → 10 万 token。
    id: 'code-llama', album: 'coding', ep: 4, source: 'handwritten',
    title_zh: '70 亿参数，反超 700 亿', title_en: 'Code Llama: Open Foundation Models for Code',
    arxiv: '2308.12950', year: 2023, venue: 'arXiv 2023', org: 'Meta',
    authors: 'Baptiste Rozière, Jonas Gehring, Fabian Gloeckle 等',
    score: 9.2, tags: ['code', 'llama', 'open-source'], likes: 52000,
    evidence: '开源可商用的代码模型，Python 版 7B 做题超过 Llama 2 70B。',
    motivation: 'Llama 2 的上下文只有 4096 token，也不擅长写代码。',
    method: '在 Llama 2 上再训 500B token 代码，拉长上下文、支持填空。',
    result: 'Python 版 7B 在 HumanEval 得 38.4%，超过 Llama 2 70B。',
    conclusion: '给模型专门补代码课，小模型也能有大本事。',
    teaser: { label: '下一集', title: '让 AI 自己修 Bug', album: 'coding' },
    scenes: [
      S('hook', 'Meta 给 Llama 2 补了一门代码课。结果 700 亿参数的原版，写 Python 反而输给了 70 亿的新版。', {
        kicker: '__album__', lines: ['700 亿参数', '输给了 **70 亿**'],
        sub: '2023 · Meta · Code Llama', badges: ['开源 · 可商用', '7B 到 70B', '10 万 token 上下文'],
      }),
      S('flow', '做法是接着上课：从 Llama 2 出发，再喂 5000 亿 token 的代码。想更会 Python？再加一门加强课。想听话？再喂点指令对话。', {
        nodes: ['🐑 Llama 2', '💻 + 500B token 代码', '🐍 + 100B Python', '💬 + 5B token 指令'],
        note: '三个版本：基础版 · Python 版 · Instruct 版',
      }),
      S('bars', '看成绩。HumanEval 上，原版 Llama 2 最大的 700 亿模型做对 30.5%，Python 版的 70 亿小模型做对了 38.4%。', {
        title: 'HumanEval · 一次写对的比例', bars: [
          { label: 'Llama 2 70B', note: '30.5%', value: 30.5 },
          { label: 'Code Llama - Python 7B', note: '38.4%', value: 38.4 },
          { label: 'Code Llama - Python 70B', note: '57.3%', value: 57.3 },
        ],
      }),
      S('takeaway', '他们还把上下文拉长了，从 4096 个 token 到 10 万，一次能读进去的代码多了一大截。诀窍只是改了位置编码里的一个参数。', {
        label: '长上下文', text: '上下文 4096 → **10 万** token', sub: '只改了位置编码的一个底数：1 万 → 100 万',
      }),
      S('bullets', '它还学会了新本事：在代码中间挖个空，看着前后文补上。指令数据也没靠人标：模型自己出题、写答案，跑单元测试，只留做对的。', {
        items: [
          { icon: '⬅️', title: '中间留空也能补', desc: '看着前后文，填中间的代码' },
          { icon: '🙋', title: '听得懂指令', desc: 'Instruct 版，不用给范例' },
          { icon: '🤖', title: '自己给自己出题', desc: '答案跑过测试，才留下当教材' },
        ], note: '三个版本，7B 到 70B 四个尺寸',
      }),
      S('quad', '最关键的是，四个尺寸全部放出，许可宽松，研究和商用都行。论文说，多语言测试上，连最小的 7B 版本都超过了所有公开的模型。', {
        label: '速览 · Code Llama', show: 4, cards: [
          { k: '尺寸', t: '7B / 13B / 34B / 70B' },
          { k: '上下文', t: '最长 10 万 token' },
          { k: '补全', t: '支持中间留空' },
          { k: '许可', t: '开源，研究商用都行' },
        ],
      }),
      S('outro', '开源模型有了，可它们写代码还是老毛病：一口气写完，错了不知道回头改。能不能让它自己给自己调试？下一篇见。', { teaser: 'self-debug' }),
    ],
    lyrics: {
      title: '补一门代码课', style: 'House · 122 BPM', bpm: 122, beat: 'house', lineSecs: 2.9,
      lines: [
        ['给 Llama 补课，五千亿 token 的代码', '七十亿的新版，做题赢了大哥'],
        ['上下文拉到十万，一口气读完', '中间挖一个空，看前后也能补妥'],
        ['出题写答案，单元测试来把门守', '做对的留下当教材，不用人来干活'],
        ['多语言考一场，七十亿也上场', '公开的模型比一圈，它在最前头坐着'],
        ['四个尺寸全开源，许可写得宽松', '研究商用都可以，下载回自己被窝'],
      ],
    },
  },

  {
    // arXiv 2304.05128v2：不额外训练，靠少样本提示做「生成 → 解释 → 反馈」循环，最多 10 轮；
    // Table 2：GPT-4 在 MBPP 上 72.8% → 80.6%（单元测试反馈）；Spider 最难一档 +9%。
    id: 'self-debug', album: 'coding', ep: 5, source: 'handwritten',
    title_zh: '让 AI 自己修 Bug', title_en: 'Teaching Large Language Models to Self-Debug',
    arxiv: '2304.05128', year: 2023, venue: 'arXiv 2023', org: 'Google DeepMind',
    authors: 'Xinyun Chen, Maxwell Lin, Nathanael Schärli 等',
    score: 8.8, tags: ['code', 'self-debug', 'rubber-duck'], likes: 33000,
    evidence: '不重新训练，让模型跑代码、讲代码，自己改对。',
    motivation: '一次写不对就扔掉重写，要采样几十份，太浪费。',
    method: '少样本提示教模型：生成、解释、反馈，循环调试。',
    result: 'MBPP 上 GPT-4 从 72.8% 升到 80.6%，最难一档题提 9%。',
    conclusion: '不靠人也不靠重训，模型自己就能找错、改错。',
    teaser: { label: '下一集', title: 'AI 让程序员快了多少', album: 'coding' },
    scenes: [
      S('hook', '程序员有个怪招：对着一只橡皮鸭，一行一行讲自己的代码，讲着讲着 Bug 就找到了。现在，大模型也学会了这招。', {
        kicker: '__album__', lines: ['对着橡皮鸭', '把 Bug **讲**出来'],
        sub: '2023 · Google DeepMind · Self-Debugging', badges: ['不用重新训练', '多数三轮内改好', 'GPT-4：72.8% → 80.6%'],
      }),
      S('compare', '以前让 AI 写代码靠碰运气：一口气生成几十份，跑测试，留一份对的，其余全扔。可人写错了代码，是不会直接扔的。', {
        left: { label: '以前 · 多写多筛', icon: '🎰', items: ['一口气写几十份', '跑测试，留一份', '错的全扔'] },
        right: { label: '自我调试', icon: '🦆', items: ['先写一份', '跑一下，讲一遍', '自己改'] },
      }),
      S('loop', '新办法叫自我调试：模型先写一版，把代码跑起来看结果，再用大白话解释自己写了什么。一对照，哪儿不对就改哪儿。', {
        nodes: ['✍️ 写代码', '▶️ 跑一下看结果', '🗣️ 讲一遍代码'], note: '一轮不行再来一轮 · 最多 10 轮',
      }),
      S('counter', '效果如何？在 MBPP 上，GPT-4 一次写对的比例是 72.8%，加上自我调试，涨到 80.6%。整个过程不用重新训练模型，只改了提示词。', {
        value: 80.6, decimals: 1, unit: '%', pre: '一次写对 72.8%',
        label: 'GPT-4 · MBPP · 自我调试之后', sub: '不重训，只靠提示词和单元测试',
      }),
      S('takeaway', '没有测试怎么办？那才是真正的橡皮鸭。让它把代码逐行解释一遍，再和题目要求对照。连最难的那些 SQL 题，准确率也提了 9%。', {
        label: '没有测试也行', text: '把代码**讲一遍**\n再和题目对照', sub: 'Spider 最难一档：准确率 +9%',
      }),
      S('bullets', '多数成功的修改，三轮之内就搞定了，还更省：对手多采样十倍，也不过是打平。当然，不让它跑代码，它容易自我感觉良好。', {
        items: [
          { icon: '⚡', title: '三轮内收工', desc: '成功的调试大多不超过 3 轮' },
          { icon: '📉', title: '更省采样', desc: '对手多采样 10 倍，也只打平' },
          { icon: '⚠️', title: '不跑代码会自满', desc: '没有测试反馈，它容易过度自信' },
        ], note: '上限是 10 轮，但一般用不到',
      }),
      S('outro', 'AI 自己越写越对了。那回到人身上：身边有个 AI 助手，程序员真的写得更快吗？下一篇，一个对照实验。', { teaser: 'copilot-productivity' }),
    ],
    lyrics: {
      title: '对着橡皮鸭', style: 'Lo-fi 说唱 · 84 BPM', bpm: 84, beat: 'rap', lineSecs: 3.4,
      lines: [
        ['对着一只橡皮鸭，一行一行讲', '讲着讲着就看见，Bug 在哪里藏'],
        ['先写一版跑一跑，再用大白话讲', '对照题目的要求，哪儿不对就改上'],
        ['七十二点八起步，改完八十点六', '不重新训练模型，提示词里见真章'],
        ['多数三轮之内，就把错误扫光', '对手多采样十倍，也难追上这趟'],
        ['可要是不跑代码，没人给它指方向', '它就容易自满，觉得自己写得漂亮'],
      ],
    },
  },

  {
    // arXiv 2302.06590v1：95 名程序员随机分组（45 人用 Copilot，50 人对照）；
    // 平均完成时间 71.17 分钟 vs 160.89 分钟，缩短 55.8%；自估的平均值约三成多（图 7 的柱子，正文没给数）；经验少的人受益更大。
    id: 'copilot-productivity', album: 'coding', ep: 6, source: 'handwritten',
    title_zh: 'AI 让程序员快了多少', title_en: 'The Impact of AI on Developer Productivity: Evidence from GitHub Copilot',
    arxiv: '2302.06590', year: 2023, venue: 'arXiv 2023', org: 'Microsoft Research / GitHub',
    authors: 'Sida Peng, Eirini Kalliamvakou, Peter Cihon 等',
    score: 8.6, tags: ['copilot', '生产力', '对照实验'], likes: 29000,
    evidence: '95 名程序员的对照实验：用 Copilot 快了 55.8%。',
    motivation: '此前没有人做过对照实验来量 AI 工具的提效。',
    method: '95 名程序员随机分组，比谁先写完一个 HTTP 服务器。',
    result: '用 Copilot 的一组平均 71.17 分钟，对照组 160.89 分钟。',
    conclusion: '用时缩短 55.8%，新手受益更大，代码质量没测。',
    scenes: [
      S('hook', 'AI 写代码这么火，可它真让人更快了吗？GitHub 和微软做了个对照实验：95 个程序员做同一道题，45 人能用 AI 助手，50 人不能。', {
        kicker: '__album__', lines: ['用了 AI 助手', '快了 **55.8%**'],
        sub: '2023 · Microsoft Research / GitHub', badges: ['95 名程序员', '随机分组', '现场掐表'],
      }),
      S('flow', '任务不花哨：用 JavaScript 写一个 HTTP 服务器，越快越好。从建仓库开始掐表，十二项测试全过才算完。两组都能随便查资料。', {
        nodes: ['💻 95 名程序员', '🎲 随机分成两组', '📋 写个 HTTP 服务器', '⏱️ 测试全过才停表'],
        note: '都是自由职业者 · 能用 AI 的 45 人 · 不能用的 50 人',
      }),
      S('counter', '结果，用 AI 的那组，一个多小时就做完了；没用的那组，磨了将近三个小时。算下来快了 55.8%，在统计上站得住。', {
        value: 55.8, decimals: 1, unit: '%', pre: '平均用时 71.17 分钟 vs 160.89 分钟',
        label: '完成时间的缩短', sub: '置信区间 21% ~ 89%',
      }),
      S('bullets', '更有意思的是谁受益最大。数据说，经验越少的程序员，提速越明显。作者的判断是：AI 助手也许能帮更多人跨进写代码这行。', {
        items: [
          { icon: '🐣', title: '经验少的', desc: '提速更明显' },
          { icon: '⏰', title: '每天写码时间长的', desc: '提速更明显' },
          { icon: '🎂', title: '25 到 44 岁的', desc: '提速更明显' },
        ], note: '作者的推断：AI 助手或许能帮人转行写代码',
      }),
      S('takeaway', '还有个小反转：问参与者觉得快了多少，大家平均只说三成多。实际一掐表，是 55.8%。人自己都低估了被帮了多少。', {
        label: '小反转', text: '自己估：平均三成多\n实际：**快了 55.8%**', sub: '两组人都低估了',
      }),
      S('bullets', '当然，别急着下结论。这只是一道标准化小题，不是真实项目；换任务、换语言，效果未必一样。而且论文压根没测代码质量。', {
        items: [
          { icon: '🧪', title: '只是一道小题', desc: '不是真实项目里的团队协作' },
          { icon: '🔁', title: '换任务未必灵', desc: '不同任务、语言，收益可能不同' },
          { icon: '🧹', title: '代码质量没测', desc: '写得快，不等于写得好' },
        ], note: '作者自己列出的局限',
      }),
      S('outro', '回看这几集：AI 从会补一行，到能上赛场，再到帮人省下一半多的时间。它是程序员的新搭档，还是新对手？关注宇宙狗，接着刷。'),
    ],
    lyrics: {
      title: '快了 55.8%', style: 'Chill Pop · 92 BPM', bpm: 92, beat: 'lofi', lineSecs: 3.5,
      lines: [
        ['九十五个程序员，坐在同一道题前', '四十五人有 AI，五十个自己单干'],
        ['一个多小时交卷，对面磨了快三个钟头', '掐表一算，用时缩短一多半'],
        ['经验越少的人，提速反而越明显', '作者说这道门，或许能开得更宽'],
        ['问他们快了多少，自己只说三成多', '实际一掐表，比想象更乐观'],
        ['只是一道小题，别忙下定论', '质量还没人测，快不等于圆满'],
      ],
    },
  },
]);
