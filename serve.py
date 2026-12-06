#!/usr/bin/env python3
"""宇宙狗 · 论文串烧 —— 本地预览服务（零依赖，Python 3.8+ 标准库）

页面本身是纯静态的，放到任何静态托管（GitHub Pages / Nginx / 对象存储）都能直接用。
这里只是在本地起一个带 no-store 头的静态服务器，改完刷新即见。

用法：
  python3 serve.py              # http://127.0.0.1:8765 ，并自动打开浏览器
  python3 serve.py 9000         # 指定端口
  python3 serve.py 9000 --no-open
"""
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TYPES = {
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".webmanifest": "application/manifest+json",
    ".json": "application/json",
    ".woff2": "font/woff2",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
}


class Server(ThreadingHTTPServer):
    # 页面会并发拉取十来个文件；Python 默认的监听队列只有 5，偶发会丢连接导致脚本没加载上
    request_queue_size = 128
    daemon_threads = True
    allow_reuse_address = True


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):  # 安静一点：只打印非 200 的请求
        if args and str(args[1])[0] != "2":
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass # 客户端中途断开（刷新 / 关闭页面），不用打印堆栈


def main():
    argv = [a for a in sys.argv[1:] if not a.startswith("--")]
    port = int(argv[0]) if argv else 8765
    srv = Server(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}/"
    print(f"宇宙狗已启动：{url}   （Ctrl+C 退出）", flush=True)
    if "--no-open" not in sys.argv:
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
