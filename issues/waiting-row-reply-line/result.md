# How the last reply begins, for a waiting row

## Contract for the browser

- Route: `GET /api/v1/snapshot`. The browser sends the header
  `X-Open-Habitat-Reply-Line: 1` on the snapshot request. Without that exact
  header the response keeps its older shape and omits the new field, so a
  browser built against the previous closed schema still validates it.
- Fields: `agents[].last_reply.first_line`, an optional string. It is plain
  text: the first line of the last finished reply that has something to say,
  with Markdown markup removed (heading, list and quote marks, inline code and
  link targets, emphasis, code fences), whitespace collapsed to single spaces,
  cut by characters (not bytes) to at most 120 characters, ending in `…` when
  cut. It is absent when the reply has no such line (for example one that
  begins with a code block or a table), when `last_reply` is absent, or when
  the request did not send the header.
- Limits: `first_line` is 1–120 characters (JSON Schema `maxLength`, Unicode
  code points). The rest of `last_reply` is unchanged (`id`, `at`).
- Errors: no new error. The existing snapshot refusals (`cross_user_denied`
  403, `native_source_unavailable` 503, `daemon_unavailable` 503) apply
  unchanged. The field is only in the owner's authenticated snapshot; a
  participant's guest state/history and the administrator's limits view do not
  carry it.
- Example, opt-in request:
  `GET /api/v1/snapshot` with `X-Open-Habitat-Reply-Line: 1`, giving in
  `agents[]`:
  ```json
  {
    "agent_id": "pi:11111111-1111-4111-8111-111111111111",
    "last_reply": {
      "id": "a1",
      "at": "2026-12-26T12:00:00Z",
      "first_line": "The build passed and the branch is ready."
    }
  }
  ```

## What changed

- `contracts/v1/snapshot.schema.json` adds optional `last_reply.first_line`
  (`1..120` characters) and documents the opt-in header; CLI/daemon generated
  types and `web/src/app/snapshot.ts` mirror it.
- The daemon captures the first line at settlement from the projected answer
  entry already in hand (`publishNativeTurn`), in a per-daemon in-memory cache
  keyed by session path and reply entry ID. A conversation that finished
  before the daemon started, or a terminal turn without settlement, resolves
  it once by reading at most the newest 256 records from the session file's
  end (`reverseLines`); later snapshots reuse the cached result, including a
  cached "no line". No additional history read happens per snapshot.
- Markup stripping is `replyFirstLine`: blank lines and markup-only lines are
  skipped, heading/list/quote marks are removed, link/image targets are
  dropped while keeping their text, inline emphasis/code/HTML markup is
  removed, whitespace collapses to single spaces, and the result is cut by
  Unicode code points to 120 (ending in `…`). A reply starting with a code
  fence or table yields no line and the field is omitted.
- The gateway forwards the opt-in header only for `GET /api/v1/snapshot` with
  the exact value `1`, and both gateway and daemon add `Vary:
  X-Open-Habitat-Reply-Line`.
- Access: the field exists only in the owner's authenticated snapshot. Guest
  listeners refuse `/api/v1/snapshot`, non-members get the ordinary not-found
  answer on every guest read, and the administrator's
  `/api/v1/server/conversations` contract carries limits only.

## Proof

- `TestSnapshotLastReplyFirstLineNeedsOptInAndSurvivesRestart` failed with the
  field disabled (see `settled first_line map[at:... id:...]`), and passes with
  it: the legacy snapshot has no `first_line`, the opted-in snapshot gets the
  settled `ok`, and a restarted daemon gets `ok` back from the tail read.
- `TestReplyFirstLine` covers plain text, collapse, headings, list/task/quote
  marks, inline markup and links, fences, tables, markup-only lines, and
  cutting a 150-rune `ä` line to 120 runes (bytes > 120).
- `TestReplyLineCacheReadsTailOnce` reads a synthetic history once, deletes
  the file, and gets the same line again from memory; an empty line for a
  code-only reply is cached the same way.
- `TestGuestWithoutMembershipGetsNoReplyLine` proves a stranger gets 404 on
  state/history with no line or field, and a joined participant's guest
  listener still refuses the owner's snapshot even with the opt-in header.
- `TestSnapshotTwoMappedUnixListeners` (gateway) proves the opt-in header is
  forwarded only when it is exactly `1` and `Vary` names it.
- `TestSnapshotHundredConversationsFirstLine` with 100 synthetic waiting
  conversations: legacy response 82,385 bytes and about 289 ms; opted-in
  response 90,075 bytes (+7,690 bytes, +9.3%) and about 296 ms warm, 331 ms
  cold on the first opted-in snapshot (100 bounded tail reads of small
  files). Worst-case schema addition is at most 100 × (120 characters + JSON
  overhead), still well under the snapshot's 16 MiB cap.
- Checks after the last rebase onto main: `./scripts/test-focused.sh --area
  contracts` passed (148 schemas, 240 fixtures); daemon tests
  `TestSnapshot|TestRest|TestGuest|TestReply|TestHistory` passed (121.1 s);
  the whole `./internal/gateway` package passed (113.4 s); the whole web unit
  suite `./scripts/test-focused.sh --area web` passed (3009/3009 tests,
  biome and typecheck clean). An earlier whole `./internal/daemon` package
  run hit the 1200 s timeout, so it was not counted as passed.

## Limits

- The daemon reads at most the newest 256 records when seeding an old
  conversation; a reply buried deeper than that yields no line (omitted),
  which is bounded and cached; Pi's normal append order keeps the answer at
  the end.
- `first_line` is derived only from the last finished reply the snapshot
  already selects (`last_reply`); a reply that begins with code/table or has
  no visible text omits the field.
- No browser surface beyond the mirrored type was built; the browser worker
  owns the waiting-row display and sending the header.

## Points for review first

- Markup stripping is a deliberately small Markdown subset, not a full
  parser; check unusual nested inline markup and blockquote/list combinations
  for anything that should have produced text or produced markup.
- The settlement capture in `publishNativeTurn` must only remember the final
  answer (not a tool-use assistant, error or abort); check branch ordering
  with interleaved custom/usage entries.
- The 256-record tail bound and the cache key (session path + reply entry ID)
  are the two places where an old conversation could get nothing or a stale
  line.

## Decisions for later review

- **Wire opt-in header, optional field.** Choice: add
  `last_reply.first_line` behind `X-Open-Habitat-Reply-Line: 1` and omit it
  otherwise. Alternative: add the field unconditionally. Why: snapshot's
  schema is closed (`additionalProperties: false`), so a browser from the
  previous version would reject a snapshot carrying a field it does not know;
  the schedule-attention feature uses the same opt-in-header pattern.
- **Capture at settlement; tail read once for pre-daemon replies.** Choice:
  remember the line from `publishNativeTurn`'s already-projected answer entry
  and lazily tail-read old sessions. Alternative: parse every answer during
  the snapshot branch scan. Why: settlement already has the text, avoids
  changing the existing branch-scan cost for all clients, and the bounded
  one-time tail read keeps snapshots free of repeated history reads while
  remaining honest when the answer is beyond the bound (omit the line).
- **120 characters, `…` on cut, Unicode code points.** Choice: fixed
  120-character plain text ending in `…`. Alternative: bytes or longer text.
  Why: a waiting row needs one short line and bytes would split multibyte
  scripts; JSON Schema `maxLength` counts code points, matching the contract.

Total budget for 100 rows stays small; independent review is the remaining
acceptance check on the landed change.
