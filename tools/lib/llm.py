"""宇宙狗 · 调大模型（只用标准库，OpenAI 兼容的 /chat/completions 接口）

环境变量（跑的时候才读，方便测试时换掉）
    COSMODOG_LLM_KEY        Key
    COSMODOG_LLM_BASE       接口地址，默认 https://api.openai.com/v1
    COSMODOG_LLM_MODEL      模型名，默认 gpt-4o-mini
    COSMODOG_LLM_JSON=0     接口不支持 response_format 时关掉它
    COSMODOG_LLM_TIMEOUT    单次最长等几秒，默认 240
Key 只在这个脚本里用，不会写进任何生成的文件。
"""
import json
import os
import re
import time
import urllib.error
import urllib.request

DEFAULT_MODEL = "gpt-4o-mini"


def settings():
    return {
        "key": os.environ.get("COSMODOG_LLM_KEY", "").strip(),
        "base": os.environ.get("COSMODOG_LLM_BASE", "https://api.openai.com/v1").rstrip("/"),
        "model": os.environ.get("COSMODOG_LLM_MODEL", DEFAULT_MODEL).strip(),
        "json": os.environ.get("COSMODOG_LLM_JSON", "1") != "0",
        "timeout": float(os.environ.get("COSMODOG_LLM_TIMEOUT", "240") or 240),
    }


def chat(messages, temperature=0.6, log=None, max_tokens=None):
    """发一轮对话，返回模型说的话。接口出错时等几秒再试，三次都不行才报错。"""
    s = settings()
    if not s["key"]:
        raise RuntimeError("没有 Key：请设置环境变量 COSMODOG_LLM_KEY（只在你自己的电脑上用，不会进到网站里）。")
    body = {"model": s["model"], "messages": messages, "temperature": temperature}
    if s["json"]:
        body["response_format"] = {"type": "json_object"}
    if max_tokens:
        body["max_tokens"] = max_tokens
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    for delay in (0, 5, 15):
        try:
            req = urllib.request.Request(s["base"] + "/chat/completions", data=data, method="POST", headers={"Content-Type": "application/json", "Authorization": "Bearer " + s["key"]})
            with urllib.request.urlopen(req, timeout=s["timeout"]) as r:
                d = json.loads(r.read())
            return ((d.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:300].replace(s["key"], "***")
            err = "接口返回 %s：%s" % (e.code, detail)
        except Exception as e:  # noqa: BLE001  超时、断线、返回的不是 JSON
            err = str(e).replace(s["key"], "***")
        if delay:
            if log:
                log("    模型接口出错（%s），%d 秒后重试" % (err[:160], delay))
            time.sleep(delay)
    raise RuntimeError("模型接口连续出错：" + err[:300])


def parse_json(text):
    """把模型输出里的 JSON 对象拿出来（容忍代码块标记和前后多余的话）"""
    text = re.sub(r"^```(?:json)?|```$", "", (text or "").strip(), flags=re.M).strip()
    try:
        obj = json.loads(text)
    except ValueError:
        i, j = text.find("{"), text.rfind("}")
        if i < 0 or j <= i:
            return None
        try:
            obj = json.loads(text[i:j + 1])
        except ValueError:
            return None
    return obj if isinstance(obj, dict) else None


def ask_json(messages, temperature=0.6, log=None, tries=3, max_tokens=None):
    """要一个 JSON 对象：模型没给出能解析的 JSON 时，把话退回去让它重发。返回 (对象, 完整对话)"""
    messages = list(messages)
    for i in range(tries):
        text = chat(messages, temperature if i == 0 else temperature / 2, log=log, max_tokens=max_tokens)
        obj = parse_json(text)
        if obj is not None:
            return obj, messages + [{"role": "assistant", "content": text}]
        if log:
            log("    模型第 %d 次没有输出能解析的 JSON，让它重发" % (i + 1))
        messages += [{"role": "assistant", "content": text[:2000]}, {"role": "user", "content": "上一次的输出不是一个能解析的 JSON 对象。只输出 JSON 对象本身，不要任何解释、不要代码块标记。"}]
    raise ValueError("模型连续 %d 次没有输出 JSON" % tries)
