## Result

The daemon records the PID of the short-lived Pi that lists slash commands
for as long as the kernel keeps that number for the daemon's own child, and
the writer check skips it exactly as it skips the Pis of the daemon's own
conversations. A message sent while the list is being read is no longer
refused.

The record is exact in both directions. The PID comes from the daemon's own
fork, and it is forgotten when the child has exited but before it is reaped,
so the number cannot have passed to another process while it is still on the
list. A scan that has already copied the list holds the helper back from
being forgotten and reaped until the scan is done, so a number cannot change
hands under a running scan either. Nothing is matched by command line, working directory or parentage, so
a `pi` a person runs in a terminal is examined as before.

Only this helper is recorded, because it is the only short-lived process of
the daemon that both looks like Pi to the census and cannot write a session
(`--no-session`, no session path). The other short-lived helpers (model
catalog, credentials, device and Google sign-in, recap settings, context
detail, icon suggestions, the settled-name writer) run Node on Pi's library
entry point, which the census does not take for a Pi, so they never made the
answer "unknown". Those that open a session are still seen through the
descriptor they hold, which is what the check is for.

## Proof

`TestOwnCommandHelperIsNotAnUnknownWriter` runs the real helper code against
a stand-in that keeps the list open, and asserts while it runs that

- a census that does not know the helper answers `unknown` (the fault),
- the controller's check answers `not_observed`,
- a foreign `pi` in the same workspace still gives `unknown`,
- a foreign `pi` holding the session still gives `writer_present`,
- nothing is left on the list when the helper has ended.

It failed before the fix with "with the daemon's own helper running: unknown,
want not_observed".

## Limits

- Not tried in a browser against a real Pi; the reported click-and-type
  sequence should be repeated on an installation.
- A second cause of the same refusal was reported once (a send seven seconds
  after a slow page load). It was not reproduced here and may be this same
  helper started late.
- If Pi ever starts a child of its own with a Pi command line in the
  workspace, that child is not the daemon's direct child and still makes the
  answer `unknown`. Nothing suggests it does.

## Decisions for later review

- **Record only helpers that cannot write a session.** The alternative was to
  skip every helper the daemon starts. A helper that names or rewrites a
  session is a real writer, and skipping it would hide the one thing the
  check exists to find.
- **Forget the PID before reaping.** The daemon's conversation Pis are
  dropped from the same set only after they are reaped and their diagnostics
  drained, which leaves a brief moment in which the number could in principle
  belong to a stranger. That older path was left as it is; tightening it
  touches the conversation lifecycle and is not needed for this fault.
- **A running scan delays the helper's reaping.** The independent review
  found that a scan could keep skipping a number after its helper was reaped.
  The alternative was to ask at each skipped process whether the number is
  still the daemon's, which changes the signature of both scans and their
  tests for the same effect. The same narrow gap remains for conversation
  Pis, as described above.
- **No retry in the browser.** The refusal could also have been hidden by
  retrying the send. That would have kept the daemon unable to tell its own
  process from a stranger's.
