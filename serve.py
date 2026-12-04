#!/usr/bin/env python3
"""PaperReel 本地服务（零依赖，Python 3.8+ 标准库）

作用：
  1) 以静态服务器方式提供 Demo（避免 file:// 下的若干浏览器限制）
  2) /api/arxiv?id=<编号或链接>  代理 arXiv 元数据（arXiv 不允许浏览器跨域直连）

用法：
  python3 serve.py            # http://127.0.0.1:8765
  python3 serve.py 9000       # 指定端口

来源说明：请求处理部分（Handler 的构造 / no-store 头 / JSON 响应 / 路由分发）
改写自 daily-paper-reader 的 src/local_debug_server.py；arXiv 解析沿用其
src/6.generate_docs.py 解析 Atom feed 的做法（MIT License, Copyright (c) 2026 ziwenhahaha）。
"""
import json
import re
import sys
import urllib.parse
import urllib.request
import webbrowser
import xml.etree.ElementTree as ET
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NS = {"a": "http://www.w3.org/2005/Atom"}


def fetch_arxiv(query: str) -> dict:
    q = (query or "").strip()
    m = re.search(r"(\d{4}\.\d{4,5})(v\d+)?", q)
    if m:
        search = "id_list=" + urllib.parse.quote(m.group(1) + (m.group(2) or ""))
    else:
        search = "search_query=" + urllib.parse.quote("all:" + q) + "&max_results=1"
    url = f"http://export.arxiv.org/api/query?{search}"
    req = urllib.request.Request(url, headers={"User-Agent": "paperreel-demo/0.1"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
    root = ET.fromstring(raw)
    entry = root.find("a:entry", NS)
    if entry is None or not (entry.find("a:title", NS) is not None and entry.find("a:title", NS).text or "").strip():
        raise ValueError("没有找到这篇论文")
    paper_id = entry.find("a:id", NS).text.split("/abs/")[-1]
    return {
        "id": paper_id,
        "title": " ".join(entry.find("a:title", NS).text.split()),
        "summary": " ".join(entry.find("a:summary", NS).text.split()),
        "authors": [a.find("a:name", NS).text for a in entry.findall("a:author", NS)],
        "published": entry.find("a:published", NS).text,
        "cats": [c.get("term") for c in entry.findall("a:category", NS)],
        "pdf": "https://arxiv.org/pdf/" + paper_id,
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/arxiv":
            try:
                self._json(200, fetch_arxiv(urllib.parse.parse_qs(parsed.query).get("id", [""])[0]))
            except Exception as e:  # noqa: BLE001
                self._json(400, {"error": f"arXiv 读取失败：{e}"})
            return
        if parsed.path == "/api/health":
            self._json(200, {"ok": True})
            return
        super().do_GET()

    def log_message(self, fmt, *args):  # 安静一点
        if "/api/" in (args[0] if args else ""):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}/"
    print(f"PaperReel 已启动：{url}   （Ctrl+C 退出）")
    try:
        webbrowser.open(url)
    except Exception:  # noqa: BLE001
        pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
