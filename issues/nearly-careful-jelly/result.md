# Result

Pi 1.10.0, pinned on main, still dropped `citations_delta` from the ordinary Anthropic adapter’s text output. The synthetic stream produced the answer but no source in either the live assistant event or the reopened native history. The same fixture now verifies both paths on the two configured Anthropic models: one clickable, deduplicated source with its URL preserved through Markdown escaping, and no unsafe URL, provider title, excerpt, or opaque citation metadata. The existing credential-free relay, hosted search request, and key-refusal checks remain in place. The conversation rendering test verifies the exact link destination and that copying the final reply includes both the answer and its sources, even when the answer ends with an open code fence.

Sources appear above the answer as numbered links when the assistant message is finalized. There is no citation fetch. This does not reconstruct sources missing from historical turns, preserve provider citation offsets, or exercise a real Anthropic account.

## Decisions for later review

- Use Pi’s read-only `provider_stream_event` and its `message_end` replacement hook, rather than rewriting the SSE stream, patching the adapter, or storing a sidecar. Pi has no native citation block here, but the normal assistant text block reaches both the live conversation and the native session.
- Include only deduplicated, bounded HTTP(S) destinations. Fixed numeric labels avoid trusting provider titles or rendering extra provider content; the normal Markdown renderer handles these links like any other.
- An independent review caught that a separate text block becomes a sources-only final reply in Habitat. Put the links in the same text block, before the answer rather than after it, so they cannot become a separate stage or fall inside an unfinished Markdown fence.
