#!/bin/sh
# One command before a game release, one short answer back (Zack, 2026-11-30: "make sure these duel tests are efficient ...
# dont want us in a constant state of testing and/or burn tokens").
#   sh play/tools/check.sh ui            screen-only change (CSS, layout, text): the syntax check alone, no duels
#   sh play/tools/check.sh engine [N]    engine, card, computer or duel-host change: sync the shared engine into play/,
#                                        the syntax check, then N quick duels per format (default 10; Edison takes about 30 s a duel, Goat about 8 s), both formats at once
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
# the duels run on the game's engine, YGOPro
EN=ygo
( ENGINE=$EN QUICK=$Q node play/tools/test_worker.js "$N" edison > "$TMP/e.txt" 2>&1; echo $? > "$TMP/e.rc" ) &
( ENGINE=$EN QUICK=$Q node play/tools/test_worker.js "$N" goat > "$TMP/g.txt" 2>&1; echo $? > "$TMP/g.rc" ) &
wait
if [ -n "$Q" ]; then tail -1 "$TMP/e.txt"; tail -1 "$TMP/g.txt"; grep -h "ERROR\|no prompt\|hint failed" "$TMP/e.txt" "$TMP/g.txt" | head -5
else grep -h '"done"' "$TMP/e.txt" "$TMP/g.txt"; fi
RC=$(( $(cat "$TMP/e.rc") + $(cat "$TMP/g.rc") )); rm -rf "$TMP"
[ "$RC" = 0 ] && echo "duels: PASS" || { echo "duels: FAIL"; exit 1; }
# guards that ride every engine release (2026-12-01): revision 2 chances, and memory (the phone crashes on 1.84: fails above 300 MB)
node play/engine-ygo/tests/chances.mjs > /dev/null 2>&1 && echo "chances: PASS" || { echo "chances: FAIL (node play/engine-ygo/tests/chances.mjs)"; exit 1; }
M=$(node play/tools/test_memory.js goat tournament 1001 60 2>&1 | tail -1); echo "$M" | grep -q peakArrayBuffersMB && node -e "const m=JSON.parse(process.argv[1]);console.log('memory: '+m.peakArrayBuffersMB+' MB peak'+(m.peakArrayBuffersMB>300?' FAIL':''));process.exit(m.peakArrayBuffersMB>300?1:0)" "$M" || { echo "memory: FAIL"; exit 1; }
