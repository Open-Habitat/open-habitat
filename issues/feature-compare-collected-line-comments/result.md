# Katselmointi: first slice

## Decisions for later review

- **Line numbers:** use the daemon’s existing turn snapshot patches, decoding each hunk’s old and new coordinates in the browser. The ordinary change preview flattens hunk boundaries and cannot supply these numbers. Where there is no snapshot but the turn knows the complete before and after text, number the browser’s diff of those texts. Do not assign file positions to isolated edits; show that line numbers are unavailable instead. No new daemon endpoint or wire format is needed.
- **What “changed” means:** compare the quoted after-side lines against the current workspace file via the editor’s existing read service. A unique exact match at a different line is marked as moved; otherwise show the text now at the original numbers, or say it could not be checked. Deleted lines deliberately refer to the before-side version. Moving a comment adopts the current quote without rewriting the turn’s historical patch.
- **Draft and send:** the draft belongs to this conversation in this tab, including any comment still being edited. Send via the ordinary idle-conversation message path; the separate composer draft stays intact. A refused or uncertain send is recovered as ordinary message text, not as a second review draft.

## Next slice

Show whether each sent place changed after the message went out. This needs a durable link from the sent message to its places; the first slice deliberately sends ordinary text and does not infer a review from arbitrary chat text. Also consider sending while the agent is working, undo retention beyond the open panel, and ways to reopen an older turn directly from its draft comment.
