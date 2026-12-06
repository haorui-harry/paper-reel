#!/usr/bin/env python3
"""宇宙狗 · 假的模型服务（测试 paper2script 用，不需要 Key，也不联网）

它同时模仿两样东西：
    /v1/chat/completions   OpenAI 兼容的对话接口。按系统提示里的【paper2script · 抽事实 / 起草】分辨是哪一步：
                           抽事实时，从对话里给的论文正文中挑带数字的句子当引句；起草时，用这些数字拼一集。
                           不带这两个标记的当作创作舱：要它写歌词（提示里有「音乐人」）就回一份歌词；要它写每一镜的画面提示词
                           （提示里有「分镜画面」）就有几镜回几条；其余当作起草；要 stream 的按流式回。
    /v1/audio/speech       配音（OpenAI 兼容的语音合成接口，硅基流动、OpenAI 都是这个形状）。回一段 WAV，多长按字数算（每秒 4.4 个字）。
    /api/query             arXiv 的论文信息接口（随便什么编号都能查到一篇假论文）。

第一版稿子里会故意写错一个数字（99.9%），用来检验流程能不能把它拦下来、退回去改对。
加 --flaky 的话，每次对话的第一次还会返回一段不是 JSON 的话，检验重发。
加 --fast 的话，配音只有正常时长的 12%（在浏览器里把整条流程走一遍时，成片短、录得快）。

用法：
    python3 tools/mock_llm.py --port 8787
    COSMODOG_LLM_BASE=http://127.0.0.1:8787/v1 COSMODOG_LLM_KEY=test COSMODOG_ARXIV_API=http://127.0.0.1:8787/api/query \\
        python3 tools/daily_pack.py --ids 2612.99999 --workdir /tmp/p2s-test --packs-dir /tmp/p2s-test/packs
创作舱也能拿它试（不用 Key）：「文本模型」里选「硅基流动」，接口地址 http://127.0.0.1:8787/v1，Key 随便填
（选硅基流动是因为配音要靠文本模型的 Key：页面会到同一个地址找 /audio/speech）；
出片再用 tools/mock_video_agent.py，整条流程就能在本机跑通。
整条流程的自动测试：python3 tools/test/pipeline_test.py
"""
import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TAG_FACTS, TAG_DRAFT = "【paper2script · 抽事实】", "【paper2script · 起草】"
HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">'
ENTRY = ('<entry><id>http://arxiv.org/abs/%sv1</id><title>Mock Paper: Numbers That Add Up</title>'
         '<summary>A paper written for testing. It reports a few numbers so that the pipeline has something to check.</summary>'
         '<published>2026-12-02T00:00:00Z</published><updated>2026-12-02T00:00:00Z</updated><author><name>Ada Author</name></author>'
         '<author><name>Bob Coauthor</name></author><author><name>Chen Third</name></author><author><name>Dee Fourth</name></author>'
         '<arxiv:primary_category term="cs.CL"/><arxiv:comment>12 pages, testing only</arxiv:comment></entry>')


def atom(ids):
    """给这些编号各造一篇假论文"""
    return HEAD + "".join(ENTRY % i.split("v")[0] for i in ids) + "</feed>"


def paper_of(user):
    """对话里 <<<<论文>>>> 和 <<<<完>>>> 之间的正文"""
    return user.split("<<<论文>>>\n", 1)[1].split("\n<<<完>>>", 1)[0] if "<<<论文>>>\n" in user else ""


def sentences(text):
    """论文里带数字的句子（够长的才算）"""
    out = []
    for x in re.split(r"(?<=[.!?])\s+", text):
        x = " ".join(x.split())
        if len(x) >= 40 and re.search(r"\d", x):
            out.append(x)
        if len(out) >= 12:
            break
    return out


def make_facts(user):
    return {
        "facts": [{"id": "f%d" % i, "quote": x, "numbers": [float(n.replace(",", "")) for n in re.findall(r"\d[\d,]*(?:\.\d+)?", x)], "claim_zh": "（假模型）见引句"}
                  for i, x in enumerate(sentences(paper_of(user)), 1)],
        "derived": [],
        "cautions": ["（假模型）作者没有专门写局限"],
    }


def pick_numbers(obj):
    """从事实里挑几个数：两个百分数、一个钱数（没有就退而求其次）"""
    pcts, nums, money = [], [], []
    for f in obj["facts"]:
        for m in re.finditer(r"(\d+(?:\.\d+)?)\s?%", f["quote"]):
            if m.group(1) + "%" not in pcts:
                pcts.append(m.group(1) + "%")
        for m in re.finditer(r"\$\s?(\d[\d,]*(?:\.\d+)?)", f["quote"]):
            if m.group(1).replace(",", "") not in money:
                money.append(m.group(1).replace(",", ""))
        for n in f["numbers"]:
            if n not in nums:
                nums.append(n)
    while len(pcts) < 2:
        pcts.append((str(nums[len(pcts)]) if len(nums) > len(pcts) else "1") + "%")
    return pcts, nums, money


def make_episode(facts_obj, broken):
    """拼一集：数字全部来自事实（broken=True 时故意写错一个）。解说里除了这几个数，不用别的数字。"""
    pcts, _, money = pick_numbers(facts_obj)
    p1, p2 = pcts[0], pcts[1]
    big = money[0] if money else pcts[0].rstrip("%")
    unit = " 美元" if money else "%"
    scenes = [
        {"t": "hook", "n": "有一篇论文说，它的办法把一个关键指标从 %s 做到了 %s。听起来不过是几个数字而已，背后却是把整套流程重新安排了。" % (p1, p2),
         "v": {"kicker": "__album__", "lines": ["数字背后", "**是一笔细账**"], "sub": "2026 · 预印本", "badges": ["新论文"]}},
        {"t": "compare", "n": "以前的办法是靠堆资源，越做越重，账单也越滚越大；这一篇把每步都压到最省，花掉的只是别人的零头，效果却没有落下多少。",
         "v": {"left": {"label": "以前", "icon": "🐢", "items": ["堆资源", "越做越重"]}, "right": {"label": "这篇", "icon": "⚡", "items": ["压到最省", "只花零头"]}}},
        {"t": "counter", "n": "最后算下来，整个过程只花了 %s%s，这个数字放在同类的论文里非常扎眼，也是它最值得被记住的地方，值得多看几眼。" % (big, unit),
         "v": {"value": float(big), "decimals": 1 if "." in big else 0, "unit": unit, "label": "总花费", "pre": "整个过程", "sub": "同类里很扎眼"}},
        {"t": "bullets", "n": "它省下来的办法并不神秘：把该砍的砍掉，把该合并的合并，每条单看都不新鲜，难的是合在一起还照样管用，这才是功夫所在。",
         "v": {"items": [{"icon": "✂️", "title": "该砍的砍掉", "desc": "不留多余的步骤"}, {"icon": "🧩", "title": "该合的合并", "desc": "能做的放到一起做"}, {"icon": "🔁", "title": "反复核对", "desc": "每步都算清楚"}]}},
        {"t": "takeaway", "n": "这篇最值得记的地方是：资源不够的时候，先把流程里的浪费逐条找出来，比硬着头皮堆资源要管用得多，也更聪明。",
         "v": {"label": "一句话", "text": "**先找浪费，再谈堆资源**", "sub": "把该砍的砍掉"}},
        {"t": "bars", "n": ("和对手比，它的得分是 99.9%，别的对手都差得远，这笔账怎么算都划算。" if broken else "和对手比，它丝毫不落下风，有几项指标还更好看，花费却只有人家的零头，这笔账怎么算都划算，怎么想都值得。"),
         "v": {"title": "和对手比", "bars": [{"label": "对手", "value": 90, "note": "更贵"}, {"label": "这篇", "value": 12, "note": "更省"}]}},
        {"t": "outro", "n": "明天见，我们接着看之后的新论文，看看又能学到什么。", "v": {"teaser": None}},
    ]
    return {
        "title_zh": "数字背后是一笔账", "venue": "arXiv 2026", "org": "", "score": 8.8, "tags": ["测试"],
        "evidence": "每个数字都要回论文里找出处", "motivation": "同类的做法越来越重，花费越来越高，账没人细算",
        "method": "把流程里的每步压到最省，能合并的合并，能砍掉的砍掉", "result": "关键指标从 %s 做到了 %s，花费只有别人的零头" % (p1, p2),
        "conclusion": "资源不够的时候，先找浪费比堆资源更管用", "scenes": scenes,
        "lyrics": {"title": "数字背后", "style": "Lo-fi 说唱 · 88 BPM", "bpm": 88, "beat": "lofi", "lineSecs": 3.5,
                   "lines": [["数字背后是一笔账", "省下来的都是利润"], ["不靠堆资源取胜", "每步都算得仔细"], ["把该砍的砍掉", "把该合的合并"], ["资源不够别慌", "先找浪费再谈别的"]]},
    }


def wav_tone(seconds, rate=8000):
    """一段像说话的哼哼（给配音接口用）：低音打底，音高每 1/3 秒跳一下，像在一句一句地念；首尾淡入淡出"""
    import math
    import struct
    n = int(rate * max(0.25, seconds))
    frames = bytearray()
    for i in range(n):
        t = i / rate
        f = 190 + 70 * ((int(t * 3) * 37) % 5)
        env = min(1.0, t / 0.03, (n / rate - t) / 0.08)
        trem = 0.75 + 0.25 * math.sin(2 * math.pi * 5 * t)
        s = env * trem * (0.6 * math.sin(2 * math.pi * f * t) + 0.25 * math.sin(2 * math.pi * 2 * f * t))
        frames += struct.pack("<h", int(max(-1.0, min(1.0, s)) * 32767))
    return (b"RIFF" + struct.pack("<I", 36 + len(frames)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16)
            + b"data" + struct.pack("<I", len(frames)) + bytes(frames))


def speech_seconds(text, fast=False):
    """一段解说念多久：按字数估（每秒 4.4 个字，和页面里估的一致）"""
    return len(text) / 4.4 * (0.12 if fast else 1.0)


def make_shots(user):
    """创作舱「写每一镜的画面提示词」：有几镜就回几条（分镜是个 JSON 数组，每一镜都以 {"i": 开头）"""
    style = re.search(r"风格：(.*)", user)
    style = style.group(1).strip()[:20] if style else "深色、有科技感"
    return ["电影感写意空镜，竖屏构图，主体在画面中上部：第%d镜的测试画面，一束光缓缓汇聚，%s，缓慢推近，下三分之一留白" % (i + 1, style)
            for i in range(max(1, len(re.findall(r'\{"i"\s*:', user))))]


def make_server(port=0, flaky=False, fast=False):
    """起一个服务（port=0 随便挑个空端口）。返回 (服务, 状态字典)"""
    state = {"calls": 0, "last": None, "facts": None, "speech": []}  # 抽事实那一步的结果记着，起草时接着用（起草的对话里不带论文正文）

    class H(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):  # 不往终端刷日志
            pass

        def _raw(self, data, ctype):
            self.send_response(200)
            self.send_header("Content-Type", ctype + "; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            for k, v in (("Access-Control-Allow-Origin", "*"), ("Access-Control-Allow-Headers", "Authorization, Content-Type"),
                         ("Access-Control-Allow-Methods", "GET, POST, OPTIONS"), ("Access-Control-Max-Age", "86400")):  # 创作舱也能连它：网页是从别的地址过来的
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(data)

        def _send(self, body, ctype="application/json"):
            self._raw(body.encode("utf-8"), ctype)

        def _stream(self, text):
            """流式回应（创作舱写讲解、写歌词时要 stream: true）：把回话切成几段，一段一条 data:"""
            piece = lambda part: ("data: " + json.dumps({"id": "mock", "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": {"content": part}, "finish_reason": None}]}, ensure_ascii=False) + "\n\n").encode("utf-8")
            self._raw(b"".join(piece(text[i:i + 60]) for i in range(0, len(text), 60)) + b"data: [DONE]\n\n", "text/event-stream")

        def do_OPTIONS(self):  # noqa: N802  浏览器正式发请求之前先问一句
            self._send("")

        def do_GET(self):  # noqa: N802
            if self.path.startswith("/api/query"):
                from urllib.parse import parse_qs, urlparse
                ids = (parse_qs(urlparse(self.path).query).get("id_list") or ["2612.99999"])[0].split(",")
                self._send(atom(ids), "application/atom+xml")
            else:
                self._send("假的模型服务在跑。POST /v1/chat/completions", "text/plain")

        def do_POST(self):  # noqa: N802
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            if self.path.split("?")[0].endswith("/audio/speech"):  # 配音：回一段 WAV
                text = str(req.get("input") or "")
                secs = speech_seconds(text, fast)
                state["speech"].append({"text": text, "seconds": secs, "model": req.get("model"), "voice": req.get("voice")})
                return self._raw(wav_tone(secs), "audio/wav")
            msgs = req.get("messages") or []
            system = next((m.get("content") or "" for m in msgs if m.get("role") == "system"), "")
            users = [m.get("content") or "" for m in msgs if m.get("role") == "user"]
            state["calls"] += 1
            if "音乐人" in system:  # 创作舱「写歌词」
                state["last"] = "lyrics"
            elif "【宇宙狗 · 分镜画面】" in system:  # 创作舱「写每一镜的画面提示词」
                state["last"] = "shots"
            elif TAG_FACTS in system:
                state["last"] = "facts"
                state["facts"] = make_facts(next((u for u in users if "<<<论文>>>" in u), users[-1] if users else ""))  # 论文正文在某条用户消息里（重发时最后一条是「请重发」）
            else:
                state["last"] = "revise" if any(u.startswith("这一版没通过校验") for u in users) else "draft"  # 重发时最后一条是「请重发」，所以看的是有没有过退回
            if flaky and state["calls"] % 2 == 1:
                reply = "好的，我来写。先说说我的思路：这篇论文的核心是……（这不是 JSON）"
            elif state["last"] == "facts":
                reply = json.dumps(state["facts"], ensure_ascii=False)
            elif state["last"] == "lyrics":
                reply = json.dumps(make_episode({"facts": []}, broken=False)["lyrics"], ensure_ascii=False)
            elif state["last"] == "shots":
                reply = json.dumps({"shots": make_shots(users[-1] if users else "")}, ensure_ascii=False)
            else:
                reply = json.dumps(make_episode(state["facts"] or {"facts": []}, broken=state["last"] == "draft"), ensure_ascii=False)
            done = json.dumps({"id": "mock", "object": "chat.completion", "choices": [{"index": 0, "message": {"role": "assistant", "content": reply}, "finish_reason": "stop"}]}, ensure_ascii=False)
            if req.get("stream"):
                self._stream(reply)
            else:
                self._send(done)

    return ThreadingHTTPServer(("127.0.0.1", port), H), state


def main():
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8787
    srv, _ = make_server(port, flaky="--flaky" in sys.argv, fast="--fast" in sys.argv)
    if "--fast" in sys.argv:
        print("配音只有正常时长的 12%（--fast）", flush=True)
    print("假的模型服务开在 http://127.0.0.1:%d（Ctrl+C 停）" % port, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
