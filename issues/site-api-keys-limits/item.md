---
created: 2026-12-20
updated: 2026-12-23
type: feature
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01ma9hanxnn7zvqnfx6dg0nhv1/follow-up:site-api-keys-limits
originating_run: 01ma9hanxnn7zvqnfx6dg0nhv1
originating_run_kind: spinoff
blocked_by: ['@site-api-keys']
lane: site-api-keys
preparation: ready
---

# Daily limits and usage reports for site API keys

## Description

## Description

Follow-on to `site-api-keys`: the first slice is the experimental key list, tested configuration, iron substitution, and the person's service list. Connect the chosen Yhteenvedot (Summaries) front page to the Limits and Report pages and make per-person daily limits effective in iron. Keep this under the same experiment. See the accepted direction in `design-system/prototypes/rounds/2026-12-20-sivustoavaimet-k2/NOTES.md`.

## Acceptance Criteria

- [x] Enforce each service key's default daily request limit and per-person overrides before forwarding a protected request. Reset at midnight; count requests, not money. Return HTTP 429 at the cap and record refusals by day, person and key. Limit 0 removes the route and hides that service from the person's list. Support no limit and restoring the default; no monthly budget.
- [x] The Limits summary opens the full people × keys table, including an editable default row per key. Show today's use and daily limit, which limits are custom or full, reset-to-default and remove-access actions, and the optional Exceptions filter. At narrow widths show one key at a time.
- [x] The Report summary opens the 7- and 30-day report. Retain at least 30 days of attributed daily counts and refusals, show totals and breakdowns by key and person, and show noteworthy refusal days and outages. A limit edit from the report opens the corresponding table cell. The key page can open Limits and Report filtered to that key.
- [x] Settings › Usage › Server services shows a person's own use and cap, with midnight renewal and who decides the limit. The cap notice in the conversation links to Usage and clears after the cap is no longer reached; there is no raise-request button. The administrator's bell notifies only when a key stops working, not when someone hits a cap.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

### 2026-12-23T19:32:09Z · @jari

(via conductor) Jari 23.12.2026, after the counting-proxy research: take the daily limits beyond the lab qualification. If the pinned iron qualifies, implement them under the existing site API keys experiment.

## Comments

### 2026-12-23T19:40:56Z · @conductor

For later review: iron v0.65.0 turns a provider response with a non-UTF-8 header into a 502 after the call was executed, once the decision hook is configured. The conductor chose to build enforcement with a breaker that refuses further calls to that key and host for 10 minutes, rather than stop or rely on the daily cap alone. Residual: the first call runs once and is reported as failed.

### 2026-12-23T20:18:14Z · @agent-limits

Enforcement and the Limits table are built (result.md, qualification.md). Still to build for the two open criteria: the Report with 7 and 30 days, refusal days and outages (recording a key's 401/403 health comes with it, from iron's audit stream that iron exec now reads), the person's own use in Settings › Usage, the cap notice in the conversation, and the administrator's bell for a key that stops working. Counts and refusals are already recorded per day, person and key for 30 days.

### 2026-12-23T21:17:21Z · @agent-report

All four criteria are built (result.md, second slice). What is left needs a real installation: a live trial of limits and the report, and seeing the bell with a service that really refuses a key; the gateway's test of such a key has only met a synthetic probe.
