# Result: recap settings help already matches the contract

The fault is no longer on main. Commit `283d2ac8f` ("cli: agent command help
carries the details of each act") corrected the recap settings help bounds to
60–3600 seconds, added the `off` level and added
`TestRecapSettingsHelpMatchesContract`, which reads
`contracts/v1/recap-settings.schema.json` and checks every field, level and
bound in the help.

The changelog line already under `[Unreleased]` records the repair.

## Verification

Checked on today's main (`be922220f`):
`go test -count=1 ./internal/cli -run TestRecapSettingsHelpMatchesContract`
passed, and `internal/cli/help.go` and `internal/cli/help_details.go` both
state 60–3600 and `off`.

## Limits

No new code or test was needed for this already-fixed issue.
