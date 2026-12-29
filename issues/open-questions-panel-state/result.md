# Open questions panel keeps its inner state per conversation

The open questions panel's inner state now belongs to the conversation. The chosen question page, that page's scroll position, which of the answer or clarification fields was open and both unsent texts for every question are kept per identity and conversation in session storage, the same per-tab store and lifetime as the message field's draft. Leaving a conversation and returning by rail, search, browser history or a direct link restores the panel as it was; a reload does too. Another conversation or account never reads those keys, and sign-out clears them with the other identity-scoped keys. Two tabs keep independent texts, as the message field does.

A question answered, closed or withdrawn while away is not reopened on return. Its unsent text stays reachable through the retained draft entry, and a sent answer or clarification clears its draft even if the send settles after leaving; pending sends are part of the saved state so the clear is not lost on unmount. Returning no longer takes focus from the message field: the panel title and question heading are focused only on an explicit open, not on restoring a remembered panel.

## Decision on reload lifetime

`issues/open-question-page-and-thread/result.md` said question drafts did not survive a reload. No source reason required discarding them, so they now use the message field's session-storage lifetime and survive a reload in the same tab; that result was updated accordingly.

## Verification

Pending browser run.
