# Snappy actions: research complete

[Measurements, reproductions and proposal](research.md) against `09fa06541`. No product change, deployment or newly scheduled work. Archive already leaves before the helper read answers. Under concurrent snapshot load, rows left in 27–52 ms, while saving a conversation name held the editor for 388–503 ms. With additional reply jitter those ranges were 24–81 and 534–706 ms.

## Decisions for later review

- **Pending choice (prototype below):** show immediate conversation rename with recoverable draft on refusal versus today's locked field. Reuse the existing pending-action layer. Do not generalize Pi admission into a new API or treat Stop as complete on click.
- Separate fixes worth scheduling: prevent a workspace snapshot from carrying the old name and ID at the rename receipt's cursor (host); let a pending restore override archived rail metadata after archive confirmation (client). Keep the open conversation read-only until confirmed. Neither is evidence of a lost durable restore. No other host latency bug was established.
- Research stays in testing, preparation pending for follow-up selection. No boundary decision, parent answer or timeout default was needed.

## Live trial notes

No live account or pilot data was used. On the test server, use disposable conversations. With several rows and another tab active, archive one and press Palauta immediately. Repeat after letting the archive settle. Compare when the row returns with when the composer becomes usable; verify the result after reload. Try a first workspace rename while another tab refreshes, looking for an old link or name before convergence. Rename a resting conversation with Enter and try to navigate immediately. During a running tool call press Stop and check that queued words return and the interface does not claim settlement early. These are checks of current behavior, not a deployed fix. The rename prototype is a separate page, not installed.

## Rename prototype, round 1

Round `design-system/prototypes/rounds/2026-12-21-nimi-heti-1` ([notes and questions](../../design-system/prototypes/rounds/2026-12-21-nimi-heti-1/NOTES.md)). In every direction Enter closes the field at once and the production `MutationLayer` carries the write; only the host's reply is simulated. **Axis: where an unconfirmed or refused name is shown.**

1. **Ilmoitus**: the shared notice row, as for archiving. The old name returns; the notice keeps the attempt.
2. **Nimen alla**: under the name, in the rail row and the header. The old name returns; the attempt stays below it.
3. **Nimessä**: the attempted name stays in place with a mark that opens the reason.

**Recommended: 2.** A successful rename is already visible in the name, so it needs no notice. Its gap is a refusal that arrives on a phone while another conversation is open; the notes propose the notice row for that case only. **Pending Jari's choice** of direction, that fallback, whether Undo is wanted, and where focus goes after Enter.

The page opens on a refused rename. The lab bar holds states at rest, plays scenes (success, refusal, slow host, Undo, second rename, leaving mid-save, lost reply, another tab winning), switches between header and rail row, sets the host's delay and reply, and shows today's locked field for comparison. No host facts beyond today's naming reply are assumed. Direction 1 needs a notice place in the phone's navigation drawer, which covers the page's notice row.

Build with `node design-system/prototypes/build-round.mjs rounds/2026-12-21-nimi-heti-1`; open `design-system/prototypes/dist/2026-12-21-nimi-heti-1/offline.html` (untracked). `check-round.mjs` passed with 72 captures over three directions, light and dark, 1440 and 390 px. A separate scripted run inside the frames covered edit, retry, Undo, second rename, lost reply, another tab and the locked field for each direction, header and rail, at both widths, without failures or console errors. Captures at DSF 2 are in `/var/tmp/agent-keep/2026-12-21-nimi-heti-1/states/`, checker output in `check/` beside it.

## Evidence and review

Synthetic probes and timing extracts are outside git in `/var/tmp/agent-keep/snappy-actions-research/current.NAlPIZ/`. Copy the temporary `.spec.ts` files to `web/tests/` and the Go probe to `internal/daemon/` in a disposable checkout to repeat. The probes log observations; a green run does not mean latency met a threshold. The Go probe passes on reproduction, not on a fix.

- `umask 077`, `npm ci --prefix web --no-audit --no-fund`, `OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser` with `--spec snappy-survey.spec.ts`: 4/4 per run. `OH_REPLY_DELAY_MS=0` control, then `BUSY=yes` with delay 0 and 250 (`OH_REPLY_SEED=snappy-action`). The control preceded the addition of return, busy-field and queue marks. For the timings use `base.txt`, `load.txt` and `jitter.txt`.
- Same focused runner: `snappy-held.spec.ts` and `mutation-layer.spec.ts` 7/7 without jitter; `archive-immediate.spec.ts`, `archive-row-leaves-once.spec.ts`, `rail-archive.spec.ts`, `workspace-archive.spec.ts` 15/15 with focused defaults. Each spec selected with `--spec`.
- `GOFLAGS='-run=^Test(SurveyRenameCut|WorkspaceChangeReplyAndEvent|SnapshotWatermarkPrecedesConcurrentNativeChange)$ -v' scripts/test-focused.sh --area go --go-package ./internal/daemon` 3/3; `scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations` passed for the separate folder-pin documentation check. The runner provides the short Go temporary directory.
- Focused self-review compared the recordings with the mutation, rail, snapshot and native handlers and the earlier incident reports. This is documentation only, with no change to sessions, contracts, daemon state, credentials or authority. No independent boundary review or release gate was needed. Project-view validation, issue doctor and whitespace checks cover the documents.
