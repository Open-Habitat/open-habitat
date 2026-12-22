# Verification

- `web/tests/lab-conversation-name.spec.ts`: at 1440 and 390 px, Enter releases the field while a fake holds the write. The clock appears after two seconds, both surfaces show the attempt, and a separate host read still reports the old title. The same cases exercise confirmation, two kinds of refusal, retry, edit, showing the current name and undo before the first reply. Reload verifies the host's final name. Desktop focus goes to the composer; phone focus goes back to the title. Rail editing returns focus to the row link.
- The same spec checks the warning's Explain card and that Retry does not write in Explain mode, in Finnish and English at both widths. Synthetic screenshots and static HTML twins were inspected from `/var/tmp/agent-keep/rename-name-state-lab.t7cFj5/` (not committed).
- The phone quiet-row and delayed pre-creation snapshot regression specs passed. Typecheck, lint and 326 focused unit/component/catalog tests passed. No daemon or contract changes and no live-host test.

Undo is offered when there is a previous saved name. Naming an unnamed conversation for the first time does not offer to save the generated placeholder as a replacement.
