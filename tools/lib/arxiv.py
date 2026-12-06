"""宇宙狗 · 从 arXiv 取论文（只用标准库）

    fetch_day(日期, 分类)     某一天公布的新论文
    fetch_ids([编号])        按编号取（编辑自己挑好了的时候用）
    score / pick             自动挑论文的经验规则：有名字的方法、有代码、话题热、方向别扎堆
"""
import os
import random
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone

try:
    from zoneinfo import ZoneInfo
    NY = ZoneInfo("America/New_York")
except ImportError:  # Python < 3.9
    NY = None

API = os.environ.get("COSMODOG_ARXIV_API", "https://export.arxiv.org/api/query")
UA = "cosmodog-paper2script/1.1"
ATOM = "{http://www.w3.org/2005/Atom}"
ARXIV = "{http://arxiv.org/schemas/atom}"
HOT = ["LLM", "language model", "agent", "reasoning", "diffusion", "video", "multimodal", "vision-language", "reinforcement", "memory", "safety", "alignment", "RLHF", "fine-tun", "retrieval", "RAG", "benchmark", "efficient", "distillation", "scaling", "planning", "tool", "generat", "3D", "robot", "speech", "code"]
VENUE = r"NeurIPS|ICML|ICLR|CVPR|ICCV|ECCV|ACL|EMNLP|NLP|NAACL|AAAI|KDD|SIGIR|WWW|ICRA|CoRL|Interspeech|ICASSP|COLM|SIGGRAPH|UIST|CHI|SIGMOD|VLDB|ISCA|MICRO|HPCA|OSDI|SOSP|EuroSys|CCS|S&P|USENIX|WMT|ICLR"


def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def _clean(s):
    return " ".join((s or "").split())


def _parse(xml, order=None):
    """arXiv 的 Atom → [{ arxiv, title, abstract, published, year, authors, primary, comment, journal }]"""
    out = []
    for e in ET.fromstring(xml).findall(ATOM + "entry"):
        m = re.search(r"abs/([\d.]+)(v\d+)?", e.findtext(ATOM + "id") or "")
        if not m:
            continue
        pub = e.findtext(ATOM + "published") or ""
        prim = e.find(ARXIV + "primary_category")
        out.append({
            "arxiv": m.group(1),
            "version": (m.group(2) or "").lstrip("v"),
            "title": _clean(e.findtext(ATOM + "title")),
            "abstract": _clean(e.findtext(ATOM + "summary")),
            "published": pub[:10],
            "year": int(pub[:4]) if pub[:4].isdigit() else date.today().year,
            "authors": [_clean(a.findtext(ATOM + "name")) for a in e.findall(ATOM + "author")],
            "primary": prim.get("term") if prim is not None else "",
            "comment": _clean(e.findtext(ARXIV + "comment")),
            "journal": _clean(e.findtext(ARXIV + "journal_ref")),
        })
    if order:
        rank = {a: i for i, a in enumerate(order)}
        out.sort(key=lambda p: rank.get(p["arxiv"], len(order)))
    return out


def window(d):
    """某一天「上新」的是什么时候提交的论文。
    arXiv 每个工作日 14:00（纽约时间）截止，当天的 20:00 公布，算作第二天的那一批：
    周二到周五的批次是前一天 14:00 之前提交的；周一和周日的是上周四 14:00 之前提交的。"""
    def at(day, hour):
        try:
            return datetime(day.year, day.month, day.day, hour, tzinfo=NY)
        except TypeError:  # 没有 zoneinfo：按冬令时算（纽约比 UTC 慢 5 小时）
            return datetime(day.year, day.month, day.day, hour, tzinfo=timezone(timedelta(hours=-5)))
    if d.weekday() == 5:
        d = d - timedelta(days=1)  # 周六没有新的，就是周五那一批
    first = d - timedelta(days=3) if d.weekday() in (0, 6) else d - timedelta(days=2)
    start = at(first, 14)
    return start, start + timedelta(days=1)


def fetch_day(d, cats, limit=1000):
    start, end = window(d)
    span = "submittedDate:[%s TO %s]" % (start.strftime("%Y%m%d%H%M"), end.strftime("%Y%m%d%H%M"))  # 空格会被 urlencode 变成 +；写成 %2B 接口会报 500
    query = "(%s) AND %s" % (" OR ".join("cat:" + c for c in cats), span)
    url = API + "?" + urllib.parse.urlencode({"search_query": query, "sortBy": "submittedDate", "sortOrder": "descending", "max_results": limit})
    return _parse(_get(url))


def fetch_ids(ids):
    """按编号取论文，顺序和给的一样"""
    ids = [x.strip().split("v")[0] for x in ids if x.strip()]
    url = API + "?" + urllib.parse.urlencode({"id_list": ",".join(ids), "max_results": len(ids)})
    return _parse(_get(url), order=ids)


def score(p, jitter=True):
    """挑故事的经验规则：有名字的方法、有代码、话题热、篇幅适中"""
    t, a, c = p["title"], p["abstract"], p["comment"]
    s = 0.0
    if re.search(r"^[A-Z][A-Za-z0-9\-+]*\s*[:：]", t) or re.search(r"\b[A-Z]{2,}[a-z]*\b", t):
        s += 18  # 给方法起了名字
    if re.search(r"\b(we|this paper|this work)\s+(introduce|propose|present|release)s?\b", a, re.I):
        s += 14
    if re.search(r"github|code\s*(is|will be)?\s*(available|released)|project page|huggingface", a + " " + c, re.I):
        s += 12
    low = (t + " " + a).lower()
    s += 3 * sum(1 for k in HOT if k.lower() in low)
    if re.search(VENUE, c + " " + p["journal"]):
        s += 8
    if re.search(r"\bsurvey\b|\breview\b|position paper|systematic review", t, re.I):
        s -= 30
    if len(a) > 1900:
        s -= 6
    if len(p["authors"]) > 12:
        s -= 3
    return s + (random.random() if jitter else 0)


def pick(cands, n):
    """挑 n 篇：同一个方向别占太多，和已经选中的太像的不要"""
    chosen, cats = [], {}
    stop = {"with", "from", "that", "this", "towards", "toward", "using", "via", "learning", "based", "models", "model"}
    words = lambda x: {w for w in re.findall(r"[a-z]{4,}", x.lower()) if w not in stop}  # noqa: E731
    for p in sorted(cands, key=score, reverse=True):
        if cats.get(p["primary"], 0) >= max(1, (n + 1) // 2):
            continue
        if any(len(words(p["title"]) & words(q["title"])) >= 3 for q in chosen):
            continue
        chosen.append(p)
        cats[p["primary"]] = cats.get(p["primary"], 0) + 1
        if len(chosen) >= n:
            break
    return chosen
