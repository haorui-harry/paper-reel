#!/usr/bin/env python3
"""假视频服务的自动测试（不联网、不用 Key）

对着参考实现（tools/mock_video_agent.py）把两种接法的接口都走一遍。先是视频 agent 的约定：
  1. 没带 Key、Key 不对 → 401；讲解是空的 → 400
  2. 正常提交 → 拿到任务号 → 进度一路涨上去、阶段的一句话跟着变 → completed，带成片地址
  3. 取片：是一段能播的视频文件（WebM 的文件头），大小和样片一致；没做完的时候取不到（409）
  4. 失败的样子：视频模型报错 → failed + 一句原因；一直排队 → 一直是 queued
  5. /v1/models 能列出模型；查一个不存在的任务 → 404；预检（OPTIONS）放行浏览器要带的请求头
  6. 每一条回应都允许跨域（网页是从别的地址连过来的，成片还要能下载）
再是浏览器直连视频模型的两家（照着真服务的形状）：
  7. 百炼 · 通义万相：Key、X-DashScope-Async、提交 → PENDING → RUNNING → SUCCEEDED → 短片允许跨域读取、失败的样子、测试连接
  8. 硅基流动：Key、提交 → InQueue → InProgress → Succeed、查余额
  9. 配音（百炼的形状）：开着 SSE 声音随回应送来、不开回文件地址，长短按字数算

    python3 tools/test/video_agent_test.py
"""
import base64
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, TOOLS)
import mock_video_agent as va  # noqa: E402

BODY = {"model": "mock-video-1", "prompt": "一篇假论文\n开场\n结尾", "seconds": 61, "size": "720x1280",
        "cosmodog": {"format": "cosmodog-video", "version": 1, "style": "深色科幻",
                     "paper": {"title": "A Mock Paper", "arxiv": "2612.99999"},
                     "episode": {"title_zh": "一篇假论文", "scenes": [{"t": "hook", "n": "开场", "v": {"lines": ["一"]}}, {"t": "outro", "n": "结尾", "v": {}}]}}}
# 直连的时候，页面发给两家的请求长这样
DS_BODY = {"model": "wan2.7-t2v", "input": {"prompt": "电影感写意空镜：许多束光汇聚到一处，像注意力", "negative_prompt": "文字, 字幕"},
           "parameters": {"resolution": "720P", "ratio": "9:16", "duration": 8}}
SF_BODY = {"model": "MiniMaxAI/MiniMax-H3", "prompt": "电影感写意空镜：一束光缓缓汇聚", "duration": 8, "resolution": "768p", "ratio": "9:16"}


def one(name, ok, detail=""):
    print("%s %s%s" % ("✓" if ok else "✗", name, "" if ok else "  → " + str(detail)[:300]))
    return 0 if ok else 1


def call(base, method, path, key=va.KEY, body=None, headers=None):
    """发一个请求，返回 (状态码, 回应头, 回应正文)"""
    req = urllib.request.Request(base + path, data=json.dumps(body).encode("utf-8") if body is not None else None, method=method)
    if key:
        req.add_header("Authorization", "Bearer " + key)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


def get_json(base, path, **kw):
    code, head, body = call(base, "GET", path, **kw)
    return code, head, json.loads(body.decode("utf-8"))


def main():
    if not os.path.exists(va.SAMPLE):
        print("缺少样片 %s：先用浏览器录一小段放进去（见 tools/SCHEMA.md 第 7 节）" % va.SAMPLE)
        return 1
    with open(va.SAMPLE, "rb") as f:
        sample = f.read()
    srv, state = va.make_server(secs=4.0)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % srv.server_address[1]
    bad = 0
    try:
        # 1 钥匙和内容不对的时候
        code, _, body = call(base, "POST", "/v1/videos", key="", body=BODY)
        bad += one("1a 没带 Key → 401", code == 401, body)
        code, _, body = call(base, "POST", "/v1/videos", key="wrong-key", body=BODY)
        bad += one("1b Key 不对 → 401，并说明是 Key 的问题", code == 401 and "Key" in body.decode("utf-8"), body)
        empty = json.loads(json.dumps(BODY))
        empty["cosmodog"]["episode"]["scenes"] = []
        code, _, body = call(base, "POST", "/v1/videos", body=empty)
        bad += one("1c 讲解是空的 → 400，并说明要先写讲解", code == 400 and "scenes" in body.decode("utf-8"), body)
        code, _, body = call(base, "GET", "/v1/models", key="")
        bad += one("1d 没带 Key 查模型 → 401", code == 401, body)

        # 2 正常提交，然后盯着它做完
        code, head, d = call(base, "POST", "/v1/videos", body=BODY, headers={"X-Mock": "fast"})
        d = json.loads(d.decode("utf-8"))
        bad += one("2a 提交 → 200，拿到任务号和最初的状态", code == 200 and d.get("id", "").startswith("vid_") and d.get("status") in ("queued", "in_progress") and d.get("object") == "video", d)
        vid = d["id"]
        _, _, jobs = get_json(base, "/__jobs", key="")
        j = jobs[-1]
        bad += one("2b agent 收到了讲解和论文：标题、镜数、画面风格", j["title"] == "一篇假论文" and j["scenes"] == 2 and j["mode"] == "fast", j)
        bad += one("2c agent 记下了模型名；没带文本模型的 Key 就不假装收到了", d["model"] == "mock-video-1" and j["llm_key"] is False, d)
        code, _, before = call(base, "GET", "/v1/videos/" + vid + "/content")
        bad += one("2d 还没做完就取片 → 409", code == 409, before)
        seen, stages, last_p, back, t0 = [], [], -1.0, None, time.time()
        while time.time() - t0 < 20:
            code, _, cur = get_json(base, "/v1/videos/" + vid)
            seen.append(cur["status"])
            stages.append(cur.get("stage") or "")
            if cur["progress"] < last_p - 1e-9:
                back = (last_p, cur["progress"])
            last_p = cur["progress"]
            if cur["status"] == "completed":
                break
            time.sleep(0.4)
        bad += one("2e 进度从排队走到做完，用的时间合理", "queued" in seen and "in_progress" in seen and seen[-1] == "completed" and 3.0 <= time.time() - t0 < 12, (seen, round(time.time() - t0, 1)))
        bad += one("2f 进度一路涨到 1", last_p == 1.0, last_p)
        bad += one("2g 进度不会倒退", back is None, back)
        bad += one("2h 阶段的一句话跟着变：写提示词 → 生成画面 → 配音 → 拼视频", len([s for s in set(stages) if s]) >= 4 and any("生成画面" in s for s in stages), sorted(set(stages)))
        bad += one("2i 做完的回应里有成片地址、时长和到期时间", cur.get("video_url") and cur.get("seconds", 0) > 0 and cur.get("expires_at") and cur.get("error") is None, cur)

        # 3 取片
        code, chead, data = call(base, "GET", cur["video_url"])
        bad += one("3a 按成片地址取片 → 200，是一段 WebM，大小和样片一致", code == 200 and data[:4] == b"\x1a\x45\xdf\xa3" and len(data) == len(sample) and "video/webm" in chead.get("Content-Type", ""), (code, chead.get("Content-Type"), len(data), len(sample)))
        code, _, data2 = call(base, "GET", "/v1/videos/%s/content" % vid)
        bad += one("3b 不看成片地址，直接按约定的路径取片也行", code == 200 and data2 == sample, code)
        code, _, data3 = call(base, "GET", "/v1/videos/%s/content" % vid, key="")
        bad += one("3c 取成片不用带 Key（浏览器播视频时不带请求头）", code == 200 and data3 == sample, code)

        # 4 失败的样子
        code, _, d = call(base, "POST", "/v1/videos", body=BODY, headers={"X-Mock": "fail"})
        fid = json.loads(d.decode("utf-8"))["id"]
        time.sleep(3.6)
        _, _, cur = get_json(base, "/v1/videos/" + fid)
        bad += one("4a 视频模型报错 → failed，带一句原因", cur["status"] == "failed" and "额度不足" in (cur.get("error") or ""), cur)
        code, _, d = call(base, "POST", "/v1/videos", body=BODY, headers={"X-Mock": "never"})
        nid = json.loads(d.decode("utf-8"))["id"]
        time.sleep(1.6)
        _, _, cur = get_json(base, "/v1/videos/" + nid)
        bad += one("4b 一直排队 → 还是 queued，进度是 0", cur["status"] == "queued" and cur["progress"] == 0, cur)

        # 5 其它接口
        _, _, models = get_json(base, "/v1/models")
        bad += one("5a /v1/models 列出模型", any(m.get("id") == "mock-video-1" for m in models.get("data", [])), models)
        code, _, _ = call(base, "GET", "/v1/videos/vid_nope")
        bad += one("5b 查一个不存在的任务 → 404", code == 404, code)
        code, head, _ = call(base, "OPTIONS", "/v1/videos", key="")
        allow = head.get("Access-Control-Allow-Headers", "")
        bad += one("5c 预检放行：允许跨域，带上 Key 和文本模型的请求头", code == 204 and head.get("Access-Control-Allow-Origin") == "*" and "Authorization" in allow and "X-Cosmodog-LLM-Key" in allow, (code, head.get("Access-Control-Allow-Origin"), allow))

        # 6 跨域：网页是从别的地址连过来的，状态要能读，成片要能下载
        _, shead, _ = call(base, "GET", "/v1/videos/" + vid)
        bad += one("6a 状态和成片的回应都带跨域许可（成片要能下载）", shead.get("Access-Control-Allow-Origin") == "*" and chead.get("Access-Control-Allow-Origin") == "*", (shead.get("Access-Control-Allow-Origin"), chead.get("Access-Control-Allow-Origin")))

        # 7 直连 · 百炼的形状
        ds = "/api/v1/services/aigc/video-generation/video-synthesis"
        code, _, body = call(base, "POST", ds, key="", body=DS_BODY)
        bad += one("7a 没带 Key → 401，带着百炼的 code", code == 401 and json.loads(body)["code"] == "InvalidApiKey", body)
        code, _, body = call(base, "POST", ds, body=DS_BODY)
        bad += one("7b 没带 X-DashScope-Async → 400，说明要带哪个请求头", code == 400 and "X-DashScope-Async" in json.loads(body)["message"], body)
        code, _, body = call(base, "POST", ds, body=DS_BODY, headers={"X-DashScope-Async": "enable"})
        d = json.loads(body)
        bad += one("7c 提交一段画面 → 任务号，一开始是 PENDING", code == 200 and d["output"]["task_status"] == "PENDING" and d["output"]["task_id"].startswith("clip_"), d)
        cid = d["output"]["task_id"]
        seen, t0 = [], time.time()
        while time.time() - t0 < 10:
            _, _, cur = get_json(base, "/api/v1/tasks/" + cid)
            seen.append(cur["output"]["task_status"])
            if cur["output"]["video_url"]:
                break
            time.sleep(0.4)
        bad += one("7d 进度：PENDING → RUNNING → SUCCEEDED，带着短片的地址", "PENDING" in seen and "RUNNING" in seen and seen[-1] == "SUCCEEDED" and cur["output"]["video_url"].startswith("/__clips/"), seen)
        code, vhead, data = call(base, "GET", cur["output"]["video_url"], key="")
        bad += one("7e 短片取得回来、允许跨域（页面要把它画到画布上）", code == 200 and data[:4] == b"\x1a\x45\xdf\xa3" and vhead.get("Access-Control-Allow-Origin") == "*", (code, vhead.get("Access-Control-Allow-Origin")))
        code, _, body = call(base, "POST", ds, body=DS_BODY, headers={"X-DashScope-Async": "enable", "X-Mock": "fail"})
        fid = json.loads(body)["output"]["task_id"]
        time.sleep(2.2)
        _, _, cur = get_json(base, "/api/v1/tasks/" + fid)
        bad += one("7f 视频模型报错 → FAILED，带着 code 和一句原因", cur["output"]["task_status"] == "FAILED" and cur["output"]["message"] and not cur["output"]["video_url"], cur)
        code, _, body = call(base, "GET", "/api/v1/tasks/cosmodog-test")
        bad += one("7g 问一个不存在的任务 → 400 带 code（页面靠「不是 401」判断 Key 是通的）", code == 400 and json.loads(body)["code"] == "InvalidParameter", (code, body))
        _, _, clips = get_json(base, "/__clips", key="")
        bad += one("7h 服务端收到的画面描述和想要几秒", any("注意力" in c["prompt"] and c["want"] == 8 for c in clips), clips)
        code, head, _ = call(base, "OPTIONS", ds, key="")
        bad += one("7i 预检放行百炼要带的请求头", code == 204 and "X-DashScope-Async" in head.get("Access-Control-Allow-Headers", ""), head.get("Access-Control-Allow-Headers"))

        # 8 直连 · 硅基流动的形状
        code, _, body = call(base, "POST", "/v1/video/submit", key="", body=SF_BODY)
        bad += one("8a 没带 Key → 401", code == 401, (code, body))
        code, _, body = call(base, "POST", "/v1/video/submit", body=SF_BODY)
        rid = json.loads(body).get("requestId", "")
        bad += one("8b 提交一段画面 → requestId", code == 200 and rid.startswith("clip_"), body)
        seen, t0 = [], time.time()
        while time.time() - t0 < 10:
            code, _, body = call(base, "POST", "/v1/video/status", body={"requestId": rid})
            cur = json.loads(body)
            seen.append(cur["status"])
            if cur["status"] in ("Succeed", "Failed"):
                break
            time.sleep(0.4)
        bad += one("8c 进度：InQueue → InProgress → Succeed，results.videos 里有地址", "InQueue" in seen and "InProgress" in seen and cur["status"] == "Succeed" and cur["results"]["videos"][0]["url"].startswith("/__clips/"), seen)
        code, _, body = call(base, "GET", "/v1/user/info")
        bad += one("8d 查余额（测试连接用）", code == 200 and json.loads(body).get("data", {}).get("balance") == "12.50", body)
        code, _, _ = call(base, "GET", "/v1/user/info", key="")
        bad += one("8e 没带 Key 查余额 → 401", code == 401, code)
        code, _, body = call(base, "POST", "/v1/video/status", body={"requestId": "clip_nope"})
        bad += one("8f 问一个不存在的任务 → Failed，带着原因", code == 200 and json.loads(body)["status"] == "Failed", body)
        _, _, clips = get_json(base, "/__clips", key="")
        bad += one("8g 服务端收到的时长和比例", any(c["shape"] == "siliconflow" and c["want"] == 8 and c["parameters"] == {"resolution": "768p", "ratio": "9:16", "duration": 8} for c in clips), clips)

        # 9 配音（百炼的形状）
        tts = "/api/v1/services/audio/tts/SpeechSynthesizer"
        text = "这是一段用来测试的解说，数一数一共多长。"
        code, _, body = call(base, "POST", tts, body={"model": "qwen3-tts-flash", "input": {"text": text, "voice": "Cherry", "format": "mp3"}}, headers={"X-DashScope-SSE": "enable"})
        b64 = "".join(json.loads(line[5:].strip())["output"]["audio"]["data"] for line in body.decode("utf-8").split("\n") if line.startswith("data:"))
        wav = base64.b64decode(b64) if b64 else b""
        want = len(text) / 4.4
        bad += one("9a 开着 SSE：声音以 base64 随回应送来，是一段 WAV，长短按字数算（每秒 4.4 个字）", code == 200 and wav[:4] == b"RIFF" and abs(len(wav[44:]) / 2 / 8000 - want) < 0.3, (code, len(wav), want))
        code, _, body = call(base, "POST", tts, body={"model": "qwen3-tts-flash", "input": {"text": "不开流式", "voice": "Cherry"}})
        url = json.loads(body)["output"]["audio"]["url"]
        code, whead, data = call(base, "GET", urlparse(url).path, key="")
        bad += one("9b 不开 SSE：回一个文件地址，取得回来、允许跨域", code == 200 and data[:4] == b"RIFF" and whead.get("Access-Control-Allow-Origin") == "*", (code, whead.get("Access-Control-Allow-Origin")))
        code, _, body = call(base, "POST", tts, key="", body={"input": {"text": "x"}})
        bad += one("9c 没带 Key → 401", code == 401, code)
    finally:
        srv.shutdown()
        srv.server_close()
    print("\n接口测试%s。" % ("全部通过" if not bad else "有 %d 项没通过" % bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
