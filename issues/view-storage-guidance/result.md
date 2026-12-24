# Result

The agent's view guidance and every successful `agent view offer` reply say that the view has no storage, whether it opens beside the conversation or in its own tab. The reply suggests telling the person and keeping any durable state in a file the agent maintains, or using another verified method. If HTML or JavaScript appears to use `localStorage`, `sessionStorage`, `indexedDB` or cookies, the offer still succeeds and names the APIs. Repeating an offer with its original key reports the finding from the frozen files, not from a source that may have changed.

## Proof and limits

The CLI regression reproduced the missing warning before the fix. The focused CLI package check and nine view-related daemon tests passed with the race detector. The daemon regression covers dry-run, a successful offer, replay after the source changed, and prose that only names storage APIs. The CLI regression checks the unconditional guidance and the named advisory warning. The broader daemon package run reached its time limit; the view-specific rerun completed. The scan is not a JavaScript parser; it can miss indirect code and does not change or test sandbox enforcement. No live installation was touched.

## Decisions for later review

- Warn rather than refuse: the page may have an in-memory fallback or useful static content, so a recognisable API call is not a reason to block it. No storage or sandbox exceptions were added.
- Inspect the offered HTML and JavaScript rather than running it. For published offers, scan the staged frozen files and retain only API names so a replay gives the original warning.
