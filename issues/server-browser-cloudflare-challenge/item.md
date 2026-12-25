---
created: 2026-12-09
updated: 2026-12-25
type: bug
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/server-browser-cloudflare-challenge
lane: unlaned
preparation: ready
---

# Cloudflare's human check does not pass in the server browser

## Description

Maintainer report 9.12. on a production installation hosted on a cloud VM: a public library site (lumme.finna.fi) shows Cloudflare's 'Performing security verification / Verify you are human' check in the person's server browser, and it does not pass ("tämäkään ei mene läpi"; it has happened on other sites too). Investigate why the check fails even when the person answers it themselves in the Selain panel, and what legitimate options exist so that a person browsing their own accounts can get through.

## Comments

### 2026-12-09T19:53:39Z · @research-worker

The [research report](research.md) distinguishes the verification prompt from a failed solve. Before changing launch or cookie settings, compare ordinary Chrome on the same VM egress and ask the site operator to check the Ray ID from a failed manual attempt.

### 2026-12-09T20:15:57Z · @research-worker

The [same-egress trial table](research.md) shows that Lumme issued the check even without a debugging pipe. That rules out Habitat’s launch as a prerequisite for issuance, not as a possible factor in the reported manual failure.

### 2026-12-24T03:20:31Z · @audit

ac5238cf7 and ed898d884 distinguish a challenge being issued from a failed human response. The failure itself was not reproduced. Compare manual outcomes in ordinary and managed browsers on the same egress and request the site operator's diagnosis before attributing the failure to launch settings.

### 2026-12-25T07:03:40Z · @conductor

22.12.2026: another person met a sign-in the server browser could not get through; the service was not named. Routing the browser through the person's own computer is researched in browser-through-own-computer.
