# Result

Guarded Microsoft calls (the permission hook's list: sends, replies,
forwards, deletes, sharing, Teams sends) now fail closed everywhere except a
browser conversation. The daemon's Microsoft slot decides per relay
connection: the relay's parent process must be one of the daemon's own live
conversation Pi processes, which all load the permission hook. Any other
relay, a Taskfleet worker's included, gets an error telling the agent the
person must approve the call in their conversation and to report back; the
native server never sees the call. Reads are unchanged, and so is a browser
conversation (the hook still asks first).

## How

- `internal/msmcp`: `Guarded` (Go mirror of the hook's `guardedTools`, a
  daemon test keeps them equal), `Options.Asks`, `peerParent` (SO_PEERCRED
  PID held by the kernel's SO_PEERPIDFD; the parent counts only if the peer
  is still alive after `/proc/<pid>/stat` was read; no PID reopened by
  number), and the refusal in `tools/call`.
- `internal/daemon`: `asksMicrosoft` accepts only a session's own Pi child
  that is still running (`os.Process.Signal(0)`, so a reaped and recycled
  PID is refused), wired into the catalog through `WithMicrosoftAsks`.
- The `tools/call` tool name is now read from the exact `name` key and the
  checked object is what is forwarded. Before, a struct decode also took
  `Name`, so `{"name":"send-mail","Name":"list-mail-folders"}` passed the
  area filter as a read and ran send-mail (a pre-existing area-filter
  bypass, found in review).
- The personal-data skill tells agents these calls are refused outside a
  browser conversation, so they do them there instead of delegating.

## Checks

`./scripts/test-focused.sh --area go` for `./internal/msmcp`,
`./internal/daemon/integrations` and `./internal/cli` (full packages, green)
and `./internal/daemon` filtered to Microsoft/Permission/MCP/PiWriter/Recap
tests (green). The whole `./internal/daemon` package hit the default
10-minute `go test` timeout in this environment (the slow test then running
was unrelated, `TestGiveSiteKeyReplacesOnlySiteCopies`); it was not run in
full. The hook's JS is unchanged, so its node tests were not run.

New tests: a worker-like peer is refused for mail and Teams sends while reads
run; a conversation-like peer sends; nil `Asks` refuses; a real child relay
is accepted and the same relay under a shell is refused; spoofed `Name`
and duplicate `name` keys are refused; a reaped Pi's PID is refused.

Review: critical-rigor `/llm-review` (finder gpt-6-astra, verifier
claude-fable-5-2) plus `/assess-findings`. Three confirmed findings were
fixed in this change (the name-key bypass, the reaped-PID window and the
PID-reopen fallback); the verifier refuted all three against the fixed code.

## Decisions for later review

- **Guarded tools stay listed to a worker.** The alternative was hiding
  them from the listing outside a conversation. Listing them and refusing
  with a clear reason lets the agent understand why and report back, rather
  than conclude the account cannot send.
- **Decided once per connection, from process parentage.** Alternatives were
  loading the hook in the worker launcher (bypassable by any Pi without it,
  and the hook would need shipping in the runtime payload) or a per-call
  token from the hook (a new approval mechanism, a design change). Parentage
  needs no new state and cannot be skipped by a Pi that loads no hook.
- **No support for kernels without SO_PEERPIDFD (before 6.5).** There every
  guarded call is refused, browser conversations included. The supported
  platform is Ubuntu 24.04 (6.8); a numeric-PID fallback would reopen the
  PID-reuse race.

## Known limit (unchanged, accepted)

A browser conversation's own bash tool can still `exec open-habitat
mcp-relay …`; that relay is then the conversation Pi's direct child and its
guarded calls are not asked. This predates the change, and the hook is
documented as a mistake guard, not protection against the person's own
shell. Closing it would need a per-call approval proof minted by the hook,
which belongs with the token-isolation research.
