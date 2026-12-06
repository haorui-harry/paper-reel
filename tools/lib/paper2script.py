"""宇宙狗 · paper2script：一篇论文 → 一集（多步，每一步都核对）

每一篇论文走这几步：
  1. 取全文   arXiv 自带的 HTML → 不全再取 ar5iv → PDF（见 fulltext.py），存进缓存
  2. 抽事实   模型从论文里挑 8~14 条最值得讲的事实，每条附一句原文引句
  3. 核引句   引句必须逐字出现在论文里；找不到的丢掉，并记进复核表
  4. 起草     模型只拿核对过的事实写一集（JSON），数字只能来自这些事实
  5. 校验     结构（episode.schema.json）+ 解说歌词的长短 + 每个数字回论文里找出处
  6. 修改     没通过就把问题清单退回给模型改，最多 N 轮；还不行就退回这一篇
  7. 入包     通过的集写进更新包；每一集有一张复核表（每个数字在论文的哪里）

生成的文件
  data/packs/<日期>.json               更新包（网站读的就是它）
  <工作目录>/<日期>/review.md          复核表，给人看的
  <工作目录>/<日期>/<编号>/facts.json  核对过的事实（tools/validate.py --facts 读的就是它）
  <工作目录>/papers/<编号>.txt         论文全文的缓存
"""
import hashlib
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, TOOLS)
from lib import epcheck, fulltext, numcheck  # noqa: E402
from lib.jsonschema import part, validate, width  # noqa: E402
from lib.llm import ask_json, settings  # noqa: E402

SCHEMA, RULES = epcheck.load_schema(open(os.path.join(TOOLS, "episode.schema.json"), encoding="utf-8").read())
EXAMPLE = json.load(open(os.path.join(TOOLS, "example_episode.json"), encoding="utf-8"))
N, Y, B = RULES["narration"], RULES["lyrics"], RULES["beats"]
TAG_FACTS, TAG_DRAFT = "【paper2script · 抽事实】", "【paper2script · 起草】"
MODEL_FIELDS = ("title_zh", "venue", "org", "score", "tags", "evidence", "motivation", "method", "result", "conclusion", "scenes", "lyrics")
BEATS_TXT = " / ".join("%s %s" % (k, v) for k, v in B.items())


def _fmt_finding(f):
    return "：".join(x for x in ("" if f["path"] == "(最外层)" else f["path"], f["message"]) if x)


# ---------------------------------------------------------------- 给模型看的论文节选
def digest(text, budget=60000):
    """全文太长时给模型看哪一部分：开头（标题、摘要、引言）全留，其余按「数字多不多」挑段落，按原文顺序拼起来"""
    if len(text) <= budget:
        return text
    paras, buf = [], []
    for line in text.split("\n"):  # 表格是一行一格的：连着的格子并成一段，不然挑出来全是没头没尾的数
        if line.startswith("|"):
            buf.append(line)
            continue
        if buf:
            paras.append("\n".join(buf))
            buf = []
        if line.strip():
            paras.append(line)
    if buf:
        paras.append("\n".join(buf))
    head, total = [], 0
    for p in paras:
        if total + len(p) > 12000:
            break
        head.append(p)
        total += len(p)
    keep, total = set(head), sum(len(p) for p in head)

    def rich(p):
        return len(re.findall(r"\d+(?:\.\d+)?\s?%|\d+(?:\.\d+)?\s?[KMBT]\b|\d+\.\d+", p)) / (len(p) ** 0.5 + 30)
    for p in sorted(paras[len(head):], key=rich, reverse=True):
        if total + len(p) > budget:
            continue
        keep.add(p)
        total += len(p)
    return "\n".join(p for p in paras if p in keep)


# ---------------------------------------------------------------- 核对引句
def _canon(text):
    """去掉空白、统一引号和破折号之后的文本，以及每个字符在原文里的位置"""
    chars, pos = [], []
    table = {0x2019: "'", 0x2018: "'", 0x201c: '"', 0x201d: '"', 0x2013: "-", 0x2014: "-", 0x00ad: "", 0xa0: ""}
    for i, ch in enumerate(text):
        ch = table.get(ord(ch), ch)
        if ch.isspace():
            continue
        chars.append(ch)
        pos.append(i)
    return "".join(chars), pos


def verify_quotes(text, quotes):
    """引句逐字在论文里找。整句找不到就一句一句找。
    返回 (核对过的引句 [(引句, 在论文里的上下文)], 没找到的)"""
    flat, pos = _canon(text)
    ok, bad = [], []
    for q in quotes:
        if not isinstance(q, str) or len(q) < 12:
            continue
        k = flat.find(_canon(q)[0])
        if k >= 0:
            ok.append((q, text[max(0, pos[k] - 60): pos[k + len(_canon(q)[0]) - 1] + 60]))
            continue
        parts = [x for x in re.split(r"(?<=[.!?])\s+", q) if len(x) >= 12 and _canon(x)[0] in flat]
        if parts:
            ok.append((" ".join(parts), "（分句找到的）" + parts[0]))
        else:
            bad.append(q)
    return ok, bad


# ---------------------------------------------------------------- 第 2 步：抽事实
FACTS_SYSTEM = """你是论文事实核查员。任务：从论文里挑出最值得讲给普通人听的事实，每一条都附上论文原文的引句。
只能输出一个 JSON 对象，不要任何解释、不要代码块标记。格式：
{
 "facts": [
   {"id": "f1", "quote": "论文原文里的一句（英文，逐字照抄）", "numbers": [引句里的数字], "claim_zh": "用一句中文大白话说这个事实（20 字以内）"}
 ],
 "derived": [ {"text": "你想换算出来的数", "basis": [依据的两个数], "how": "怎么算的"} ],
 "cautions": ["作者自己提到的局限或适用范围（中文，0~3 条）"]
}
规矩：
- facts 挑 8~14 条，按这个顺序找：要解决什么问题 → 以前的方法差在哪 → 这篇怎么做 → 效果（3~5 条，带数字）→ 代价（算力、参数量、用时、花费）→ 和别的方法比、或去掉某个部件会怎样。
- quote 必须是论文里连续的一句或相邻的两句，逐字照抄：不改标点、不改数字的写法（63.08%、2.6X、1.4T 都照原样）。不要自己归纳，不要翻译。
- 带数字的引句优先，而且数字要出现在引句里；numbers 填引句里出现的那个数本身（63.08 就填 63.08）。
- derived 只写引句里没有、但你算得出来的数（比如「从 1% 到 15%，是 15 倍」）；basis 填引句里的那两个数。没有就给空数组 []。
- 只挑论文自己说的，不要拿别人的论文或常识来补。
"""


def step_facts(paper, text, log):
    """让模型抽事实，然后逐条核对引句。返回 facts 字典（facts 里只剩核对过的）"""
    system = TAG_FACTS + "\n" + FACTS_SYSTEM
    user = "论文：%s\n\n<<<论文>>>\n%s\n<<<完>>>\n\n按上面的格式输出 JSON。" % (paper["title"], digest(text))
    obj, _ = ask_json([{"role": "system", "content": system}, {"role": "user", "content": user}], temperature=0.3, log=log)
    quotes = [f.get("quote") for f in obj.get("facts") or [] if isinstance(f, dict)]
    ok, bad = verify_quotes(text, quotes)
    claims = {f.get("quote"): f for f in obj.get("facts") or [] if isinstance(f, dict)}
    facts = []
    for i, (q, ctx) in enumerate(ok, 1):
        f = claims.get(q) or {}
        qsrc = numcheck.Source(q)
        nums = []
        for x in f.get("numbers") or []:
            try:
                v = float(x)
            except (TypeError, ValueError):
                continue
            if qsrc.by_value.get(numcheck._key(v)) and numcheck.fmt(v) not in nums:
                nums.append(numcheck.fmt(v))
        facts.append({"id": "f%d" % i, "quote": q, "numbers": nums, "claim_zh": str(f.get("claim_zh") or "")[:80], "context": ctx})
    derived = []
    for d in obj.get("derived") or []:
        if isinstance(d, dict) and d.get("text") and isinstance(d.get("basis"), list) and len(d["basis"]) >= 2:
            derived.append({"text": str(d["text"]), "basis": [b for b in d["basis"] if isinstance(b, (int, float)) and not isinstance(b, bool)][:3], "how": str(d.get("how") or "换算")})
    cautions = [str(c)[:120] for c in obj.get("cautions") or [] if isinstance(c, str) and c.strip()][:4]
    out = {"arxiv": paper["arxiv"], "facts": facts, "dropped": bad, "derived": derived, "cautions": cautions, "quotes": [q for q, _ in ok]}
    log("    抽出 %d 条事实，引句核对通过 %d 条%s" % (len(quotes), len(ok), "，没找到 %d 条（已丢掉）" % len(bad) if bad else ""))
    return out


# ---------------------------------------------------------------- 第 4 步：起草
DRAFT_SYSTEM = """你是「宇宙狗 · 论文串烧」的撰稿人。读者是刷短视频的年轻人：好奇、聪明，但不是每个方向都懂。
把论文写成竖屏短视频的一集：60～100 秒讲明白，外加一首「论文歌」。
只能输出一个 JSON 对象，不要任何解释、不要代码块标记。

写作规矩
- 全部用简体中文（论文名、机构、专有名词保留英文）。
- 解说词 scenes[].n：全片合计 %(total_min)d～%(total_max)d 个字，每一镜 %(scene_min)d～%(scene_max)d 个字；口语化短句，一句一口气念完。
- 第一镜 hook 的解说必须在前 3 秒抓人：反差、提问或惊人数字。讲人、讲故事、讲画面，不讲术语定义；专业术语第一次出现，立刻用一句大白话解释。
- 不要出现这些词：%(lecture)s。
- 数字只能用「可以用的事实」里的。写和引句里一样的值（可以换算单位、按口语取整，但要加「约 / 将近 / 超过 / 不到」）。算出来的数（倍数、差值、比例）不要自己写，除非它在「可以用的换算」里。拿不准就不写数字，改成定性说法（「提升了一大截」）。解说、画面上的字、歌词里的数字都要对得上论文；歌词里用汉字数字（六十三点零八）。
- 全片只留最有冲击力的一两个数字；counter / bars / compare 里的数字是给眼睛看的，必须是论文里最硬的那个。
- 分镜 7～9 镜：第一镜 hook，最后一镜 outro；中间按「要解决什么 → 以前怎么做 → 这篇怎么做 → 效果怎样 → 意味着什么」推进，至少有一个 counter / compare / bars / curve 画面。结尾镜的解说写一句承上启下的话，不要提别的论文里的数字。
- 画面上的词是给眼睛看的，解说词是给耳朵听的，不要原样重复。
- 画面类型和参数（v）只有这些（括号里是字数上限；一个汉字算一个字，字母和数字算半个）：
  hook { kicker: "__album__", lines: [1~3 句，每句 ≤14 字，可用 **强调**], sub: "年份 · 机构"(≤26 字), badges: [1~4 个标签，每个 ≤10 字] }
  compare { left: { label(≤12 字), icon, items: [1~4 条，每条 ≤16 字] }, right: { 同左 } }
  attention { tokens: [5~12 个英文词], from: 起点下标, to: [终点下标，不能等于 from], note(≤24 字) }  只有讲注意力机制时用
  flow { nodes: [2~6 步，每步 ≤10 字], note(≤24 字) }
  loop { nodes: [2~6 个，每个 ≤8 字], note(≤16 字) }
  noise { label, steps }  固定的去噪动画，只有讲扩散模型时用
  bars { title(≤16 字), bars: [2~5 根 { label(≤8 字), note(≤12 字), value: 0~100 的条长 }] }
  curve { label, xLabel, yLabel, dots }
  chain { nodes: [2~6 个，每个 ≤8 字], label(≤16 字) }
  counter { value: 数字, decimals: 小数位数, unit: 单位, label(≤12 字), pre(≤22 字), sub(≤22 字) }
  bullets { items: [2~4 条 { icon, title(≤10 字), desc(≤22 字) }], note(≤22 字) }
  takeaway { label(≤8 字), text(≤34 字，可用 **强调**、\\n 换行), sub(≤22 字) }
  quad { label, cards: [2~4 张 { k(≤8 字), t(≤30 字) }], show }
  outro { teaser: null }
  （不要用 figure：配图要人工挑。）
- lyrics：4～7 段，每段 2 行，每行 8～14 个字，偶数行押韵；副歌一句就能记住论文的核心思想。beat 四选一：%(beats)s；lineSecs 跟着 beat 走；bpm 76～124；style 写成「曲风 · 数字 BPM」，数字要和 bpm 一致；title 是歌名，≤12 个字。
- 顶层字段：title_zh（4～12 个字，像短视频标题，不要「XX：一种 YY 方法」）、venue、org（论文没写机构就给空字符串）、score（7.5～9.3）、tags（1~3 个短词）、evidence（一句话推荐，25 字以内）、motivation / method / result / conclusion（各一句话，30 字以内）、scenes、lyrics。
- 这是还没经过同行评审的预印本：不吹不黑，结论留有余地（「作者称」「在他们的测试里」）；「作者说的局限」用一句带过。
- 交回之前自己数一遍：每个数字都能在「可以用的事实」里找到原话吗？

示例（一集的 JSON，结构照这个来；里面的事实只是示意，内容和你要写的论文无关）：
%(example)s
"""


def step_draft(paper, facts, log):
    """让模型起草。返回 (模型给的 JSON, 完整对话)"""
    system = TAG_DRAFT + "\n" + DRAFT_SYSTEM % {
        "total_min": N["packTotalMin"], "total_max": N["packTotalMax"], "scene_min": N["packSceneMin"], "scene_max": N["packSceneMax"],
        "lecture": " / ".join(RULES["lectureWords"]), "beats": BEATS_TXT, "example": json.dumps(EXAMPLE, ensure_ascii=False, indent=1),
    }
    meta = {"title": paper["title"], "authors": paper["authors"][:8], "published": paper["published"], "comment": paper["comment"], "journal_ref": paper["journal"], "primary_category": paper["primary"]}
    lines = ["论文信息：" + json.dumps(meta, ensure_ascii=False)]
    lines.append("\n可以用的事实（每一条都核对过，引句确实在论文里）：")
    for f in facts["facts"]:
        lines.append("[%s] %s ｜ 原文引句：%s" % (f["id"], f["claim_zh"] or "（见引句）", f["quote"]))
    if facts["derived"]:
        lines.append("\n可以用的换算：")
        for d in facts["derived"]:
            lines.append("「%s」：%s（依据 %s）" % (d["text"], d["how"], "、".join(numcheck.fmt(b) for b in d["basis"])))
    if facts["cautions"]:
        lines.append("\n作者说的局限：" + "；".join(facts["cautions"]))
    lines.append("\n按示例的结构写出这一集的 JSON。不要写 id、album、ep、source、submitted、arxiv、year、title_en、authors、likes、teaser（这些我来填）。")
    user = "\n".join(lines)
    return ask_json([{"role": "system", "content": system}, {"role": "user", "content": user}], temperature=0.8, log=log)


def feedback(errors, facts):
    """退给模型的问题清单"""
    out = ["这一版没通过校验。只改有问题的地方，其余原样保留，然后输出完整的 JSON："]
    out += ["- " + e for e in errors[:30]]
    if len(errors) > 30:
        out.append("- ……一共 %d 条" % len(errors))
    if any("找不到出处" in e for e in errors):
        nums = []
        for f in facts["facts"]:
            for n in f["numbers"]:
                if n not in nums:
                    nums.append(n)
        if nums:
            out.append("- 数字要用论文里确实有的。核对过、可以放心用的数：" + "、".join(nums[:40]))
    return "\n".join(out)


# ---------------------------------------------------------------- 第 5 步：校验、拼装
def assemble(d, paper, date, n):
    """把模型给的字段和论文信息拼成一集（更新包里的集）"""
    ep = {
        "id": "p%s-%d" % (date.replace("-", ""), n), "album": "today", "ep": n, "source": "pack", "submitted": date,
        "title_zh": d.get("title_zh"), "title_en": paper["title"], "arxiv": paper["arxiv"], "year": paper["year"],
        "venue": d.get("venue"), "org": d.get("org") if isinstance(d.get("org"), str) else "",
        "authors": "、".join(paper["authors"][:3]) + ("等" if len(paper["authors"]) > 3 else "") if paper["authors"] else "佚名",
        "score": min(9.3, max(7.5, d["score"])) if isinstance(d.get("score"), (int, float)) and not isinstance(d.get("score"), bool) else d.get("score"),
        "tags": d.get("tags"), "likes": 2000 + int(hashlib.md5(("p%s-%d" % (date.replace("-", ""), n)).encode()).hexdigest()[:6], 16) % 7000,
        "evidence": d.get("evidence"), "motivation": d.get("motivation"), "method": d.get("method"), "result": d.get("result"), "conclusion": d.get("conclusion"),
        "teaser": None, "scenes": d.get("scenes"), "lyrics": d.get("lyrics"),
    }
    return ep


def check(ep, src, facts):
    """一集的全部检查。返回 (errors, warns, 逐个数字的复核行)"""
    errors, warns = [], []
    for f in validate(part(SCHEMA, "packEpisode"), ep):
        (errors if f["level"] == "error" else warns).append(_fmt_finding(f))
    e, w = epcheck.check_episode(ep, part(SCHEMA, "episode"), RULES, strict=True, pack_date=ep.get("submitted"))
    errors += e
    warns += w
    ne, nw, rows = numcheck.check_episode_numbers(ep, src, derived=facts.get("derived") or None, quotes=facts.get("quotes") or None)
    errors += ne
    warns += nw
    return errors, warns, rows


def write_one(paper, date, n, o, log):
    """一篇论文 → 一集。返回结果字典（ok 为真时带 episode）"""
    aid, t0 = paper["arxiv"], time.time()
    res = {"arxiv": aid, "title": paper["title"], "ok": False, "rounds": [], "rows": [], "warns": [], "errors": [], "facts": None, "how": None, "complete": False}
    work = os.path.join(o["workdir"], date, aid)
    os.makedirs(work, exist_ok=True)
    ft = fulltext.fulltext(aid, os.path.join(o["workdir"], "papers"), log=log)
    text, res["how"], res["complete"] = ft["text"], ft["how"], ft["complete"]
    if len(text) < 1500:
        text, res["how"], res["complete"] = paper["title"] + "\n\n" + paper["abstract"] + "\n", "abstract", False
        log("    全文没取到，只用摘要（能核对的事实会很少）")
    res["chars"] = len(text)
    log("    全文 %s（%d 字符%s）" % (res["how"], len(text), "" if res["complete"] else "，可能没取全"))

    # 2~3. 抽事实、核引句
    facts = step_facts(paper, text, log)
    with open(os.path.join(work, "facts.json"), "w", encoding="utf-8") as f:
        json.dump(facts, f, ensure_ascii=False, indent=1)
    res["facts"] = facts
    if len(facts["facts"]) < 3:
        res["errors"] = ["能核实的事实太少：%d 条" % len(facts["facts"])]
        return res

    # 4~6. 起草、校验、修改
    src = numcheck.Source(text)
    try:
        d, messages = step_draft(paper, facts, log)
        for rnd in range(o["rounds"] + 1):
            ep = assemble(d, paper, date, n)
            errors, warns, rows = check(ep, src, facts)
            with open(os.path.join(work, "draft-%d.json" % (rnd + 1)), "w", encoding="utf-8") as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
            res["rounds"].append({"n": rnd + 1, "errors": errors, "warns": warns})
            if not errors:
                res.update(ok=True, episode=ep, rows=rows, warns=warns)
                break
            log("    第 %d 版有 %d 处没通过：%s" % (rnd + 1, len(errors), "；".join(errors[:3])[:200]))
            if rnd >= o["rounds"]:
                res["errors"], res["rows"], res["warns"] = errors, rows, warns
                break
            d, messages = ask_json(messages + [{"role": "user", "content": feedback(errors, facts)}], temperature=0.5, log=log)
    except Exception as e:  # noqa: BLE001  接口连续出错、模型一直不给 JSON
        res["errors"] = ["生成时出错：%s" % str(e)[:300]]
    res["seconds"] = round(time.time() - t0)
    return res


# ---------------------------------------------------------------- 复核表
STATUS = {"exact": "对上", "approx": "约数", "rounded": "取整", "table": "表格", "derived": "换算", "quote": "引句", "vague": "约数", "context": "背景", "vague-unmatched": "待看", "declared-unverified": "待看", "unsupported": "✗ 没对上"}


PART = {"value": "大数字", "label": "说明", "sub": "补充", "pre": "铺垫", "lines": "大字", "items": "要点", "nodes": "节点", "text": "金句", "note": "备注", "title": "标题", "bars": "柱子", "cards": "卡片", "left": "左边", "right": "右边", "kicker": "小字", "badges": "标签", "tokens": "词"}


def _where_cn(path, ep):
    """scenes/4/n → 第 5 镜(counter) · 解说；lyrics/lines/2/1 → 歌词第 3 段第 2 行"""
    m = re.match(r"^scenes/(\d+)(?:/(.*))?$", path)
    if m and isinstance(ep, dict) and isinstance(ep.get("scenes"), list) and int(m.group(1)) < len(ep["scenes"]):
        sc = ep["scenes"][int(m.group(1))]
        tail = m.group(2)
        what = "解说" if tail in (None, "n") else "画面"
        if tail and tail not in ("n", "v"):
            what = "画面 · " + PART.get(tail.split("/")[-1], tail)
        return "第 %d 镜(%s) · %s" % (int(m.group(1)) + 1, sc.get("t") if isinstance(sc, dict) else "?", what)
    l = re.match(r"^lyrics/lines/(\d+)/(\d+)$", path)
    if l:
        return "歌词第 %d 段第 %d 行" % (int(l.group(1)) + 1, int(l.group(2)) + 1)
    return {"lyrics/title": "歌名", "lyrics/style": "曲风"}.get(path, path)


def _cell(s):
    return str(s).replace("|", "｜").replace("\n", " ").strip() or "—"


def review_markdown(date, results, model):
    out = ["# 复核表 · %s" % date, "", "模型：%s。%d 篇论文，通过 %d，退回 %d。" % (model, len(results), sum(r["ok"] for r in results), sum(not r["ok"] for r in results)), "",
           "每个数字的说法都回论文原文里找过出处：「对上」是一模一样，「约数 / 取整 / 表格」是合理近似或表格里不带单位的数，「换算」是申报过并且验算过的，「背景」是结尾预告或年份这类不用在正文里核的。带「待看」的和「✗ 没对上」的要人看一眼。", ""]
    for r in results:
        out += ["## %s%s · %s" % (r.get("episode", {}).get("id", "") + " " if r["ok"] else "退回 ", r["title"], r["arxiv"]), ""]
        out.append("- 论文全文：%s（%s 字符%s）；事实 %d 条%s" % (r["how"], r.get("chars", "?"), "" if r.get("complete", True) else "，可能没取全", len((r.get("facts") or {}).get("facts") or []), ("，引句没找到而丢掉 %d 条" % len(r["facts"]["dropped"])) if (r.get("facts") or {}).get("dropped") else ""))
        if r["rounds"]:
            out.append("- 改了 %d 版通过。" % len(r["rounds"]) if r["ok"] else "- 改了 %d 版仍没通过。" % len(r["rounds"]))
            for i, rd in enumerate(r["rounds"]):
                if rd["errors"]:
                    out.append("  - 第 %d 版：%s" % (i + 1, "；".join(rd["errors"][:6]) + ("……" if len(rd["errors"]) > 6 else "")))
        out.append("")
        if not r["ok"]:
            out += ["没通过的原因：", ""] + ["- " + e for e in r["errors"][:20]] + [""]
        rows = [x for x in r.get("rows") or [] if x["status"] in STATUS and not (x["status"] == "skipped")]
        if rows:
            out += ["| 位置 | 说法 | 结论 | 论文原文 |", "| --- | --- | --- | --- |"]
            for x in rows:
                out.append("| %s | %s | %s | %s |" % (_cell(_where_cn(x.get("where", ""), r.get("episode") or {})), _cell(x["text"]), STATUS.get(x["status"], x["status"]), _cell((x.get("evidence") or x.get("note") or "").replace("原文：", "")[:150])))
            out.append("")
        if r.get("warns"):
            out.append("提醒（绝对化的说法、模糊数量词，请确认论文里有依据）：")
            out += ["- " + w for w in r["warns"]]
            out.append("")
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- 总入口
def run(papers, date, o, log):
    """papers：论文信息列表；o：选项（workdir、rounds、packs_dir、append、now）。返回结果列表"""
    packs_dir = o["packs_dir"]
    os.makedirs(packs_dir, exist_ok=True)
    pack_path = os.path.join(packs_dir, date + ".json")
    eps, results = [], []
    if o.get("append") and os.path.exists(pack_path):  # 加集：接着已有的往下编
        try:
            old = json.load(open(pack_path, encoding="utf-8"))
            eps = [e for e in old.get("episodes") or [] if isinstance(e, dict)]
        except ValueError:
            eps = []
        log("已有的 %d 集保留，新写的接着往后排。" % len(eps))
    for paper in papers:
        if any(e.get("arxiv") == paper["arxiv"] for e in eps):
            log("\n%s 这一篇包里已经有了，跳过。" % paper["arxiv"])
            continue
        log("\n第 %d 集：%s（%s）" % (len(eps) + 1, paper["title"][:70], paper["arxiv"]))
        res = write_one(paper, date, len(eps) + 1, o, log)
        results.append(res)
        if res["ok"]:
            ep = res["episode"]
            eps.append(ep)
            log("  ✓ %s（%d 镜，%d 字，用时 %d 秒）" % (ep["title_zh"], len(ep["scenes"]), sum(width(s.get("n") or "") for s in ep["scenes"]), res["seconds"]))
        else:
            log("  ✗ 退回：%s" % "；".join(res["errors"][:3])[:240])
        time.sleep(1)
    # 包里的集之间再查一遍（同一篇论文讲两遍之类）
    extra = ["%s：%s" % (i, m) for i, m in epcheck.check_series(eps)]
    if extra:
        log("\n包里有问题：%s" % "；".join(extra[:5]))
    review_dir = os.path.join(o["workdir"], date)
    os.makedirs(review_dir, exist_ok=True)
    review_path = os.path.join(review_dir, "review.md")
    with open(review_path, "w", encoding="utf-8") as f:
        f.write(review_markdown(date, results, settings()["model"]))
    if eps:
        doc = {"format": "cosmodog-pack", "version": 1, "date": date, "model": settings()["model"], "generator": "tools/daily_pack.py（paper2script）", "episodes": eps}
        with open(pack_path, "w", encoding="utf-8") as f:
            f.write(json.dumps(doc, ensure_ascii=False, indent=2) + "\n")
        dates = sorted({n[:-5] for n in os.listdir(packs_dir) if re.fullmatch(r"\d{4}-\d{2}-\d{2}\.json", n)}, reverse=True)
        with open(os.path.join(packs_dir, "index.json"), "w", encoding="utf-8") as f:
            f.write(json.dumps({"packs": dates}, ensure_ascii=False, indent=2) + "\n")
    return results, eps, review_path
