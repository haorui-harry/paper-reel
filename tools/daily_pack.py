#!/usr/bin/env python3
"""宇宙狗 · 每日更新包（paper2script：抓全文 → 抽事实 → 起草 → 核数字 → 修改 → 写包）

把某一天 arXiv 上公布的新论文挑几篇，每一篇走一遍 paper2script（见 tools/lib/paper2script.py）：
先读全文、抽出能核实的事实，再让大模型只拿这些事实写成宇宙狗的一集，
每个数字都回论文原文里找出处，不过关就退回去改，改不好就不要。通过的集写进 data/packs/<日期>.json。

    COSMODOG_LLM_KEY=你的Key python3 tools/daily_pack.py --date 2026-12-04 --count 6
    python3 tools/daily_pack.py --date 2026-12-04 --dry-run      只看挑中了哪些论文，不调用模型
    python3 tools/daily_pack.py --ids 2612.06312,2612.05878      自己挑论文（arXiv 编号，逗号分隔）
    python3 tools/daily_pack.py --date 2026-12-04 --append       这一天的包里再加几集（已有的保留）

环境变量
    COSMODOG_LLM_KEY    大模型的 Key（OpenAI 兼容的 /chat/completions 接口）
    COSMODOG_LLM_BASE   接口地址，默认 https://api.openai.com/v1
    COSMODOG_LLM_MODEL  模型名，默认 gpt-4o-mini
    COSMODOG_LLM_JSON=0 接口不支持 response_format 时关掉它
Key 只在这个脚本里用，不会写进任何生成的文件。

--date 是论文出现在 arXiv 上的那一天（周一到周五）；周六等于周五，周日等于周一。
写完之后看一眼复核表（每个数字在论文的哪里），再跑：python3 tools/validate.py data/packs/<日期>.json --strict
没有 Node 的机器到此为止；要上线再跑 node tools/release.mjs。
"""
import argparse
import json
import os
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
from lib import arxiv, paper2script  # noqa: E402
from lib.llm import settings  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description="生成宇宙狗的每日更新包（每一步都核对）")
    ap.add_argument("--date", default=date.today().isoformat(), help="论文出现在 arXiv 上的那一天（YYYY-MM-DD），默认今天")
    ap.add_argument("--count", type=int, default=6, help="最多写几集（默认 6）")
    ap.add_argument("--cats", default="cs.AI,cs.CL,cs.CV,cs.LG", help="看哪些 arXiv 分类，逗号分隔")
    ap.add_argument("--ids", default="", help="自己挑论文：arXiv 编号，逗号分隔；不给就自动挑")
    ap.add_argument("--dry-run", action="store_true", help="只列出挑中的论文，不调用模型")
    ap.add_argument("--rounds", type=int, default=2, help="没通过校验时最多让模型改几轮（默认 2）")
    ap.add_argument("--workdir", default=str(Path.home() / ".cosmodog" / "paper2script"), help="论文全文缓存、每一版稿子、复核表放在哪（默认 ~/.cosmodog/paper2script）")
    ap.add_argument("--packs-dir", default=str(ROOT / "data" / "packs"), help="更新包写到哪（默认 data/packs）")
    ap.add_argument("--append", action="store_true", help="这一天的包里已经有集了：保留它们，新写的接着往后排")
    a = ap.parse_args()
    d = date.fromisoformat(a.date)
    cats = [c.strip() for c in a.cats.split(",") if c.strip()]
    log = lambda m: print(m, flush=True)  # noqa: E731

    ids = [x.strip() for x in a.ids.split(",") if x.strip()]
    try:
        if ids:
            log("按编号取 %d 篇论文…" % len(ids))
            chosen = arxiv.fetch_ids(ids)
        else:
            log("取 %s 公布的论文（%s）…" % (a.date, ", ".join(cats)))
            cands = arxiv.fetch_day(d, cats)
            if not cands:
                sys.exit("%s 这一天没有公布新论文（周末、节假日，或者这一批还没公布：一般在美国东部时间 20:00 之后）。" % a.date)
            chosen = arxiv.pick(cands, a.count)
            log("共 %d 篇，挑中 %d 篇：" % (len(cands), len(chosen)))
    except Exception as e:  # noqa: BLE001
        sys.exit("arXiv 没取到：%s" % e)
    missing = [x for x in ids if x not in [p["arxiv"] for p in chosen]]
    if missing:
        log("这些编号在 arXiv 上没取到：%s" % "、".join(missing))
    for p in chosen:
        log("  [%s] %s  (%s)" % (p["primary"], p["title"][:70], p["arxiv"]))
    if a.dry_run:
        return
    if not chosen:
        sys.exit("没有可写的论文。")
    s = settings()
    if not s["key"]:
        sys.exit("没有 Key：请设置环境变量 COSMODOG_LLM_KEY（只在你自己的电脑上用，不会进到网站里）。")
    log("模型：%s；没通过最多改 %d 轮；全文缓存在 %s" % (s["model"], a.rounds, a.workdir))

    results, eps, review_path = paper2script.run(chosen, a.date, {"workdir": a.workdir, "rounds": a.rounds, "packs_dir": a.packs_dir, "append": a.append}, log)
    good = sum(r["ok"] for r in results)
    log("")
    if eps:
        log("写好了：%s（共 %d 集，这次通过 %d、退回 %d）。" % (Path(a.packs_dir) / (a.date + ".json"), len(eps), good, len(results) - good))
        log("复核表：" + review_path)
        log("接着跑：python3 tools/validate.py data/packs/%s.json --strict" % a.date)
    else:
        log("这次一集都没通过，没有写更新包。复核表：" + review_path)
        sys.exit(1)


if __name__ == "__main__":
    main()
