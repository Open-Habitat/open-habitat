---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:rules-need-apply-after-upgrade
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
---

# After an upgrade the Rules page and command fail without naming host apply

## Description

## Steps

Upgrade a host whose site rules were published by an earlier release that had fewer rules. Turn on the Rules settings page and open it.

## Observed

The page says the rules could not be read and suggests reloading, which never helps. `admin rules list` says only `site_rules_unavailable`. `host check` reports ready with no warning, and `host upgrade` ends without mentioning it. Enforcement itself keeps working.

## Done when

- The page, `admin rules list`, `host check` and the result of `host upgrade` each say that `host apply` is needed and name the command. A damaged or untrusted record still reads as unavailable, not as something apply is known to fix.
