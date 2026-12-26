# Result

## Contract for the browser

The wire contract is `contracts/v1/workspace-quick-choices.schema.json` (mirrored in
Go and TypeScript by contractgen; browser types and client functions are in
`web/src/app/workspaceQuickChoices.ts`). The account-preferences reply keeps its
old shape, so a browser of the previous version is unaffected.

Route: `/api/v1/account/workspace-quick-choices`, `GET` to read and `PUT` for one
change, through the signed-in personal-setting relay (same session, CSRF and
origin rules as `/api/v1/account/preferences`).

`GET` returns (also the reply to a successful `PUT`):

- `schema_version`: `1`.
- `list`: the saved ordered list of 1–5 workspace ids, or `null` when none is
  saved. A missing or older preferences file reads as `null` (nothing chosen).
  Hidden, trashed and gone ids stay in this saved list.
- `answered`: workspace ids whose newly-common offer was answered (`add` or
  `no`), at most 64.
- `quick`: the visible choices to show in order, at most five. With a saved list
  these are its visible ids in its order; without one, the most used visible
  workspaces (all visible ones when there are at most five, none when more than
  five exist and none has been used). Hidden, trashed and gone workspaces are
  absent. Use never changes a saved list.
- `default`: the first of `quick`, else the most used visible workspace, or
  `null` when no workspace is visible.
- `offer`: one visible workspace that is common (at least 3 use days in the last
  28 UTC calendar days and among the five most used), not in the saved list and
  not answered; otherwise `null`. A saved list is required for an offer. The
  same offer repeats until answered.
- `usage`: map of workspace id to `{days_used, last_used_days?}` for every
  observed workspace, hidden included. `days_used` counts distinct UTC calendar
  days among conversation start and last-change times within the last 28 days
  (today included), archived conversations included. `last_used_days` is whole
  UTC days since the latest such time (today is 0), absent when unknown.

`PUT` body is exactly one change:

- `{"list": ["ws_...", ...]}` sets the saved list (1–5 unique workspace ids; a
  missing id is accepted and kept). `{"list": null}` clears the list and the
  answered offers, returning to the most used ones.
- `{"offer": {"workspace_id": "ws_...", "answer": "no"}}` remembers that offer
  as answered. `"add"` appends the id to the saved list when there is room and
  remembers the answer; if it is already in the list only the answer is
  remembered.

Limits: `PUT` body at most 512 bytes (through the existing personal-setting
relay); `list` 1–5 unique ids; `answered` at most 64 ids stored.

Errors: `400 invalid_request` for a malformed body, unknown field, bad workspace
id, duplicate id, empty/more-than-five list or wrong method/route; `403
cross_user_denied` for an untrusted peer; `403` CSRF/origin refusals from the
gateway; `409 quick_choices_no_list` for `answer: add` with no saved list; `409
quick_choices_full` for `answer: add` when the saved list already has five ids
and lacks it (nothing is changed); `503 preferences_unavailable` when the stored
preferences cannot be read or written; `503 native_source_unavailable` when
workspaces or conversation headers cannot be read.

Example (`contracts/v1/examples/workspace-quick-choices.json`):

```json
{
  "schema_version": 1,
  "list": ["ws_example123", "ws_example456"],
  "answered": ["ws_example789"],
  "quick": ["ws_example123", "ws_example456"],
  "default": "ws_example123",
  "offer": null,
  "usage": {
    "ws_example123": {"days_used": 9, "last_used_days": 0},
    "ws_example456": {"days_used": 4},
    "ws_example789": {"days_used": 0, "last_used_days": 33}
  }
}
```

## What changed

(To be filled as the server half lands.)

## Proof

(To be filled.)

## Decisions for later review

(To be filled.)
