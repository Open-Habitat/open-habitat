# Result

The bell warns a week before an account's Claude sign-in can end. In the last two days the main model's warning turns yellow and says **Sign in to Claude**; a recently used second model gets the yellow count only. A refusal still uses the existing red notice. Unknown dates and paused routes give no expiry warning. The bell leads with the most serious condition even when account and server items are mixed.

Renewal opens the sign-in dialog over the current page. After it succeeds, the daemon refreshes the observation and tells open pages about the change; the initiating page shows the new day once. Cancelling leaves the warning. Settings › AI shows the date. Schedules shows a notice and marks an affected next run, including one beyond the bell's warning week. A configured fallback is tried if the sign-in has ended; it still has to be available at run time.

## Where the date comes from

The daemon runs the mapped account's packaged `claude auth status --text` on the first supporting snapshot, then once per UTC day while the daemon stays up, and immediately after successful native sign-in through Habitat. It checks for a new UTC day at most a minute after midnight. Pausing Claude stops the read; resuming rechecks. The command has a five-second budget and bounded output; neither raw output nor the credential file supplies anything else to the warning. A failed, slow, unknown or absent line conveys no date. The browser uses its own calendar to find the last full local day before the earlier possible end. It never names an hour.

Claude Code 2.1.358, run with synthetic credentials in a disposable home, gave all three known lines and the absent case. The printed dates remained UTC when the command's time zone changed. The closed snapshot schema negotiates the new optional field explicitly so a page from an older bundle never receives an unknown field.

## Verify before release: renew while real work is running

1. On the designated test installation, open two browser sessions for the same test account. Use a valid personal Claude subscription and keep the Claude account and organisation unchanged throughout. Note the current last sure day in Settings › AI. Use only disposable test work.
2. Start a Claude conversation with a harmless task long enough to remain working through renewal. Save its conversation link and establish that the agent had already begun the turn. Arrange a short, harmless scheduled run on the same personal Claude subscription whose due time falls during the renewal. Do not select a fallback for this trial; it could hide a Claude interruption.
3. While the conversation is working, open **Sign in again** from the bell, or from the Claude row in Settings › AI if the warning is not yet due. Finish the sign-in with the same account and organisation. Check that the warning clears on both pages without reloading and the initiating page shows the new date once.
4. Check the original conversation's native turn and the scheduled run's result. Record whether each finished using Claude, whether either needed a retry or re-open, and any auth failure or interruption. A successful sign-in or a disappeared warning is not proof that either task survived. Keep real accounts, paths and transcript material out of the public record.

## Verification

- Focused Go tests ran four times with the race detector. They covered every known native text form, unknown or failed commands, a hanging child, old snapshots, pause and renewal before completion. Contract and generated-reference checks passed.
- The fast web checks passed, including calendar boundaries across time zones, years and daylight saving. Ten focused Chromium cases passed with CPU throttling and reply jitter, including the warning beside a broken GitHub connection, both schedule marks, cancellation and renewal in two browser contexts. The saved pictures show the week, two days, last day, open list, Schedules and phone in light and dark. The two new Explain cards were checked in Finnish and English at desktop and phone width. The two renewal cases passed three more times each at 3× CPU throttling with 200 ms reply jitter. An earlier repeat ran out of test time after the renewal assertions; we removed an extra workspace navigation and started both independent sign-ins together, without relaxing any assertion or timeout.
- Astra's independent review found four defects. The implementation now waits for a new snapshot even when its date is unchanged, shows the renewal notice in an empty composer, warns about a future scheduled run outside the bell's week, and does not guarantee that a configured fallback is available.

## Changelog

The notification bell warns before a Claude sign-in ends. Renew without leaving the page, and see which scheduled runs could be affected.
