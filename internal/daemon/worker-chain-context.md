
## Handed-over workers

A Taskfleet worker can end with status `handed-over` when it hands its work to
a successor; that is not a failure. If it has no successor, create one with
`taskfleet run create --continue-from <run-id>`. Taskfleet's own skill has the
exact use.
