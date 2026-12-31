---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Installing without a profile that another needs ends without a reason

_Source: chat:2026-12-31/first-own-site-setup_

## Description

From the installation of a site with 0.3.0: the `uv` profile needs `native-build` and `documents` needs `media`. When they were left out of `site.json`, `host apply` ended in `runtime_verification_required` without saying why.

0.5.0 made `host check`, `host plan`, `host apply` and `doctor --host` name a missing runtime *archive* and what needs it (`totally-misty-agreement`). Check whether a missing *profile* is covered by that or still ends without a reason.

## Acceptance Criteria

- [ ] A declaration whose profiles lack one that another needs is refused before anything is installed, naming both and the line to add
