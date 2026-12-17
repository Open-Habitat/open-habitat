---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: testing
priority: normal
preparation: ready
lane: sign-in-rate-limit
blocked_by: ['@sign-in-rate-limit-client-key']
---

# Audit records of sign-ins, sessions, administrator actions and public link reads

_Source: review_

## Description

After a security incident an administrator should be able to answer: who signed in, from which address and when, what was attempted, and how often a public link was read. The gateway's diagnostic log is built for troubleshooting and cannot answer these:

- No log line carries the client address; `RemoteAddr` is used only as the rate-limit key.
- Fast successful GET requests are not logged (`internal/diagnostic/request.go`).
- A refused sign-in does not record who tried (GitHub ID, or the subject of a future OIDC provider).
- View and link hosts sit outside the diagnostic wrapper, so public reads leave no trace.

## Proposed change

- Sign-in (success and refusal, with the provider's identifier), session start and end, device linking, and administrator actions are recorded with the client address and user agent. The client address comes from the trusted-proxy setting introduced by `sign-in-rate-limit-client-key`.
- Public reads are recorded without identifying the reader, e.g. read counts per link per day.
- A documented way for the administrator to read these records (operator command and/or the administrator's settings), with retention stated.
- Records are separate from the troubleshooting log, so their retention and access can differ.

## Implementation design

Use private, append-only JSONL streams under the gateway state directory. This gives audits their own access and disk budget rather than sharing journal access, retention, and rate limits with troubleshooting. Attributed events use a generic provider and subject, with no credential or URL fields. The public stream contains only UTC day and the non-secret address ID; the root-only host reader adds the retained deltas by address and day. Separate rotation for public reads and attempts with no verified subject keeps either from aging out attributed sign-in or administration records.

## Acceptance Criteria

- [x] Sign-in, session, device-link and administrator events carry time, account or attempted identifier, client address and user agent.
- [x] Behind a configured trusted proxy the recorded address is the forwarded client address.
- [x] Public link reads are counted per link per day without reader identity.
- [x] The administrator can read the records; retention documented in `docs/operations.md`.

## Comments

### 2026-12-17T08:31:54Z · @agent

Operator check after deploying: complete and refuse a sign-in through the configured proxy, then fetch a published view or offer and run `sudo open-habitat host audit show --json`. The browser events should show the resolved client address; the public count should show only the link ID, UTC day, and count. Raw public records have no reader identity or access token. The gateway, audit-store, and CLI Go test suites passed with the race detector. No live install or browser-flow changes were made.
