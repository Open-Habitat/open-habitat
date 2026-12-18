# Scheduled-run model selection

## Cause and fix

The synthetic browser reproduced the separate native `<select>` and a stale choice after Save. Holding the schedules list GET let the successful `set_model` POST close the editor, but reopening it still showed the previous choice: the browser waited for the background list refresh to learn the model it had just saved. Letting the read finish and reloading showed the correct stored choice. No independent loss in the request, daemon record or launch was reproduced on the synthetic host.

The schedule now uses the same `ModelListPicker` as Settings and new conversation, with a schedule-only Save action. The inherited row shows the workspace or Pi default and why it cannot be selected when unavailable. The browser applies the model from the validated write reply before closing the editor, without replacing the list's run or attention data, then refreshes the list. Clearing the override still sends the empty model and leaves default resolution to the daemon at run time. Daemon state, launch code and contracts are unchanged.

## Proof

- `scheduled-runs.spec.ts` keeps the list GET pending across Save and reopen, checks the explicit choice again after reload, and checks the actual run conversation's model. It then selects Default, reloads, verifies the override is absent and checks that the next run's conversation uses the different workspace default. The case retains the chat-only refusal and Explain mode's non-writing Save check, and audits the open picker with axe.
- Chromium: 99 passes across scheduled runs, Settings and new-conversation model pickers, recap settings, and AI connections (three repeats, two workers, reply jitter on).
- Full web checks and Vitest (2,711 tests), focused daemon `TestSchedule*` tests under the race detector (`umask 077`), and the contracts generation/fixture checks passed. The schedule's generated UI reference was refreshed; the repo-wide reference check still reports pre-existing drift in unrelated files.

## Live trial

Not tried on an installation in this worktree. Once updated on the installation side, use a test schedule with an eligible default. Pick a different model and save; reopen immediately and again after reloading. Use Run now and check the new conversation's model. Repeat with Default and check that the new conversation uses the workspace or Pi default. Also confirm that the original schedule remains paused if it was paused when its model was changed.
