---
created: 2026-12-05
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Maintainer manual acceptance test
source_ref: maintainer:local-sign-in/workspace-github-404
preparation: ready
lane: unlaned
closed: 2026-12-09
commits:
- hash: 015cdb4ab
  summary: Gate workspace reconnect on GitHub sign-in
---

# Workspace creation offers a GitHub reconnect action on local sign-in sites

## Description

After signing in with a passkey on a local-mode site, open workspace creation and choose Connect to GitHub. It navigates to the GitHub sign-in reconnect endpoint and returns 404. Local mode intentionally has no GitHub sign-in route. Do not offer the legacy sign-in reconnect action when unavailable; keep existing non-GitHub workspace options visible and retain the working action on GitHub sign-in sites. Verify the workspace entry points in both modes. A guided GitHub code-host connection, independent of Habitat sign-in, is separate work.

## Acceptance Criteria

- [x] New Workspace opened from the workspace list or rail does not offer GitHub reconnect after local sign-in and still offers local directory creation.
- [x] The same entry points retain GitHub reconnect on a GitHub sign-in site.
