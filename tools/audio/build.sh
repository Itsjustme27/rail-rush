#!/bin/bash
# Rebuilds every sound asset from nothing (about 4 minutes on 4 cores). usage: tools/audio/build.sh [engines|sfx|music|mix|pack|verify|test] ...   no argument = everything except the browser test
# needs python3 with numpy, scipy, numba and ffmpeg with libopus. Intermediate renders go to $RR_AUDIO_TMP.
set -e; cd "$(dirname "$0")"; export RR_AUDIO_TMP=${RR_AUDIO_TMP:-/tmp/rail-rush-audio} NUMBA_NUM_THREADS=2; mkdir -p "$RR_AUDIO_TMP/r"
par() { local p=(); for c in "$@"; do python3 $c & p+=($!); done; for i in "${p[@]}"; do wait "$i"; done; }     # stops the build when any part fails
step() { case $1 in
  engines) par "engines.py v8 f6" "engines.py v12 shots" "engines.py ev1 ev2";;
  sfx) par "sfx.py loops" "sfx.py hits ui" "sfx.py train boom";;
  music) par "score_race.py drums bass" "score_race.py harm energy" "score_race.py arps lead"; par "score_menu.py keys" "score_menu.py beat stings" "score_menu.py melody";;
  mix) python3 mix.py race; python3 mix.py menu stings;;
  pack) python3 pack.py;;
  verify) python3 verify.py;;
  test) NODE_PATH=${NODE_PATH:-$(npm root -g)} node test/run.cjs "$RR_AUDIO_TMP/test"; python3 test/report.py "$RR_AUDIO_TMP/test";;
  *) echo "unknown step $1"; exit 1;; esac; }
for s in ${@:-engines sfx music mix pack verify}; do echo "== $s"; step "$s"; done
