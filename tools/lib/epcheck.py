"""宇宙狗 · 一集的语义检查（和 tools/lib/epcheck.mjs 一一对应，只用标准库）

结构（字段、画面参数）由 tools/episode.schema.json 管，这里只管约定文件表达不了的
那些：先后顺序、跨字段的约束、解说和歌词的长短、引用的下一集在不在。
长短的数字也都从约定文件的 x-cosmodog 里读。
strict：给自动生成的更新包用，把「建议」升级成「必须」。
"""
import json
import os
import re

from .jsonschema import _is_number, _n, validate, width


def load_schema(text):
    schema = json.loads(text)
    return schema, schema["x-cosmodog"]


def _where(ep, path, with_path):
    """把 scenes/2/v/lines 这样的位置写成给人看的话"""
    m = re.match(r"^scenes/(\d+)(?:/(.*))?$", path)
    if m:
        i, sc = int(m.group(1)), ep.get("scenes") if isinstance(ep, dict) else None
        t = sc[i].get("t") if isinstance(sc, list) and i < len(sc) and isinstance(sc[i], dict) else "?"
        return "第 %d 镜(%s)" % (i + 1, t) + ((" " + m.group(2)) if with_path and m.group(2) else "")  # 提醒已经写明是哪个字段，不再带路径
    l = re.match(r"^lyrics/lines/(\d+)/(\d+)$", path)
    if l:
        return "歌词第 %d 段第 %d 行" % (int(l.group(1)) + 1, int(l.group(2)) + 1)
    return "" if path == "(最外层)" else path


def check_episode(ep, schema, rules, albums=None, root=None, known_ids=None, strict=False, pack_date=None):
    """检查一集。返回 (errors, warns)，每条是不带 id 的完整句子。
    albums：全站已登记的星球（查 album 和 teaser 引用）；root：网站根目录（查配图文件在不在）；
    known_ids：全站的 id（查 outro 指向的下一集在不在）；strict：自动生成的内容用；
    pack_date：这一集所在的更新包的日期（更新包里的集，submitted 要和它一致）。"""
    errors, warns = [], []
    for f in validate(schema, ep):
        (errors if f["level"] == "error" else warns).append("：".join(x for x in (_where(ep, f["path"], f["level"] == "error"), f["message"]) if x))
    if not isinstance(ep, dict):
        return errors, warns
    sc = ep.get("scenes") if isinstance(ep.get("scenes"), list) else []
    N = rules["narration"]
    if albums is not None and ep.get("album") and ep["album"] not in albums:
        errors.append("星球「%s」没有登记" % ep["album"])
    if sc and (not isinstance(sc[0], dict) or sc[0].get("t") != "hook"):
        errors.append("第一镜必须是 hook")
    if sc and (not isinstance(sc[-1], dict) or sc[-1].get("t") != "outro"):
        errors.append("最后一镜必须是 outro")
    if not any(isinstance(s, dict) and s.get("t") in rules["numericScenes"] for s in sc):
        warns.append(rules["numericSceneWarning"])

    total = 0.0
    for i, s in enumerate(sc):
        if not isinstance(s, dict):
            continue
        tag, t = "第 %d 镜(%s)" % (i + 1, s.get("t")), s.get("t")
        v = s.get("v") if isinstance(s.get("v"), dict) else {}
        text = s.get("n")
        if not isinstance(text, str) or not text.strip():
            (errors if t != "outro" else warns).append("%s：%s" % (tag, "缺解说" if t != "outro" else "结尾镜建议写一句承上启下的话"))
        n = width(text or "")
        total += n
        if n > N["sceneMax"]:
            (errors if strict else warns).append("%s：解说偏长（%s 字），这一镜会讲很久" % (tag, _n(n)))
        if n < N["sceneMin"] and not (t == "outro" and n == 0):
            warns.append("%s：解说偏短（%s 字）" % (tag, _n(n)))
        if strict and t != "outro" and n < N["packSceneMin"]:
            errors.append("%s：解说偏短（%s 字），生成的每一镜至少 %s 字" % (tag, _n(n), _n(N["packSceneMin"])))
        lecture = [w for w in rules["lectureWords"] if w in str(text or "")]
        if lecture:
            (errors if strict else warns).append("%s：有讲课腔：%s" % (tag, "、".join(lecture)))
        if t == "attention" and isinstance(v.get("tokens"), list) and _is_number(v.get("from")) and isinstance(v.get("to"), list):
            k = len(v["tokens"])
            if v["from"] >= k or any(_is_number(x) and (x >= k or x == v["from"]) for x in v["to"]):
                errors.append("%s：注意力连线的 from / to 越界或指向自己" % tag)
        if t == "figure" and root and isinstance(v.get("src"), str) and not re.match(r"^https?://", v["src"]) and not os.path.exists(os.path.join(root, v["src"])):
            errors.append("%s：配图文件不存在：%s" % (tag, v["src"]))
    if sc:
        if total < N["totalMin"]:
            errors.append("全片解说太短（%s 字），不到一分钟" % _n(total))
        elif total > N["totalMax"]:
            warns.append("全片解说偏长（%s 字），会超过两分钟" % _n(total))
        if strict and (total < N["packTotalMin"] or total > N["packTotalMax"]):
            errors.append("全片解说 %s 字，要在 %s~%s 字" % (_n(total), _n(N["packTotalMin"]), _n(N["packTotalMax"])))

    L = ep.get("lyrics")
    if isinstance(L, dict):
        m = re.search(r"(\d+)\s*BPM", L["style"], re.I) if isinstance(L.get("style"), str) else None
        if m and _is_number(L.get("bpm")) and float(m.group(1)) != L.get("bpm"):
            (errors if strict else warns).append("style 里写的 %s BPM 和 bpm %s 对不上" % (m.group(1), L.get("bpm")))
        secs = L.get("lineSecs")
        if L.get("beat") in rules["beats"] and abs((secs if _is_number(secs) else 0) - rules["beats"][L["beat"]]) > rules["lineSecsTolerance"]:
            (errors if strict else warns).append("lineSecs 应该是 %s（%s），现在是 %s" % (_n(rules["beats"][L["beat"]]), L["beat"], _n(secs) if _is_number(secs) else "没写"))
        if strict and isinstance(L.get("lines"), list):
            for i, pair in enumerate(L["lines"]):
                for j, ln in enumerate(pair if isinstance(pair, list) else []):
                    if not isinstance(ln, str):
                        continue
                    w = width(ln)
                    lo, hi = rules["lyrics"]["packLineMin"], rules["lyrics"]["packLineMax"]
                    if w < lo or w > hi:
                        errors.append("歌词第 %d 段第 %d 行 %s 字，要在 %s~%s 个字" % (i + 1, j + 1, _n(w), _n(lo), _n(hi)))

    if isinstance(ep.get("teaser"), dict) and albums and ep["teaser"].get("album") and ep["teaser"]["album"] not in albums:
        errors.append("teaser 指向不存在的星球 %s" % ep["teaser"]["album"])
    last = sc[-1].get("v") if sc and isinstance(sc[-1], dict) else None
    nxt = last.get("teaser") if isinstance(last, dict) else None
    if isinstance(nxt, str) and nxt and known_ids and nxt not in known_ids:
        errors.append("outro 指向的下一集「%s」不存在" % nxt)

    if ep.get("source") == "pack":
        if pack_date and ep.get("submitted") != pack_date:
            (errors if strict else warns).append("这一集的日期是 %s，和更新包的日期 %s 对不上" % (ep.get("submitted") or "没写", pack_date))
        if _is_number(ep.get("score")) and ep["score"] > 9.3:
            (errors if strict else warns).append("这是预印本，score 不要超过 9.3（现在是 %s）" % _n(ep["score"]))
        if ep.get("submitted") and ep.get("id"):
            want = "p" + str(ep["submitted"]).replace("-", "") + "-"
            if not str(ep["id"]).startswith(want):
                (errors if strict else warns).append("id 应该以 %s 开头（和日期对上），现在是 %s" % (want, ep["id"]))
        if strict:
            if width(ep.get("title_zh") or "") > 16:
                errors.append("中文标题 %s 字，太长了" % _n(width(ep.get("title_zh") or "")))
            if width(ep.get("evidence") or "") > 30:
                errors.append("推荐语 %s 字，要在 25 字以内" % _n(width(ep.get("evidence") or "")))
    return errors, warns


def check_series(eps):
    """一批集之间：id 重复、同一个星球（同一天）里集数重复、两集讲同一篇论文。返回 [(id, 一句话)]"""
    out, seen_id, seen_ep, seen_arxiv = [], {}, {}, {}
    for ep in eps:
        if not isinstance(ep, dict):
            continue
        eid = ep.get("id") or "(没有 id)"
        if "id" in ep:
            if ep["id"] in seen_id:
                out.append((eid, "id 重复"))
            seen_id[ep["id"]] = eid
        # 「今日新鲜论文」里的集按日期各编各的，别的星球全星球连续编号
        k = (ep.get("album") or "") + ("|" + (ep.get("submitted") or "") if ep.get("album") == "today" else "")
        if ep.get("ep") is not None:
            seen_ep.setdefault(k, set())
            if ep["ep"] in seen_ep[k]:
                where_ = ((ep.get("submitted") or "没有日期") + " 这一天") if ep.get("album") == "today" else ("星球 " + str(ep.get("album")))
                out.append((eid, "%s里 ep 编号 %s 重复" % (where_, ep["ep"])))
            seen_ep[k].add(ep["ep"])
        if ep.get("arxiv"):
            if ep["arxiv"] in seen_arxiv:
                out.append((eid, "和 %s 讲的是同一篇论文" % seen_arxiv[ep["arxiv"]]))
            seen_arxiv[ep["arxiv"]] = eid
    return out


def check_album(album, key, schema):
    """一颗星球的定义：返回问题清单"""
    out = []
    for f in validate(schema, album):
        out.append("：".join(x for x in ("" if f["path"] == "(最外层)" else f["path"], f["message"]) if x))
    if isinstance(album, dict) and album.get("id") != key:
        out.insert(0, "id 和键名不一致")
    return out
