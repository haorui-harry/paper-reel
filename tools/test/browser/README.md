# 打开页面才验得了的那些

`tools/test/` 里其它的自测都不打开浏览器。这里的是真的把页面跑起来、在页面上点和按，看它表现得对不对。

```bash
node tools/test/browser/run.mjs                    # 不带名字：列出每一份是干什么的
node tools/test/browser/run.mjs keyboard           # 只用键盘走一遍（按键是脚本送进页面的）
node tools/test/browser/run.mjs keyboard_real      # 用真的按键走一遍：浏览器自己挪焦点、回车按原生按钮
node tools/test/browser/run.mjs real_input         # 用真的鼠标和手指点一遍：点得到、滚轮翻篇、小按钮旁边那一圈也算
node tools/test/browser/run.mjs touch_targets      # 手机上每个能点的地方够不够大、有没有被挡住
node tools/test/browser/run.mjs local_data 2       # 本机数据存不进去的时候（太长，分 1 / 1b / 1c / 2 / 3 / 4 / 5 七段）
node tools/test/browser/run.mjs run_feed           # 刷刷页到创作舱的全量回归（1280×800），和基线逐项对照
node tools/test/browser/run.mjs run_feed 390x844   # 换一个窗口大小再跑一遍（手机）
PW_ARGS="--use-angle=metal --enable-gpu --ignore-gpu-blocklist" \
  node tools/test/browser/run.mjs shots           # 给 README 重新拍截图（存到 docs/；用真显卡渲染更好看）
```

跑完按「有没有没通过的项、页面有没有报错」给退出码，可以直接放进持续集成。

## 要先装的

Node 18 以上，加上 [`playwright-core`](https://playwright.dev) 和它的无头浏览器：

```bash
npm i -D playwright-core
npx playwright-core install chromium-headless-shell
```

这个仓库不带 `package.json`（页面本身不用构建）。不想把依赖装进仓库，就装到别处，再用两个环境变量指过去：

```bash
PLAYWRIGHT_CORE=/别处/node_modules/playwright-core PLAYWRIGHT_BROWSERS_PATH=/别处/browsers node tools/test/browser/run.mjs keyboard
```

## 页面从哪来

默认从 `http://127.0.0.1:8766` 拿页面（环境变量 `ORIGIN` 可以改）。这个地址上没有服务的话，会自己起一个（`python3 serve.py 8766 --no-open`）；
全量回归要的两个假服务（`tools/mock_llm.py` 在 8787、`tools/mock_video_agent.py` 在 8788）没起的话也会自己起。自己起的，跑完都关掉。

用 `127.0.0.1` 而不是 `localhost.`：浏览器只认 `127.0.0.1`、`localhost` 这种地址上的离线缓存。

## 每一份是干什么的

| 文件 | 验什么 |
| --- | --- |
| `keyboard_real.body.js` | 用真的按键（自动化工具送进浏览器的那种）：开屏页上 Tab 只在开屏页里走、走得到「开始刷」；回车开始刷；快捷键；面板开着的时候 Tab、Shift+Tab 怎么按焦点都不出去；Esc 关面板、焦点回到原来的地方；标题（不是原生按钮）上回车、空格都能打开详情；原生按钮上回车、空格就是点它；在输入框里打字时快捷键不抢；用键盘走到的地方都看得得出焦点在哪；创作舱里填 Key 的面板 |
| `real_input.body.js` | 用真的鼠标和手指点：按屏幕上画出来的位置去点——开始刷、点赞、稍后看、标题、面板的叉、进度条、顶栏和底栏；滚轮翻篇；双击点赞；手机大小上小按钮外面那一圈（第 8 天撑出来的）真的点得到；点之前先确认那个位置上没有别的东西盖着 |
| `keyboard.body.js` | 快捷键（翻篇、点赞、稍后看、静音、文稿、搜索、`?` 快捷键表）、哪些地方按了不该有反应（在输入框里打字、面板开着的时候）、面板里的焦点只在面板里转、`Esc` 关面板、关了以后焦点回到原来的按钮、读屏念字幕、双击点赞的开关 |
| `touch_targets.body.js` | 320、360、390 三个手机宽度、二十来个界面下：每个能点的东西点得中的范围不小于 24（目标是 44）、没有名字的控件、被别的东西盖住的、伸出屏幕的 |
| `local_data.body.js` | 点赞、稍后看、设置、作品清单……存成乱码、类型不对、是老版本存的样子、里面坏了几条：页面照常打开、说了一声、坏的那份留了底；浏览器不给存（地方满了）的时候：先清用不着的再存、清单里先不存封面图；放成片的仓库满了；「本机空间」面板；每日更新里的坏包；网址带 `?selftest=1` 的页面自检 |
| `update_prompt.body.js` | 离线缓存有了新版本：第一次打开装好以后，把之后取 `sw.js` 的回答换成改了版本号的——页面自己去问，新版本装好、接管页面，顶上提示「刷新一下」；刷新过以后不再提示 |
| `feed_regression.body.js` | 刷刷页到创作舱走一遍（47 步）：开屏、翻篇、歌曲版、文稿、术语、搜索、不感兴趣、稍后看、创作舱从论文到出片、导出……每一步记下页面上的状态 |
| `run_feed.body.js` | 跑一遍全量回归，再和同一个窗口大小的基线（`baseline-feed.json`、`baseline-feed-宽x高.json`）逐项对照，不一样的一步步列出来 |
| `generate_regression.body.js` | 一键生成（接在全量回归后面跑：同一个页面、同一份假服务） |
| `shots.body.js` | 不是检查，是给 README 拍截图：`run.mjs shots` 存到 `docs/`（要起两个假的服务，创作舱那一张是走一遍「一键生成」之后拍的）；`shots basic` 只拍前五张、不用起假服务；`shots <目录名>` 先存到 `tools/test/browser/<目录名>/` 看一眼 |

## 关于基线

`baseline-feed.json` 是某一台机器、某一个浏览器上跑出来的 47 步结果。作品编号、任务号、成片大小、耗时这些每次都不一样的值，对照之前会先抹平；
「为你推荐」的顺序本来就是随机的，那一步只比别的。换了一台机器或者换了浏览器，先跑一次看看哪些不一样——确认每一处不同都是应该的，再 `node tools/test/browser/run.mjs run_feed save` 存成这个环境的基线。

别的窗口大小一个道理：`node tools/test/browser/run.mjs run_feed 390x844` 第一次跑只是把每一步的结果列出来，看过没问题再 `run_feed 390x844save`。

## 脚本怎么写的

每一份 `*.body.js` 是一段 `async` 函数的正文，`run.mjs` 把它包起来跑，传进去几样东西：

- `tab`：一个标签页（`tab.goto`、`tab.setViewportSize`、`tab.screenshot`，`tab.playwright.evaluate(fn, arg)` 在页面里跑一段）；
- `mode`：命令行上的第二个参数（分段、`save`）；
- `emit(图)`：发一张截图（存到 `out/`，这个目录不进仓库）；
- `fs`、`browser`、`KIT`（这个目录）、`ORIGIN`（页面从哪来）。

`keyboard.body.js` 的按键是用脚本送进页面的（不靠自动化工具能不能送真按键），所以它替浏览器做了两样默认动作：`Tab` 把焦点挪到下一个能停的地方，回车、空格按原生按钮——验的是这个应用自己的那部分。
`keyboard_real.body.js` 用的是自动化工具送进浏览器的真按键，验的是浏览器自己的那部分（挪焦点、隔开的界面走不进去、原生按钮）。两份都要过。
真的屏幕阅读器、Safari 和 iOS 没有在这里验。
