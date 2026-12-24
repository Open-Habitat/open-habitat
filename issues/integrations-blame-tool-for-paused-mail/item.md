---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:integrations-blame-tool-for-paused-mail
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# Paused mail accounts are shown to administrators as a missing tool

## Description

## Steps

Turn off the site rule for mail, calendar and contacts accounts and open Server administration › Integrations.

## Observed

iCloud, IMAP, CalDAV and CardDAV read as unavailable because a tool is missing, and the fix offered is `host apply`. The person's own page gives the right reason.

## Done when

- The administrator's page names the rule as the cause and leads to it.
