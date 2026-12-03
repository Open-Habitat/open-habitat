---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: binding-order
lane_seq: 1
preparation: ready
closed: 2026-12-03
---

# binding@ check refused when started in the same job set as the broker

## Description

## Description

Report from a production deployment (anonymized). On a fresh host,
`systemctl start open-habitat-broker.socket open-habitat-broker.service
open-habitat-gateway.service open-habitat-daemon@<user>.service` in one call
fails: `open-habitat-binding@<user>.service` runs before the broker reports
`service_ready`, logs `{"event":"activation_check","reason":"binding_activation_refused"}`
and exits 1, so the daemon fails with result `dependency`. One second later
the same check succeeds.

Expected: `binding@` is ordered after the broker being ready (or retries
within a bound), so a single start of the daemon works.

Workaround: start the broker, wait for `active`, then start the daemons.
