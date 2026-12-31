# Plain Taskfleet waits stop without a question

Handoff and archive stop a direct `taskfleet run wait` without asking, regardless of who owns the run or whether ownership can be established. A script, a shell loop, or a command that does more work after the wait still requires confirmation. Stopping the wait does not stop the run.

The successor gets the name and command of each stopped wait whose runs do not all move with the handoff, including a wait whose operands cannot be resolved. For runs included in the move, the existing handoff instructions already tell the successor to start its own waits. Takeover still verifies which runs actually left the previous owner before stopping its waits. Worker rows, reminders, and the rail keep using live wait observations independently of permission to stop.

The shared confirmation dialog now warns about unfinished work and logs once, below the process list. Each command remains behind *Show command*. All five interface languages and the generated UI reference were updated.

## Verification

- 31 focused Node tests and 16 focused Go tests passed after rebasing. Coverage includes a nested run under a moved worker, an absent ownership record, mixed moved and foreign operands, an unresolved name, wrapped waits, and commands with work after the wait.
- 19 focused Chromium cases passed, including archive and handoff, the successor opening, confirmation and cancel, rail placement, takeover, and the English and Finnish dialog accessibility checks.
- Captured and inspected the handoff dialog at 1280 and 390 pixels with one and three processes. The warning appears once, and the commands and both actions are accessible at each size. Synthetic screenshots are retained locally under `/var/tmp/agent-keep/handoff-asks-about-foreign-wait/`.
- TypeScript, changed-file lint, locale catalog tests, and generated UI reference checks passed. Astra reviewed the stop and reporting paths and found no actionable defects.

## Try it

Start a plain wait for a live run started by another worker. Continue in a new conversation: no stop dialog should appear, the run should stay live, and the new agent should receive the command for the stopped wait. Repeat with an archive; it should also skip the process dialog. Then put the same wait in a script: the dialog should ask before stopping the script and show the loss warning only once.
