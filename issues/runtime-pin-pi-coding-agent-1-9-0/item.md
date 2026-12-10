---
created: 2026-12-10
updated: 2026-12-10
type: chore
status: done
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: maintainer request, taskfleet run 01m9fn9mjtp5dp9q8wqnecs5s3
source_ref: runtime-pin:@earendil-works/pi-coding-agent@1.9.0
originating_run: 01m9fn9mjtp5dp9q8wqnecs5s3
originating_run_kind: spinoff
closed: 2026-12-10
---

# Runtime pin: @earendil-works/pi-coding-agent 1.9.0 is available (pinned 1.5.2)

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `@earendil-works/pi-coding-agent` (npm:@earendil-works/pi-coding-agent)
- Pinned on main: 1.5.2 in `runtime/core/package.json`
- New stable release: 1.9.0, published 2026-12-09
- Supersedes the earlier findings for 1.6.0 and 1.8.0.

Maintainer decision: take 1.9.0 into use (it adds the supported Google AI Ultra plan sign-in).

## Resolution

### 2026-12-10T09:45:44Z · @issuectl

Pinned in runtime/core, the daemon and helper version guards, the release closure and their fixtures; checks in result.md.
