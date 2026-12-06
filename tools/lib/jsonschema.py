"""宇宙狗 · 迷你 JSON Schema 校验器（只用标准库）

和 tools/lib/jsonschema.mjs 一一对应：只实现 tools/episode.schema.json 用到的那部分
draft 2020-12（$ref 限本文件内、type、enum、const、数值和字符串的范围、数组和对象的约束、
allOf / anyOf / oneOf / not / if-then-else），另外认几个宇宙狗自己的标注：
    x-label           出错时叫它什么（中文名）
    x-width-max       「宽度」上限：一个汉字算 1，其余算半个；超了算提醒
    x-width-min       「宽度」下限；不够算提醒
    x-width-hard-max  同 x-width-max，但超了算错误
两边共用 tools/test/fixtures.json 的测试样例，结果必须一致（python3 tools/validate.py --selftest）。
"""
import json
import math
import re

_CN = {"null": "空值", "boolean": "布尔值", "object": "对象", "array": "数组", "number": "数字", "string": "字符串", "integer": "整数"}
_NUM = (int, float)


def width(s):
    """一行文字的宽度：汉字算 1，其余算半个"""
    return sum(1 if ord(ch) > 0x2E7F else 0.5 for ch in str(s))


def _type_of(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "boolean"
    if isinstance(v, (list, tuple)):
        return "array"
    if isinstance(v, dict):
        return "object"
    if isinstance(v, _NUM):
        return "number"
    if isinstance(v, str):
        return "string"
    return type(v).__name__


def _is_number(v):
    return isinstance(v, _NUM) and not isinstance(v, bool) and math.isfinite(v)


def _is_type(v, t):
    if t == "integer":
        return _is_number(v) and float(v).is_integer()
    if t == "number":
        return _is_number(v)
    return _type_of(v) == t


def _n(x):
    """16.0 写成 16，15.5 保持原样"""
    return str(int(x)) if float(x).is_integer() else str(x)


def _fmt(v):
    s = "「%s」" % v if isinstance(v, str) else json.dumps(v, ensure_ascii=False, separators=(",", ":"))  # 和 JS 的 JSON.stringify 一个样子
    if len(s) > 60:
        s = s[:58] + "…" + ("」" if isinstance(v, str) else "")
    return s


def _deep_equal(a, b):
    if _type_of(a) != _type_of(b):
        return False
    if isinstance(a, list):
        return len(a) == len(b) and all(_deep_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(_deep_equal(a[k], b[k]) for k in a)
    return a == b


def _regex(pattern):
    """JS 的 $ 只匹配字符串末尾，Python 的 $ 还会匹配末尾换行之前：整串匹配的写法改用 fullmatch"""
    if pattern.startswith("^") and pattern.endswith("$"):
        return re.compile(pattern[1:-1], re.U), "full"
    return re.compile(pattern, re.U), "search"


def part(schema, name):
    """只按某一种来查（episode / pack / album），不走最外层的「三选一」"""
    out = dict(schema)
    out.pop("oneOf", None)
    out["$ref"] = "#/$defs/" + name
    return out


def validate(schema, value):
    """校验一个值。返回 [{ path, level, message }]，空列表就是完全合规。
    level 是 error（不合约定）或 warn（合规，但字数之类超出了建议范围）。"""
    out = []
    refs = {}

    def resolve(ref):
        if ref not in refs:
            if not ref.startswith("#/"):
                raise ValueError("只支持本文件内的 $ref：%s" % ref)
            node = schema
            for k in ref[2:].split("/"):
                k = k.replace("~1", "/").replace("~0", "~")
                node = node[k] if isinstance(node, dict) and k in node else None
                if node is None:
                    raise ValueError("$ref 找不到：%s" % ref)
            refs[ref] = node
        return refs[ref]

    def show(p):
        return "/".join(str(x) for x in p) if p else "(最外层)"

    def push(p, level, message):
        out.append({"path": show(p), "level": level, "message": message})

    def is_err(f):
        return f["level"] == "error"

    def check(sch, v, p):
        if sch is True:
            return
        if sch is False:
            push(p, "error", "这里不允许出现内容")
            return
        if sch.get("$ref"):
            check(resolve(sch["$ref"]), v, p)
        if "type" in sch:
            types = sch["type"] if isinstance(sch["type"], list) else [sch["type"]]
            if not any(_is_type(v, t) for t in types):
                push(p, "error", "必须是%s（现在是%s）" % ("或".join(_CN.get(t, t) for t in types), _CN.get(_type_of(v), _type_of(v))))
                return
        if "enum" in sch and not any(_deep_equal(v, x) for x in sch["enum"]):
            push(p, "error", "只能是%s之一（现在是%s）" % ("/".join(_fmt(x) for x in sch["enum"]), _fmt(v)))
            return
        if "const" in sch and not _deep_equal(v, sch["const"]):
            push(p, "error", "必须是%s（现在是%s）" % (_fmt(sch["const"]), _fmt(v)))
            return
        if _is_number(v):
            if "minimum" in sch and v < sch["minimum"]:
                push(p, "error", "不能小于 %s（现在是 %s）" % (_n(sch["minimum"]), _n(v)))
            if "maximum" in sch and v > sch["maximum"]:
                push(p, "error", "不能大于 %s（现在是 %s）" % (_n(sch["maximum"]), _n(v)))
            if "exclusiveMinimum" in sch and v <= sch["exclusiveMinimum"]:
                push(p, "error", "必须大于 %s（现在是 %s）" % (_n(sch["exclusiveMinimum"]), _n(v)))
            if "exclusiveMaximum" in sch and v >= sch["exclusiveMaximum"]:
                push(p, "error", "必须小于 %s（现在是 %s）" % (_n(sch["exclusiveMaximum"]), _n(v)))
        if isinstance(v, str):
            n = len(v)
            if "minLength" in sch and n < sch["minLength"]:
                push(p, "error", "至少 %s 个字符（现在是 %d）" % (sch["minLength"], n))
            if "maxLength" in sch and n > sch["maxLength"]:
                push(p, "error", "最多 %s 个字符（现在是 %d）" % (sch["maxLength"], n))
            if "pattern" in sch:
                rx, mode = _regex(sch["pattern"])
                if not (rx.fullmatch(v) if mode == "full" else rx.search(v)):
                    push(p, "error", "格式不对（要符合 %s）：%s" % (sch["pattern"], v))
            w, name = width(v), sch.get("x-label") or (p[-1] if p else "内容")
            if "x-width-hard-max" in sch and w > sch["x-width-hard-max"]:
                push(p, "error", "%s太长（%s 字，最多 %s 字）：%s" % (name, _n(w), _n(sch["x-width-hard-max"]), v))
            else:
                if "x-width-max" in sch and w > sch["x-width-max"]:
                    push(p, "warn", "%s太长（%s 字，建议 %s 以内）：%s" % (name, _n(w), _n(sch["x-width-max"]), v))
                if "x-width-min" in sch and w < sch["x-width-min"]:
                    push(p, "warn", "%s太短（%s 字，建议 %s 字以上）：%s" % (name, _n(w), _n(sch["x-width-min"]), v))
        if isinstance(v, list):
            if "minItems" in sch and len(v) < sch["minItems"]:
                push(p, "error", "至少 %s 项（现在 %d 项）" % (sch["minItems"], len(v)))
            if "maxItems" in sch and len(v) > sch["maxItems"]:
                push(p, "error", "最多 %s 项（现在 %d 项）" % (sch["maxItems"], len(v)))
            if sch.get("uniqueItems"):
                seen = []
                for x in v:
                    if any(_deep_equal(x, y) for y in seen):
                        push(p, "error", "有重复的项：%s" % _fmt(x))
                    else:
                        seen.append(x)
            items = sch.get("items")
            if isinstance(items, dict):
                for i, x in enumerate(v):
                    check(items, x, p + [i])
            for i, s in enumerate(sch.get("prefixItems") or []):
                if i < len(v):
                    check(s, v[i], p + [i])
        if isinstance(v, dict):
            for k in sch.get("required") or []:
                if k not in v:
                    push(p, "error", "缺少必填字段 %s" % k)
            if "minProperties" in sch and len(v) < sch["minProperties"]:
                push(p, "error", "至少要有 %s 个字段（现在 %d 个）" % (sch["minProperties"], len(v)))
            props = sch.get("properties") or {}
            pats = [(_regex(k)[0], s) for k, s in (sch.get("patternProperties") or {}).items()]
            for k, val in v.items():
                q = p + [k]
                if k in props:
                    check(props[k], val, q)
                    continue
                hit = next((s for rx, s in pats if rx.search(k)), None)
                if hit is not None:
                    check(hit, val, q)
                    continue
                extra = sch.get("additionalProperties", True)
                if extra is False:
                    push(q, "error", "不认识的字段 %s（这里只认 %s）" % (k, "、".join(props)))
                elif isinstance(extra, dict):
                    check(extra, val, q)

        # 组合：先试着走一遍、把这一路查出来的问题取走，再决定留不留
        def trial(s):
            before = len(out)
            check(s, v, p)
            found = out[before:]
            del out[before:]
            return found

        def pick_ok(branches):
            found = [trial(s) for s in branches]
            return [e for e in found if not any(is_err(f) for f in e)], found

        if sch.get("allOf"):
            for s in sch["allOf"]:
                check(s, v, p)
        if sch.get("anyOf"):
            ok, found = pick_ok(sch["anyOf"])
            if ok:
                out.extend(ok[0])
            else:
                out.extend(min(found, key=len))
                push(p, "error", "以上问题让它不符合任何一种允许的写法（现在是%s）" % _fmt(v))
        if sch.get("oneOf"):
            ok, found = pick_ok(sch["oneOf"])
            if len(ok) == 1:
                out.extend(ok[0])
            elif not ok:
                out.extend(min(found, key=len))
                push(p, "error", "以上问题让它不符合任何一种允许的写法（现在是%s）" % _fmt(v))
            else:
                push(p, "error", "符合了 %d 种写法，只能符合一种" % len(ok))
        if sch.get("not") is not None:
            e = trial(sch["not"])
            if not any(is_err(f) for f in e):
                push(p, "error", "这里不允许这样写")
        if "if" in sch:
            e = trial(sch["if"])
            if not any(is_err(f) for f in e):
                out.extend(e)
                if "then" in sch:
                    check(sch["then"], v, p)
            elif "else" in sch:
                check(sch["else"], v, p)

    check(schema, value, [])
    return out
