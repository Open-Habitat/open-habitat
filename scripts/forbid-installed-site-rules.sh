#!/usr/bin/env bash
# Optional go test -exec hook. Use inside a private mount namespace so the
# traced process can never read a real installation, even before we reject it.
set -eu
umask 077
rules=/opt/open-habitat/site-rules.json
trace=$(mktemp "${TMPDIR:?use a private test TMPDIR}/site-reads.XXXXXX")
trap 'rm -- "$trace"' EXIT
status=0
strace -f -qq -e trace=%file -P "$rules" -o "$trace" -- "$@" || status=$?
if grep -F "\"$rules\"" "$trace" >&2; then
  echo 'Test attempted to access the installed site-rules path' >&2
  exit 1
fi
exit "$status"
