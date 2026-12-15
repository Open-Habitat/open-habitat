---
created: 2026-12-01
updated: 2026-12-15
type: task
reporter: jari
status: testing
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, conductor conversation
lane: unlaned
related: ['@secret-egress-pin-iron', '@secret-egress-provision-use', '@secret-egress-gateway-control', '@secret-egress-microsoft-mcp', '@secret-egress-static-key', '@secret-egress-site-holder']
---

# Keep API keys and OAuth tokens out of the agent's reach (secret egress)

## Problem

Agents should be able to use external services without holding the real API
keys or OAuth tokens, while their other work and direct network access stay
unrestricted (Jari 1.12.2026: protect the secrets, do not restrict agents for
the sake of restricting). Today an agent runs as the person's Unix user, so
anything stored in that home (for example integration tokens) is readable
by it.

## Direction to research (from a discussion Jari had; not verified)

A separate secret-egress service under its own unprivileged system user; the
agent gets a sentinel instead of the real key, and the proxy swaps in the
real credential only when sending to an allowed host; one proxy for
per-person and server/organisation credentials; integrations declared in
configuration (secret reference, permissions, allowed hosts, auth method);
not all traffic goes through it; a separate repository under the Open
Habitat organisation if it needs its own binary.

Related: `m365-person-restricts-agent` (its design.md on token isolation via a
per-person companion user), `integrations-unification`,
`iprally-integration`.

## Next

Research is in [research.md](research.md). The bounded adoption experiment
is in [experiment.md](experiment.md), rerunnable with
`scripts/test-secret-egress.sh`: per-person companions on pinned iron-proxy
held the cross-person boundary once iron listens on peer-checked Unix
sockets; OAuth stays in a companion-owned native owner; site-level keys
belong to one site holder reached directly by people. Next is the first
product slice described there, after the maintainer settles its remaining
decisions.

## Decisions

### 2026-12-01T18:50:12Z · @jari

(via conductor) Jari 1.12.2026: the six recommendations in research.md are accepted (per-person companion UIDs and a gateway-to-companion control route; qualify iron-proxy instead of building a proxy; Microsoft first by moving its native MCP and MSAL cache into the companion; fresh sign-in, legacy copies removed or labelled as not isolated; implement in this repository first; Unix peer identity first, a local bearer bridge only where an SDK requires it). Next: the bounded adoption experiment.

### 2026-12-01T18:54:19Z · @jari

(via conductor) Jari 1.12.2026: per-person companion users accepted (e.g. jari and jari-secrets). Build on iron-proxy (not only qualify it). Open question he raised: server/organisation-level keys. Conductor's answer to verify in the experiment: personal credentials stay in each person's companion (the kernel keeps people apart); server-level credentials live with one site-level holder (its own system user), which the per-person companions or the proxy consult; no single process holds every person's tokens. Start the bounded experiment now.

### 2026-12-01T20:44:23Z · @jari

(via conductor) Jari 1.12.2026: yes to all four experiment decisions (front runs as the person; carry the pinned iron patch and propose it upstream; site holder reached directly; crash between rotation and persistence ends in re-sign-in) and yes to reporting the four iron-proxy findings upstream. Requirement for the product slice: Settings sign-in and key entry keep working (they write into the companion; write-only, the agent never reads a secret back), and everything in Settings and server settings can also be done with the open-habitat CLI.

### 2026-12-11T08:45:01Z · @jari

11.12.: ADR 0044 replaces ADR 0042. One upstream iron-proxy per installation, agents hold proxy tokens, best effort against ordinary visibility, not a hostile agent. Work: @iron-remove-egress-slice, @iron-web-search-token, @iron-model-keys.

### 2026-12-15T09:05:16Z · @maintainer

Use the shared iron-proxy and sentinel-token approach rather than adding provider-specific companion credential handling. Investigate the gap between this intent and ADR 0044 for Microsoft and Slack OAuth, and the implications for existing Signal linked-device keys. Do not remove existing protection or migrate live credentials as part of this investigation.

## Comments

### 2026-12-08T13:42:12Z · @jari

(via conductor, for discussion, not agreed) Operation-level allowlist: the agent gets a sentinel key; the proxy swaps in the real key and allows only listed API operations per user or shared (for example read Teams channels, never send), so the provider app can hold broad rights. See multiplayer-live-test-findings.
