# Result

The `own_machines` rule stops the Habitat-managed Tailscale process and the connections it carries, not an independently managed node. A paused account keeps its machine list, keys and node state. It can remove individual machine records, and it can see the command to remove the matching remote SSH key entry. The administrator sees the key-survival warning before saving Off. Stale connect, grant, check and save requests are refused.

Focused race-enabled daemon tests pass with a fake user manager and tailnet: predecessor unit recognition, interrupted reload/restart, custom units, off at startup, live pause, native enablement (including an unknown manager reply), and removal while paused. The own-machines browser spec passed. The new rules journey also passed on desktop and phone in Finnish and English, using separate synthetic administrator and ordinary-person sessions. It checks the warning before save, stale request refusal, command visibility, removal during pause and restoration. Visual inspection led to removing the empty setup card while paused; a component test covers the cleaned-up state. No real tailnet, user manager or installation was used.

The independent finder and verifier identified four actionable defects: no migration retry, incorrectly treating unknown enablement as permission to resume, a stale test assertion, and denying the documented default when the rule is absent from a trusted predecessor. All four were corrected and the affected model of the unit and rules is checked in focused tests. The full daemon package run did not finish within its time limit; the focused run passed.

## Decisions for later review

- Keep native systemd enablement as the only autostart choice. The unit runs a policy-aware supervisor as the person, rather than persisting a second enabled flag, so sign-out and daemon downtime do not undo a pause and the administrator does not gain access to homes or processes.
- The parent approved automatic, per-user migration on daemon startup, with no manual prerequisite or extra root authority. An old unit whose daemon has never started since upgrading can run until that first daemon start. The operations guide records the exception.
- Stop tailscaled without using Disconnect: disconnect deletes the very state the pause must preserve. Removing the remote entry remains an explicit action on the remote machine.
