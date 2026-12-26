# Result

## Contract for the browser

The wire contract is `contracts/v1/workspace-quick-choices.schema.json` (mirrored in
Go and TypeScript by contractgen; browser types and client functions are in
`web/src/app/workspaceQuickChoices.ts`). The account-preferences reply and the
snapshot keep their old shapes, so a browser of the previous version is
unaffected.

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
  absent. Use never changes a saved list. Ties sort by most recent use, then
  display name, then id.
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
and lacks it (nothing is changed); `409 quick_choices_answers_full` when 64
offers are already answered and a new id cannot be remembered; `503
preferences_unavailable` when the stored preferences cannot be read or written;
`503 native_source_unavailable` when workspaces or conversation headers cannot
be read.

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

Server half only; no browser surface beyond the contract types and client.

- **Contract:** new `contracts/v1/workspace-quick-choices.schema.json`, example
  and negative checks in `scripts/validate-contracts.py`; generated Go/TS types
  refreshed.
- **Browser contract client:** `web/src/app/workspaceQuickChoices.ts`
  (`loadWorkspaceQuickChoices`, `writeWorkspaceQuickChoices`, types) and the
  `account.workspace_quick_choices` mutation class.
- **Stored choice:** `accountPreferences.WorkspaceQuickChoices` in
  `preferences.json` (`workspace_quick_choices: {list?, answered?}`), validated
  and normalized; missing/empty reads as nothing chosen.
- **Daemon:** `internal/daemon/workspace_quick_choices_linux.go` discovers the
  person's workspaces and visibility, maps sessions by cwd (main workspaces and
  linked worktree places), counts distinct UTC use days from each readable
  session header's `started_at` and file-stamp `changed_at`, caches the counts
  per UTC day and session signature, and computes `list`/`answered`/`quick`/
  `default`/`offer`/`usage`. Mounted in `internal/daemon/handoff_linux.go`.
- **Gateway:** relays the route through the existing personal-setting handler
  with the same session, CSRF, origin and 512-byte write rules; route word added
  to the request log's fixed route names.

## Proof

- `./scripts/test-focused.sh --area contracts` passed (148 schemas, 240 fixture
  files, negative checks including the new quick-choices write/result cases).
- `GOFLAGS='-run=^(TestWorkspaceQuickChoices|TestAccountPreferences)' ./scripts/test-focused.sh --area go --go-package ./internal/daemon` passed,
  covering: most-used without a list and same result across handler instances;
  saved order unchanged by later use and read back by a fresh handler (restart);
  hidden and gone workspaces dropping out while keeping their place and returning;
  offer at the three-day threshold, repetition until answered, remembered `no`
  and `add`, and clearing; full-list refusal; four-week window edge and crossing
  UTC midnight on the same cached handler; old/missing preferences reading as
  nothing chosen and the account-preferences reply staying unchanged; HTTP
  boundary and schema match; reading only session headers/stamps (a large
  invalid history after the header is ignored).
- `GOFLAGS='-run=^(TestWorkspaceQuickChoicesRelayRequiresSessionAndCSRF|TestAccountPreferencesRelayRequiresSessionAndCSRF)' ./scripts/test-focused.sh --area go --go-package ./internal/gateway` passed.
- `GOFLAGS='-run=^(TestRoute|TestRequest)' ./scripts/test-focused.sh --area go --go-package ./internal/diagnostic` passed.
- `npm run typecheck --prefix web` and `npx biome check src/app/workspaceQuickChoices.ts src/app/mutations.ts` (in `web/`) passed after `npm ci --prefix web`.
- I saw `TestWorkspaceQuickChoicesOfferAnsweredOnce` fail when the offer threshold
  was temporarily changed from 3 to 9 days (`common not offered`), then pass
  after restoring the rule.

## Limits

- No browser spec was added or run (the browser half is another worker); no full
  daemon-package run or clean-gate receipt was made here.
- A single conversation continued across several separate days contributes only
  its start day and its last file-change day, because full histories are not
  read; this follows the brief's instruction not to read whole histories.
- Only observed present workspaces appear in `usage`; trashed/gone workspaces
  remain in the saved list but have no usage entry.

## Decisions for later review

- **Offer threshold is 3 use days.** Baked from the prototype's `ordinary`
  definition used for newly common workspaces in `NOTES.md` (three use days in
  four weeks). The prototype's direction-2 scenario code had a separate `>= 9`
  check for its offer line; I chose 3 because the issue and `NOTES.md` name the
  three-day rule as the one for a newly common workspace. Alternative: 9 days
  if the UI wants a higher "now common" bar.
- **UTC calendar days, window today plus previous 27 days.** Deterministic for
  every browser and host; alternative server-local time would shift buttons with
  the host's timezone and DST.
- **Conversation times are session header `started_at` and file mtime
  `changed_at`.** These are already in the daemon's header facts; reading entry
  timestamps would require whole histories. The cost is undercounting a single
  long conversation touched on intermediate days without a final change.
- **Separate route and stored field in `preferences.json`.** Adding fields to
  the account-preferences or snapshot replies would break an older browser whose
  closed schema rejects unknown fields; the old reply stays unchanged and a
  missing/older file reads as nothing chosen.
- **Saved list is filtered, not rewritten, for hidden/trash/gone.** `quick` and
  `default` use visible entries in saved order; `list` keeps the original ids so
  showing/restoring a workspace returns it to its place. If none of the saved ids
  is visible, `default` falls back to the most used visible workspace.
- **Offer `add` on a full list is refused (409), not expanded to six.** The
  issue says one to five workspace ids, while the prototype's `add` helper could
  hold a sixth under the line; I kept the contract's one-to-five bound and made
  full-list refusal explicit.
- **Points a reviewer should look at first:** the 3-vs-9 offer threshold; whether
  start+last-change is enough for "days of use"; fallback default when the saved
  list is entirely hidden/gone; `last_used_days` edge arithmetic across UTC
  midnight; and that adding `workspace_quick_choices` to `preferences.json` does
  not disturb the old account-preferences reply or other concurrent preference
  writers.
