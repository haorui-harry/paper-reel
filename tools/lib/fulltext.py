"""宇宙狗 · 取论文全文（只用标准库）

arXiv 的论文大多数有官方的 HTML 版（arxiv.org/html/<编号>），老的论文有 ar5iv 的转换版。
先取官方 HTML，看它全不全（有没有参考文献一节）；不全或没有，再取 ar5iv 的，哪个长用哪个；
都不行（装了 pdftotext 的话）再从 PDF 抽；都不行就只用摘要。
拿到 HTML 之后转成纯文本：公式用它的 LaTeX 原文（alttext），参考文献和页眉页脚不要
（里面的年份、编号会干扰数字核对）。
"""
import os
import re
import shutil
import subprocess
import urllib.error
import urllib.request
from html.parser import HTMLParser

UA = "cosmodog-paper2script/1.0"
BLOCK = set(("p", "div", "section", "article", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ul", "ol", "table", "tr", "figure", "figcaption", "blockquote", "pre", "dl", "dt", "dd"))
SKIP_TAGS = set(("script", "style", "noscript", "nav", "header", "footer", "button", "form", "svg"))
SKIP_CLASS = ("ltx_bibliography", "ltx_page_footer", "ltx_page_header", "ltx_page_navbar", "ltx_TOC", "ltx_role_refnum", "front-matter", "ltx_note_content" )


class _Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.skiptag = [], 0, ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class") or ""
        if self.skip:
            if tag == self.skiptag:
                self.skip += 1
            return
        if tag in SKIP_TAGS or any(c in cls for c in SKIP_CLASS):
            self.skip, self.skiptag = 1, tag
            return
        if tag == "math":  # 公式：只要它的 LaTeX 原文，不要 MathML 里拆开的符号
            self.out.append(" " + (a.get("alttext") or "") + " ")
            self.skip, self.skiptag = 1, tag
            return
        if tag in BLOCK or tag == "br":
            self.out.append("\n")
        elif tag in ("td", "th"):
            self.out.append(" | ")

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skiptag:
                self.skip -= 1
            return
        if tag in BLOCK:
            self.out.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def html_to_text(html):
    """HTML → 纯文本（一段一行）"""
    p = _Text()
    p.feed(html)
    text = "".join(p.out)
    text = re.sub(r"[ \t\r\f\v\u00a0]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    lines = [ln for ln in text.split("\n") if not _BOILER.match(ln)]  # 页眉、版权声明、没展开的 LaTeX 宏
    return re.sub(r"\n{2,}", "\n", "\n".join(lines)).strip()


_BOILER = re.compile(r"^(Skip to main content|License:|arXiv:\d{4}\.\d{4,5}|\\[A-Za-z]+\s*$|Download to read the full article|We value your privacy|Cookie|This paper has been|HTML is not available|Sign up|Subscribe|Open access|Reviewed by|Preprint|\[v\d\])", re.I)


_LAST = [0.0]


def http_get(url, timeout=60):
    """取一个网址；返回 (内容, 最终地址)。arXiv 要求别连得太紧：两次请求之间至少隔 3 秒"""
    import time
    wait = 3.0 - (time.time() - _LAST[0])
    if wait > 0:
        time.sleep(wait)
    _LAST[0] = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.geturl()


def is_paper_html(html):
    return bool(re.search(r'ltx_page_main|ltx_document|ltx_abstract|<article', html or ""))


SOURCES = ("https://arxiv.org/html/%s", "https://ar5iv.labs.arxiv.org/html/%s")


def fetch_html(arxiv_id, log=None, skip=()):
    """试各个 HTML 来源。返回 [(html, 来源地址)]。skip：已经试过的地址就不试了"""
    aid = re.sub(r"v\d+$", "", arxiv_id)
    out = []
    for tpl in SOURCES:
        url = tpl % aid
        if any(url.startswith(x) for x in skip):
            continue
        try:
            data, final = http_get(url)
        except Exception as e:  # noqa: BLE001
            if log:
                log("    %s 没取到：%s" % (url, e))
            continue
        html = data.decode("utf-8", "replace")
        if is_paper_html(html) and not re.search(r"/abs/%s" % re.escape(aid), final):
            out.append((html, url))
        elif log:
            log("    %s 不是论文正文（跳到了摘要页）" % url)
    return out


def html_complete(html):
    """这份 HTML 里有没有参考文献：有的话就是整篇论文（arXiv 自带的 HTML 有时只有前几节）"""
    return bool(re.search("ltx_bibliography|class=\"[^\"]*bibliography|<section[^>]*\\bbibliography", html or ""))


def fetch_pdf_text(arxiv_id, log=None):
    """装了 pdftotext（poppler）的话，从 PDF 抽文字"""
    exe = shutil.which("pdftotext")
    if not exe:
        return None
    try:
        data, _ = http_get("https://arxiv.org/pdf/%s" % re.sub(r"v\d+$", "", arxiv_id))
    except Exception as e:  # noqa: BLE001
        if log:
            log("    PDF 没取到：%s" % e)
        return None
    try:
        r = subprocess.run([exe, "-", "-"], input=data, capture_output=True, timeout=120)
    except Exception as e:  # noqa: BLE001
        if log:
            log("    pdftotext 跑不了：%s" % e)
        return None
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 and len(r.stdout) > 2000 else None


def fulltext(arxiv_id, cache_dir=None, log=None, refresh=False):
    """论文全文。返回 { text, how, complete, path }：how 是 html / html-ar5iv / pdf / none，
    complete 是不残缺（HTML 里带参考文献；缓存文件第一行末尾带 ? 的就是残缺的）。
    cache_dir：把抓到的正文存成 <编号>.txt，下次直接用（refresh=True 重新抓）
    arXiv 自带的 HTML 有时只有前几节：先取它，不全再取 ar5iv 的，哪个长用哪个。"""
    aid = re.sub(r"v\d+$", "", arxiv_id)
    path = os.path.join(cache_dir, aid + ".txt") if cache_dir else None
    if path and not refresh and os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            head = f.readline().rstrip("\n")
            text = f.read()
        return {"text": text, "how": head.replace("?", "").replace("# ", "") or "cache", "complete": not head.endswith("?"), "path": path}
    best, seen = {"text": "", "how": "none"}, []
    for html, url in fetch_html(aid, log):
        seen.append(url)
        text, whole = html_to_text(html), html_complete(html)
        if len(text) > len(best["text"]) or (whole and not best.get("complete")):
            best = {"text": text, "how": "html" if "//arxiv.org/html/" in url else "html-ar5iv", "complete": whole}
        if whole:
            break  # 这一份是全的，不用再取别的来源
    if len(best["text"]) < 1500:
        pdf = fetch_pdf_text(aid, log)
        if pdf and len(pdf) > len(best["text"]):
            best = {"text": pdf, "how": "pdf", "complete": bool(re.search(r"(?im)^\s*references\s*$", pdf))}
    if len(best["text"]) < 1500:
        return {"text": "", "how": "none", "complete": False, "path": None}
    if not best.get("complete") and log:
        log("    注意：几个来源里都没取到带参考文献的全文，可能没取全")
    if path:
        os.makedirs(cache_dir, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write("# %s%s\n%s" % (best["how"], "" if best.get("complete") else "?", best["text"]))
    return {"text": best["text"], "how": best["how"], "complete": bool(best.get("complete")), "path": path}
