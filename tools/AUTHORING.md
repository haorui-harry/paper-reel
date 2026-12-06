# 宇宙狗 · 内容撰写规范

一颗「星球」= 一个研究方向；一「集」= 一篇论文的 60～100 秒竖屏讲解（外加一首「论文歌」）。
星球和剧集都在 `js/episodes/<星球 id>.js` 里，一个文件一颗星球：

```js
addAlbum({ id: 'llm', title: '…', sub: '…', blurb: '…', color: '#RRGGBB', color2: '#RRGGBB', ink: '#fff', planet: ['#亮', '#中', '#暗'] });
addEpisodes([
  { id: 'transformer', album: 'llm', ep: 1, … },
]);
```

写完一定要跑校验（有 error 就说明播放器会渲染出错）：

```bash
node tools/check_content.mjs            # 列出全部剧集和所有问题
node tools/check_content.mjs --quiet    # 只看汇总
python3 tools/validate.py my_episode.json                 # 没装 Node 也行：检查一集 / 一个更新包 / 一颗星球
python3 tools/validate.py my_episode.json --numbers 论文全文.txt   # 再把每个数字回论文原文里找出处
```

规则本身（每个字段、每种画面的参数、字数预算）写在 `tools/episode.schema.json` 里，人读的说明是 **`tools/SCHEMA.md`**。这份文档讲的是怎么写好看。

新文件还要在 `index.html` 里挂上 `<script src="js/episodes/<id>.js"></script>`（排在 `js/data.js` 之后、`js/tts.js` 之前），校验工具会核对。

范本：`js/episodes/llm.js` 第 1、2 集，`js/episodes/paint.js` 第 2 集（去噪动画那一集）。

## 一集长什么样

```js
{
  id: 'dpo',                       // 小写字母、数字、连字符，全站唯一
  album: 'align', ep: 2,           // 所属星球、在星球里的集数（从 1 起，不重复）
  source: 'handwritten',
  title_zh: '越简单越对齐',          // 4~12 个字，像短视频标题，不要「XX：一种YY方法」
  title_en: 'Direct Preference Optimization: Your Language Model is Secretly a Reward Model',
  arxiv: '2305.18290',             // arXiv 编号；没有 arXiv 的论文改写 url: 'https://…'
  year: 2023, venue: 'NeurIPS 2023', org: 'Stanford',
  authors: 'Rafael Rafailov, Archit Sharma, Eric Mitchell 等',
  score: 9.2,                      // 宇宙狗推荐指数 0~10
  tags: ['alignment', '偏好学习'],   // 1~3 个
  likes: 52000,                    // 示例数据，按论文影响力给一个量级即可
  evidence: '不用强化学习，也能让模型学会人的偏好。',   // 一句话推荐，25 字以内
  motivation: '…', method: '…', result: '…', conclusion: '…',   // 详情面板「四格看懂」，每格一句话，30 字以内
  scenes: [ … ],                   // 7~9 镜，第一镜 hook，最后一镜 outro
  lyrics: { title: '…', style: 'Lo-fi 说唱 · 88 BPM', bpm: 88, beat: 'rap', lineSecs: 3.4, lines: [[…, …], …] },
}
```

只写上面这些字段：不认识的字段校验会直接报错（界面不读的字段不要写）。`submitted: '2026-12-03'` 只有「今日新鲜论文」里的集才写，界面上它会显示成「12·03」而不是集数。

### 标题要像短视频标题

对比一下同一个意思的两种写法，一律用右边这种：

| 不要这样（论文名的直译） | 要这样（一句话说出反差或结果） |
| --- | --- |
| 神经网络语言模型的规模定律 | 越大越好，还能提前算出来 |
| 去噪扩散概率模型 | 噪点里长出一张图 |
| 思维链提示激发大模型推理 | 让我们一步一步思考 |
| 接地策略学习：让操作电脑的 AI 先看屏幕再动手 | 让 AI 先看屏幕再动手 |

「XX：一种 YY 方法」「基于 ZZ 的……」都不要。拿不准时，想一下这一集最想让观众记住的那句话，把它写成标题。

### 解说词（`scenes[].n`）

- 全片合计 **300～420 个字**（语速约每秒 4.4 字），每一镜 **30～60 字**，一句一口气能念完。
- 前 3 秒必须抓人：反差、提问或惊人数字。讲人、讲故事、讲画面，不讲术语定义。
- 口语化短句。专业术语第一次出现，立刻用一句大白话解释。
- **不要**：首先 / 其次 / 综上所述 / 本文 / 该研究 / 显著 / 旨在 / 具有重要意义。
- 数字只保留最有冲击力的一两个，并且必须是论文里确凿出现的（见下）。
- 最后一镜（outro）写一句承上启下的话，提出下一个问题。

### 歌词（`lyrics`）

- 5～6 段，每段 2 行，每行 8～14 个字，偶数行押韵；副歌一句就能记住论文的核心思想。
- 曲风四选一：`rap`（说唱）、`lofi`（抒情流行）、`trap`（鼓点很重的暗黑风）、`house`（适合跳舞的四拍子）。
- `lineSecs` 跟着节拍走：rap 3.4、lofi 3.5、trap 3.2、house 2.9；`bpm` 在 76～124 之间，并且和 `style` 里写的一致。
- `style` 写成「曲风 · 数字 BPM」，例如 `'Lo-fi 说唱 · 88 BPM'`、`'Synthwave · 118 BPM'`。

## 画面类型和参数（`scenes[].v`）

| 类型 | 画面 | 参数 |
| --- | --- | --- |
| `hook` | 开场大字 | `lines`（1～3 句，可用 `**强调**`）、`sub`（年份 · 机构）、`badges`（1～4 个标签，建议 2～3 个） |
| `compare` | 左右对比 | `left` / `right`：`{ label, icon, items: [1～4 条] }` |
| `flow` | 自上而下的流程 | `nodes`（2～6 步，每步 ≤ 10 字）、`note` |
| `chain` | 横向链路 | `nodes`（3～5 个，每个 ≤ 8 字）、`label` |
| `loop` | 首尾相连的循环 | `nodes`（3～4 个，每个 ≤ 8 字）、`note` |
| `counter` | 滚动的大数字 | `value`、`decimals`、`unit`、`label`、`pre`（铺垫一句）、`sub`（补充一句） |
| `bars` | 横向柱状图 | `title`、`bars: [{ label, note, value }]`，`value` 是 0～100 的条长 |
| `curve` | 一条下降的曲线 | `label`、`xLabel`、`yLabel`、`dots`（点的个数，默认 7） |
| `bullets` | 逐条出现的要点 | `items: [{ icon, title, desc }]`（2～4 条，建议 2～3 条）、`note` |
| `quad` | 四宫格 | `cards: [{ k, t }]`（2～4 张，一般 4 张）、`show`（显示到第几张） |
| `attention` | 注意力连线 | `tokens`（5～12 个英文词）、`from`（下标）、`to`（下标数组）、`note` |
| `takeaway` | 金句 | `label`、`text`（可换行，可用 `**强调**`）、`sub` |
| `noise` | 从噪点里显影一张图（去噪动画） | `label`、`steps` |
| `outro` | 结尾 | `teaser`：下一集的 id；不写就是「关注追更」 |

每个字母和符号都要能念得顺：画面上的词是给眼睛看的，解说词是给耳朵听的，两者不要原样重复。

确切的范围（必填项、个数、字数上限）以 `tools/episode.schema.json` 为准，`tools/SCHEMA.md` 第 1 节有一张对照表。

画面就一屏高，字多了会挤出去。大致的上限（校验工具会提醒）：开场大字每行 14 字以内、标签 10 字以内；对比的要点 16 字以内；流程的节点 10 字以内；链路和循环的节点 8 字以内；大数字的说明 12 字以内、铺垫和补充 22 字以内；柱状图的标签 8 字以内、注释 12 字以内；要点的小标题 10 字以内、一句话 22 字以内；金句 34 字以内；四宫格的正文 30 字以内；注意力的词 14 字以内。超了就拆到解说词里，或者换个画面类型。

## 事实

- **一切以论文为准**。动笔前先取论文信息：`curl -sL "https://export.arxiv.org/api/query?id_list=<编号>"`（标题、作者、提交日期、摘要）。需要核对正文里的数字，可以读 `https://ar5iv.labs.arxiv.org/html/<编号>`。
- 解说、画面和歌词里的**每一个数字**都要能在论文里找到。拿不准的数字一律不写，改成定性说法（「提升了一大截」「超过了当时的冠军」）。不要把别的论文的数字张冠李戴，不要估计。
- 这件事可以让工具代劳：`python3 tools/validate.py 一集.json --numbers 论文全文.txt` 会把一集里所有数字说法找出来，逐个回论文里找出处，列成一张表。约数、取整、成和倍、时间换算它都认；算出来的数（「从 1% 到 15%，也就是十五倍」）要单独申报（见 `tools/SCHEMA.md` 第 3 节）。
- 注意论文的版本：arXiv 的论文会更新，数字以最新版为准（线上内容有一次审计就是因为这个改了 DeepSeek-R1 那集）。
- 作者只写前三位加「等」；`venue` 写不确切就用 `arXiv 2023` 这种形式。
- 不吹不黑：局限、争议（比如「涌现是不是错觉」）本身就是好故事，可以讲，但要标明是作者的结论还是社区的批评。

## 每颗星球

- `color` / `color2` 是界面的主色和渐变色，`planet` 是行星的亮面、暗面、阴影三个颜色，同一颗星球保持同一色系，并且和别的星球区分得开。
- `sub` 一句话点明路线（「A → B → C」），`blurb` 一句话卖点头。
- 集数从 1 起连续编号，建议按故事顺序而不是按年份。
- 最后一集的 `teaser` 写 `null`（显示「关注追更」），或者指向另一颗星球的某一集。
- 中文标题不要和别的星球撞车（校验工具不管这个，交稿前搜一下）。

## 每日更新包

「今日新鲜论文」每天加一包新的。一包就是一个 JSON 文件 `data/packs/<日期>.json`（严格 JSON，不能有注释和多余的逗号）：

```json
{
  "format": "cosmodog-pack",
  "version": 1,
  "date": "2026-12-04",
  "episodes": [
    { "id": "p20261204-1", "album": "today", "ep": 1, "source": "pack", "submitted": "2026-12-04", "arxiv": "2612.04785", "teaser": null, "title_zh": "…", "…": "其余字段和普通的一集一样" }
  ]
}
```

- `id` 用 `p<年月日>-<序号>`，全站唯一；`ep` 在这一包里从 1 起；`submitted` 就是包的日期。
- `data/packs/index.json` 列出所有的包，新的在前：`{ "packs": ["2026-12-04", "2026-12-03"] }`。打开页面时只会取最近 7 个。
- 预印本的 `score` 不要超过 9.3；`venue` 的评论栏里有会议名就写会议名，否则写 `arXiv 2026`。
- 自动生成：`python3 tools/daily_pack.py --date 2026-12-04`（需要 `COSMODOG_LLM_KEY`，见文件开头的说明）；自己挑论文加 `--ids 2612.04785,…`；先看会挑哪些加 `--dry-run`；这一天已经有包了想再加几集用 `--append`。`--date` 是论文出现在 arXiv 上的那一天，周二到周五的那批是前一天 14:00（纽约时间）截止提交的，周一和周日是上周四截止的那批。
- 它不是让模型一口气写完的：先读论文全文、抽出带原文引句的事实（引句要逐字核对），再让模型只拿这些事实写，写完把每个数字回论文里找出处，不过关就退回去改（最多两轮），改不好就不要。写完会有一张**复核表**（每个数字在论文的哪句话里），发布前看一眼。流程、生成的文件、事实清单的格式都写在 `tools/SCHEMA.md` 第 4 节。
- 写完一样要跑校验：`python3 tools/validate.py data/packs/<日期>.json --strict`（更新包按自动生成的标准查：建议变成必须）。

## 交稿前后

```bash
node tools/check_content.mjs      # 错误清零；提醒尽量也清掉（没装 Node 用 python3 tools/validate.py）
node tools/release.mjs            # 生成分享页、卡片图和离线缓存清单（上线前必须跑，需要 Node）
```
