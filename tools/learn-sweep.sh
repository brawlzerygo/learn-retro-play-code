#!/bin/sh
# Nightly learn sweep (Zack, 2026-11-30: "set up an auto sweep that runs and detects human patterns and teaches itself to get better").
# launchd runs this every night (~/Library/LaunchAgents/com.learnretro.learn-sweep.plist; the Mac must be awake).
# It runs tools/learn.mjs: new saved duels in, player patterns found, js/ai.js's LEARNED block updated, guards run (undone if
# they fail), a report in notes/sessions/game-engine/learned/, and a note in game-engine's and duel-simulator's inboxes when
# the computer changed. Nothing is published: the change reaches players with the next game release (Zack, 2026-11-30).
# Log: play/.duels/learn.log. Run it by hand the same way: sh play/tools/learn-sweep.sh
cd "$(dirname "$0")/.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
exec >>.duels/learn.log 2>&1
echo "== $(date '+%Y-%m-%d %H:%M %Z')"
node tools/learn.mjs | sed -n 1,4p || echo "Stopped: the sweep failed."
