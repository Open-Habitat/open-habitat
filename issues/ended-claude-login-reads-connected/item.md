---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
---

# An ended Claude sign-in still counts as connected

## Description

When a Claude subscription's sign-in ends, Claude Code can leave the native `.claude/.credentials.json` in place without an access token or a refresh token; only the plan, the scopes and a past refresh expiry remain. Habitat still counts the subscription as connected. The account menu's *Usage* row then shows the ring with a question mark, and the usage page says that the service gave no usage data and to try again shortly, although trying again cannot help (maintainer, 27.12.2026, on the test server; the file's state was confirmed there, without reading any secret).

The person should learn at once that the sign-in has ended and where to renew it.

## Next action

Treat a login file without any usable token as an ended sign-in, not as an unknown reading. Find every place that decides from this file whether Claude is connected (usage, Settings › AI models, the model picker, the start of a conversation, scheduled runs) and see what each says in this state; repair those that call it connected.

## Acceptance Criteria

- [ ] The *Usage* row shows the mark for a refused sign-in, and the page says that the sign-in has ended, with a link to where it is renewed.
- [ ] Settings › AI models shows the same state and offers signing in again.
- [ ] A file with a refresh token but an expired access token is still connected: Claude Code renews it by itself.
- [ ] A reading that fails for another reason stays *unknown*, and a removed login stays absent.
- [ ] No token or its content reaches a log, a reply or the browser.
