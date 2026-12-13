# Draw the return divider between rows

The divider is a full-width feed item directly above the first unread row. It no longer shares a flex item with a right-aligned message or inherits another row's layout. Reading anchors ignore the separator because it has no native entry; the unread edge mark still belongs to the message or card.

## Verification

The divider width assertion failed on desktop and phone before the fix. Afterward the browser checks assert full feed width and placement above the person's bubble at both widths, and placement before a saved view card. The two specs passed three repeats each with two Chromium workers; focused web checks also passed. Logs: `/var/tmp/agent-keep/since-away-divider-beside-bubble/`.

Focused self-review plus targeted independent GPT‑6 Astra review checked the sibling row and reading anchors.
