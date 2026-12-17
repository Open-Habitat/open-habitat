---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
priority: normal
preparation: ready
lane: site-api-keys
---

# Site API keys for any HTTPS API through iron, with per-person use and caps

_Source: chat_

## Description

Teams share paid HTTPS APIs (image, video and speech generation, an external editor's automation account) billed by use. Today iron holds only model-provider and web-search keys; every other key is a file in the person's home, readable by their agent, and site key use is not attributed to a person.

Direction (maintainer 17.12.2026, high priority, after OIDC):
- The administrator adds a site API key: name, secret, the header it goes in (e.g. `Authorization: Bearer`, `x-api-key`, `xi-api-key`) and exactly the hosts it may be sent to. Stored like today's site keys; the gateway, people and agents cannot read it.
- Agents call the API normally through iron with a placeholder key, so SDKs work unchanged via `HTTPS_PROXY` and the CA. Iron substitutes the real key only for the named hosts. Agents learn which services exist (name, hosts, placeholder) from the environment guide or the CLI.
- Use is recorded per person and per key from the person's own iron token; the first version counts requests, not money.
- A per-person cap per key (e.g. requests per day) replaces handing everyone their own capped key.
- Out of the first version: signed requests (e.g. AWS SigV4) and OAuth client credentials; the header model is enough.
- Prerequisite: iron's destination check must be proven sound — whether it matches the rule against the CONNECT target or the inner Host header, and which it connects to. A key must never reach another host.

Order: a prototype round first (administrator's key view with hosts, header and a test request; use per person and per key; caps; what a person sees of their own use and a reached cap). Implementation after the gateway's service-key/iron separation; it needs an amendment to ADR 0044 before code.

## Acceptance Criteria

- [ ] Iron destination check verified (CONNECT target vs Host) with a regression test.
- [ ] Prototype round with directions and a recommendation; direction chosen.
- [ ] ADR 0044 amended; implementation issues scoped.
