#!/usr/bin/env python3
"""宇宙狗 · 假的视频服务（不调视频模型，不联网，不花钱）

创作舱的「② 视频」怎么接视频模型，这里把两种接法的接口都照着真服务的样子实现了一遍。

直连视频模型（浏览器直接调，成片在页面里合成）：
    阿里云百炼 · 通义万相的形状
        POST /api/v1/services/aigc/video-generation/video-synthesis   提交一段画面，回任务号（必须带请求头 X-DashScope-Async: enable）
        GET  /api/v1/tasks/<任务号>                                     做到哪了：PENDING → RUNNING → SUCCEEDED / FAILED
        POST /api/v1/services/audio/tts/SpeechSynthesizer               配音：带 X-DashScope-SSE: enable 就把声音以 base64 随回应送来，
                                                                         不带就回一个文件地址
    硅基流动的形状（现在是 MiniMax 的视频模型：duration 5～15 秒、resolution、ratio）
        POST /v1/video/submit      提交一段画面，回 requestId
        POST /v1/video/status      做到哪了：InQueue → InProgress → Succeed / Failed
        GET  /v1/user/info         创作舱「测试连接」查余额用
    两家「生成」的短片都在 /__clips/<任务号>.webm（tools/test/sample.webm 那段样片），允许跨域读取：
        页面要把它画到画布上，才能和解说、字幕录成一条。
站点视频服务（视频 agent，接口约定见 tools/SCHEMA.md 第 7 节）：
    GET  /v1/models                 有哪些模型（创作舱的「测试连接」用）
    POST /v1/videos                 收下论文和写好的一集，建一个任务，回任务号
    GET  /v1/videos/<id>            任务进行到哪一步了（queued → in_progress → completed / failed）
    GET  /v1/videos/<id>/content    成片文件（tools/test/sample.webm）。取成片不看 Key：
                                   浏览器播视频时不会带请求头，任务号本身就是凭证

Key 都看请求头 Authorization: Bearer <key>，这里只认 test-video-key（不带、带错都回 401）。
想看别的样子，提交的时候带请求头 X-Mock: fast（一提交就做完）、fail（视频模型报错）、never（一直排队）。
启动时加 --fast 的话，所有任务都一提交就做完（在浏览器里把整条流程走一遍的时候省时间）。
/__jobs、/__clips 列出收到的任务（调试和自动测试用，不要放在真的服务上）。

用法：
    python3 tools/mock_video_agent.py --port 8788 --fast
    创作舱「视频生成模型」里：服务商选「阿里云百炼」或「硅基流动」，接口地址填 http://127.0.0.1:8788，API Key 填 test-video-key。
    走视频 agent 那条路：服务商选「自定义视频接口」，地址和 Key 同上。
这套接口的自动测试：python3 tools/test/video_agent_test.py
"""
import base64
import json
import os
import re
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
SAMPLE = os.path.join(HERE, "test", "sample.webm")  # 假的短片 / 成片
SAMPLE_SECONDS = 3  # 样片大概几秒
KEY = "test-video-key"
CLIP_WAIT = 3.0  # 直连的时候，一段画面要「做」几秒
CORS = (("Access-Control-Allow-Origin", "*"),
        ("Access-Control-Allow-Headers", "Authorization, Content-Type, X-DashScope-Async, X-DashScope-SSE, X-Cosmodog-LLM-Key, X-Cosmodog-LLM-Base, X-Cosmodog-LLM-Model, X-Mock"),
        ("Access-Control-Allow-Methods", "GET, POST, OPTIONS"),
        ("Access-Control-Max-Age", "86400"))


def iso(t):
    return datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------- 站点视频服务（视频 agent）：一个任务就是一条成片 ----------

def view(job, now=None):
    """任务现在什么样。假出片不真干活：全看它跑了多久，时间到了就算做完"""
    t = (now or time.time()) - job["created"]
    if job["mode"] == "never":
        return {"status": "queued", "progress": 0.0, "stage": "", "error": None}
    if job["mode"] == "fail" and t >= 3:
        return {"status": "failed", "progress": 0.3, "stage": "生成画面", "error": "视频模型报错：额度不足（insufficient_quota）"}
    if t < 1:
        return {"status": "queued", "progress": 0.0, "stage": "", "error": None}
    p = min(1.0, (t - 1) / max(0.5, job["secs"] - 1))
    if p >= 1:
        return {"status": "completed", "progress": 1.0, "stage": "", "error": None}
    n = job["scenes"]
    stage = ("写每一镜的画面提示词" if p < .2
             else "生成画面 · %d/%d 镜" % (min(n, int((p - .2) / .55 * n) + 1), n) if p < .75
             else "配音" if p < .85
             else "拼成一条视频")
    return {"status": "in_progress", "progress": round(p, 3), "stage": stage, "error": None}


def status_of(job):
    """GET /v1/videos/<id> 交回去的那一份"""
    v = view(job)
    out = {"id": job["id"], "object": "video", "model": job["model"] or "mock-video-1",
           "status": v["status"], "progress": v["progress"], "stage": v["stage"], "error": v["error"],
           "created_at": iso(job["created"]), "seconds": SAMPLE_SECONDS, "video_url": None, "poster_url": None, "expires_at": None}
    if v["status"] == "completed":
        out["video_url"] = "/v1/videos/%s/content" % job["id"]
        out["expires_at"] = iso(job["created"] + 7 * 86400)  # 假装成片只留 7 天，看看页面怎么显示
    return out


# ---------- 直连视频模型：一个任务就是一段画面 ----------

def clip_state(job, now=None):
    """一段画面现在什么样：(阶段, 进度 0~1)。阶段：queue / run / done / failed"""
    t = (now or time.time()) - job["created"]
    if job["mode"] == "never":
        return "queue", 0.0
    if job["mode"] == "fail" and t >= 1.5:
        return "failed", 0.5
    if job["mode"] == "fast":
        return "done", 1.0
    if t < 1:
        return "queue", 0.0
    if t < CLIP_WAIT:
        return "run", (t - 1) / (CLIP_WAIT - 1)
    return "done", 1.0


def clip_url(job):
    return "/__clips/%s.webm" % job["id"]


def dashscope_clip_view(job, now=None):
    """GET /api/v1/tasks/<id> 的样子"""
    stage, p = clip_state(job, now)
    out = {"task_id": job["id"], "task_status": {"queue": "PENDING", "run": "RUNNING", "done": "SUCCEEDED", "failed": "FAILED"}[stage],
           "submit_time": iso(job["created"]), "scheduled_time": iso(job["created"]), "end_time": iso(job["created"] + CLIP_WAIT) if stage in ("done", "failed") else "",
           "video_url": None, "code": None, "message": ""}
    if stage == "done":
        out["video_url"] = clip_url(job)
    if stage == "failed":
        out.update(code="DataInspectionFailed", message="Output video data inspection failed due to risky content.")
    return {"output": out, "usage": {"video_duration": job["want"], "video_ratio": "9:16", "video_count": 1}, "request_id": "req-" + job["id"]}


def siliconflow_clip_view(job):
    """POST /v1/video/status 的样子"""
    stage, _ = clip_state(job)
    out = {"status": {"queue": "InQueue", "run": "InProgress", "done": "Succeed", "failed": "Failed"}[stage], "reason": "", "results": None}
    if stage == "done":
        out["results"] = {"videos": [{"url": clip_url(job)}], "timings": {"inference": CLIP_WAIT}, "seed": 42}
    if stage == "failed":
        out["reason"] = "Model service overloaded"
    return out


def make_server(port=0, secs=8.0, fast=False):
    """起一个服务（port=0 随便挑个空端口；secs 是一条成片任务要「做」几秒；fast=True 所有任务一提交就做完）。返回 (服务, 状态字典)"""
    state = {"jobs": [], "clips": [], "speech": [], "lock": threading.Lock()}

    class H(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):  # 不往终端刷日志
            pass

        def _send(self, code, body, ctype="application/json", extra=()):
            data = body if isinstance(body, bytes) else body.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            for k, v in CORS + tuple(extra):  # 网页是从别的地址连过来的：每一条回应都要允许跨域
                self.send_header(k, v)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def _err(self, code, msg):
            self._send(code, json.dumps({"error": {"message": msg, "type": "invalid_request_error"}}, ensure_ascii=False))

        def _bearer(self):
            return (self.headers.get("Authorization") or "").replace("Bearer ", "", 1).strip()

        def _authed(self):
            return self.headers.get("Authorization") == "Bearer " + KEY

        def _body(self):
            try:
                return json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            except ValueError:
                return None

        def _sample(self):
            with open(SAMPLE, "rb") as f:
                return f.read()

        def _mode(self):
            mode = (self.headers.get("X-Mock") or "").strip().lower()
            return "fast" if fast and mode not in ("fail", "never") else mode

        def _new_clip(self, prompt, want, shape):
            with state["lock"]:
                job = {"id": "clip_%d" % (len(state["clips"]) + 1), "created": time.time(), "mode": self._mode(), "shape": shape, "prompt": prompt, "want": want, "request": self.cur_body}
                state["clips"].append(job)
            return job

        def _clip(self, cid):
            return next((j for j in state["clips"] if j["id"] == cid), None)

        def do_OPTIONS(self):  # noqa: N802  浏览器正式发请求之前先问一句
            self._send(204, b"")

        def do_GET(self):  # noqa: N802
            path = urlparse(self.path).path
            if path == "/__jobs":
                with state["lock"]:
                    self._send(200, json.dumps([dict(id=j["id"], title=j["title"], scenes=j["scenes"], mode=j["mode"], llm_key=j["llm_key"], **view(j)) for j in state["jobs"]], ensure_ascii=False))
                return
            if path == "/__clips":
                with state["lock"]:
                    self._send(200, json.dumps([dict(id=j["id"], shape=j["shape"], prompt=j["prompt"], want=j["want"], mode=j["mode"], stage=clip_state(j)[0], parameters=(j["request"].get("parameters") or {}) if j["shape"] == "dashscope" else {k: j["request"].get(k) for k in ("resolution", "ratio", "duration")}) for j in state["clips"]], ensure_ascii=False))
                return
            m = re.match(r"^/__(clips|tts)/([^/]+)\.(webm|wav)$", path)
            if m:  # 生成的短片 / 配音文件：不看 Key（真服务的文件地址自带签名），但必须允许跨域
                if m.group(1) == "clips":
                    job = self._clip(m.group(2))
                    if not job:
                        self._err(404, "找不到这段画面：%s" % m.group(2))
                        return
                    if clip_state(job)[0] != "done":
                        self._err(409, "这段画面还没做完")
                        return
                    try:
                        data = self._sample()
                    except OSError:
                        self._err(404, "样片不在：%s" % SAMPLE)
                        return
                    self._send(200, data, "video/webm", (("Content-Disposition", 'inline; filename="%s.webm"' % job["id"]), ("Accept-Ranges", "bytes")))
                else:
                    wav = next((s["wav"] for s in state["speech"] if s["id"] == m.group(2)), None)
                    if not wav:
                        self._err(404, "找不到这段配音：%s" % m.group(2))
                        return
                    self._send(200, wav, "audio/wav")
                return
            # —— 百炼的形状：问任务 ——
            if path.startswith("/api/v1/tasks/"):
                if not self._authed():
                    self._send(401, json.dumps({"code": "InvalidApiKey", "message": "Invalid API-key provided.", "request_id": "req-x"}, ensure_ascii=False))
                    return
                job = self._clip(path.rsplit("/", 1)[1])
                if not job:  # 真服务对不存在的任务号也是回 400 带一个 code
                    self._send(400, json.dumps({"code": "InvalidParameter", "message": "Task not found: %s" % path.rsplit("/", 1)[1], "request_id": "req-x"}, ensure_ascii=False))
                    return
                self._send(200, json.dumps(dashscope_clip_view(job), ensure_ascii=False))
                return
            # —— 硅基流动的形状：账户 ——
            if path == "/v1/user/info":
                if not self._authed():
                    self._send(401, "Invalid token", "text/plain")
                    return
                self._send(200, json.dumps({"code": 20000, "message": "OK", "status": True, "data": {"id": "mock", "name": "mock-user", "balance": "12.50", "totalBalance": "12.50", "status": "normal"}}))
                return
            # —— 视频 agent 的形状 ——
            m = re.match(r"^/v1/videos/([^/]+)(/content)?$", path)
            if m and m.group(2) and not self._authed():
                pass  # 取成片不看 Key：浏览器播视频时不会带请求头，任务号本身就是凭证
            elif not self._authed():
                self._err(401, "没带 Key，或者 Key 不对（参考实现只认 Bearer %s）" % KEY)
                return
            if path == "/v1/models":
                self._send(200, json.dumps({"object": "list", "data": [{"id": "mock-video-1", "object": "model"}]}))
                return
            if not m:
                self._err(404, "没有这个接口：" + path)
                return
            job = next((j for j in state["jobs"] if j["id"] == m.group(1)), None)
            if not job:
                self._err(404, "找不到这个任务：%s" % m.group(1))
                return
            if not m.group(2):
                self._send(200, json.dumps(status_of(job), ensure_ascii=False))
                return
            if view(job)["status"] != "completed":
                self._err(409, "这个任务还没做完（%s）" % view(job)["status"])
                return
            try:
                data = self._sample()
            except OSError:
                self._err(404, "样片不在：%s" % SAMPLE)
                return
            self._send(200, data, "video/webm", (("Content-Disposition", 'inline; filename="cosmodog-sample.webm"'), ("Accept-Ranges", "bytes")))

        def do_POST(self):  # noqa: N802
            path = urlparse(self.path).path
            body = self._body()
            self.cur_body = body or {}
            # —— 百炼的形状：提交一段画面 ——
            if path == "/api/v1/services/aigc/video-generation/video-synthesis":
                if not self._authed():
                    self._send(401, json.dumps({"code": "InvalidApiKey", "message": "Invalid API-key provided.", "request_id": "req-x"}, ensure_ascii=False))
                    return
                if body is None:
                    self._send(400, json.dumps({"code": "InvalidParameter", "message": "The request body is not valid JSON."}, ensure_ascii=False))
                    return
                if (self.headers.get("X-DashScope-Async") or "").lower() != "enable":
                    self._send(400, json.dumps({"code": "InvalidParameter", "message": "Header X-DashScope-Async must be enable for video synthesis."}, ensure_ascii=False))
                    return
                prompt = str(((body or {}).get("input") or {}).get("prompt") or "")
                if not prompt.strip():
                    self._send(400, json.dumps({"code": "InvalidParameter", "message": "input.prompt is required."}, ensure_ascii=False))
                    return
                job = self._new_clip(prompt, int(((body or {}).get("parameters") or {}).get("duration") or 5), "dashscope")
                self._send(200, json.dumps({"output": {"task_status": "PENDING", "task_id": job["id"]}, "request_id": "req-" + job["id"]}, ensure_ascii=False))
                return
            # —— 百炼的形状：配音 ——
            if path == "/api/v1/services/audio/tts/SpeechSynthesizer":
                if not self._authed():
                    self._send(401, json.dumps({"code": "InvalidApiKey", "message": "Invalid API-key provided.", "request_id": "req-x"}, ensure_ascii=False))
                    return
                text = str(((body or {}).get("input") or {}).get("text") or "")
                if not text:
                    self._send(400, json.dumps({"code": "InvalidParameter", "message": "input.text is required."}, ensure_ascii=False))
                    return
                import mock_llm
                sid = "tts_%d" % (len(state["speech"]) + 1)
                wav = mock_llm.wav_tone(mock_llm.speech_seconds(text))
                state["speech"].append({"id": sid, "text": text, "wav": wav, "sse": "enable" == (self.headers.get("X-DashScope-SSE") or "").lower()})
                if "enable" == (self.headers.get("X-DashScope-SSE") or "").lower():
                    event = {"output": {"finish_reason": "stop", "audio": {"data": base64.b64encode(wav).decode("ascii")}}, "usage": {"characters": len(text)}, "request_id": "req-" + sid}
                    self._send(200, "id: 1\nevent: result\ndata: " + json.dumps(event) + "\n\n", "text/event-stream")
                else:
                    self._send(200, json.dumps({"output": {"finish_reason": "stop", "audio": {"url": "http://127.0.0.1:%d/__tts/%s.wav" % (self.server.server_address[1], sid), "expires_at": iso(time.time() + 86400)}}, "usage": {"characters": len(text)}, "request_id": "req-" + sid}, ensure_ascii=False))
                return
            # —— 硅基流动的形状：提交一段画面、问进度 ——
            if path == "/v1/video/submit":
                if not self._authed():
                    self._send(401, "Invalid token", "text/plain")
                    return
                if body is None:
                    self._send(400, json.dumps({"code": 20012, "message": "Invalid request body", "data": None}))
                    return
                prompt = str((body or {}).get("prompt") or "")
                if not prompt.strip():
                    self._send(400, json.dumps({"code": 20012, "message": "prompt is required", "data": None}, ensure_ascii=False))
                    return
                job = self._new_clip(prompt, int((body or {}).get("duration") or 5), "siliconflow")
                self._send(200, json.dumps({"requestId": job["id"]}))
                return
            if path == "/v1/video/status":
                if not self._authed():
                    self._send(401, "Invalid token", "text/plain")
                    return
                rid = str((body or {}).get("requestId") or "")
                job = self._clip(rid)
                if not job:
                    self._send(200, json.dumps({"status": "Failed", "reason": "requestId not found: %s" % rid, "results": None}, ensure_ascii=False))
                    return
                self._send(200, json.dumps(siliconflow_clip_view(job), ensure_ascii=False))
                return
            # —— 视频 agent 的形状：提交一条成片任务 ——
            if path != "/v1/videos":
                self._err(404, "没有这个接口：" + path)
                return
            if not self._authed():
                self._err(401, "没带 Key，或者 Key 不对（参考实现只认 Bearer %s）" % KEY)
                return
            if int(self.headers.get("Content-Length") or 0) > 8 * 1024 * 1024:
                self._err(413, "请求太大了")
                return
            if body is None:
                self._err(400, "请求的内容不是 JSON")
                return
            ep = ((body.get("cosmodog") or {}).get("episode")) or {}
            if not ep.get("scenes"):
                self._err(400, "cosmodog.episode.scenes 是空的：先让文本模型把讲解写好再提交")
                return
            with state["lock"]:
                job = {"id": "vid_%d" % (len(state["jobs"]) + 1), "created": time.time(), "mode": self._mode(),
                       "secs": 3.0 if self._mode() == "fast" else secs, "model": body.get("model") or "", "scenes": len(ep["scenes"]),
                       "title": ep.get("title_zh") or "", "llm_key": bool(self.headers.get("X-Cosmodog-LLM-Key")), "request": body}
                state["jobs"].append(job)
            self._send(200, json.dumps(status_of(job), ensure_ascii=False))

    return ThreadingHTTPServer(("127.0.0.1", port), H), state


def main():
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8788
    srv, _ = make_server(port, fast="--fast" in sys.argv)
    print("假的视频服务开在 http://127.0.0.1:%d（Ctrl+C 停）%s" % (port, "，所有任务一提交就做完（--fast）" if "--fast" in sys.argv else ""), flush=True)
    print("创作舱里这样填：接口地址 http://127.0.0.1:%d，API Key 填 %s（服务商选百炼、硅基流动、自定义视频接口都行）" % (port, KEY), flush=True)
    if not os.path.exists(SAMPLE):
        print("注意：样片不在 %s，取片会回 404" % SAMPLE, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
