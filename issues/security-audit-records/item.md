---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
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

## Acceptance Criteria

- [ ] Sign-in, session, device-link and administrator events carry time, account or attempted identifier, client address and user agent.
- [ ] Behind a configured trusted proxy the recorded address is the forwarded client address.
- [ ] Public link reads are counted per link per day without reader identity.
- [ ] The administrator can read the records; retention documented in `docs/operations.md`.
