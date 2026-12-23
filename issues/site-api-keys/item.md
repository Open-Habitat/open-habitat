---
created: 2026-12-17
updated: 2026-12-23
type: feature
reporter: jari
status: testing
priority: normal
preparation: pending
lane: site-api-keys
---

# Site API keys for any HTTPS API through iron, with per-person use and caps

_Source: chat_

## Description

Teams share paid HTTPS APIs (image, video and speech generation, an external editor's automation account) billed by use. Today iron holds only model-provider and web-search keys; every other key is a file in the person's home, readable by their agent, and site key use is not attributed to a person.

Direction (maintainer 17.12.2026, high priority, after OIDC):
- The administrator adds a site API key: name, secret, the header it goes in (e.g. `Authorization: Bearer`, `x-api-key`, `xi-api-key`) and exactly the hosts it may be sent to. Stored like today's site keys: the gateway service account can read it, but no one can read the stored secret back through the API or UI.
- Agents call the API normally through iron with a placeholder key, so SDKs work unchanged via `HTTPS_PROXY` and the CA. Iron substitutes the real key only for the named hosts. Agents learn which services exist (name, hosts, placeholder) from the environment guide or the CLI.
- Use is recorded per person and per key from the person's own iron token; the first version counts requests, not money.
- A per-person cap per key (e.g. requests per day) replaces handing everyone their own capped key.
- Out of the first version: signed requests (e.g. AWS SigV4) and OAuth client credentials; the header model is enough.
- Prerequisite: iron's destination check must be proven sound — whether it matches the rule against the CONNECT target or the inner Host header, and which it connects to. A key must never reach another host.

Order: a prototype round first (administrator's key view with hosts, header and a test request; use per person and per key; caps; what a person sees of their own use and a reached cap). Implementation after the gateway's service-key/iron separation; it needs an amendment to ADR 0044 before code.

## Acceptance Criteria

- [x] Iron destination check verified (CONNECT target vs Host) with a regression test.
- [x] Prototype round with directions and a recommendation; direction chosen.
- [x] ADR 0044 amended; implementation issues scoped.

## Comments

### 2026-12-17T14:38:44Z · @iron-destination-check

Iron's destination check is sound for today's model-provider and web-search keys (pinned iron v0.61.0, source and experiment). Iron decides on the key using the request's own host, `r.Host`. That is the HTTP/1 Host header, the absolute-form request target when there is one, or HTTP/2 `:authority`. Before matching, iron refuses any TLS request whose SNI differs from that host, and it then dials that same host. The CONNECT target only opens the tunnel: it neither picks a key nor names what is dialled. Iron does not follow redirects. A client that follows one sends a new request, which is matched against its own host, so only the token goes along.

Pinned by `TestRealIronKeyReachesOnlyItsOwnHost` in `internal/ironproxy/destination_linux_test.go`. It sends hand-built requests where these disagree: CONNECT target vs Host, SNI vs Host, absolute-form target vs Host, `:authority` vs `host` on HTTP/2, userinfo and bracket tricks in Host, a trailing dot, upper case, another port, plain HTTP in the tunnel, and a followed redirect. The test checks that a key arrives only at the server standing for its own host and only on a connection iron dialled to that host.

Points for the site-API-key design:
- A rule names a host, not a port. A key goes to any port on its own host (`brave:8443` swaps).
- Matching is a glob. Rules must keep naming exact hosts: `*.example.com` would also hand the key to every subdomain.
- `require_tls: true` must stay on every rule. Plain HTTP inside a tunnel is not checked against SNI.

### 2026-12-17T14:49:29Z · @agent-prototype

Prototype round 1: design-system/prototypes/rounds/2026-12-17-sivustoavaimet-t1ythp (NOTES.md has the axis, directions, recommendation and five questions). Directions: Lista (key list → key page with Asetukset / Käyttö ja rajat), Taulukko (people × keys use table, caps in cells, key settings in a side panel), Kortit (every key an open card; saving needs a passing test request). Recommendation: Lista with Kortit's rule that a new key or changed header/hosts is saved only after a passing test. Person view (Käyttö › Palvelimen palvelut) and the conversation's cap notice are shared. Built page: design-system/prototypes/dist/2026-12-17-sivustoavaimet-t1ythp/offline.html (node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivustoavaimet-t1ythp); check-round passed (184 captures, light/dark × 1440/390), contrast theme rendered separately without console errors.

### 2026-12-20T10:27:55Z · @agent-prototype

Prototype round 2: design-system/prototypes/rounds/2026-12-20-sivustoavaimet-k2 (NOTES.md has the directions, recommendation and three questions). Axis: how the front page (key list) leads to the two new views, Rajat (people × keys table as an editor: cell = today's use / daily limit, Oletus row per key, sticky editor with Ota pois = 0 and Oletukseen) and Raportti (7/30 days, refused at limit 429, when a key stopped working, Muuta rajaa jumps to the cell). Directions: Välilehdet (tabs Avaimet | Rajat | Raportti), Yhteenvedot (two summary rows above the list open their own pages), Rinnakkain (wide panel, key list stays beside it as a picker). Recommendation: Yhteenvedot. Shared: key page with the rule that a new key or a changed secret/header/hosts saves only after a passing test; a failing key rings the administrator's StatusBell; round 1's defaults kept (daily limit only, no raise request, 'Mihin sitä käytetään' kept, limit 0 removes the service). 5 keys × 12 people; on phone and under 600 px the table becomes one key at a time. Built page: design-system/prototypes/dist/2026-12-20-sivustoavaimet-k2/offline.html; check-round passed (272 captures, light/dark × 1440/390), contrast theme rendered without console errors. The view assumes hosts record refusals per person/key/day, and detect a key failing from agents' 401/403 responses.

### 2026-12-23T19:22:00Z · @agent-research

Discussion: [Agent egress policy and counting](../../research/agent-egress-policy-proxy.md). The pinned iron v0.65.0 already supports a synchronous gRPC transform before key substitution. Qualify a Habitat decision service in the existing iron supervisor for per-person admission, 429 and method/path policy, not a second TLS proxy or a journal reader. The response callback can carry substituted credentials and fail after the origin acted, so keep it inside iron’s trust boundary and verify retry safety before adoption. If those constraints do not hold, seek a narrower upstream hook. ADR 0044 still needs a decision.

## Decisions

### 2026-12-20T10:52:47Z · @conductor

Maintainer 20.12.2026 chose round 2 direction Yhteenvedot. Defaults as in the round: daily limits, no raise request, notification only when a key stops working, keep 'What it is used for', limit 0 removes the service, report 7 and 30 days, Limits opens as the full table. Next action: implement in slices (keys + test + injection first, then limits and report).

### 2026-12-21T20:23:14Z · @jari

Key custody (Jari 21.12.2026): same boundary as today's site AI keys under ADR 0044. 'The gateway cannot read it' means no read-back to anyone through the API or UI; the gateway process account may technically read the stored key. Stricter separation, if any, comes with the gateway/iron separation and covers all site keys alike. Implementation of round 2 Yhteenvedot may proceed; amend ADR 0044 to state this explicitly.

### 2026-12-23T19:14:38Z · @conductor

Jari 23.12.2026: build per-person counting, but question putting it in iron: consider our own counting proxy in front of (or beside) iron that can also do other Habitat policy such as blocking some calls; check existing open-source solutions first. Next action: research.
