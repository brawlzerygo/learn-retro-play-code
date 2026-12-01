#!/bin/sh
# One command before a game release, one short answer back (Zack, 2026-11-30: "make sure these duel tests are efficient ...
# dont want us in a constant state of testing and/or burn tokens").
#   sh play/tools/check.sh ui            screen-only change (CSS, layout, text): the syntax check alone, no duels
#   sh play/tools/check.sh engine [N]    engine, card, computer or duel-host change: sync the shared engine into play/,
#                                        the syntax check, then N quick duels per format (default 10; Edison takes about 30 s a duel, Goat about 8 s), both formats at once
#   OLD=1 sh play/tools/check.sh engine   the same duels on the old engine (kept for one release after the swap)
#   FULL=1 sh play/tools/check.sh engine big releases only: the slow run (Tournament-level hints, post-match review)
# Prints a few lines and exits non-zero on any failure. Run from the Learn Retro folder or anywhere.
cd "$(dirname "$0")/../.." || exit 1
MODE=${1:-ui}; N=${2:-10}
export DEVELOPER_DIR=/Library/Developer/CommandLineTools
if [ "$MODE" = "engine" ]; then
  node play/tools/sync.mjs > /dev/null 2>&1 || { echo "sync FAILED"; exit 1; }
  echo "sync: ok ($(git -C play status --short engine | wc -l | tr -d ' ') engine files changed)"
fi
python3 build/check_js.py 2>&1 | tail -1 | sed 's/^/syntax: /'
python3 build/check_js.py > /dev/null 2>&1 || exit 1
[ "$MODE" = "engine" ] || exit 0
Q=1; [ -n "$FULL" ] && Q=
TMP=$(mktemp -d)
# the duels run on the engine the game uses: YGOPro since the engine v2 swap (1.84); OLD=1 runs the old engine instead
EN=ygo; [ -n "$OLD" ] && EN=
( ENGINE=$EN QUICK=$Q node play/tools/test_worker.js "$N" edison > "$TMP/e.txt" 2>&1; echo $? > "$TMP/e.rc" ) &
( ENGINE=$EN QUICK=$Q node play/tools/test_worker.js "$N" goat > "$TMP/g.txt" 2>&1; echo $? > "$TMP/g.rc" ) &
wait
if [ -n "$Q" ]; then tail -1 "$TMP/e.txt"; tail -1 "$TMP/g.txt"; grep -h "ERROR\|no prompt\|hint failed" "$TMP/e.txt" "$TMP/g.txt" | head -5
else grep -h '"done"' "$TMP/e.txt" "$TMP/g.txt"; fi
RC=$(( $(cat "$TMP/e.rc") + $(cat "$TMP/g.rc") )); rm -rf "$TMP"
[ "$RC" = 0 ] && echo "duels: PASS" || { echo "duels: FAIL"; exit 1; }
