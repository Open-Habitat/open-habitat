# Result

Previewing a rule no longer asks for a fresh sign-in. The preview writes nothing, and its answer comes from what the Rules page and the site's AI settings already show the same administrator. It still needs an administrator's live session and the request checks. Saving or resetting a rule asks for a fresh sign-in as before.

## Proof

`TestEveryAdministratorWriteNeedsARecentSignIn` previews and changes a rule with an old sign-in; the preview part failed before the fix. The gateway package passes.

## Decisions for later review

- The preview is open rather than the sentence reworded, because there is nothing to protect in it: an administrator with the same session can read the same facts from the page.
