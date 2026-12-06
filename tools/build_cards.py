#!/usr/bin/env python3
"""宇宙狗 · 分享卡片图（1200×630 的 JPG）

由 tools/release.mjs 调用：从标准输入读 JSON，把每一集的卡片写到 og/<id>.jpg。
只依赖 Pillow（pip install Pillow）。字体优先用系统里的中文黑体，找不到就退回 Pillow 自带的字体。

手动试一张：
    echo '{"outDir": ".", "host": "cosmodog.example", "eps": [{"id": "demo", "title_zh": "越简单越对齐", ...}]}' | python3 tools/build_cards.py
"""
import json
import os
import random
import sys

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
except ImportError:  # 没装 Pillow：告诉调用方跳过卡片
    print(json.dumps({"ok": False, "error": "no Pillow"}))
    sys.exit(2)

W, H = 1200, 630
BG = (5, 6, 15)
INK = (240, 243, 255)
INK2 = (168, 175, 196)
INK3 = (122, 128, 150)
LIME = (216, 255, 62)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# 中文字体候选：macOS 冬青黑体 / 苹方，Linux 思源黑体，Windows 微软雅黑
CJK = [
    ("/System/Library/Fonts/Hiragino Sans GB.ttc", {700: 2, 400: 0}),  # W6 / W3
    ("/System/Library/Fonts/PingFang.ttc", {}),
    ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", {}),
    ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", {}),
    ("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc", {}),
    ("C:/Windows/Fonts/msyhbd.ttc", {}),
    ("C:/Windows/Fonts/msyh.ttc", {}),
]
DISP = [os.path.join(ROOT, "vendor/fonts/space-grotesk-latin-700-normal.woff2"), "/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf"]


def pick(cands):
    for path, *rest in cands:
        if os.path.exists(path):
            return path, (rest[0] if rest else {})
    return None, {}


def font(kind, size):
    """kind: 'bold' / 'text' / 'disp'"""
    path, idx = pick(CJK)
    if kind == "disp":
        p, _ = pick([(x,) for x in DISP])
        if p:
            return ImageFont.truetype(p, size)
    if path:
        index = idx.get(700 if kind == "bold" else 400, 0)
        try:
            return ImageFont.truetype(path, size, index=index)
        except OSError:
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def hexc(s):
    s = str(s).lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def glow(size, center, radius, color, alpha):
    """一团柔和的光：从中心往外越来越透明"""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 28
    for i in range(steps):
        t = i / steps
        r = radius * (1 - t)
        a = int(alpha * (t ** 1.6))
        d.ellipse([center[0] - r, center[1] - r, center[0] + r, center[1] + r], fill=color + (a,))
    return layer.filter(ImageFilter.GaussianBlur(radius * 0.12))


def planet(r, colors):
    """一颗行星：亮面在左上，暗面在右下，带一点高光"""
    size = (2 * r, 2 * r)
    lo, mid, hi = hexc(colors[2]), hexc(colors[1]), hexc(colors[0])
    grad = Image.new("RGB", (4, 4))
    px = grad.load()
    for y in range(4):
        for x in range(4):
            px[x, y] = mix(lo, hi, (x + (3 - y)) / 6)
    base = grad.resize(size, Image.BICUBIC)
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).ellipse([0, 0, 2 * r - 1, 2 * r - 1], fill=255)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    hl = glow(size, (r * 0.62, r * 0.56), r * 0.78, hi, 190)
    out.alpha_composite(Image.composite(hl, Image.new("RGBA", size, (0, 0, 0, 0)), mask))
    return out


NO_START = set("，。、；：？！）」』】》…—·%,.;:?!)]}") # 不能落在行首的标点（避头点）
NO_END = set("（「『【《([{") # 不能落在行尾的标点
MEASURE = set("个种条件张位名台块篇集道些倍成一二三四五六七八九十两万千百") # 量词、数字：行尾留着它们，读起来断得不是地方
CN_NUM = set("一二三四五六七八九十百千万亿两")
latin = str.isascii # 英文、数字（中文字在 Python 里也算「字母数字」，所以只认 ASCII）
BREAK_AFTER = set("，、：；？!！ ") # 断在这些后面最顺
WORDS = ["公司", "模型", "智能体", "机器人", "一步", "学习", "推理", "生成", "世界", "人类", "问题", "答案", "数据", "显卡", "奖励", "记忆", "思考", "画画", "代码", "星球", "论文", "语言", "视觉", "视频", "训练", "参数", "注意力", "算法", "强化", "搜索", "工具", "专家", "小镇", "上网", "上班", "干活", "听话", "打分", "作弊", "投票", "显存", "缓存", "机器", "神经", "翻译", "推荐", "数学", "安全", "改进", "操作", "预测", "任务", "文本", "图像", "提示", "定理", "函数", "程序", "作者", "研究", "自我", "真正", "只是", "就是", "学会", "读懂", "看懂", "听懂", "写出来", "画出来", "程序员", "百万", "千万", "换成", "变成", "学会", "做到", "做好", "读懂", "看懂", "听懂", "找出", "造出", "画出", "写出", "训出", "做出", "改好", "修好", "治好", "赢过", "超过", "甩开", "追平", "压回", "涨了", "掉了", "真的", "不是", "不如", "反而", "其实", "为什么", "怎么", "什么", "如果", "还是", "只要", "只有", "就能", "就会", "聊天", "难题", "例子", "切成", "长出", "资料", "写成", "自己", "写进", "大模型", "打平"] # 常见词，尽量不从中间断开


def wrap(draw, text, fnt, maxw, maxlines):
    """按字断行（中文没有空格），最多 maxlines 行，放不下加省略号。
    标点不落在行首：放不下就把它前面那个字一起带到下一行；整段最后的一个标点挂在行尾"""
    lines, cur, cut = [], "", False
    for i, ch in enumerate(text):
        if not cut and (draw.textlength(cur + ch, font=fnt) <= maxw or not cur):
            cur += ch
            continue
        if ch in NO_START and i == len(text) - 1 and not cut: # 整段最后一个标点：挂在行尾
            cur += ch
            continue
        if latin(ch) and cur and latin(cur[-1]) and cur.rfind(" ") > 0: # 英文单词、数字不从中间拆开
            j = cur.rfind(" ")
            lines.append(cur[:j])
            cur = cur[j + 1:] + ch
            if len(lines) == maxlines:
                cut = True
                break
            continue
        carry = 1 if (ch in NO_START or (cur and cur[-1] in NO_END)) and len(cur) > 1 else 0
        lines.append(cur[:len(cur) - carry] if carry else cur)
        cur = (cur[-carry] if carry else "") + ch
        if len(lines) == maxlines: # 已经是最后一行：后面的都不要了
            cut = True
            break
    if cut: # 放不下：最后一行末尾换成省略号（别停在半个标点上）
        last = lines[-1]
        while last and (last[-1] in NO_START or last[-1] in NO_END or draw.textlength(last + "…", font=fnt) > maxw):
            last = last[:-1]
        lines[-1] = last + "…"
    elif cur:
        lines.append(cur)
    return lines


def split2(draw, t, fnt, maxw):
    """两行标题的断点：不把标点甩到第二行开头，不拆开英文、数字和常见词，两行长短尽量接近，优先断在标点或空格后面"""
    def in_word(k): # 这个断点是不是落在某个常见词的中间（每一处出现都查）
        for w in WORDS:
            i = t.find(w)
            while i != -1:
                if i < k < i + len(w):
                    return True
                i = t.find(w, i + 1)
        return False
    best = None
    for k in range(1, len(t)):
        a, b = t[:k].rstrip(), t[k:].lstrip() # 断在空格处时，空格本身不算
        if not a or not b or b[0] in NO_START or a[-1] in NO_END:
            continue
        wa, wb = draw.textlength(a, font=fnt), draw.textlength(b, font=fnt)
        if wa > maxw or wb > maxw:
            continue
        x, y = a[-1], b[0] # 断点两侧的字
        at_space = a != t[:k] or b != t[k:]
        unit = CN_NUM | {"倍"}
        if (latin(x) and latin(y)) or (latin(x) and y in unit) or (x in unit and latin(y)): # 英文、数字不拆开；「5 / 倍」「1000 万 / token」不拆
            continue
        score = abs(wa - wb) / max(wa, wb) # 0 = 两行一样长
        if at_space:
            score -= 0.5
        elif x in BREAK_AFTER:
            score -= 0.35 # 断在标点、空格后面更顺，宁可两行长短差一点
        if x in MEASURE:
            score += 0.3 # 「训出一个 / 会作弊的 AI」不如「训出 / 一个会作弊的 AI」
        if x in CN_NUM and y in CN_NUM:
            score += 0.6 # 「两 / 百万」这样的数字不拆
        if k >= 2 and k + 2 <= len(t) and t[k - 2] == t[k] and t[k - 1] == t[k + 1]:
            score += 0.6 # 「一步 / 一步」这样的叠词不拆
        if y == "的" and not latin(x) and x not in BREAK_AFTER:
            score += 0.6 # 「大模型 / 的 API 幻觉」不如「大模型的 / API 幻觉」
        if latin(y) and not latin(x) and x not in BREAK_AFTER:
            score += 0.45 # 「AI 修得了 / 真 Bug 吗」好过「AI 修得了真 / Bug 吗」：紧跟在英文词前面的那个字，多半是修饰它的
        if in_word(k):
            score += 0.6 # 别把常见词从中间断开
        if best is None or score < best[0]:
            best = (score, a, b)
    return [best[1], best[2]] if best else None


def card(ep, host, logo):
    img = Image.new("RGB", (W, H), BG)
    rnd = random.Random(ep["id"])
    # 星空
    stars = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(stars)
    for _ in range(90):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        rr = rnd.choice([0.6, 0.7, 0.9, 1.1, 1.5])
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(255, 255, 255, rnd.randint(40, 150)))
    img.paste(stars, (0, 0), stars)

    c1, c2 = hexc(ep["color"]), hexc(ep["color2"])
    cx, cy, r = 985, 315, 205
    g = glow((W, H), (cx, cy), 470, c2, 120)
    img.paste(g, (0, 0), g)

    # 行星环：后半圈先画，行星压在上面，前半圈再补
    ring = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ring)
    a, b = r * 1.42, r * 0.34
    for k, wdt in ((1.0, 7), (0.9, 3)):
        dr.ellipse([cx - a * k, cy - b * k, cx + a * k, cy + b * k], outline=mix(c2, (255, 255, 255), 0.25) + (200,), width=wdt)
    ring = ring.rotate(-16, center=(cx, cy), resample=Image.BICUBIC)
    front = ring.crop((0, cy, W, H))
    img.paste(ring, (0, 0), ring)

    p = planet(r, ep["planet"])
    img.paste(p, (cx - r, cy - r), p)
    img.paste(front, (0, cy), front)

    d = ImageDraw.Draw(img)
    # 顶部：小狗 + 名字
    if logo:
        icon = Image.open(logo).convert("RGBA").resize((56, 56), Image.LANCZOS)
        img.paste(icon, (64, 52), icon)
    f_name, f_en, f_pill = font("bold", 27), font("disp", 12), font("text", 14)
    d.text((134, 52), "宇宙狗", font=f_name, fill=INK)
    d.text((135, 86), "C O S M O D O G", font=f_en, fill=LIME)
    pw = d.textlength("论文串烧", font=f_pill)
    d.rounded_rectangle([232, 62, 232 + pw + 26, 62 + 30], radius=15, outline=(*INK3, 255), width=1)
    d.text((245, 69), "论文串烧", font=f_pill, fill=INK2)

    # 星球 + 集数
    y = 196
    mini = planet(13, ep["planet"])
    img.paste(mini, (72, y - 14), mini)
    f_alb, f_no = font("text", 22), font("disp", 19)
    d.text((106, y - 15), ep["album"], font=f_alb, fill=INK2)
    tw = d.textlength(ep["album"], font=f_alb)
    d.text((106 + tw + 18, y - 14), "EP " + str(ep["ep"]).zfill(2), font=f_no, fill=LIME)

    # 标题：最多两行，放不进就缩小字号
    maxw = 730 # 标题不要压到行星环上
    size = 82
    while True:
        f_t = font("bold", size)
        lines = wrap(d, ep["title"], f_t, maxw, 2)
        if not lines[-1].endswith("…") or size <= 44:
            break
        size -= 4
    t = ep["title"]
    if len(lines) == 2: # 两行：挑一个不把标点甩到行首、两行长短接近的断点
        lines = split2(d, t, f_t, maxw) or lines
    ty = y + 44
    for ln in lines:
        d.text((70, ty), ln, font=f_t, fill=INK)
        ty += int(size * 1.22)

    # 一句话
    f_e = font("text", 29)
    ey = ty + 20
    for ln in wrap(d, ep.get("evidence") or "", f_e, 690, 2):
        d.text((72, ey), ln, font=f_e, fill=INK2)
        ey += 44

    # 底部：时长、歌曲版
    by = H - 62
    f_m, f_md = font("disp", 21), font("text", 21)
    x = 72
    d.polygon([(x, by + 5), (x, by + 24), (x + 15, by + 14)], fill=LIME)
    x += 26
    t = str(ep.get("secs") or 60) # 数字用展示字体，汉字用正文字体
    d.text((x, by + 2), t, font=f_m, fill=LIME)
    x += d.textlength(t, font=f_m) + 6
    d.text((x, by + 2), "秒讲明白", font=f_md, fill=LIME)
    x += d.textlength("秒讲明白", font=f_md) + 18
    if ep.get("lyrics"):
        d.text((x, by + 2), "· 还有一首歌", font=f_md, fill=INK3)
        x += d.textlength("· 还有一首歌", font=f_md) + 18
    if ep.get("venue"):
        d.text((x, by + 2), "· " + ep["venue"], font=f_md, fill=INK3)
    if host:
        f_h = font("disp", 19)
        d.text((W - 64 - d.textlength(host, font=f_h), by + 4), host, font=f_h, fill=INK3)
    return img


def main():
    req = json.load(sys.stdin)
    out_dir = os.path.join(ROOT, req.get("outDir", "og"))
    os.makedirs(out_dir, exist_ok=True)
    logo = os.path.join(ROOT, "assets/icon-192.png")
    if not os.path.exists(logo):
        logo = None
    done = []
    for ep in req["eps"]:
        im = card(ep, req.get("host", ""), logo)
        im.save(os.path.join(out_dir, ep["id"] + ".jpg"), "JPEG", quality=86, optimize=True, progressive=True)
        done.append(ep["id"])
    print(json.dumps({"ok": True, "cards": done}))


if __name__ == "__main__":
    main()
