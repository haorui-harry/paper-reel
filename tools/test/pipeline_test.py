#!/usr/bin/env python3
"""整条流程的自动测试（不联网、不用 Key）

用假的模型服务（tools/mock_llm.py）把 paper2script 跑一遍，检查四件事：
  1. 写错的数字会被拦下：第一版稿子里的 99.9% 不在论文里 → 退回去改 → 第二版通过 → 写进更新包 → 校验通过 → 复核表里有每个数字的出处
  2. 不给修改机会（--rounds 0）：写错的稿子被退回，不写更新包
  3. 模型第一次不说 JSON：流程让它重发，照样走通
  4. --append：同一天的包里接着加集，已有的保留、已有的论文不重复写
  5. 假服务自己也要答得上创作舱的请求：写歌词、流式回应、允许跨域；写每一镜的画面提示词有几镜回几条；配音的长短按字数算

    python3 tools/test/pipeline_test.py
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, TOOLS)
import mock_llm  # noqa: E402

PAPER = """Mock Paper: Numbers That Add Up
Ada Author and Bob Coauthor
Mock University

Abstract
We study how small teams can build complete systems without large budgets. Hack rate rises from 18.5% to 38.6% on one benchmark and by more than 13 times on another (1% to 15%). The whole pipeline costs $334.8 in total, which is far below what earlier systems needed to spend on the same job. We describe every step of the pipeline and report what each step contributes.

1 Introduction
Building a complete system used to be the privilege of large laboratories with hundreds of accelerators. This paper asks whether a small group with a single workstation can reach a comparable result by removing waste from the pipeline instead of adding hardware. We answer yes, and we show where the savings come from. Our goal is not to claim a new record but to give a careful account of what each design decision buys.

2 Related Work
Earlier systems relied on scaling. They grew the model, the data and the training schedule together, and reported gains that came mostly from extra compute. A second line of work trims individual components but keeps the overall pipeline unchanged. We combine the two views: we keep the architecture small and we also reorganize the pipeline so that no step repeats work that another step has already done.

3 Method
Our pipeline has three stages. The first stage removes redundant examples from the training data. The second stage merges steps that always run in the same order. The third stage checks every intermediate result so that errors do not propagate. Each stage is simple on its own. Together they let a small team finish in days rather than months.

4 Results
We compare against two open baselines. On the first benchmark the quality is on par with both of them, and on two of the sub-scores our system is ahead. The cost of the full run is reported in the abstract and is the number we are most proud of. We also ran an ablation that removes the merging stage; the cost then grows by roughly a factor of two while the quality stays the same, which confirms that the merging stage is where most of the savings live.

5 Limitations
The study covers one task family only. We did not measure energy use, and the quality assessment was done by the authors. Whether the same savings appear for much larger models is left for future work.
"""


def one(name, ok, detail=""):
    print("%s %s%s" % ("✓" if ok else "✗", name, "" if ok else "  → " + detail[:300]))
    return 0 if ok else 1


def case(work, args, flaky, srv_holder):
    """起假服务、跑一次命令行，返回 (退出码, 输出, 调用次数, 状态)"""
    srv, state = mock_llm.make_server(flaky=flaky)
    srv_holder.append(srv)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % srv.server_address[1]
    env = dict(os.environ, COSMODOG_LLM_BASE=base + "/v1", COSMODOG_LLM_KEY="test", COSMODOG_LLM_MODEL="mock", COSMODOG_ARXIV_API=base + "/api/query")
    env.pop("COSMODOG_LLM_JSON", None)
    r = subprocess.run([sys.executable, os.path.join(TOOLS, "daily_pack.py"), "--date", "2026-12-05", "--workdir", work, "--packs-dir", os.path.join(work, "packs")] + args, env=env, capture_output=True, text=True, timeout=180)
    srv.shutdown()
    srv.server_close()
    return r.returncode, r.stdout + r.stderr, state["calls"]


def main():
    bad = 0
    work = tempfile.mkdtemp(prefix="cosmodog-pipeline-test-")
    try:
        os.makedirs(os.path.join(work, "papers"))
        for aid in ("2612.99999", "2612.99998"):
            with open(os.path.join(work, "papers", aid + ".txt"), "w", encoding="utf-8") as f:  # 假装全文已经缓存好了
                f.write("# html\n" + PAPER)
        packs = os.path.join(work, "packs")
        pack_file = os.path.join(packs, "2026-12-05.json")
        review = os.path.join(work, "2026-12-05", "review.md")
        srvs = []

        # 1. 正常走通
        code, out, calls = case(work, ["--ids", "2612.99999"], False, srvs)
        bad += one("1a 命令正常结束", code == 0, out)
        pack = json.load(open(pack_file, encoding="utf-8")) if os.path.exists(pack_file) else {}
        eps = pack.get("episodes") or []
        bad += one("1b 写进更新包，格式对", pack.get("format") == "cosmodog-pack" and pack.get("date") == "2026-12-05" and len(eps) == 1, json.dumps(pack, ensure_ascii=False)[:300])
        if eps:
            ep = eps[0]
            bad += one("1c 集的信息由流程填好", ep["id"] == "p20261205-1" and ep["ep"] == 1 and ep["album"] == "today" and ep["source"] == "pack" and ep["submitted"] == "2026-12-05" and ep["arxiv"] == "2612.99999" and ep["year"] == 2026 and ep["authors"] == "Ada Author、Bob Coauthor、Chen Third等" and ep["title_en"] == "Mock Paper: Numbers That Add Up" and ep["teaser"] is None, json.dumps({k: ep.get(k) for k in ("id", "ep", "album", "source", "submitted", "arxiv", "year", "authors")}, ensure_ascii=False))
            bad += one("1d 稿子里写错的 99.9% 没有进包", "99.9" not in json.dumps(ep, ensure_ascii=False))
        bad += one("1e index.json 登记了这一天", json.load(open(os.path.join(packs, "index.json"), encoding="utf-8")) == {"packs": ["2026-12-05"]})
        bad += one("1f 模型一共调了 3 次：抽事实、起草、修改", calls == 3, "实际 %d 次" % calls)
        bad += one("1g 两版稿子都留着", os.path.exists(os.path.join(work, "2026-12-05", "2612.99999", "draft-1.json")) and os.path.exists(os.path.join(work, "2026-12-05", "2612.99999", "draft-2.json")))
        d1 = open(os.path.join(work, "2026-12-05", "2612.99999", "draft-1.json"), encoding="utf-8").read()
        bad += one("1h 第一版里确实有那个错的数", "99.9%" in d1)
        facts = json.load(open(os.path.join(work, "2026-12-05", "2612.99999", "facts.json"), encoding="utf-8"))
        bad += one("1i 事实清单：引句都核对过，没有丢掉的", len(facts["facts"]) >= 3 and facts["dropped"] == [] and facts["quotes"] == [f["quote"] for f in facts["facts"]], json.dumps(facts, ensure_ascii=False)[:300])
        text = open(review, encoding="utf-8").read() if os.path.exists(review) else ""
        bad += one("1j 复核表：写了改了几版、拦下了什么", "改了 2 版通过" in text and "99.9%" in text, text[:400])
        bad += one("1k 复核表：每个数字都列了出处", all(s in text for s in ("18.5%", "38.6%", "334.8 美元", "对上", "Hack rate rises")), text[:600])
        v = subprocess.run([sys.executable, os.path.join(TOOLS, "validate.py"), pack_file, "--strict"], capture_output=True, text=True)
        bad += one("1l 写出来的包用 validate.py --strict 校验通过", v.returncode == 0, v.stdout[-400:])

        # 2. 不给修改机会
        work2 = tempfile.mkdtemp(prefix="cosmodog-pipeline-test-")
        try:
            os.makedirs(os.path.join(work2, "papers"))
            with open(os.path.join(work2, "papers", "2612.99999.txt"), "w", encoding="utf-8") as f:
                f.write("# html\n" + PAPER)
            code, out, calls = case(work2, ["--ids", "2612.99999", "--rounds", "0"], False, srvs)
            bad += one("2a 写错的稿子被退回（退出码 1）", code == 1, out[-300:])
            bad += one("2b 不写更新包", not os.path.exists(os.path.join(work2, "packs", "2026-12-05.json")))
            t2 = open(os.path.join(work2, "2026-12-05", "review.md"), encoding="utf-8").read()
            bad += one("2c 复核表里写明退回的原因", "99.9%" in t2 and "仍没通过" in t2, t2[:400])
        finally:
            shutil.rmtree(work2, ignore_errors=True)

        # 3. 模型第一次不说 JSON
        work3 = tempfile.mkdtemp(prefix="cosmodog-pipeline-test-")
        try:
            os.makedirs(os.path.join(work3, "papers"))
            with open(os.path.join(work3, "papers", "2612.99999.txt"), "w", encoding="utf-8") as f:
                f.write("# html\n" + PAPER)
            code, out, calls = case(work3, ["--ids", "2612.99999"], True, srvs)
            bad += one("3a 模型先胡说一次，流程让它重发，照样走通", code == 0 and calls == 6, "退出码 %d，调用 %d 次\n%s" % (code, calls, out[-300:]))
        finally:
            shutil.rmtree(work3, ignore_errors=True)

        # 4. --append
        code, out, calls = case(work, ["--ids", "2612.99998,2612.99999", "--append"], False, srvs)
        eps = json.load(open(pack_file, encoding="utf-8"))["episodes"] if os.path.exists(pack_file) else []
        bad += one("4a 加集：已有的保留、新的接着排、写过的论文不重复", code == 0 and [e["id"] for e in eps] == ["p20261205-1", "p20261205-2"] and [e["ep"] for e in eps] == [1, 2], out[-400:] + str([e.get("id") for e in eps]))
        # 5. 假服务自己：创作舱从浏览器里连它
        srv5, _ = mock_llm.make_server()
        threading.Thread(target=srv5.serve_forever, daemon=True).start()
        base5 = "http://127.0.0.1:%d" % srv5.server_address[1]

        def ask(body, method="POST"):
            req = urllib.request.Request(base5 + "/v1/chat/completions", data=json.dumps(body).encode("utf-8") if body else None, method=method)
            req.add_header("Authorization", "Bearer test")
            req.add_header("Content-Type", "application/json")
            with urllib.request.urlopen(req, timeout=10) as r:
                return r.status, dict(r.headers), r.read().decode("utf-8")
        try:
            lyr = json.loads(json.loads(ask({"model": "mock", "messages": [{"role": "system", "content": "你是一位写歌词很牛的音乐人。"}, {"role": "user", "content": "写一首"}]})[2])["choices"][0]["message"]["content"])
            bad += one("5a 创作舱要歌词：回的是歌词（每段两行）", isinstance(lyr.get("lines"), list) and len(lyr["lines"]) >= 4 and all(len(p) == 2 for p in lyr["lines"]), lyr)
            _, head, stream = ask({"model": "mock", "stream": True, "messages": [{"role": "system", "content": "写一集讲解"}, {"role": "user", "content": "x"}]})
            deltas = [json.loads(line[5:])["choices"][0]["delta"]["content"] for line in stream.split("\n") if line.startswith("data: {")]
            bad += one("5b 创作舱要流式：一段一段地回，拼起来是一集", "text/event-stream" in head.get("Content-Type", "") and stream.strip().endswith("data: [DONE]") and isinstance(json.loads("".join(deltas)).get("scenes"), list), stream[:200])
            code5, head5, _ = ask(None, method="OPTIONS")
            bad += one("5c 预检放行，回应允许跨域", code5 == 200 and head5.get("Access-Control-Allow-Origin") == "*" and "Authorization" in head5.get("Access-Control-Allow-Headers", ""), head5)

            def raw(path, body):
                req = urllib.request.Request(base5 + path, data=json.dumps(body).encode("utf-8"), method="POST")
                req.add_header("Authorization", "Bearer test")
                req.add_header("Content-Type", "application/json")
                with urllib.request.urlopen(req, timeout=20) as r:
                    return r.status, dict(r.headers), r.read()
            text = "这是一段用来测试的解说，数一数一共多长。"
            _, hhead, wav = raw("/v1/audio/speech", {"model": "FunAudioLLM/CosyVoice2-0.5B", "input": text, "voice": "anna", "response_format": "mp3", "stream": False})
            bad += one("5d 创作舱要配音：回一段 WAV，长短按字数算（每秒 4.4 个字）", "audio/wav" in hhead.get("Content-Type", "") and wav[:4] == b"RIFF" and abs(len(wav[44:]) / 2 / 8000 - len(text) / 4.4) < 0.3, (hhead.get("Content-Type"), len(wav)))
            scenes = [{"i": 0, "t": "hook", "讲的是": "开场"}, {"i": 1, "t": "counter", "讲的是": "大数字"}, {"i": 2, "t": "outro", "讲的是": "结尾"}]
            shots = json.loads(json.loads(ask({"model": "mock", "messages": [{"role": "system", "content": "【宇宙狗 · 分镜画面】写画面提示词"}, {"role": "user", "content": "风格：深色科幻\n分镜：" + json.dumps(scenes, ensure_ascii=False)}]})[2])["choices"][0]["message"]["content"])["shots"]
            bad += one("5e 创作舱要每一镜的画面提示词：有几镜回几条，每条都够长", len(shots) == 3 and all(len(s) >= 40 for s in shots), shots)
        finally:
            srv5.shutdown()
            srv5.server_close()

    finally:
        for s in srvs if "srvs" in dir() else []:
            s.server_close()
        shutil.rmtree(work, ignore_errors=True)
    print("\n流程测试%s。" % ("全部通过" if not bad else "有 %d 项没通过" % bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
