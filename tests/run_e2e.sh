#!/bin/bash
# Lance toutes les suites Playwright (ports dédiés, groupes parallèles).
# Usage : bash tests/run_e2e.sh
# AXE : tests/vendor/axe.min.js (copié depuis /tmp/axe.min.js ou node_modules/axe-core).
set -e
cd "$(dirname "$0")/.."
python3 - <<'PY'
import sys;sys.path.insert(0,'tests/e2e')
from axeutil import ensure;ensure()
print('axe-core prêt')
PY
R=${OUTDIR:-/tmp/e2e-ci}; rm -rf "$R"; mkdir -p "$R"
echo "== e2e ==" > "$R/summary.txt"
run(){ for f in "$@"; do
  [ -f "$f" ] || continue
  n=$(basename "$f" .py); s=$(date +%s)
  OUT="$R/out_$n" timeout 1200 python3 "$f" > "$R/$n.log" 2>&1
  rc=$?; [ $rc = 0 ] && st=PASS || st=FAIL
  echo "$st $n $(( $(date +%s)-s ))s" | tee -a "$R/summary.txt"
  [ $rc = 0 ] || echo "$n a échoué (voir $R/$n.log)" >&2
done; }
A=$(grep -l "18765" tests/e2e/test_*.py || true)
B=$(grep -l "18766" tests/e2e/test_*.py || true)
C=$(ls tests/e2e/test_*.py | grep -v -F "$(printf '%s\n' $A $B)")
C1=$(echo "$C" | awk 'NR%2==1')
C2=$(echo "$C" | awk 'NR%2==0')
run $A & p1=$!
run $B & p2=$!
run $C1 & p3=$!
run $C2 & p4=$!
wait $p1 $p2 $p3 $p4
echo DONE >> "$R/summary.txt"
cat "$R/summary.txt"
grep -q '^FAIL ' "$R/summary.txt" && exit 1
exit 0
