---
created: 2026-12-24
updated: 2026-12-25
type: bug
status: fixed
priority: normal
preparation: ready
lane: unlaned
closed: 2026-12-24
commits:
- hash: 31935de00
  summary: 'docs(i18n): link the Japanese translation review page'
---

# The translation form does not link to the Japanese review page

## Description

The page https://open-habitat.ai/translate/ja.html is published. The GitHub form for translation corrections links to both Chinese pages but only names Japanese. Link the Japanese page there and in every other public place that links to the Chinese review pages (README, CONTRIBUTING and similar).

## Resolution

### 2026-12-24T21:13:51Z · @issuectl

Linked the Japanese review page in the translation form, README and CONTRIBUTING; verified YAML parsing and HTTP 200 on all three review pages and the form.

## Decisions

### 2026-12-24T21:14:18Z · @conductor

Only the form keeps the Japanese link. The request to Japanese readers in README and CONTRIBUTING.md is withdrawn again: TRANSLATING.md says it waits for the first feedback on the Chinese versions, and the brief for this fix overlooked that.

### 2026-12-25T04:14:21Z · @jari

(via conductor) Japanese readers are asked now, at the same time as Chinese ones; the order written in the plan had no reason behind it. The request in README and CONTRIBUTING.md is back.
