The conversation page sends activity only when a current daemon status confirms a retained handle. A history-only view still holds the recap locally while someone writes. A stopped conversation with a retained handle can still postpone background work.

The conversation-view regression reported one unexpected POST before the fix. After the fix, the tests distinguish history-only stopped conversations from stopped conversations that still accept activity. No installation was changed.

## Decisions for later review

- Use a status fact rather than treating every stopped conversation as history-only: a retained stopped handle accepts presence while an automatic recap still waits. Do not retry presence while the status is stale.
