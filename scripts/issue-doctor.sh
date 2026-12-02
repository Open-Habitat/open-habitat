#!/usr/bin/env bash
set -euo pipefail
# Frontmatter dates carry no timezone. Accept today in every author's zone,
# not just the gate host's; UTC+14 is the latest civil date worldwide.
# POSIX TZ signs are reversed. Scope this to the read-only doctor only.
TZ=UTC-14 exec issuectl doctor --json
