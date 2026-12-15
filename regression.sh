#!/usr/bin/env bash
# Regression gate: run before and after every phase.  Usage: ./regression.sh
# Needs: node, npm, python3 + playwright (chromium). Does NOT need Firebase (demo mode).
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"; cd "$ROOT"
FAIL=0; step() { echo; echo "=== $1"; }
run() { "$@" || { echo "!! FAILED: $*"; FAIL=1; }; }

step "Type check + unit tests (invite)";  ( cd wedding-invite  && run npx tsc -b && run npx vitest run ) || FAIL=1
step "Type check + unit tests (tracker)"; ( cd wedding-tracker && run npx tsc -b && run npx vitest run ) || FAIL=1
step "Build both apps (combined site)";  run ./build-all.sh
step "Build invite alone (its own dist, used by the premium/three_guests e2e on :4190)"; ( cd wedding-invite && run npx vite build >/tmp/invite_dist.log 2>&1 ) || FAIL=1

step "End-to-end (demo mode)"
node serve.mjs >/tmp/serve.log 2>&1 & S1=$!
( cd wedding-invite && npx vite preview --port 4190 --strictPort >/tmp/preview.log 2>&1 ) & S2=$!
sleep 3
for L in ne en; do python3 e2e/three_guests.py $L | tee /tmp/e2e_$L.log | grep -E "FAIL|passed|PASS.*total" ; { grep -q "^FAIL" /tmp/e2e_$L.log || ! grep -q "passed" /tmp/e2e_$L.log; } && FAIL=1; done
python3 e2e/premium.py | tee /tmp/e2e_premium.log | grep -E "FAIL" ; grep -q "^FAIL" /tmp/e2e_premium.log && FAIL=1; grep -q "passed" /tmp/e2e_premium.log || FAIL=1
for T in couple keepsake memories sides; do python3 e2e/$T.py /tmp/reg_$T | tee /tmp/e2e_$T.log | grep -E "FAIL|passed" ; { grep -q "^FAIL" /tmp/e2e_$T.log || ! grep -q "passed" /tmp/e2e_$T.log; } && FAIL=1; done
# RETIRED (the red card was removed from guest pages by request; the card code remains only in the admin previews): python3 e2e/traditional.py | tee /tmp/e2e_trad.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_trad.log || ! grep -q "passed" /tmp/e2e_trad.log; } && FAIL=1
# RETIRED (the red card was removed from guest pages by request; the card code remains only in the admin previews): python3 e2e/small_edits.py | tee /tmp/e2e_small.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_small.log || ! grep -q "passed" /tmp/e2e_small.log; } && FAIL=1
python3 e2e/bride_side.py | tee /tmp/e2e_bs.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_bs.log || ! grep -q "passed" /tmp/e2e_bs.log; } && FAIL=1
python3 e2e/links_grid_wording.py | tee /tmp/e2e_lgw.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_lgw.log || ! grep -q "passed" /tmp/e2e_lgw.log; } && FAIL=1
python3 e2e/side_data.py | tee /tmp/e2e_sd.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_sd.log || ! grep -q "passed" /tmp/e2e_sd.log; } && FAIL=1
python3 e2e/audio_studio.py | tee /tmp/e2e_as.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_as.log || ! grep -q "passed" /tmp/e2e_as.log; } && FAIL=1
python3 e2e/music_volume.py | tee /tmp/e2e_mv.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_mv.log || ! grep -q "passed" /tmp/e2e_mv.log; } && FAIL=1
python3 e2e/dual_family.py | tee /tmp/e2e_df.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_df.log || ! grep -q "passed" /tmp/e2e_df.log; } && FAIL=1
python3 e2e/status_lists.py | tee /tmp/e2e_sl.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_sl.log || ! grep -q "passed" /tmp/e2e_sl.log; } && FAIL=1
python3 e2e/expenses.py | tee /tmp/e2e_ex.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_ex.log || ! grep -q "passed" /tmp/e2e_ex.log; } && FAIL=1
python3 e2e/expenses_ux.py | tee /tmp/e2e_exux.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_exux.log || ! grep -q "passed" /tmp/e2e_exux.log; } && FAIL=1
python3 e2e/messenger.py | tee /tmp/e2e_msgr.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_msgr.log || ! grep -q "passed" /tmp/e2e_msgr.log; } && FAIL=1
python3 e2e/swipe.py | tee /tmp/e2e_swipe.log | grep -E "FAIL|passed"; { grep -q "^FAIL" /tmp/e2e_swipe.log || ! grep -q "passed" /tmp/e2e_swipe.log; } && FAIL=1
kill $S1 $S2 2>/dev/null; pkill -f "vite preview --port 4190" 2>/dev/null

echo; [ $FAIL = 0 ] && echo "REGRESSION: ALL GREEN" || echo "REGRESSION: FAILURES (see above)"
exit $FAIL
