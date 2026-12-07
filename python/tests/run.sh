#!/usr/bin/env bash
# tests/run.sh - run every tests/test_*.py script, fail on a non-zero exit or any ✗ line
set -u
cd "$(dirname "$0")/.." || exit 1
py="${PYTHON:-python3}"
fail=0
for f in tests/test_*.py; do
  if ! out=$("$py" "$f" 2>&1); then
    fail=1
  fi
  printf '%s\n' "$out"
  if printf '%s' "$out" | grep -q '✗'; then
    fail=1
  fi
done
[ "$fail" -eq 0 ] && echo "All test scripts passed." || echo "Test failures found." >&2
exit "$fail"
