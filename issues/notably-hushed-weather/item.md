---
created: 2026-12-02
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed by axe in synthetic browser tests
source_ref: taskfleet:01m8w4d18r02sfkntqrcpff71x/observation:git-onboarding-semantics
originating_run: 01m8w4d18r02sfkntqrcpff71x
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Git onboarding repeats a landmark name and skips a heading level

## Description

# Git onboarding repeats a landmark name and skips a heading level

## Observed

A synthetic browser axe scan of the Git onboarding step reports
`heading-order` and `landmark-unique` (both moderate) in the existing,
suggested-identity and read-error states, at desktop and phone widths.

`GitHubOnboarding.tsx` labels the outer section with its h1.
`GitIdentity.tsx` nests another named section with the same accessible name
and starts it at h3. These unchanged structures make screen-reader heading
navigation skip a level and landmark navigation offer indistinguishable regions.
The abort-button placement change does not change either structure.

## Reproduction

Use the synthetic lab's `pi-onboarding` scenario, sign in through the fake
provider, and run AxeBuilder against `main` while the Git step is visible.
The offending nodes are `section.ah-account-onboarding` and its nested
`section[data-testid="git-identity"]`, with the h3 inside the latter.

## Expected

The step has a coherent heading hierarchy and no duplicate named region.
Retain a browser accessibility assertion for the Git step once corrected.

Synthetic scan logs and screenshot/static twins are outside git under
`/var/tmp/agent-keep/relatively-annoying-whistle/` (`browser.log`).
