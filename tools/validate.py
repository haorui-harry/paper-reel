#!/usr/bin/env python3
"""宇宙狗 · 内容校验（只用 Python 标准库，不用装 Node）

按 tools/episode.schema.json 检查一集、一个更新包或一颗星球：字段对不对、画面参数对不对、
先后顺序、解说和歌词的长短、引用的下一集在不在。和 node tools/check_content.mjs 用的是
同一份约定、同一套规则（tools/lib/epcheck.py 对应 tools/lib/epcheck.mjs），两边跑同一批
测试样例（tools/test/fixtures.json），结果必须一样。

    python3 tools/validate.py data/packs/2026-12-04.json      检查一个文件（也可以给目录，检查里面所有 .json）
    python3 tools/validate.py my_episode.json --strict        按自动生成的标准查：建议变必须
    python3 tools/validate.py my_episode.json --numbers paper.txt   再核对每个数字能不能在论文原文里找到
    python3 tools/validate.py my_episode.json --numbers paper.txt --facts facts.json   带上换算的申报和原文引句
    python3 tools/validate.py out/ --json                     输出 JSON 报告，给程序读
    python3 tools/validate.py out.json --catalog official.json   --catalog 是全站已有的集（check_content.mjs --dump 导出的），用来查星球登记和引用
    python3 tools/validate.py official.json                       导出的全站内容本身也可以直接查
    python3 tools/validate.py --selftest                       跑一遍共用的测试样例

有 error 时退出码为 1；提醒（warn）不影响退出码。
文件里可以是一集、一个更新包、一颗星球，或者一串集（数组）。
"""
import argparse
import copy
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from lib import epcheck, numcheck  # noqa: E402
from lib.jsonschema import part, validate  # noqa: E402

SCHEMA, RULES = epcheck.load_schema(open(os.path.join(HERE, "episode.schema.json"), encoding="utf-8").read())


def kind_of(doc):
    """这个 JSON 是一集、一个更新包、一颗星球，还是一串集；都不是返回 None"""
    if isinstance(doc, list):
        return "episodes"
    if isinstance(doc, dict):
        if "albums" in doc and "episodes" in doc and "format" not in doc:
            return "catalog"  # check_content.mjs --dump 导出的全站内容
        if "format" in doc or "episodes" in doc:
            return "pack"
        if "scenes" in doc:
            return "episode"
        if "planet" in doc:
            return "album"
    return None


def _fmt(f):
    return "：".join(x for x in ("" if f["path"] == "(最外层)" else f["path"], f["message"]) if x)


def check_episode(ep, albums=None, known_ids=None, strict=False, source=None, derived=None, quotes=None, pack_date=None):
    """一集：返回 (errors, warns)。
    source 是论文原文时，再核对每个数字；derived / quotes 是换算的申报和核对过的原文引句（见 tools/lib/paper2script.py）。"""
    errors, warns = epcheck.check_episode(ep, part(SCHEMA, "episode"), RULES, albums=albums, known_ids=known_ids, strict=strict, pack_date=pack_date)
    if source:
        ne, nw = numcheck.check_episode_numbers(ep, numcheck.Source(source) if isinstance(source, str) else source, derived, quotes)[:2]
        errors += ne
        warns += nw
    return errors, warns


def check_any(doc, name, strict=False, albums=None, known_ids=None, source=None, facts=None):
    """检查一个 JSON。返回 { file, kind, episodes, errors, warns }
    facts：论文的事实清单（paper2script 生成的 facts.json），里面有 quotes（原文引句）和 derived（换算的申报）。"""
    r = {"file": name, "kind": kind_of(doc), "episodes": 0, "errors": [], "warns": []}
    E, W = r["errors"], r["warns"]
    facts = facts if isinstance(facts, dict) else {}
    if r["kind"] == "catalog":  # 全站内容：里面的星球就是登记表，里面的 id 就是全站的 id
        albums, known_ids = dict(doc.get("albums") or {}), {e.get("id") for e in doc.get("episodes") or [] if isinstance(e, dict) and e.get("id")}
    if r["kind"] is None:
        for f in validate(SCHEMA, doc):
            (E if f["level"] == "error" else W).append(_fmt(f))
        return r
    if r["kind"] == "album":
        E.extend(epcheck.check_album(doc, doc.get("id") if isinstance(doc, dict) else None, SCHEMA))
        return r
    if r["kind"] == "pack":
        for f in validate(part(SCHEMA, "pack"), doc):
            (E if f["level"] == "error" else W).append(_fmt(f))
    eps = doc["episodes"] if r["kind"] in ("pack", "catalog") else [doc] if r["kind"] == "episode" else doc
    for i, ep in enumerate(eps):
        if not isinstance(ep, dict):
            E.append("每一集必须是对象")
            continue
        r["episodes"] += 1
        tag = ep.get("id") or "(第 %d 个)" % (i + 1)
        fact = _facts_for(facts, ep)
        errs, warns = check_episode(ep, albums=albums, known_ids=known_ids, strict=strict, source=source, derived=fact.get("derived") or None, quotes=fact.get("quotes") or None, pack_date=doc.get("date") if r["kind"] == "pack" else None)
        E.extend("%s：%s" % (tag, m) for m in errs)
        W.extend("%s：%s" % (tag, m) for m in warns)
    for eid, msg in epcheck.check_series(eps):
        E.append("%s：%s" % (eid, msg))
    return r


def _facts_for(facts, ep):
    """facts.json 可以一篇论文一份，也可以是 { 论文编号或集 id: 事实 }（按集取对应的那一份）"""
    if not facts or not isinstance(facts, dict) or not ep:
        return facts
    if "quotes" in facts or "derived" in facts:
        return facts
    for k in (ep.get("arxiv"), ep.get("id")):
        if k and isinstance(facts.get(k), dict):
            return facts[k]
    return {}


def _nat(path):
    """按路径排序时把数字当数字比：scenes/10 排在 scenes/9 后面"""
    return tuple((0, int(k)) if k.isdigit() else (1, k) for k in path.split("/"))


def selftest(json_out=False):
    """跑 tools/test/fixtures.json：每一例该过的要过、该拦的要拦，提醒数也要对得上"""
    f = json.load(open(os.path.join(HERE, "test", "fixtures.json"), encoding="utf-8"))
    albums_all, known = f["albums"], set(f["knownIds"])

    def patch(base, set_, remove):
        doc = copy.deepcopy(base)

        def walk(path):
            node, keys = doc, path.split("/")
            for k in keys[:-1]:
                node = node[int(k)] if isinstance(node, list) else node[k]
            return node, (int(keys[-1]) if isinstance(node, list) else keys[-1])

        for path, val in (set_ or {}).items():
            node, last = walk(path)
            node[last] = val
        for path in sorted(remove or [], key=_nat, reverse=True):
            node, last = walk(path)
            del node[last]
        return doc

    def run(doc, kind, c):
        errors, warns = [], []
        strict, albums = bool(c.get("strict")), c["albums"] if "albums" in c else albums_all
        if kind is None:
            for x in validate(SCHEMA, doc):
                (errors if x["level"] == "error" else warns).append(_fmt(x))
        elif kind == "album":
            errors += epcheck.check_album(doc, c.get("key", doc.get("id") if isinstance(doc, dict) else None), SCHEMA)
        elif kind == "episode":
            errors, warns = check_episode(doc, albums=albums, known_ids=known, strict=strict)
        else:
            if kind == "pack":
                for x in validate(part(SCHEMA, "pack"), doc):
                    (errors if x["level"] == "error" else warns).append(_fmt(x))
            eps = doc.get("episodes") if kind == "pack" else doc
            if not isinstance(eps, list):
                eps = []
            for ep in eps:
                if not isinstance(ep, dict):
                    errors.append("每一集必须是对象")
                    continue
                tag = ep.get("id") or "(没有 id)"
                e, w = check_episode(ep, albums=albums, known_ids=known, strict=strict, pack_date=doc.get("date") if kind == "pack" else None)
                errors += ["%s：%s" % (tag, m) for m in e]
                warns += ["%s：%s" % (tag, m) for m in w]
            for eid, msg in epcheck.check_series(eps):
                errors.append("%s：%s" % (eid, msg))
        return errors, warns

    results, bad = {"cases": {}, "numcases": {}}, 0
    for c in f["cases"]:
        key = c.get("from") or (c["doc"] if isinstance(c.get("doc"), str) else None)
        base = f["base"][key] if key else None
        doc = patch(base, c.get("set"), c.get("remove")) if base else copy.deepcopy(c["doc"])
        kind = c["kind"] if "kind" in c else (kind_of(base) if base else kind_of(doc))
        e, w = run(doc, kind, c)
        results["cases"][c["name"]] = {"errors": e, "warns": w}  # 和 JS 那一侧的输出结构一样，好逐句对比
        ok = not e if c["valid"] else bool(e)
        if "warns" in c:
            ok = ok and len(w) == c["warns"]
        if c.get("has"):
            ok = ok and any(c["has"] in m for m in e + w)
        bad += not ok
        if not json_out:
            print("%s %s%s" % ("✓" if ok else "✗", c["name"], "" if ok else "\n    错误 %d：%s\n    提醒 %d：%s" % (len(e), "；".join(e[:3])[:260], len(w), "；".join(w[:3])[:260])))

    if not json_out:
        print("\n数字核对（只在 Python 侧）：")
    for c in f.get("numcases", []):
        ep = {"scenes": [{"t": "hook", "n": c["text"], "v": {}}]}
        errors, warns, rows = numcheck.check_episode_numbers(ep, numcheck.Source(c["source"]), c.get("derived"), None)
        r = results["numcases"][c["name"]] = {"errors": errors, "warns": warns}
        missing = []
        flat = lambda x: re.sub(r"\s+", "", x)  # noqa: E731
        for want in c.get("unsupported", []):
            if not any(flat("「" + want) in flat(m) for m in errors):
                missing.append("「%s」应该被拦下" % want)
        for want in c.get("warn", []):
            if not any(flat("「" + want) in flat(m) for m in warns):
                missing.append("「%s」应该提醒" % want)
        for want in c.get("ok", []):
            if not any(want in row["text"] and row["status"] in ("exact", "approx", "rounded", "table", "quote", "derived", "vague", "skipped") for row in rows):
                missing.append("「%s」应该通过" % want)
        bad += bool(missing)
        if not json_out:
            print("%s %s%s" % ("✓" if not missing else "✗", c["name"], "" if not missing else "  → " + "；".join(missing)))

    if json_out:
        print(json.dumps(results, ensure_ascii=False))
    else:
        n = len(f["cases"]) + len(f.get("numcases", []))
        print("\n测试样例 %d 个，%s。" % (n, "全部符合预期" if not bad else "%d 个不符合预期" % bad))
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser(description="按约定文件检查宇宙狗的内容（一集 / 更新包 / 星球）")
    ap.add_argument("files", nargs="*", help="JSON 文件，或者目录（检查里面所有 .json）")
    ap.add_argument("--strict", action="store_true", help="按自动生成的标准查：建议变必须")
    ap.add_argument("--json", action="store_true", help="输出 JSON 报告")
    ap.add_argument("--quiet", action="store_true", help="只看汇总和错误")
    ap.add_argument("--catalog", help="全站已有的集（node tools/check_content.mjs --dump 导出的 JSON），用来查星球登记和引用的下一集")
    ap.add_argument("--numbers", help="论文全文（纯文本），用来核对每个数字能不能在论文里找到")
    ap.add_argument("--facts", help="这篇论文的事实清单（facts.json）：原文引句和换算的申报；写了一集是 { 编号: 事实 } 也可以")
    ap.add_argument("--selftest", action="store_true", help="跑一遍共用的测试样例")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest(a.json))
    if not a.files:
        ap.error("要告诉我校验哪些文件（或者用 --selftest）")
    albums, known = None, None
    if a.catalog:
        cat = json.load(open(a.catalog, encoding="utf-8"))
        albums = dict(cat.get("albums") or {})
        known = {e["id"] for e in cat.get("episodes") or [] if isinstance(e, dict) and e.get("id")}
    source = numcheck.load_source(a.numbers) if a.numbers else None
    facts = json.load(open(a.facts, encoding="utf-8")) if a.facts else None
    paths = []
    for fpath in a.files:
        if os.path.isdir(fpath):
            paths += [os.path.join(fpath, x) for x in sorted(os.listdir(fpath)) if x.endswith(".json")]
        else:
            paths.append(fpath)
    results, failed = [], 0
    for p in paths:
        name = os.path.basename(p)
        try:
            doc = json.load(open(p, encoding="utf-8"))
        except ValueError as e:
            results.append({"file": name, "kind": None, "episodes": 0, "errors": ["JSON 读不出来：%s" % e], "warns": []})
            failed += 1
            continue
        try:
            r = check_any(doc, name, strict=a.strict, albums=albums, known_ids=known, source=source, facts=facts)
        except Exception as e:  # noqa: BLE001
            r = {"file": name, "kind": kind_of(doc), "episodes": 0, "errors": ["校验时出错：%s" % e], "warns": []}
        results.append(r)
        failed += bool(r["errors"])
    if a.json:
        print(json.dumps({"ok": not failed, "files": results}, ensure_ascii=False, indent=1))
    else:
        for r in results:
            what = {"pack": "更新包", "episode": "一集", "album": "星球", "episodes": "%d 集" % r["episodes"], "catalog": "全站内容", None: "内容"}.get(r["kind"], r["kind"])
            print("◆ %s（%s）" % (r["file"], what))
            if r["warns"] and not a.quiet:
                print("  提醒 %d 条：" % len(r["warns"]))
                for m in r["warns"]:
                    print("  ! " + m)
            if r["errors"]:
                print("  错误 %d 条：" % len(r["errors"]))
                for m in r["errors"]:
                    print("  ✗ " + m)
            if not r["errors"]:
                print("  没有问题。" + ("（提醒 %d 条）" % len(r["warns"]) if r["warns"] else ""))
        total_e = sum(len(r["errors"]) for r in results)
        total_w = sum(len(r["warns"]) for r in results)
        print("\n检查了 %d 个文件、%d 集：错误 %d 条，提醒 %d 条。%s" % (len(results), sum(r["episodes"] for r in results), total_e, total_w, "校验通过。" if not failed else "没通过。"))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
