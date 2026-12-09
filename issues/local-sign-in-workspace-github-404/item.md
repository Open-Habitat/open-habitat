---
created: 2026-12-05
updated: 2026-12-09
type: bug
status: open
priority: normal
provenance: other
provenance_detail: Maintainer manual acceptance test
source_ref: maintainer:local-sign-in/workspace-github-404
preparation: ready
lane: unlaned
---

# Workspace creation offers a GitHub reconnect action on local sign-in sites

## Description

After signing in with a passkey on a local-mode site, open workspace creation and choose Connect to GitHub. It navigates to the GitHub sign-in reconnect endpoint and returns 404. Local mode intentionally has no GitHub sign-in route. Do not offer the legacy sign-in reconnect action when unavailable; keep existing non-GitHub workspace options visible and retain the working action on GitHub sign-in sites. Verify the workspace entry points in both modes. A guided GitHub code-host connection, independent of Habitat sign-in, is separate work.
