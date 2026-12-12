---
created: 2026-11-24
updated: 2026-12-12
type: improvement
reporter: Jari
status: done
priority: normal
provenance: chat
source_ref: chat:2026-11-24/release-mirror
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# Install and upgrade from a release mirror for servers that reach GitHub poorly

## Description

## What Jari asked (24.11.2026)

A mirror or an equivalent, so that Open Habitat can be installed and upgraded
from servers that reach GitHub poorly (mainland China).

## Why

Every release is downloaded from GitHub Releases: for v0.1.7 about 475 MB of
core runtime, 183 MB of integrations and 18 MB of product package per
architecture. From a mainland server such downloads are slow or fail;
`raw.githubusercontent.com`, which the "let your agent do it" install tip
points at, is the host most often reported blocked. Public accelerators
(gh-proxy and similar) come and go and are not something to document.

## What is already true

- The operator guide verifies SHA-256 digests, so a download from any mirror
  is safe as long as the digests come from GitHub (or a signed manifest), not
  from the mirror.
- A server in a Hong Kong or Singapore region of Alibaba Cloud or Tencent
  Cloud needs no ICP filing and reaches GitHub normally. A mainland-region
  server needs an ICP filing first (1-20 working days), because Open Habitat
  needs a DNS name and TLS. The first Chinese installations will most likely
  be in Hong Kong, where no mirror is needed.

## Direction

- The installer and the upgrade path accept a release base URL other than
  GitHub (for example a Gitee release mirror or an object-storage bucket in
  China) while the digests stay anchored to the GitHub release.
- A project-run mirror (Gitee releases or a China-region bucket) published by
  the release pipeline, if a mainland installation actually appears. Until
  then the documented route is the Hong Kong region.
- The agent-readable operator guide gets a copy reachable without
  `raw.githubusercontent.com` (for example on open-habitat.ai, which is served
  from GitHub Pages and shares its reachability, so this too needs a check
  from inside China).

## Acceptance Criteria

- [x] One operator-guide recipe covers a named install and successor with a separate HTTPS asset mirror and trusted GitHub release JSON.
- [x] Synthetic HTTPS tests cover a reused source archive and refuse missing metadata or corrupt bytes before unpacking or publishing.
- [x] The README and website Try page offer the trusted local guide; independent review and its assessment are recorded in the result.

## Comments

### 2026-12-06T18:26:06Z · @intake

Deferred: No project-maintained mirror now. Revisit only when GitHub downloads demonstrably block an installation; evaluate managed distribution and verify reachability from the affected network before committing to it.

### 2026-12-12T09:21:01Z · @agent

Next action after approval of ADR 0045: adapt the operator guide's existing Bash download block for both install and upgrade to accept an explicit HTTPS asset base and a separate trusted directory of GitHub release JSON files. Document how to populate both and offer the local guide in the README and website install tips. Test the recipe with synthetic releases, GitHub unreachable, including a successor reusing an older archive. Missing trusted metadata or tampered product, manifest or archive bytes must stop before unpacking or publishing. No host CLI or release pipeline change.

## Decisions

### 2026-12-12T09:12:00Z · @jari

(via conductor) 12.12.2026 triage: accepted now for China: design first (where the mirror is, how release integrity is kept), then implementation.

### 2026-12-12T09:31:07Z · @jari

(via conductor) 12.12.2026: ADR 0045 approved. Implement the recorded next action.
