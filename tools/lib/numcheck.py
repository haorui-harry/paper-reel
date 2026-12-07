"""宇宙狗 · 数字核对（只用标准库）

把一集里出现的每一个数字找出来，逐个到论文原文里找出处。找不到的就是错误。

认这些写法（解说、画面、歌词里出现的）：
    阿拉伯数字   1,500 / 38.6% / 175B / 70M / 2M / 5× / 256×256 / 1e-3 / 70 万
    汉字数字     三十二 / 一千 / 两百万 / 十八万亿 / 零点八三八 / 六十三点四 / 百分之四十
    分数、比例   三分之一 / 一半 / 四成 / 四成多 / 十五倍 / 翻了一番
    约数         约 335 / 将近十万 / 不到 50 / 超过三成 / 7000 多个 / 左右
    时间         两天 / 三小时 / 一分钟 / 六年之后（和原文里的 48 hours、72 h、one minute 能对上）
    模糊数量词   几十 / 几百 / 数千（原文那个范围内得有数）；「几遍」「几帧」这种小数量不算数字

怎么算「找得到」：
    没有修饰词   原文里要有一模一样的数（1,500 = 1500；1750 亿 = 175B；十八万亿 = 18T），
                或者原文的数按这一位的精度取整后正好是它（原文 99,800，写「十万」；原文 46.2%，歌词里唱「四十六」）
    约 / 近 / 左右 / 多   相差不超过 10%
    超过 / 高达          原文的数在它之上、1.4 倍以内
    不到 / 只有          原文的数在它之下、一半以上
    四成                 原文里有 37%~45% 之间的百分数；四成多：40%~50%
    十五倍               原文里有 15×、15x、15 times、15-fold 这样的写法
    一半                 原文里有 half、halve、1/2
    两天                 原文里有换算成时间相等的数（2 days、48 hours、two days）
算出来的数（「从 1% 涨到 15%，也就是十五倍」这种）要单独申报（derived），见 check_episode_numbers。

局限：只做字面核对。个位数在论文里几乎总会出现，所以查不出个位数写错的情况——真正要紧的
数字（大数字画面里的）应该再走一遍「引文核对」：让模型给出原文引句，先确认引句真的在论文里，
再确认引句里的数和画面上的一致（见 paper2script.py）。
"""
import copy
import math
import re

CN_DIGITS = {"零": 0, "〇": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
CN_SMALL = {"十": 10, "百": 100, "千": 1000}
CN_BIG = {"万": 10 ** 4, "亿": 10 ** 8, "兆": 10 ** 12}  # 「万亿」在解析前换成「兆」
CN_CLASS = "零〇一二两三四五六七八九十百千万亿几"  # 「几」只在模糊数量词里出现（几十、十几）
CN_SCALE = "十百千万亿"
CN2EN = {"毫秒": "millisecond", "秒": "second", "分钟": "minute", "小时": "hour", "天": "day", "周": "week", "星期": "week", "年": "year"}
TIME_CN = {"毫秒": 0.001, "秒": 1, "分钟": 60, "小时": 3600, "天": 86400, "周": 604800, "星期": 604800}
TIME_EN = {"ms": 0.001, "millisecond": 0.001, "sec": 1, "s": 1, "second": 1, "min": 60, "minute": 60, "h": 3600, "hr": 3600, "hour": 3600, "d": 86400, "day": 86400, "week": 604800, "year": 31557600}  # 「年」按 365.25 天算，只用来对「六年之后」这类说法
SCALE_EN = {"k": 1e3, "thousand": 1e3, "hundred": 100, "m": 1e6, "million": 1e6, "b": 1e9, "billion": 1e9, "t": 1e12, "trillion": 1e12}
SCALE_CN_AR = {"百": 100, "千": 1e3, "万": 1e4, "十万": 1e5, "百万": 1e6, "千万": 1e7, "亿": 1e8, "万亿": 1e12}
# 不当数字用的说法：先换成等长的空位，免得「一致」「进一步」里的字被当成数
IDIOMS = [
    "一步一个脚印", "一步一步思考", "一步一步", "一五一十", "一刀两断", "一举两得", "一分为二", "独一无二", "数一数二", "略知一二", "一清二楚", "说一不二", "接二连三", "三三两两", "颠三倒四", "朝三暮四", "低三下四", "五花八门", "四平八稳", "四通八达", "五颜六色", "七上八下", "乱七八糟", "七嘴八舌", "九九归一", "十有八九", "十全十美", "百发百中", "千军万马", "千方百计", "万无一失", "成千上万", "千头万绪", "千篇一律", "一针见血", "一目了然", "一模一样", "一成不变", "一丝不苟", "一窍不通", "一知半解", "一如既往", "一点一滴", "一系列", "一部分", "一方面", "从零", "零样本", "一口气", "一句话", "两句", "两者", "前者", "两方", "两边", "两难", "二话不说", "一线", "一味", "一旁", "四周", "万分", "一起", "一致", "一直", "一样", "一些", "一定", "一般", "一旦", "一切", "一阵", "一同", "一边", "一场", "统一", "唯一", "第一", "进一步", "第一步", "第二步", "第三步", "同步", "逐步", "万一", "一半一半", "每天三分钟",
]
# 「一半多」「一半以上」就是「五成多」：换成等长的说法，位置不变。「过半」也是这个意思，但它比「五成多」少一个字，
# 不能在这里换（换了后面的字全错一位）——mentions() 里连原文一起换成「五成多」
_RE_HALF_MORE = re.compile(r"(?<![一二两三四五六七八九十])一半(多|以上)")
CLAIM_WORDS = ["首次", "第一个", "首个", "首创", "唯一", "史上", "最强", "最快", "最大", "最多", "最低", "最高", "最小", "最差", "领先", "远超", "碾压", "完爆", "吊打", "甩开", "大幅", "显著"]

APPROX, OVER, UNDER, EXACT, ATLEAST, ATMOST = "approx", "over", "under", "exact", "atleast", "atmost"
_PRE = {"approx": ("差不多", "大约", "将近", "接近", "近乎", "大致", "约", "近"), "over": ("超过", "不止", "多达", "高达", "逾"), "under": ("不到", "不足", "低于", "少于", "不满"), "atleast": ("至少",), "atmost": ("最多", "至多")}
_AR_UNITS = ["个百分点", "％", "%", "万倍", "亿美元", "万美元", "美元", "万亿", "千万", "百万", "十万", "毫秒", "分钟", "小时", "星期", "亿", "万", "千", "百", "倍", "成", "年", "月", "周", "天", "秒", "个", "张", "块", "条", "位", "名", "种", "次", "步", "遍", "轮", "层", "级", "组", "套", "台", "项", "篇", "页", "行", "道", "人", "家", "字", "分", "[KMBT](?![A-Za-z])", "[x×](?![0-9])"]
_CN_UNITS = ["万美元", "亿美元", "万倍", "美元", "毫秒", "分钟", "小时", "星期", "年", "月", "周", "天", "秒", "倍", "成", "个", "张", "块", "条", "位", "名", "种", "次", "步", "遍", "轮", "层", "级", "组", "套", "台", "项", "篇", "页", "行", "道", "人", "家", "字", "分"]
_RE_IDIOM = re.compile("|".join(re.escape(w) for w in sorted(IDIOMS, key=len, reverse=True)) + r"|一点点|一点(?!点|[零一二两三四五六七八九十百千万亿])|[一二两三四五六七八九十百千万亿数]+[百千万亿]级|十分(?!之一)|千万(?=[别不要])")
_RE_CN = re.compile(r"(?P<pct>百分之)?(?:(?P<lead>[数上])(?=[%s]))?(?P<num>[%s]+)(?:点(?P<dec>[零一二三四五六七八九]+))?(?:分之(?P<den>[零〇一二两三四五六七八九十百千万亿]+))?(?:(?P<unit>%s)(?P<tenth>[一二三四五六七八九])?)?(?P<suf>[多几余])?" % (CN_SCALE, CN_CLASS, "|".join(_CN_UNITS)))  # 「九成七」= 97%
_RE_AR = re.compile(r"(?<![A-Za-z0-9.．])(?P<num>\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:[eE](?P<exp>[+-]?\d+))?[ ]?(?P<unit>%s)?(?![A-Za-z0-9])" % "|".join(_AR_UNITS))
_RE_FAN = re.compile(r"翻了?上?一番|翻了?上?一倍|翻一倍|翻番|翻倍")  # 翻了一番 / 翻了一倍 / 翻上一倍 / 翻倍 = 2 倍
_RE_DEC_SCALE = re.compile(r"(万亿|百万|千万|十万|亿|万|千|百)(?![零一二两三四五六七八九十])")
_RE_TWO_DIGITS = re.compile(r"[两二三四五六七八九]{2}")  # 「两三倍」「三四个」
_RE_HALF = re.compile(r"(?<![一二两三四五六七八九十])一半")
_RE_PRE = re.compile(r"(差不多|大约|将近|接近|近乎|大致|超过|不止|多达|高达|不到|不足|低于|少于|至少|最多|至多|不满|约|近|逾)[：:，,、\s]*$")


def cn_int(s):
    """汉字整数：六十三 → 63，两千九百 → 2900，一千零五十 → 1050，十八万亿 → 1.8e13；二零二二 → 2022；
    口语里省掉单位的也算：三万二 = 32000，一千五 = 1500"""
    s = s.replace("两", "二").replace("〇", "零").replace("万亿", "兆").replace("几", "")
    m = re.fullmatch(r"([一二三四五六七八九]?[百千万兆千]+)([一二三四五六七八九])", s)
    if m:  # 「三万二」「一千五」「一百五」：最后那个数是上一位的十分之一
        last = m.group(1)[-1]
        return cn_int(m.group(1)) + CN_DIGITS[m.group(2)] * (CN_BIG.get(last) or CN_SMALL[last]) // 10
    if len(s) >= 3 and not any(c in CN_SMALL or c in CN_BIG for c in s):  # 一个一个念出来的：二零二二
        return int("".join(str(CN_DIGITS[c]) for c in s))
    total = section = digit = 0
    for ch in s:
        if ch in CN_DIGITS:
            digit = CN_DIGITS[ch]
        elif ch in CN_SMALL:
            section += (digit or 1) * CN_SMALL[ch]
            digit = 0
        elif ch in CN_BIG:
            total = (total + section + digit) * CN_BIG[ch]
            section = digit = 0
    return total + section + digit


def _mask(text):
    """成语、虚词换成等长的空位，位置不变"""
    text = _RE_IDIOM.sub(lambda m: "\u3000" * len(m.group(0)), text)
    return _RE_HALF_MORE.sub(lambda m: "五成多" + "\u3000" * (len(m.group(0)) - 3), text)


def fmt(v):
    return str(int(v)) if float(v).is_integer() else ("%g" % v)


def _key(v):
    return float("%.7g" % abs(v))


def sig_digits(v):
    """有效数字位数：100000 → 1，335 → 3，46 → 2，63.4 → 3"""
    s = ("%g" % abs(v)).split("e")[0].replace(".", "").lstrip("0")
    return max(1, len(s.rstrip("0")) if float(v).is_integer() else len(s))


class Mention:
    """解说或画面里的一个数字说法"""

    def __init__(self, raw, value, kind, start, mod, num="", scaled=False):
        self.raw, self.value, self.kind, self.start, self.mod, self.num = raw, value, kind, start, mod, num
        self.ctx, self.scaled, self.before = "", scaled, ""  # scaled：带了万 / 亿 / K / M / B 这样的单位；before：这个说法前面的几十个字

    def __repr__(self):
        return "Mention(%r, %s, %s, %s)" % (self.raw, self.value, self.kind, self.mod)


def _mod(text, start, end):
    """数字前后的修饰词：约、超过、不到、左右、多"""
    m = _RE_PRE.search(text[max(0, start - 6):start])
    if m:
        for k, ws in _PRE.items():
            if m.group(1) in ws:
                return k
    tail = text[end:end + 3]
    if re.match(r"\s*[多几余]", tail):  # 「7000 多个」
        return OVER
    if re.match(r"\s*(左右|上下)", tail):
        return APPROX
    return EXACT


def _vague_range(num):
    """几十 → (10, 100)，十几 → (10, 20)，数千 → (1000, 10000)，几个 → (3, 10)，两三倍 → (2, 4)"""
    core = "".join(c for c in num if c in CN_CLASS and c != "几")
    if not core:
        return (3, 10)
    if _RE_TWO_DIGITS.fullmatch(core):
        return (CN_DIGITS[core[0]], CN_DIGITS[core[-1]] + 1)
    base = cn_int(core)
    return (base, base + 10) if num.endswith("几") and base < 100 else (base, base * 10)


def _is_year(num, unit, raw):
    """2022 年、二零二二年是日期，不是时长"""
    return unit == "年" and (num >= 1900 or "零" in raw)


def mentions(text):
    """找出一段中文里的所有数字说法（按出现先后）"""
    text = str(text or "").replace("过半", "五成多")  # 「过半」就是「五成多」：连原文一起换，位置才对得上
    masked = _mask(text)
    out, taken = [], []

    def free(a, b):
        return not any(a < y and x < b for x, y in taken)

    def add(m, a, b):
        m.ctx, m.before = text[max(0, a - 40):b + 40], text[max(0, a - 40):a]
        out.append(m)

    for m in _RE_FAN.finditer(masked):
        taken.append((m.start(), m.end()))
        add(Mention(m.group(0), 2.0, "times", m.start(), EXACT), m.start(), m.end())
    for m in _RE_HALF.finditer(masked):
        if free(m.start(), m.end()):
            taken.append((m.start(), m.end()))
            add(Mention(m.group(0), 0.5, "half", m.start(), EXACT), m.start(), m.end())
    def half_more(kind, num, unit, end):
        """「3 天半」「一小时半」：后面跟一个「半」就是再加半个单位"""
        if kind == "time" and masked[end:end + 1] == "半":
            return num + TIME_CN.get(unit, TIME_EN["year"]) * 0.5, end + 1
        return num, end

    for m in _RE_AR.finditer(masked):  # 先认阿拉伯数字：「1000 万」「70 万亿」是一个数
        s0 = m.start()
        if not free(s0, m.end()):
            continue
        taken.append((s0, m.end()))
        num = float(m.group("num").replace(",", ""))
        if m.group("exp"):
            num *= 10.0 ** int(m.group("exp"))
        unit, mod = m.group("unit") or "", _mod(masked, s0, m.end())
        if unit in ("%", "％", "个百分点"):
            kind = "percent"
        elif unit in ("x", "×", "倍", "万倍"):
            kind, num = "times", num * (1e4 if unit == "万倍" else 1)
        elif unit == "成":
            kind, num = "cheng", num * 10
        elif unit in TIME_CN or (unit == "年" and not _is_year(num, unit, m.group(0))):
            kind, num = "time", num * TIME_CN.get(unit, TIME_EN["year"])
        else:
            kind = "num"
            num *= SCALE_CN_AR.get(unit, SCALE_EN[unit.lower()] if len(unit) == 1 and unit in "KMBT" else 1)
        num, end = half_more(kind, num, unit, m.end())
        if end > m.end():
            taken[-1] = (s0, end)
        add(Mention(text[s0:end].strip(), num, kind, s0, mod, scaled=kind == "num" and (unit in SCALE_CN_AR or (len(unit) == 1 and unit in "KMBT"))), s0, end)
    for m in _RE_CN.finditer(masked):
        s0, num = m.start(), m.group("num")
        if not free(s0, m.end()) or not num or (len(num) == 1 and num in "万亿百千" and not m.group("lead")) or (set(num) <= {"零"} and not (m.group("dec") or m.group("pct"))):
            continue  # 光一个「万」「亿」不算数（那是阿拉伯数字后面的单位，上面已经认过了）；「从零」的「零」也不算
        taken.append((s0, m.end()))
        mod = _mod(masked, s0, m.end())
        if m.group("suf"):
            mod = OVER
        if "几" in num or m.group("lead") or (m.group("unit") or "").endswith("倍") and _RE_TWO_DIGITS.fullmatch(num):
            add(Mention(m.group(0), None, "vague-times" if (m.group("unit") or "").endswith("倍") else "vague", s0, mod, num), s0, m.end())
            continue  # 「几十倍」「两三倍」是个范围
        if m.group("den"):
            add(Mention(m.group(0), cn_int(m.group("den")) / cn_int(num), "num", s0, mod), s0, m.end())
            continue
        v = float(cn_int(num))
        if m.group("dec"):
            v = float("%d.%s" % (int(v), "".join(str(CN_DIGITS[c]) for c in m.group("dec"))))
        unit = m.group("unit") or ""
        if m.group("pct"):
            kind = "percent"
        elif unit == "成":
            kind, v = "cheng", v * 10 + (CN_DIGITS[m.group("tenth")] if m.group("tenth") else 0)  # 「九成七」= 97
        elif unit in ("倍", "万倍"):
            kind, v = "times", v * (1e4 if unit == "万倍" else 1)
        elif unit in TIME_CN or (unit == "年" and not _is_year(v, unit, num)):
            kind, v = "time", v * TIME_CN.get(unit, TIME_EN["year"])
        else:
            kind = "num"
        if m.group("dec"):
            m2 = _RE_DEC_SCALE.match(masked, m.end())  # 「一点四万亿」「零点五万」
            if m2:
                v *= SCALE_CN_AR[m2.group(1)]
                m_end = m2.end()
            else:
                m_end = m.end()
        else:
            m_end = m.end()
        v, end = half_more(kind, v, unit, m_end)
        if end > m.end():
            taken[-1] = (s0, end)
        raw = text[s0:end]
        if raw.endswith("以") and text[s0:s0 + 4] == "一半以上":
            raw = "一半以上"  # 蒙版里它换成了「五成多」加一个空位，正则只认出前三个字；说法要写全
        add(Mention(raw, v, kind, s0, mod, scaled=kind == "num" and (unit in SCALE_CN_AR or (m.group("dec") and m_end > m.end()))), s0, end)
    return sorted(out, key=lambda x: x.start)


# ---------------------------------------------------------------- 原文
class SrcNum:
    def __init__(self, value, kind, raw, ctx):
        self.value, self.kind, self.raw, self.ctx = value, kind, raw, ctx


_WORD_VAL = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90}
_W = "|".join(_WORD_VAL)
_TU = "milliseconds?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|years?"
_SU = "thousand|million|billion|trillion|hundred"
_RE_S_DIGIT = re.compile(r"(?<![A-Za-z0-9.])(?P<num>\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:[eE](?P<exp>[+-]?\d+))?[- ]?(?P<unit>%%|[×xX*](?![0-9])|%s|%s|ms|sec|min|h|hr|d|times|fold|[KkMGTB](?![A-Za-z]))?(?P<tail>(?<=[0-9])(?:[KkMmGgTt]?i?[Bb]|ms|px|fps|th|st|nd|rd|°C|FLOPs?|params?|ways?|bits?|layers?|dims?|heads?|tokens?|steps?|epochs?|shots?|classes|GPUs?|CPUs?|imgs?|examples?|bytes?|GHz|MHz|nm|dB|cm|mm|km|kg)\b)?(?![A-Za-z0-9])" % (_TU, _SU))
_RE_S_TIME_GAP = re.compile(r"(?<![A-Za-z0-9.])(?P<num>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:[ ](?P<mid>[A-Za-z0-9+\-]{1,12})[ ]|[ ]?(?P<scale>[Kk]|M|B|T|thousand|million|billion)[ ])(?P<unit>%s)\b" % _TU, re.I)  # 「99,800 H200 hours」「50 GPU hours」「60K hours」：数和单位之间隔着一个词或一个数量级
_RE_S_RANGE = re.compile(r"(?<![A-Za-z0-9.])(?P<a>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*[–—-]\s?(?P<b>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?P<unit>\s?%|\s?(?:times|fold|[×xX]))")  # 「600-1000%」「2-3X」「10–2000 times」：两头都算
_RE_S_ORDERS = re.compile(r"\b(?P<n>one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+orders?\s+of\s+magnitude\b", re.I)  # 「three orders of magnitude」= 1000 倍
_RE_S_COMP_TIME = re.compile(r"(?<![A-Za-z0-9.])(?P<num>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)[ ](?P<mid>[A-Za-z]{2,12})-(?P<unit>%s)\b" % _TU, re.I)  # 「3,000 person-hours」「50 GPU-hours」
_RE_S_WORD = re.compile(r"\b(?P<w>%s)(?:[-\s](?P<w2>one|two|three|four|five|six|seven|eight|nine))?(?:[-\s]+(?P<mul>%s))?(?:[-\s]+(?P<tu>%s))?(?:[-\s]+(?P<tm>times|fold))?\b" % (_W, _SU, _TU), re.I)
_RE_S_TWICE = re.compile(r"\b(twice|double[sd]?|two-fold|2-fold)\b", re.I)
_RE_S_HALF = re.compile(r"\b(?:half|halve[ds]?|1/2)\b", re.I)
_RE_S_FRAC = re.compile(r"(?<![A-Za-z0-9.])(\d{1,4})\s*/\s*(\d{1,4})(?![A-Za-z0-9])")
_RE_S_POW = re.compile(r"(?P<a>\d+(?:\.\d+)?)?\s*times\s*10\s*\^\s*\{?(?P<b>-?\d+)\}?")
_RE_S_VAGUE = re.compile(r"\b(hundreds|thousands|millions|dozens|tens)\s+of\b", re.I)
_VAGUE = [(10, 100, ("tens", "dozens")), (100, 1000, ("hundreds",)), (1000, 10000, ("thousands",)), (10000, 1e15, ("thousands", "millions"))]
_RE_TOKEN = re.compile(r"[A-Za-z][A-Za-z0-9_+\-.]+|\d+(?:\.\d+)?")


def norm(text):
    """统一各种写法：负号、不停行空格、LaTeX 里转坏了的符号和千分位
    （ar5iv / arxiv 的 HTML 转出来常有 \% 、\text{…}、「90true000」这种坏掉的千分位）"""
    text = str(text or "")
    for a, b in (("\u2212", "-"), ("\u2013", "-"), ("\u2014", "-"), ("\u00a0", " "), ("\u00ad", ""), ("\\%", "%"), ("{,}", ","), ("\\,", ""), ("\\;", " "), ("\\ ", " "), ("\\times", " times "), ("×", " times "), ("\\sim", " ~ "), ("\\approx", " ~ "), ("\\gtrsim", " ~ "), ("\\lesssim", " ~ "), ("~", " "), ("$", " ")):
        text = text.replace(a, b)
    for _ in range(3):
        text = re.sub(r"\\(?:text|mathrm|mathbf|mathit|textbf|textit|boldsymbol|operatorname)\{([^{}]*)\}", r"\1", text)
    text = re.sub(r"(\d)true(?=\d{3})", r"\1,", text)  # 90true000 → 90,000
    text = re.sub(r"(?<![0-9][eE])(?<=[A-Za-z])(?=\d{1,2}(?![0-9A-Za-z]))", " ", text)  # 「35MB4」：脚注编号贴在单位后面（1e3 这样的科学计数法不动）
    return re.sub(r"[ \t\r\f\v]+", " ", text)


class Source:
    """论文原文（纯文本）和里面所有的数"""

    def __init__(self, text, extra=()):
        self.text = norm(text)
        self.plain, self.percent, self.times, self.time = [], [], [], []
        self.by_value, self.half, self.vague, self.units = {}, False, set(), set()
        self._scan()
        for v in extra:
            self._add(float(v), "num", str(v), "(另外提供的数，比如发表年份)")

    def _add(self, v, kind, raw, ctx):
        n = SrcNum(v, kind, raw, ctx)
        {"percent": self.percent, "times": self.times, "time": self.time}.get(kind, self.plain).append(n)
        if kind == "num":
            self.by_value.setdefault(_key(v), []).append(n)
        return n

    def _ctx(self, at):
        return self.text[max(0, at - 70):at + 80].strip()

    def _num(self, v, ctx, raw=None):
        self._add(v, "num", raw or fmt(v), ctx)

    def _scan(self):
        t = self.text
        for m in _RE_S_DIGIT.finditer(t):
            num = float(m.group("num").replace(",", ""))
            if m.group("exp"):
                num *= 10.0 ** int(m.group("exp"))
            unit = (m.group("unit") or "").lower()
            if unit not in TIME_EN and unit.endswith("s") and unit[:-1] in TIME_EN:
                unit = unit[:-1]  # hours → hour
            ctx = self._ctx(m.start())
            if unit == "%":
                self._add(num, "percent", m.group(0), ctx)
                self._num(num, ctx)  # 歌词里常常不写百分号：「八十八变四十六」
                self._num(num / 100, ctx)  # 「四分之一」对得上 25%
            elif unit in ("×", "x", "*", "times", "fold"):
                self._add(num, "times", m.group(0), ctx)
                if num:
                    self._num(1 / num, ctx)  # 「七分之一的时间」对得上 7 倍
            elif unit in TIME_EN:
                self._add(num * TIME_EN[unit], "time", m.group(0), ctx)
                self._num(num, ctx)
            elif unit in SCALE_EN:
                self._add(num * SCALE_EN[unit], "num", m.group(0), ctx)
            else:
                self._num(num, ctx, m.group("num"))
        for m in _RE_S_TIME_GAP.finditer(t):
            u = m.group("unit").lower()
            u = u if u in TIME_EN else u.rstrip("s")
            sc = SCALE_EN.get((m.group("scale") or "").lower(), 1)
            self._add(float(m.group("num").replace(",", "")) * sc * TIME_EN[u], "time", m.group(0), self._ctx(m.start()))
        for m in _RE_S_COMP_TIME.finditer(t):
            u = m.group("unit").lower()
            u = u if u in TIME_EN else u.rstrip("s")
            self._add(float(m.group("num").replace(",", "")) * TIME_EN[u], "time", m.group(0), self._ctx(m.start()))
        for m in _RE_S_WORD.finditer(t):
            v = float(_WORD_VAL[m.group("w").lower()] + (_WORD_VAL[m.group("w2").lower()] if m.group("w2") else 0))
            ctx = self._ctx(m.start())
            if m.group("mul"):
                v *= SCALE_EN[m.group("mul").lower()]
            if m.group("tu"):
                tu = m.group("tu").lower()
                self._add(v * TIME_EN[tu if tu in TIME_EN else tu.rstrip("s")], "time", m.group(0), ctx)
            if m.group("tm"):
                self._add(v, "times", m.group(0), ctx)
            self._num(v, ctx)
        for m in _RE_S_TWICE.finditer(t):
            self._add(2.0, "times", m.group(0), self._ctx(m.start()))
        for n in list(self.percent):
            if abs(n.value - 100) < 1e-9 and re.search(r"(?i)increas|improv|gain|boost|higher|more|raise", n.ctx):
                self._add(2.0, "times", n.raw, n.ctx)  # 「increase … by 100%」= 翻倍
        for m in _RE_S_RANGE.finditer(t):
            a, u = float(m.group("a").replace(",", "")), m.group("unit").strip().lower()
            self._add(a, "percent" if u == "%" else "times", m.group(0), self._ctx(m.start()))
        for m in _RE_S_ORDERS.finditer(t):
            w = m.group("n").lower()
            n = _WORD_VAL.get(w, None)
            n = int(w) if n is None and w.isdigit() else n
            if n is not None and 0 < n <= 12:
                self._add(float(10 ** n), "times", m.group(0), self._ctx(m.start()))
        self.half = bool(_RE_S_HALF.search(t))
        for m in _RE_S_FRAC.finditer(t):
            a, b = float(m.group(1)), float(m.group(2))
            if b and a < b * 1000:
                self._num(a / b, self._ctx(m.start()))
                if 0 < a / b <= 1 and b <= 1000:
                    self._add(100 * a / b, "percent", m.group(0), self._ctx(m.start()))
        for m in _RE_S_POW.finditer(t):
            b = int(m.group("b"))
            if -30 <= b <= 30:
                self._num(float(m.group("a") or 1) * 10.0 ** b, self._ctx(m.start()))
        self.vague = {w.lower() for w in _RE_S_VAGUE.findall(t)}
        self.units = {u.lower().rstrip("s") if u.lower() not in ("ms",) else u.lower() for u in re.findall(r"\b(%s)\b" % _TU, t, re.I)}  # 原文里出现过哪些时间单位


def _best(cands, m):
    """同一个数在原文里出现好几次：挑周围词和这一集上下文最像的那处，给人复核时看"""
    if len(cands) < 2:
        return cands[0] if cands else None
    want = set(w.lower() for w in _RE_TOKEN.findall(m.ctx or ""))
    return max(cands, key=lambda n: len(want & set(w.lower() for w in _RE_TOKEN.findall(n.ctx))))


def _hit(value, nums, mod):
    """按修饰词的宽严，在候选里找一个对得上的"""
    for n in nums:
        s = n.value
        if mod == APPROX:
            ok = abs(s - value) <= max(abs(value) * 0.10, 0.05)
        elif mod == OVER:
            ok = value * 0.98 <= s <= value * 1.4
        elif mod == UNDER:
            ok = value * 0.5 <= s <= value * 1.02
        elif mod == ATLEAST:
            ok = s >= value * 0.98
        elif mod == ATMOST:
            ok = s <= value * 1.02
        else:
            ok = _key(s) == _key(value)
        if ok:
            return n
    return None


def _hit_mod(value, nums, mod):
    if mod == EXACT:
        return [n for n in nums if _key(n.value) == _key(value)]
    lo, hi = value * 0.4, value * (1.1 if mod in (UNDER, ATMOST) else 2.2)
    hit = _hit(value, [n for n in nums if lo <= n.value <= hi], mod)
    return [hit] if hit else []


def _rounded(value, nums):
    """原文的数按这一位的精度取整后正好是它：99,800 → 「十万」，46.2% → 「四十六」"""
    if value == 0:
        return []
    half = 0.5 * 10 ** (math.floor(math.log10(abs(value))) - sig_digits(value) + 1)
    return [n for n in nums if _key(n.value) != _key(value) and abs(n.value - value) <= half + 1e-12]


def _plain_table(src, m, lo=None, hi=None):
    """论文表格里的数常常不带单位（表头写了 % 或 ms）：63.08% 对得上表格里的 63.08，41.7 毫秒对得上 41.7。
    不能随便对：要么这个数有辨识度（带小数，或至少三位有效数字），要么原文里对上的那个数带小数（79% 对得上 79.2、14% 对得上 14.0）"""
    value, mod = m.value, m.mod
    half = 0.5 * 10 ** (math.floor(math.log10(abs(value))) - sig_digits(value) + 1) if value else 0
    special = lambda n: sig_digits(n.value) >= 3 or not float(n.value).is_integer()  # noqa: E731
    if lo is not None:
        cands = [n for n in src.plain if lo <= n.value < hi and special(n)]
    elif mod == EXACT:
        if sig_digits(value) >= 3 or not float(value).is_integer() or "." in m.raw:
            cands = src.by_value.get(_key(value), [])
        else:
            cands = [n for n in src.by_value.get(_key(value), []) if "." in n.raw] or [n for n in src.plain if abs(n.value - value) <= half and not float(n.value).is_integer()]
    else:
        cands = [n for n in src.plain if abs(n.value - value) <= max(abs(value) * 0.10, 0.05) and special(n)]
    return _best(cands, m)


def _is_name(m):
    """型号名、论文名里的数字（RTX 3090、Llama 2、arXiv 2612.04357）：不是论文的结论"""
    if m.kind != "num":
        return False
    raw = m.raw.strip()
    if re.fullmatch(r"\d{4}\.\d{4,5}", raw):
        return True
    if re.fullmatch(r"(?i)(RTX\s*)?(3090Ti|3090|4090|A100|H100|V100|A6000)", raw):
        return True
    if re.search(r"[A-Za-z]-$", m.before):  # GPT-4、LLaMA-7B、Qwen2-72B
        return True
    return bool(re.fullmatch(r"\d{1,2}(?:\.\d+)?", raw)) and bool(re.search(r"[A-Z][A-Za-z]+\s$", m.before))  # Llama 2、Gemini 1.5


def _is_date(m, path, year):
    """年份（2024 年、二零一七年）和开场小字里的发表时间：来自论文的元信息，正文里不会写"""
    if m.kind != "num" or m.mod != EXACT or m.value is None or not float(m.value).is_integer() or not 1900 <= m.value <= 2100:
        return False
    return m.raw.rstrip().endswith("年") or path.startswith("scenes/0/v/") or bool(year and abs(m.value - year) <= 1)


def find(src, m):
    """这一个数字说法在原文里找得到吗？返回 (命中的数或 None, 状态, 一句说明)
    状态：exact / approx / rounded（原文的数取整后是它）/ table（原文里不带单位，多半在表格里）"""
    if m.kind == "half":
        if src.half:
            return SrcNum(0.5, "half", "half", "原文里有 half / halve / 1/2"), "exact", ""
        hit = _best([n for n in src.percent if 49 <= n.value <= 51], m)
        return (hit, "exact", "原文里是 50%") if hit else (None, "exact", "")
    if m.kind == "cheng":
        lo, hi = (m.value, m.value + 10) if m.mod == OVER else (m.value - 3, m.value + 5)
        hit = _best([n for n in src.percent if lo <= n.value < hi], m)
        if hit:
            return hit, "approx", ""
        hit = _plain_table(src, m, m.value - 0.6, m.value + 0.6) if m.mod == EXACT else _plain_table(src, m, lo, hi)  # 「六成多」能对上 63.08；「三成五」只认 35.0 左右的
        return (hit, "table", "原文里的数不带 %（多半在表格里）") if hit else (None, "approx", "原文里 %g%%~%g%% 之间要有百分数" % (lo, hi))
    if m.kind == "times":
        hits = _hit_mod(m.value, src.times, m.mod)
        if hits:
            return _best(hits, m), ("approx" if m.mod != EXACT else "exact"), ""
        hits = _rounded(m.value, src.times)
        return (_best(hits, m) if hits else None), "rounded", ""
    if m.kind in ("percent", "time"):
        pool = src.percent if m.kind == "percent" else src.time
        hits = _hit_mod(m.value, pool, m.mod)
        if hits:
            return _best(hits, m), ("approx" if m.mod != EXACT else "exact"), ""
        hits = _rounded(m.value, pool)
        if hits:
            return _best(hits, m), "rounded", ""
        if m.kind == "time" and m.mod == EXACT:
            word = next((en for cn, en in CN2EN.items() if cn in m.raw), None)  # 「一小时」：原文只要提过 hour 这个词就算对得上
            if word and word in src.units and abs(m.value / TIME_EN[word] - 1) < 1e-9:
                return SrcNum(m.value, "time", word, "原文里有 %s 这个时间单位" % word), "exact", "一（个单位）对得上原文里的单位词"
        hit = _plain_table(src, m)
        if m.kind == "time" and not hit:
            word = next((en for cn, en in CN2EN.items() if cn in m.raw), None)
            if word:
                probe = copy.copy(m)
                probe.value = m.value / TIME_EN[word]
                hit = _plain_table(src, probe)
        if hit:
            return hit, "table", "原文里的数不带单位（多半在表格里，表头写了单位）"
        return None, "rounded", ""
    if m.mod == EXACT:
        hits = src.by_value.get(_key(m.value), [])
        if hits:
            return _best(hits, m), "exact", ""
        hits = _rounded(m.value, [n for n in src.plain if abs(n.value - m.value) <= max(abs(m.value) * 0.6, 1)])
        return (_best(hits, m) if hits else None), "rounded", ""
    hits = _hit_mod(m.value, src.plain, m.mod)
    return (_best(hits, m) if hits else None), "approx", ""


def judge(m, src, derived=None, quotes=None, path="", year=None):
    """给一个数字说法下结论。返回一行记录（给复核表用）
    status：exact / approx / rounded / table / quote / derived / vague / skipped / context 是过的；unsupported 是错误；
    declared-unverified、vague-unmatched 要提醒人看。"""
    row = {"text": m.raw, "value": None if m.value is None else fmt(m.value), "kind": m.kind, "status": "unsupported", "evidence": "", "note": ""}
    if m.kind in ("vague", "vague-times"):
        lo, hi = _vague_range(m.num)
        if hi <= 10:
            row["status"] = "skipped"  # 「几遍」「几帧」：口语里的小数量，不算数字
            return row
        if m.kind == "vague-times":
            hit = _best([n for n in src.times if lo <= n.value < hi], m)
            row.update(status="vague" if hit else "vague-unmatched", evidence="原文：" + hit.ctx if hit else "", note="原文里要有 %g~%g 倍的说法" % (lo, hi))
            return row
        want = next((ws for a, b, ws in _VAGUE if a <= lo < b), ())
        words = sorted(src.vague & set(want))
        hit = None if words else _best([n for n in src.plain if lo <= n.value < hi], m)
        row.update(status="vague" if (words or hit) else "vague-unmatched", evidence=("原文里有 " + "、".join(words) + " of") if words else ("原文：" + hit.ctx if hit else ""))
        return row
    if m.kind == "num" and m.value == 1 and re.fullmatch(r"[一1]\s*[个张块条位名种次步遍轮层级组套台项篇页行人家字本只朵颗片段句声番]?", m.raw.strip()):
        row["status"] = "skipped"  # 「一张图」「一个想法」「一篇论文」里的「一」不算数字说法
        return row
    if _is_date(m, path, year):
        row.update(status="skipped", note="年份：发表时间来自 arXiv 的论文信息，不在正文里核")
        return row
    if _is_name(m):
        row.update(status="skipped", note="型号名、论文名里的数字")  # RTX 3090、Llama 2、arXiv 2612.04357
        return row
    if m.kind == "time" and "年" in m.raw:  # 「六年之后」「两年」：历史背景里的时间跨度，论文自己不会写
        row.update(status="context", note="时间跨度是历史背景，论文里不会写；要核就对别的论文的发表年份")
        return row
    hit, status, note = find(src, m)
    if hit:
        row.update(status=status, evidence="原文：" + hit.ctx, note=note)
        return row
    if m.kind == "num" and m.scaled and "参数" in (m.ctx or ""):  # 「参数 1.1 亿」对得上表格里的 110（表头写了单位是百万）
        for div in (1e3, 1e6, 1e9, 1e12):
            cands = src.by_value.get(_key(m.value / div))
            if cands:
                row.update(status="table", evidence="原文：" + cands[0].ctx, note="原文里不带单位，按「参数」的常见单位（百万 / 十亿）对上的")
                return row
    if quotes:
        hit, status, _ = find(quotes if isinstance(quotes, Source) else Source(quotes), m)
        if hit:
            row.update(status="quote", evidence="引句里也有这个数")
            return row
    for d in derived or []:
        t = str(d.get("text") or "")
        if not t or not (t in m.raw or m.raw in t):
            continue
        try:
            basis = [float(x) for x in d.get("basis") or []]
        except (TypeError, ValueError):
            basis = []
        if basis and all(src.by_value.get(_key(b)) for b in basis):
            row["note"] = "%s（依据 %s）" % (d.get("how") or "换算", "、".join(fmt(b) for b in basis))
            row["status"] = "derived" if _derive(m.value, basis) else "declared-unverified"
        else:
            row.update(status="declared-unverified", note="申报的依据在原文里找不到")
        return row
    return row


def _derive(v, basis):
    """申报的换算能不能用简单的四则运算验证：比值、差、变化率、和、积"""
    if v is None or len(basis) < 2 or not basis[0]:
        return False
    a, b = basis[0], basis[1]
    cands = [b / a, (b - a) / a * 100, b - a, a + b, a * b]
    return any(abs(c - v) <= max(abs(v) * 0.06, 0.05) for c in cands)


def texts(ep):
    """走遍一集里给人看的文字：(位置, 文字)。大数字画面里的 value 也算。元信息（年份、机构、作者、标签）不算。"""
    out = []
    for k in ("title_zh", "evidence", "motivation", "method", "result", "conclusion"):
        if isinstance(ep.get(k), str):
            out.append((k, ep[k]))

    def visit(node, path, skip=()):
        if isinstance(node, dict):
            for k, v in node.items():
                if k not in skip:
                    visit(v, path + "/" + k)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                visit(v, "%s/%d" % (path, i))
        elif isinstance(node, str) and node.strip():
            out.append((path, node))

    for i, s in enumerate(ep.get("scenes") or []):
        if not isinstance(s, dict):
            continue
        base = "scenes/%d" % i
        if isinstance(s.get("n"), str):
            out.append((base + "/n", s["n"]))
        v = s.get("v")
        if isinstance(v, dict) and s.get("t") == "counter" and isinstance(v.get("value"), (int, float)) and not isinstance(v.get("value"), bool):
            out.append((base + "/v/value", fmt(v["value"]) + (v.get("unit") or "")))
        visit(v, base + "/v", skip=("src", "teaser", "tokens", "kicker", "value", "show", "dots", "steps", "decimals"))
    visit(ep["lyrics"].get("lines") if isinstance(ep.get("lyrics"), dict) else None, "lyrics/lines")
    return out


def check_episode_numbers(ep, source, derived=None, quotes=None):
    """核对一集里的所有数字。返回 (errors, warns, rows)。
    source：Source 对象或纯文本；derived：申报的换算 [{ text, basis: [数, 数], how }]；quotes：模型给的原文引句（已经核对过确实在论文里）。"""
    src = source if isinstance(source, Source) else Source(source)
    if quotes is not None and not isinstance(quotes, Source):
        quotes = Source("\n".join(quotes) if isinstance(quotes, (list, tuple)) else quotes)  # 引句可以给一串
    errors, warns, rows = [], [], []
    year = ep.get("year") if isinstance(ep, dict) else None
    sc = ep.get("scenes") if isinstance(ep, dict) else None
    outro = "scenes/%d/" % (len(sc) - 1) if isinstance(sc, list) and sc and isinstance(sc[-1], dict) and sc[-1].get("t") == "outro" else None
    for path, text in texts(ep):
        for m in mentions(text):
            row = judge(m, src, derived, quotes, path=path, year=year)
            row["where"] = path
            if row["status"] == "unsupported" and outro and path.startswith(outro):
                row.update(status="context", note="结尾预告里说的是别的论文，不在这一篇里核")  # 「下一篇：Whisper，68 万小时音频」
            rows.append(row)
            if row["status"] == "unsupported":
                errors.append("%s：「%s」在论文原文里找不到出处" % (path, m.raw))
            elif row["status"] == "vague-unmatched":
                warns.append("%s：「%s」是模糊数量词，原文里也没有类似的说法" % (path, m.raw))
            elif row["status"] == "declared-unverified":
                warns.append("%s：「%s」是换算出来的数（%s），请人确认算得对不对" % (path, m.raw, row["note"]))
    for path, text in texts(ep):
        for w in CLAIM_WORDS:
            if w in text:
                warns.append("%s：「%s」是绝对化的说法，请确认论文里有依据" % (path, w))
    return errors, warns, rows


def load_source(path, extra=()):
    with open(path, encoding="utf-8") as f:
        return Source(f.read(), extra)
