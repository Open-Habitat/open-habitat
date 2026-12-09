# Conversation titles from the agent CLI

`agent conversation create --title TEXT` names the conversation before its first turn. `agent conversation update --conversation pi:UUID --workspace ws_ID --title TEXT` uses the normal native rename path. The title follows the same validation rules as a manual rename and automatic naming leaves it alone.

## Verification

The CLI package, daemon tests covering agent conversation routes and native naming, and contract drift checks passed. The broader daemon package run did not finish in its allotted time. A routine independent review of the CLI/daemon contract and reused native writer path found no actionable issues. No live installation was tested.

## Decisions for later review

- Title and archive updates are separate. A combined update would need a partial-success contract across a native name write and an archive annotation; rejecting the combination keeps both operations unambiguous.
- Title updates require the explicit conversation and workspace identifiers, like archive updates, but not an archive observation. The workspace must agree with the live handle or the settled history. Reusing the manual rename avoids introducing a second title store or changing when the native name is persisted.
- The title is protected from automatic naming, not from a later explicit rename or a deliberately requested `title create`. Blocking the latter would differ from manual rename behavior.
