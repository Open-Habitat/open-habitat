---
created: 2026-12-25
updated: 2026-12-25
type: improvement
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# The server log does not say why a request was refused

On a pilot installation a person's Slack token was refused. The server log has the request, status 422, 151 ms, with the route written as `/api/v1/{id}` and no reason. The person had to describe the message by mail before anyone could look for the cause.

- [ ] The request log line of a refused or failed request (4xx and 5xx with Habitat's own error reply) carries the stable error code, for example `slack_excess_scopes`, from the gateway and the daemon alike.
- [ ] Where a refusal has a safe, bounded fact that tells the cause, it is logged once: for Slack the names of the extra scopes as already bounded for Settings.
- [ ] Never a token, message text, file or workspace name, address, or anything else a person typed.
- [ ] The route names the place (`/api/v1/slack-key`, or whatever it is) when it is one of Habitat's own fixed routes; only identifiers are masked.
- [ ] The operations guide tells an administrator how to find the reason of a refusal by request id or by person and time.
