#!/bin/bash
# Measures the reference system sounds on a Mac with this round's measure.mjs
# and prints one JSON line of numbers per sound. Run from here:
#
#   ./remote-measure.sh | ssh <mac> 'timeout 300 bash -s' > macos-raw.jsonl
#
# It prints a script that the Mac runs: measure.mjs goes into a fresh
# mktemp -d there, ffmpeg decodes each /System/Library/Sounds/*.aiff to a
# pipe that measure.mjs reads, and the directory is removed at the end. No
# audio file is copied or written anywhere; only the numbers come back.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cat <<SCRIPT
set -euo pipefail
dir="\$(mktemp -d)"
trap 'rm -f "\$dir/measure.mjs"; rmdir "\$dir"' EXIT
echo '$(base64 -w0 "$here/measure.mjs")' | base64 -d > "\$dir/measure.mjs"
for f in /System/Library/Sounds/*.aiff; do
  name="\$(basename "\$f" .aiff)"
  fmt="\$(afinfo "\$f" | sed -n 's/^Data format: *//p' | head -1)"
  timeout 60 /opt/homebrew/bin/ffmpeg -nostdin -v error -i "\$f" -f f32le -ac 2 -ar 48000 - \
    | timeout 60 node "\$dir/measure.mjs" --stdin "\$name" \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);o.sourceFormat=process.argv[1];console.log(JSON.stringify(o))})' "\$fmt"
done
SCRIPT
