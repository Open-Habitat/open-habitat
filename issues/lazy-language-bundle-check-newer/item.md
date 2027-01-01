---
created: 2026-12-29
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed while writing a synthetic lab browser regression
source_ref: taskfleet:01mb01db6ny5k4cnwszep8bgck/observation:lazy-language-bundle-check-newer
originating_run: 01mb01db6ny5k4cnwszep8bgck
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# A connection failure offers a server update in the lazily loaded languages

## Description

With the interface in ja, zh-CN or zh-TW, a failed snapshot while the event stream is down showed the `connection-version-changed` notice ("Server updated" with a Reload button) instead of the connection notice `connection-interrupted`. The same setup in fi-FI and en-US showed `connection-interrupted`. Observed on fresh synthetic hosts in a lab browser spec.

## Suspected cause

`bundleRelease.ts` records `ownKey` when the module is evaluated. In the three lazily loaded languages, `show(wanted)` starts loading the language chunk while the i18n module is evaluating, and the bundler's preload link lands in the document before `ownKey` is captured. The served `index.html` then compares unequal, so every failed snapshot reports a newer bundle. This needs confirmation before fixing.
