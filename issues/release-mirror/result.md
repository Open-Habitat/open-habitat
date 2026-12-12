# Release mirror design

[ADR 0045](../../docs/decisions/adr-0045-release-mirror.md) awaits approval.
No host, release pipeline or installation instructions changed.

## Decisions for later review

- Use an operator's static HTTPS origin rather than a project service or live
  proxy. It can be filled before an outage and costs the project no hosting.
- Change the guide's download step rather than the host CLI: the first binary
  must itself be fetched and authenticated before it can run.
- Handoff the guide and GitHub API responses over authenticated SSH rather
  than serving them alongside the archives. This works without target API
  access and preserves the independent package check before extraction.

## Verification

Reviewed the proposal against the download and successor procedures in
`docs/operations.md` and archive reuse in `scripts/successor-descriptors.py`.
On the documentation and issue changes over `eebb2406d`,
`python3 scripts/validate-project-view.py`, `issuectl doctor --json` and
`git diff --cached --check` passed. No implementation or mainland network
was tested. The transfer estimates use the issue's historical example, not
a measurement of a current release.
