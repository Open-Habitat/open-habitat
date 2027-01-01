# Result: the four agent lists already stream `--output -`

The fault is no longer on main. Commit `84ea14408` ("cli: stream the four
agent list exports with --output -") made `agent notice list`, `view list`,
`file list` and `wake list` accept `--output -`, with the notice stream omitting
`has_more` as the issue required, and added `agent_output_linux_test.go`.
Commit `f498ef422` rewrote the agent skill and removed the old "Large output"
paragraph that carried the exception sentence.

The changelog line already under `[Unreleased]` records the repair.

## Verification

Checked on today's main (`be922220f`): the four parsers accept `-`, the notice
writer omits `has_more` for stdout, the skill no longer carries the exception,
and `internal/cli/agent_output_linux_test.go` covers all four commands.

## Limits

No new code or test was needed for this already-fixed issue.
