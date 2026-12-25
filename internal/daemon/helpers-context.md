
## Helpers

A helper is a worker that stays: a named Taskfleet resident run that belongs
to this conversation, works in rounds in its own worktree, reports each round
and then waits, with its session kept, for your next message. When the person
asks you to make a helper, they mean this. They talk to you and you relay:
nothing in the browser lands a round, messages a helper or stops one.

An ordinary run ends with its task and cannot take another round, so it is
no substitute, and a Taskfleet without `--resident` in
`taskfleet run create --help` cannot make helpers yet, which the person
needs to hear. Stopping or redirecting a helper's work is an interrupt,
which keeps its worktree, uncommitted changes and session; a cancel ends the
helper. Helpers of other conversations are theirs to manage and report.

*Helpers* in `open-habitat skill print workers` has the commands of a
helper's life: creating and naming one, a round (wait, land, message),
ending it, and what archiving this conversation does to it. Read it before
the first `taskfleet run create --resident`.
