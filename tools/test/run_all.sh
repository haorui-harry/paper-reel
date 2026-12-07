#!/bin/sh
# 一次跑完所有不联网的自测（不打开浏览器）：按每一项的「退出码」判断过没过——不看输出的最后一行，程序崩了的时候最后一行可能是 Node 自己的话。
# 要装 Node 18 以上和 python3。想指定用哪一个 Node：NODE=/路径/node sh tools/test/run_all.sh
# 用法：sh tools/test/run_all.sh
cd "$(dirname "$0")/../.." || exit 2
N="${NODE:-node}"
command -v "$N" >/dev/null 2>&1 || { echo "找不到 Node（要找的是 $N ）。装一个 Node 18 以上，或者用 NODE=/路径/node 指定用哪一个。"; exit 2; }
command -v python3 >/dev/null 2>&1 || { echo "找不到 python3。其中有四项自测要用它。"; exit 2; }
fail=0
js() {
  out=$("$N" "tools/test/$1" 2>&1)
  if [ $? -eq 0 ]; then echo "ok    $1（$(printf '%s\n' "$out" | grep -c '^✓') 项）"
  else echo "FAIL  $1"; printf '%s\n' "$out" | grep -v '^✓' | head -12; fail=1; fi
}
py() {
  out=$(python3 "$1" $2 2>&1)
  if [ $? -eq 0 ]; then echo "ok    $1 $2（$(printf '%s\n' "$out" | tail -1 | cut -c1-80)）"
  else echo "FAIL  $1 $2"; printf '%s\n' "$out" | tail -12; fail=1; fi
}
for t in wheel_test.mjs glossary_test.mjs learn_test.mjs reco_test.mjs card_test.mjs feeds_test.mjs compose_test.mjs export_test.mjs lazy_test.mjs data_test.mjs selftest.mjs; do js "$t"; done
"$N" tools/check_content.mjs >/dev/null 2>&1 && echo "ok    check_content.mjs" || { echo "FAIL  check_content.mjs"; "$N" tools/check_content.mjs 2>&1 | tail -8; fail=1; }
py tools/validate.py --selftest
py tools/validate.py data/packs/2026-12-04.json --strict
py tools/test/pipeline_test.py
py tools/test/video_agent_test.py
bad=0; for f in js/*.js tools/test/browser/*.mjs; do "$N" --check "$f" 2>/dev/null || { echo "FAIL  语法 $f"; bad=1; }; done
if [ $bad -eq 0 ]; then echo "ok    js/*.js 语法"; else fail=1; fi
out=$("$N" tools/release.mjs --check 2>&1)
if [ $? -eq 0 ]; then echo "ok    release.mjs --check（离线缓存清单是最新的）"; else echo "FAIL  release.mjs --check"; printf '%s\n' "$out" | tail -3; fail=1; fi
[ $fail -eq 0 ] && echo "
都通过了。打开页面的那些实测（键盘、手指点得中点不中、本机数据坏了的时候、全量回归）要装 playwright-core，跑法见 tools/test/browser/README.md。"
exit $fail
