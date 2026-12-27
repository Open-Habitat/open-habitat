---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
---

# An ordinary feature is still listed as an experiment

## Description

`open-habitat agent experimental list` still returns `workspace-header-c2a` with `enabled: false`, although everybody has the feature and Settings › Experimental features hides it. The person's agent therefore told them to turn on a switch that does not exist (maintainer, 27.12.2026, on a test installation). The entry was kept on purpose as `standardExperiment` when the feature became ordinary; the features graduated since have left the catalog.

## Next action

Take the entry out of the catalog the way the features of this release left it, with its special cases (`standardExperiment`, the filters in `ExperimentalFeatures.tsx`), its texts in every language and the agent's guide.

## Acceptance Criteria

- [x] The command, Settings and the agent's guide name only features one can really switch.
- [x] A stored choice or a site rule that still names it is accepted and ignored, as for the other retired names.
- [x] The workspace's header is unchanged for everyone, also for an account that once turned it off.
