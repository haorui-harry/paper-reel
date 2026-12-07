# 宇宙狗 · 内容约定

这份说明写给三类人：手写剧集的人、跑自动生成的人、写「视频 agent」的人。

**唯一的规则来源是 [`tools/episode.schema.json`](episode.schema.json)**：字段、每种画面的参数、字数预算、节拍常量都在里面，两个校验器都按它来查。这份文档是它的说明；两边有出入，以 JSON 为准。

一个 JSON 可以是三种东西之一：**一集**（episode）、**一个更新包**（pack）、**一颗星球**（album）。网站里的官方剧集写在 `js/episodes/*.js`，每日更新是 `data/packs/<日期>.json`，创作舱的作品存在浏览器本地——用的是同一种结构。

---

## 1. 一集（episode）

一篇论文的 60～100 秒讲解，外加一首歌。

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | ✓ | 小写字母、数字、连字符，2～41 个字符，全站唯一 |
| `album` | ✓ | 所属星球的 id；每日更新里固定是 `today` |
| `ep` | ✓ | 在星球里的集数，从 1 起，同一颗星球（同一天）里不重复 |
| `source` | ✓ | `handwritten`（手写）/ `pack`（每日更新）/ `creator`（创作舱） |
| `title_zh` | ✓ | 中文标题，建议 16 个字以内（短视频标题的写法） |
| `title_en` | ✓ | 论文原标题 |
| `arxiv` 或 `url` | 二选一 | arXiv 编号（不带版本号，如 `1706.03762`）；没有 arXiv 的论文给原文链接 |
| `year` | ✓ | 1950～2100 |
| `venue` | ✓ | 发表在哪里，如 `NeurIPS 2017`；预印本写 `arXiv 2026` |
| `org` | | 机构；论文没写就留空，不要猜 |
| `authors` | ✓ | 前三位加「等」 |
| `score` | ✓ | 推荐指数 0～10；没经过同行评审的预印本不超过 9.3 |
| `tags` | ✓ | 1～3 个短词（字母、数字、汉字、空格、连字符） |
| `likes` | ✓ | 展示用的点赞数 |
| `evidence` | ✓ | 一句话推荐，建议 25 字以内 |
| `motivation` `method` `result` `conclusion` | ✓ | 详情面板的「四格看懂」，各一句话，建议 64 个字以内 |
| `submitted` | 更新包必填 | 这一天是哪天（`YYYY-MM-DD`） |
| `teaser` | | 片尾卡片 `{ label, title, album }` 或 `null`；连刷时会自动接时间线里的下一集，接不上才显示它 |
| `scenes` | ✓ | 5～11 镜（建议 7～9），第一镜 `hook`，最后一镜 `outro` |
| `lyrics` | | 歌曲版；不写就没有歌曲版 |

不认识的字段一律报错——界面不读的字段不要写。

**文字里的标记**：画面文字可以用 `**强调**`（高亮），`\n` 换行。

**字数怎么数**：一个汉字算 1，字母、数字、标点算半个。下文说的「字」都是这个算法。

### 镜头（scenes）

每一镜是 `{ t, n, v }`：`t` 画面类型，`n` 解说词（给语音合成念的，结尾镜可以留空），`v` 画面参数。

| `t` | 画面 | `v` 的参数（括号里是字数上限） |
| --- | --- | --- |
| `hook` | 开场大字 | `lines`（必填，1～3 句，每句 14 字）、`sub`（26 字，如「2017 · Google · 8 位作者」）、`badges`（1～4 个，每个 10 字）、`kicker` |
| `compare` | 左右对比 | `left` / `right`（必填）：`{ label（12 字）, icon, items: [1～4 条，每条 16 字] }` |
| `attention` | 注意力连线 | `tokens`（必填，5～12 个英文词）、`from`（必填，起点下标）、`to`（必填，终点下标数组，不能等于 `from`）、`note`（24 字） |
| `flow` | 自上而下的流程 | `nodes`（必填，2～6 步，每步 10 字；可以写成 `{ text, sub }`）、`note`（24 字） |
| `loop` | 首尾相连的循环 | `nodes`（必填，2～6 个，每个 8 字）、`note`（16 字） |
| `noise` | 噪点里显影一张图（固定动画） | `label`、`steps`（2～12，默认 6） |
| `bars` | 横向柱状图 | `bars`（必填，2～5 根）：`{ label（必填，8 字）, note（12 字）, value（必填，0～100 的条长） }`、`title`（16 字） |
| `curve` | 一条下降的曲线（示意） | `label` `xLabel` `yLabel`（必填）、`dots`（2～40，默认 7） |
| `chain` | 横向链路 | `nodes`（必填，2～6 个，每个 8 字）、`label`（16 字） |
| `counter` | 滚动的大数字 | `value`（必填）、`label`（必填，12 字）、`decimals`（0～4）、`unit`、`pre`（22 字）、`sub`（22 字） |
| `bullets` | 逐条出现的要点 | `items`（必填，2～4 条）：`{ icon（必填）, title（必填，10 字）, desc（必填，22 字） }`、`note`（22 字） |
| `figure` | 论文配图 | `src`（必填，相对网站根目录的图片路径或完整的 http(s) 地址）、`origin`（`center` / `top`）、`caption` |
| `takeaway` | 金句 | `text`（必填，34 字）、`label`（8 字）、`sub`（22 字） |
| `quad` | 四宫格 | `cards`（必填，2～4 张）：`{ k（必填，8 字）, t（必填，30 字） }`、`show`（1～4，显示到第几张）、`label` |
| `outro` | 结尾 | `teaser`：下一集的 id，或 `null`（显示「关注追更」） |

画面就一屏高，字多了会挤出去，所以有字数上限。整集里至少要有一个带数字或对比的画面（`counter` / `compare` / `bars` / `curve`），没有会提醒。

### 歌词（lyrics）

| 字段 | 说明 |
| --- | --- |
| `title` | 歌名，最多 12 个字（超了是错误） |
| `style` | 「曲风 · 数字 BPM」，如 `Lo-fi 说唱 · 88 BPM`；数字要和 `bpm` 一致 |
| `bpm` | 60～128（建议 76～124） |
| `beat` | `rap` / `lofi` / `trap` / `house` 四选一 |
| `lineSecs` | 一行唱多久（秒），跟着 `beat` 走：rap 3.4、lofi 3.5、trap 3.2、house 2.9（差 0.3 秒以内） |
| `lines` | 4～7 段，每段两行；建议每行 8～14 个字，6～19 之间不提醒 |

### 时间是怎么算的

| 常量 | 值 |
| --- | --- |
| 语速 | 每秒 4.4 个字 |
| 每镜的留白 | 0.7 秒 |
| 一镜的解说 | 建议 14～68 个字；自动生成的内容 20～68 |
| 全片解说 | 建议 220～520 个字；自动生成 280～460（约 60～100 秒） |
| 歌曲前奏 / 尾奏 | 1.1 秒 / 0.9 秒 |

- 一镜的秒数 = `n.length / 4.4 + 0.7`；全片 = 各镜相加。
- 歌曲秒数 = `1.1 + 段数 × lineSecs + 0.9`（每段两行，一行占 `lineSecs / 2`）。

---

## 2. 更新包（pack）和星球（album）

**更新包**：`data/packs/<日期>.json`

```json
{ "format": "cosmodog-pack", "version": 1, "date": "2026-12-04", "model": "…", "generator": "…", "episodes": [ … ] }
```

`format`、`version`、`date`、`episodes`（至少一集）必填，`model`、`generator` 可留。包里的每一集除了普通一集的字段，还要满足：

- `album` 是 `today`，`source` 是 `pack`，带 `submitted`，并且就是包的 `date`；
- `id` 形如 `p20261204-1`（`p` + 年月日 + `-` + 序号），序号就是 `ep`；
- `score` 不超过 9.3；
- 按**自动生成的标准**查：每一镜 20～68 个字、全片 280～460 个字、歌词每行 5～19 个字、中文标题 16 个字以内、推荐语 25 字以内，不要讲课腔（首先 / 其次 / 综上所述 …）。

`data/packs/index.json` 列出所有的包，新的在前：`{ "packs": ["2026-12-04"] }`。页面打开时取最近 7 个。

**星球**：`{ id, title, sub, blurb, color, color2, ink, planet }`，其中 `planet` 是三个颜色（行星的亮面、暗面、阴影），`color` 系列是 `#RGB` 或 `#RRGGBB`。写在 `js/episodes/<id>.js` 的 `addAlbum({ … })` 里。

---

## 3. 数字：每个都要在论文里找得到

**解说、画面上的字、歌词里出现的每一个数字，都要能在论文原文里找到出处。** `tools/lib/numcheck.py` 会把一集里所有数字说法找出来，逐个回论文里找：

| 说法 | 怎样算「找得到」 |
| --- | --- |
| `63.4`、`1750 亿`、`十八万亿` | 原文里有一模一样的数（`1750 亿` = `175B`，`十八万亿` = `18T`） |
| `十万`、`四十六` | 原文里的数按这一位的精度取整后正好是它（`99,800` → 十万；`46.2%` → 四十六） |
| `约 335`、`将近`、`左右` | 相差不超过 10% |
| `超过`、`不到`、`至少`、`最多` | 原文的数在它之上（1.4 倍以内）/ 之下（一半以上）…… |
| `四成`、`九成七` | 原文里有对应范围的百分数 |
| `十五倍` | 原文里有 `15×`、`15 times`、`15-fold` |
| `一半` | 原文里有 half / halve / 1/2，或者 50% |
| `两天`、`三分钟` | 原文里有换算成时间相等的数（48 hours、180 seconds） |
| `几十`、`几百`、`数千` | 原文那个范围内有数，或者有 tens of / hundreds of |
| 表格里的数 | 论文表格常常不带单位（表头写了 % 或 ms）：有辨识度的数（带小数、或至少三位有效数字）能和表格里的数对上 |

不用核的：年份、型号名里的数字（RTX 3090、Llama 2）、「一个」「一张」这类量词、结尾预告里说的别的论文。

**算出来的数**（「从 1% 到 15%，也就是十五倍」）要在事实清单里申报：`{ "text": "十五倍", "basis": [1, 15], "how": "15% ÷ 1%" }`。流程会验算；验不上就提醒人看。

**这套核对查不出什么**：个位数在论文里几乎总会出现，所以「三步」里的「三」写错它发现不了。真正要紧的数字（大数字画面里的）要再走一遍**引文核对**：让模型给出原文引句，先确认引句逐字在论文里，再核对引句里的数——自动生成流程（下一节）就是这么做的。

另外会提醒人看的：绝对化的说法（首次、唯一、史上最强、领先、大幅……）。

---

## 4. 自动生成：paper2script

`tools/daily_pack.py` 把每篇论文走一遍多步流程（实现在 `tools/lib/paper2script.py`）：

1. **取全文**　arXiv 自带的 HTML → 不全再取 ar5iv → PDF，缓存在工作目录。
2. **抽事实**　模型从论文里挑 8～14 条最值得讲的事实，每条附一句原文引句。
3. **核引句**　引句必须逐字出现在论文里；找不到的丢掉，记进复核表。
4. **起草**　模型只拿核对过的事实写一集，数字只能来自这些事实。
5. **校验**　结构（本约定）+ 解说歌词的长短 + 每个数字回论文里找出处。
6. **修改**　没通过就把问题清单退回给模型改，默认最多 2 轮；还不行就退回这篇。
7. **入包**　通过的集写进更新包，并生成一张复核表。

```bash
COSMODOG_LLM_KEY=你的Key python3 tools/daily_pack.py --date 2026-12-04           # 自动挑 6 篇
python3 tools/daily_pack.py --date 2026-12-04 --dry-run                           # 只看会挑中哪些
python3 tools/daily_pack.py --ids 2612.04785,2612.04801                          # 自己挑论文
python3 tools/daily_pack.py --date 2026-12-04 --append                           # 这一天的包里再加几集
```

环境变量：`COSMODOG_LLM_KEY`（必填）、`COSMODOG_LLM_BASE`（默认 `https://api.openai.com/v1`）、`COSMODOG_LLM_MODEL`（默认 `gpt-4o-mini`）、`COSMODOG_LLM_JSON=0`（接口不支持 `response_format` 时关掉）。Key 只在脚本里用，不会写进任何生成的文件。

生成的文件：

| 文件 | 内容 |
| --- | --- |
| `data/packs/<日期>.json`、`index.json` | 更新包 |
| `~/.cosmodog/paper2script/<日期>/review.md` | **复核表**：每集改了几版、拦下了什么、每个数字在论文的哪句话里 |
| `~/.cosmodog/paper2script/<日期>/<编号>/facts.json` | 核对过的事实（下面有格式） |
| `~/.cosmodog/paper2script/<日期>/<编号>/draft-N.json` | 每一版稿子 |
| `~/.cosmodog/paper2script/papers/<编号>.txt` | 论文全文缓存 |

写完之后：先看复核表，再 `python3 tools/validate.py data/packs/<日期>.json --strict`，上线前 `node tools/release.mjs --base https://你的域名/`。

**事实清单**（`facts.json`）——别的 agent 也可以照这个格式产出，然后交给校验：

```json
{
  "arxiv": "2612.04785",
  "facts": [ { "id": "f1", "quote": "论文原文里的一句", "numbers": [28.4], "claim_zh": "一句大白话", "context": "…" } ],
  "dropped": [ "在论文里找不到、被丢掉的引句" ],
  "derived": [ { "text": "十五倍", "basis": [1, 15], "how": "15% ÷ 1%" } ],
  "cautions": [ "作者自己说的局限" ],
  "quotes": [ "核对过的引句（给数字核对兜底用）" ]
}
```

没有 Key 也能把整条流程跑通，用来测试或对接：`python3 tools/mock_llm.py` 起一个假的模型服务（它同时模仿 arXiv 的论文信息接口），用法见文件开头。整条流程的自动测试是 `python3 tools/test/pipeline_test.py`。

---

## 5. 校验

**不用装 Node**：

```bash
python3 tools/validate.py data/packs/2026-12-04.json --strict        # 更新包按自动生成的标准查
python3 tools/validate.py my_episode.json                             # 一集（也可以给目录、给一串集、给全站导出的 JSON）
python3 tools/validate.py my_episode.json --numbers paper.txt         # 再把每个数字回论文原文里找
python3 tools/validate.py my_episode.json --numbers paper.txt --facts facts.json   # 带上引句和换算的申报
python3 tools/validate.py my_episode.json --catalog official.json     # official.json 由 check_content.mjs --dump 导出，用来查星球登记和引用
python3 tools/validate.py --selftest                                  # 共用的测试样例
```

有 error 时退出码是 1；提醒（warn）不影响退出码。`--json` 输出给程序读的报告。

**装了 Node**（发布必须要）：`node tools/check_content.mjs` 查网站里的全部内容，`--only llm.js` 只查一颗星球，`--dump out.json` 把全部剧集导出成 JSON，`node tools/test/selftest.mjs --compare` 会把两侧查出来的每一句话逐句对比。

两侧用的是同一份约定、同一批测试样例（`tools/test/fixtures.json`，88 个正反例 + 13 个数字核对样例），结果必须一致。

---

## 6. 无头渲染：让视频 agent 复用页面里的画面

网址带上 `?render=1`，页面就不开屏、不放 3D、不注册离线缓存，只有一个舞台。它能把任何一集的任何一镜画成「画完的样子」，和 App 里一模一样（同一个渲染器）。画面是 9:16，设计稿高 844。

**网址带参数**（最简单，截图工具直接用）：

```
index.html?render=1&ep=transformer&scene=2&h=1920&caption=1&chrome=0
```

| 参数 | 说明 |
| --- | --- |
| `ep` | 集的 id（官方的集、更新包里的集都行） |
| `scene` | 第几镜，从 0 起 |
| `h` | 画面高度的像素数，宽度自动按 9:16（`1920` → 1080×1920）；不写就是 844 |
| `caption` | `1` 带字幕（默认），`0` 不带 |
| `chrome` | `1` 带界面上的按钮和信息（像刷到这一集的样子），`0` 只有画面（默认） |

**在页面里调用**：

```js
await Render.ready;                               // 更新包、自己的作品都读进来了
Render.list();                                    // 有哪些集：[{ id, title_zh, album, source, scenes, song }]
Render.info('transformer');                       // 时间表：每一镜的类型、解说词、秒数、从第几秒开始；歌词每句在第几秒
Render.show('transformer', 2);                    // 画第 3 镜；画好后 Render.done 变成 true
Render.show(episodeJson, 0, { caption: true });   // 一份还没进网站的剧集 JSON 也能直接画
Render.show('transformer', 2, { chrome: true, progress: 0.6 });
Render.show('transformer', 2, { still: false });  // 不定帧，动画照放（录视频用）
```

`show` 的选项：`caption`（默认带字幕）、`chrome`（默认不带）、`progress`（进度条走到哪，0～1）、`settle`（等几秒再定帧，默认 2.6）、`still`（默认定帧）。每画好一镜，`document` 上会触发 `cosmodog:render` 事件，`<html>` 的 `data-cosmodog` 变成 `rendered:<id>:<镜>`。

定帧不依赖定时器和逐帧回调（后台页面里浏览器会暂停它们）：大数字、注意力连线、柱状图、噪点显影都会直接落到画完的样子。

**Playwright 的例子**（把一份剧集 JSON 逐镜截成 1080×1920）：

```js
import fs from 'node:fs';
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto('http://127.0.0.1:8765/?render=1&h=1920');
await page.evaluate(() => Render.ready);
const ep = JSON.parse(fs.readFileSync('my_episode.json', 'utf8'));
const info = await page.evaluate((ep) => Render.info(ep), ep);   // 每一镜的解说词和秒数：配音、排镜头用
for (const sc of info.scenes) {
  await page.evaluate(([ep, i]) => { Render.show(ep, i, { caption: true }); }, [ep, sc.i]);
  await page.waitForFunction(() => Render.done);
  await page.locator('#renderStage').screenshot({ path: `frames/${String(sc.i).padStart(2, '0')}.png` });
}
await browser.close();
```

一首歌的画面（「星球黑胶」）不在这个接口里：歌词和时间在 `Render.info(id).song`，每句在第几秒都算好了。

---

## 7. 创作舱的「生成视频」：视频模型怎么接

创作舱不让人手写分镜。用户贴一篇论文，宇宙狗用文本模型把讲解和分镜写好（就是第 1 节的那一集），画面交给**视频生成模型**。接法有两种，都在 `js/creator.js` 的 `Video` 里：

| | 直连视频模型（默认） | 视频 agent（可选） |
| --- | --- | --- |
| 要不要服务器 | 不要。浏览器直接调视频模型的接口 | 要。站长自己部署一个小服务，用户看不到 |
| 用户填什么 | 文本模型的 Key + 视频模型的 Key | 文本模型的 Key + 视频 agent 的地址和 Key |
| 成片在哪做 | 用户的浏览器里（`js/compose.js`） | 视频 agent 那边 |
| 支持谁 | 阿里云百炼（通义万相）、硅基流动 | 任何按下面的约定出片的服务 |

Key 设置里选哪家就是哪种：选「自定义视频接口」走 agent；站长在 `js/creator.js` 里填了 `VIDEO_AGENT_URL`，默认就走 agent，用户只填 Key。

### 直连：一镜一段画面，在浏览器里拼成一条

```
文本模型 ──→ 每一镜的画面提示词（60～120 字，不许出现文字和数字）
语音合成 ──→ 每一镜的解说配音
视频模型 ──→ 每一镜一段短片（逐镜提交，一起等；比解说短，合成时循环播放）
浏览器   ──→ 短片取回来 + 字幕、标题、大数字叠上去 + 解说 → 录成一条视频
```

- **画面提示词**：文本模型照着每一镜的解说和画面要点写；写不出来（模型不肯说、条数不够）就用大白话顶上，有几镜就有几条。提示词里明令不许出现文字、数字、图表——数字和字幕由宇宙狗叠上去，不会画错。
- **配音**：优先用「我的 → 观看设置」里配的「真人声解说」；没配的话，文本模型是硅基流动、百炼、OpenAI 的，同一个 Key 就能配音。别的接口配不了，页面会说清楚。
- **每一镜多长**：有声音按声音算，没声音按每秒 4.4 个字估，说完停 0.6 秒。
- **同时跑几个任务**：服务商多半限流。提交被拒（429 / 503）会等一会儿再提，前面的做完就腾出位置；最多允许两镜失败，失败的镜头合成时用星空顶上。
- **备好的料留在内存里**：录制失败（比如页面被切到后台）再点一次直接接着录，不用重新花钱生成画面。

两家的接口（`Video.submitClip` / `Video.pollClip`），都照 2026-12 的官方文档写的：

| | 阿里云百炼 · 通义万相 | 硅基流动 |
| --- | --- | --- |
| 提交 | `POST /api/v1/services/aigc/video-generation/video-synthesis`，必须带 `X-DashScope-Async: enable`；`{ model, input: { prompt, negative_prompt }, parameters }` | `POST /v1/video/submit`；`{ model, prompt, duration: 5～15, resolution: "768p", ratio: "9:16" }` |
| 查进度 | `GET /api/v1/tasks/{task_id}` → `output.task_status`（PENDING / RUNNING / SUCCEEDED / FAILED）、`output.video_url` | `POST /v1/video/status` `{ requestId }` → `status`（InQueue / InProgress / Succeed / Failed）、`results.videos[0].url` |
| 默认模型 | `wan2.7-t2v`（时长 2～15 秒，跟着解说走） | `MiniMaxAI/MiniMax-H3`（Wan2.2 系列 2026-11-10 已在硅基流动下线） |
| 别的模型 | `wan2.6-t2v` 能选时长；`wan2.5-t2v-preview` 只有 5 / 10 秒；`wan2.2` / `wan2.1` 固定 5 秒——参数在 `Video.wanParams` 里按代数给 | 在 Key 设置里填模型名即可，参数同上 |
| 测试连接 | 拿一个不存在的任务号去问：不是 401 就说明 Key 是通的 | `GET /v1/user/info`，顺便显示余额 |
| 获取 Key | [阿里云百炼控制台](https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key)（和文本模型是同一个 Key） | [硅基流动](https://cloud.siliconflow.cn/account/ak) |

成片地址的有效期都不长（百炼 24 小时，硅基流动约 1 小时），页面在画面做出来的那一刻就把短片取回来存在内存里，不依赖地址。

### 合成是怎么做的（`js/compose.js`）

合成是**实时录**：一镜一段的短片铺满 720×1280，叠上左上署名、右上镜号、开场大字、滚动的大数字、金句、底部字幕和进度条，一帧帧画到一块画布上（这块画布就是创作舱右边手机里的实时预览），和解说一起交给 `MediaRecorder`。所以：

- 一集多长就录多久（60～100 秒），**这期间页面得留在前台**。浏览器会停掉后台页面的画面，录制也就停了——页面会提示，备好的画面和配音都还在，回来接着录。
- 有的环境页面自称「可见」却一帧不出（嵌在别的软件里的浏览器、被挡住的窗口）：超过 4 秒没画过一帧，同样按「不在前台」处理，不会一直卡着。
- 成片是 WebM（VP9 + Opus）。Chrome、Edge 能直接播；**抖音、红果这些平台上传要 MP4，得自己转一下**（页面里转不了）。Safari 录出来应该是 MP4，没测过。
- 整段录完浏览器才有机会把时长、索引写进文件；万一文件里还是没有时长（直播式的 WebM，播放器里进度条拖不动），`Composer.withDuration` 会把时长补进文件头。
- 文件约 3 Mbps，一分钟 20 MB 上下。存在浏览器 IndexedDB 里（`video:<作品 id>`），作品记录里只留钥匙、时长和一张缩略图。**分享链接、导出文件、备份文件都不带成片**（太大了），换设备请用「下载成片」。
- 短片必须允许跨域读取，才画得上画布。取不回来的时候页面不会假装成功：它会给出每一段画面的链接，并建议换一家。

### 哪些验过，哪些没验过

验过的（不用 Key）：

- 两家的请求长什么样：`tools/test/compose_test.mjs` 用假的 `fetch` 把请求接住，逐个字段核对（地址、请求头、请求体）。
- 整条管线：`tools/mock_video_agent.py` 照着两家的接口形状各实现了一份（不调视频模型，短片是一段样片），配上 `tools/mock_llm.py`（画面提示词、配音），在浏览器里真的合成出一条 720×1280、带画面和声音的 WebM（见下面的命令）。
- 百炼的成片文件允许网页读取：2026-12-05 直接探了放结果的存储桶（普通域名和加速域名），对任意来源的 GET 都回 `Access-Control-Allow-Origin: *`。注意带 `Range` 这类请求头的预检会被拒，所以页面取短片用的是不带额外请求头的 GET。

没验过的（要真 Key、真服务商）：

- 真的视频模型没调过。接口是照官方文档写的，字段要是有出入，改 `Video.submitClip` / `Video.pollClip` 两处就行。
- 硅基流动的成片文件让不让网页读取，不知道（文档没给文件的域名）。取不回来的话页面会提示换一家。
- 配音：百炼用 `qwen3-tts-flash` 的 `Cherry`（音色名在官方列表里核过，没真听过）；硅基流动用 CosyVoice2，和「真人声解说」是同一个接口。
- 真服务商生成一段画面要 1～5 分钟，一集 7～10 段；限流之后要等多久，只有真用了才知道。
- 只在 Chromium 内核的浏览器里录过。Safari、Firefox 没试过（成片格式会不一样，见上）。

### 视频 agent 的接口（可选）

视频模型大多是异步任务，也可以不让用户的浏览器等：自己部署一个小服务，按下面的约定出片。用户还是只填 Key。

```
浏览器（创作舱）                            视频 agent（你做的，用户看不到）
  │ ① 论文 + 文本模型 Key → 写好讲解和分镜
  │ ② POST /v1/videos  ─────────────────→  拿视频模型 Key 去调视频模型：写每镜的画面提示词 → 出画面 → 配音 → 拼成一条 mp4
  │ ③ GET /v1/videos/{id}  ←──────────────  做到哪一步了（页面每几秒问一次）
  │ ④ GET /v1/videos/{id}/content  ←──────  成片
  │ ⑤ 播放、下载、存进「我的星球」
```

Key 都在用户的浏览器里。视频模型的 Key 放在请求头 `Authorization: Bearer …` 里随请求带给 agent，agent 自己不存 Key。文本模型的 Key 在请求头 `X-Cosmodog-LLM-Key`、`X-Cosmodog-LLM-Base`、`X-Cosmodog-LLM-Model` 里（写分镜提示词、配音要用；用户没配文本模型就没有这几个头）。

每一条回应都要带 `Access-Control-Allow-Origin`（网页是从别的地址连过来的；成片要能下载，所以也要），并放行 `OPTIONS` 预检和 `Authorization`、`Content-Type`、`X-Cosmodog-*` 这几个请求头。

**提交**　`POST /v1/videos`

```json
{
  "model": "sora-2",
  "prompt": "中文标题\n第一镜的解说\n第二镜的解说\n…",
  "seconds": 83,
  "size": "720x1280",
  "cosmodog": {
    "format": "cosmodog-video", "version": 1,
    "style": "用户写的画面风格要求，可空",
    "paper": { "title": "…", "authors": "…", "year": 2017, "venue": "…", "arxiv": "1706.03762", "abstract": "…", "fulltext": "上传了 PDF 才有" },
    "episode": { "title_zh": "…", "scenes": [ … ], "lyrics": { … } }
  }
}
```

`prompt` 是一份能直接读的文字版。要按镜头干活的活，读 `cosmodog.episode`——就是第 1 节的那一集（`scenes` 里每镜的 `n` 是解说词，`t` 是这一镜讲的是哪类内容）；`cosmodog.paper` 是论文。`seconds` 是按解说字数估的期望时长。`model` 是用户在 Key 设置里填的模型名，可用可不用。

回应 `200`：`{ "id": "vid_abc", "status": "queued" }`。Key 不对回 `401`，内容不对回 `400`，都是 `{ "error": { "message": "一句人话" } }`——页面会把这句话原样显示给用户。

**查进度**　`GET /v1/videos/{id}`

```json
{ "id": "vid_abc", "status": "in_progress", "progress": 0.42, "stage": "生成画面 · 3/9 镜", "error": null }
```

| 字段 | 说明 |
| --- | --- |
| `status` | `queued`（排队）→ `in_progress`（在做）→ `completed`（好了）；做不下去是 `failed`，用户放弃是 `cancelled` |
| `progress` | 0～1（写成 0～100 页面也认） |
| `stage` | 给人看的一句话，比如「配音」「拼成一条视频」；可以不写 |
| `error` | 失败的原因，一句人话；页面会原样显示 |

做完的时候多带几个字段：

```json
{ "status": "completed", "progress": 1, "video_url": "https://…/vid_abc.mp4", "poster_url": "https://…/vid_abc.jpg", "seconds": 83, "expires_at": "2026-12-12T08:00:00Z" }
```

`video_url` 不写，页面会去 `GET /v1/videos/{id}/content` 取。`poster_url`、`seconds`、`expires_at` 都可以不写。页面每 4 秒问一次，最多等 20 分钟。

**取成片**　`GET /v1/videos/{id}/content` → mp4 文件（`video/mp4`）。还没做完回 `409`。

**测试连接**（可选）　`GET /v1/models` → `{ "data": [{ "id": "模型名" }] }`。没有这个接口也不影响生成。

真的 agent 至少要做到：

- 成片是竖屏（9:16），带配音，解说词就是 `episode.scenes[i].n`；数字要和讲解里的一致（讲解里的数字是文本模型照论文写的，上线前的官方内容才回论文核过）。
- 一个任务一个 `id`，`GET` 多少次结果都一样：页面刷新了会拿着同一个 `id` 回来接着问。
- 成片地址要能直接播（`<video>` 不带 Cookie），也要能跨域读取（下载用）。地址会过期的话，写上 `expires_at`，页面会提醒用户下载。
- 别把 Key 写进日志。

想复用页面里的画面：讲解版的每一镜（第 6 节的无头渲染）可以截成 1080×1920 的图，当标题卡、数字卡或者转场；`Render.info()` 能查到每一镜的解说词和秒数。

### 不花钱跑一遍

```bash
python3 tools/mock_llm.py --port 8787 --fast                  # 文本模型：写讲解、写画面提示词、配音（--fast：配音只有 12% 的长度）
python3 tools/mock_video_agent.py --port 8788 --fast          # 视频服务：百炼、硅基流动、视频 agent 三种接口形状都有（--fast：一提交就做完）
```

创作舱里这样填，然后点「生成视频」：

| Key 设置 | 怎么填 |
| --- | --- |
| 文本模型 | 硅基流动（配音要靠它），接口地址 `http://127.0.0.1:8787/v1`，Key 随便填 |
| 视频生成模型 | 阿里云百炼或硅基流动（走直连），接口地址 `http://127.0.0.1:8788`，Key 填 `test-video-key`；选「自定义视频接口」就是走视频 agent |

自动测试：

```bash
node tools/test/compose_test.mjs        # 合成里的纯逻辑：补时长、万相各代的参数、画面提示词回退、配音来源、两家的请求长什么样
python3 tools/test/video_agent_test.py  # 假视频服务的三种接口形状
python3 tools/test/pipeline_test.py     # 假文本模型：讲解、歌词、配音、画面提示词
```

---

## 8. 网站是怎么读这些数据的

- **官方的集**：`js/episodes/<星球>.js` 里 `addAlbum({ … })` 登记星球，`addEpisodes([ … ])` 登剧集；文件要在 `index.html` 里挂上，排在 `js/data.js` 之后。
- **每日更新**：页面打开时取 `data/packs/index.json`，再取最近 7 个包；包里能播的集合进「今日新鲜论文」。同名 id 只认先来的。
  每一集载入时都核对一遍（`js/packs.js` 的 `Packs.ok`：有编号和标题、至少 3 镜、开头是 hook、结尾是 outro、每一镜都有解说词；带歌的歌词要齐；标签得是一列文字）。
  数据不完整的集先不放，打不开的包跳过，页面打开完说一声跳过了几集、几天；没网取不回来不算坏包，也不吵人。
- **本机的记录**（点赞、稍后看、看过的记录、设置、Key、作品清单……）：读的时候对着默认值逐项核对（`js/util.js` 的 `store`）——类型不对的字段换回默认值，老版本缺的字段补上；
  整份读不出来的（存成乱码、该是字典却成了数字）换回空的、说一声是哪一项，原来那份留在本机备查（最多 5 份，做备份时一并带走；坏的正好是 Key 的不留底）。
  浏览器不给存（地方满了）时老实交回「没存上」，页面说一声；放成片、配音的仓库满了，先把删掉的作品留下的文件清掉再存一次。「我的 → 本机空间」能看、能清。
- **创作舱的作品**：存在浏览器本地，结构一样，`album` 是 `mine`、`source` 是 `creator`。
- 界面只读约定里列出的字段；`submitted` 在「今日新鲜论文」里显示成「12·03」而不是集数。
