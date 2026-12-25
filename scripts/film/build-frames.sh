#!/bin/bash
# build-frames.sh <python> <first:last> ... : one worker per range, all writing into even/
cd "$(dirname "$0")"; PY=$1; shift
for r in "$@"; do "$PY" interp.py 0 1 even "$(seq -s, "${r%:*}" "${r#*:}" | sed 's/,$//')" & done; wait
ls even/d | wc -l
