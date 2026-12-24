# The AI rules test checks for a user message

The first message and the generated conversation title can both say “First question”. `site-rules.spec.ts` now looks for the exact text in `user-content` only. It still requires a visible sent message before moving to the rule settings. No product behavior, assertion timing or rule checks changed.

## Proof and limits

Self-review: the locator still requires the exact phrase and visibility, but the rail and header are not message bodies. Chromium ran the whole 23-case spec ten times with `OH_BROWSER_WORKERS=2` and `--repeat-each=10` under the shared lock: 230 passed. This is focused evidence, not a clean release gate.

## Decisions for later review

Identify the element by what it is, rather than delaying title generation or taking the first text match. Neither of those alternatives would prove that the message itself appeared.
