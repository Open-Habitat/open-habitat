# Result: schedule help names the browser's model and fallback controls

`open-habitat agent schedule update --help` and the agent skill now say the
Schedules page lets the person pause, resume, run now, choose the schedule's
model and fallback, or delete it. The test that guards the schedule guide also
checks the model and fallback words in the skill and the command help.

The issue's random slug was renamed to `schedule-help-browser-controls`.

## Verification

- `go test -count=1 ./internal/cli -run 'TestScheduleGuideTellsBrowserControlsAndPersonZone|TestEnglishGuidesUseNoFinnishInterfaceNames'` passed.
- No other guide, help detail or UI reference still says the browser can only
  run, pause, resume and delete a schedule; the Schedules page model and
  fallback pickers are already described in its own catalog.

## Limits

Text only; no browser was opened. The page's continuation choice is still
described by the command's `--conversation-mode` help and the experiment gate.
