# Microsoft 365 connection after sign-in

## Cause and fix

On December 17, 2026 the test-server daemon logged `token_acquired`, a
successful mailbox probe (HTTP 200), then `outlook_adapter` with
`microsoft_setup_failed`. It never reached `native_cache_ready`. The separately
managed integrations profile still used the old Outlook adapter. That adapter
required `address` on import; the new daemon sends the application, tenant and
refresh token and expects the adapter to return the immutable account IDs. The
old adapter rejected the request before refreshing or writing a cache. The
relay and folder setup are downstream of that failure.

The operational fix was to select the checksum-pinned replacement integrations
profile. The test server already selected it at the time of this check, with
pilot.1262 running. The configured adapter pointed into the selected profile,
and both adapter modules matched the running release and the pinned archive
byte-for-byte. This worktree made no live changes. No additional product fix
or changelog entry is needed: the daemon and shipped adapter already agree.

## Regression and review

The native qualification used to replace the CLI with a test shim, bypassing
its input and output checks. It now runs the shipped CLI and substitutes only
synthetic Entra/Graph responses into native import. I replayed in a disposable
copy of the test server's pinned profile instead of signing in to Microsoft.
With the former CLI substituted, the test got through one device code and
failed at native import; with the CLI from the selected profile, it passed,
committed the connection and read the pinned account back through the real MCP
library. Focused Go integration checks passed under the race detector with the
pinned native profile enabled. The existing browser specs
`lab-microsoft-login.spec.ts` and `microsoft-organisations.spec.ts` passed with
two workers (four cases each).

Self-review checked the red/green substitution and that the preload is only in
the test copy. No session, contract, daemon-state or trust behavior changed, so
an external review was not needed.

## Live trial on the test server

1. Open Settings → Integrations → Microsoft 365. Start a connection (or renew
   the affected one), choose **Täysi** (Full), and complete Microsoft sign-in
   in the intended organisation. There should be one device code and no
   folder-selection step.
2. Back in Habitat, wait for **Yhdistetty** (Connected) and check that the
   account appears in Integrations. In a new conversation, ask the agent to
   list the Microsoft 365 mailbox folders without changing anything. A
   successful list, not just a connected card, is the acceptance check.
3. The operator should see `native_cache_ready` for that attempt. If it fails,
   note the approximate attempt time and check the daemon's phase and reason
   without sharing the device code, account details or raw journal.

No new deployment is needed for this trial on the verified selection. Live
consent and the read-only mailbox call still need the account holder's trial.

## Decisions for later review

No authority or security decision is needed for this fix. The test release
watcher and integrations profile have separate selection paths; keep them in
step whenever the daemon changes its private adapter protocol. If a repeat
qualifies this as a release workflow problem, address it there rather than
falling back to the old address-only adapter in the daemon.
