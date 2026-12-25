---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: in-progress
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maq25f7ajys87p9q0c9w91mt/rule-refusal-without-language
---

# A site-rule refusal is in English when no language is chosen

Second trial of the v0.1.27 candidate, 25.12.2026 (`1a552a543`).

With the language left at *System* and the page in Finnish, a turn refused by the site's rules says why in English, under *An extension's message* in a code box. The daemon knows only a stored language. With another shipped language chosen, Japanese for example, the text is English too.

Separately, agents often send `details` together with `close` in `open_questions`, are refused, and repeat the call without it: the person sees *1 failed* for nothing. Seen at least six times with one model.

## Next action

The browser knows the page's language, so it is the place to word a refusal it can recognise; the stored text stays as the fallback. `close` ignores fields that only mean something for `open`.

## Acceptance Criteria

- [ ] The refusal reads in the language of the page, for each cause the rules have.
- [ ] Closing a question with extra details succeeds.
