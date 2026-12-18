# Result

The three features no longer have personal switches. Old enabled choices still
read from the account preferences file, but neither the browser nor the agent
CLI offers them as experiments. No preference file needs migrating.

- **IPRally** is visible and searchable in Settings › Integrations. It does not
  connect automatically; the existing sign-in, read-only access level and IPRally
  administrator permission still apply.
- **Conversation titles** come from the conversation's own agent, with no second
  model call. The first message still supplies the fallback until Pi has a native
  name. Existing names stay in native history; a person's rename wins. The old
  generator, its pending UI and its browser/CLI actions are removed. A manual
  rename still works for a running Pi, during startup, or on a settled history.
- **New server releases** are checked for administrators without using their
  daemon or preferences. The gateway still checks the administrator role and
  session before returning the result. Snoozes and hidden-release marks are
  unchanged; the check neither qualifies nor installs an upgrade.

## Automated evidence

- Focused Go runs (`umask 077`) passed for the daemon, CLI, gateway,
  experiment catalog, diagnostics and host packages. The first daemon run
  failed on stale test expectations and host maintenance refusals; the full
  daemon package passed on the corrected rerun.
- Web lint, formatting, TypeScript and Vitest passed: 312 files, 2,710 tests.
- The title, rename/restart, server-release, IPRally, experimental settings
  and settings search browser specs ran with two workers and three repeats.
  The 24 lab cases passed. Of 72 ordinary cases, 69 passed on the first run;
  the three failures returned `host_maintenance` on a fixture's agent write.
  All three passed when rerun after maintenance cleared.
- The chat-only Explain card was checked in Finnish and English at 390 and
  1440 pixels; all four lab cases passed. The generated-contract check, schema
  fixtures and the UI-reference packaging checks passed.
- The removed tests for a pending or failed title model, automatic refinement
  and owed titles exercised paths that no longer exist. The remaining coverage
  checks the first-message fallback across resume, live and settled renames,
  native title idempotency and precedence, and administrator authorization
  (including when the role is withdrawn during a release lookup).

## Independent review

GPT-6 Astra checked launch guidance, the native title write and existing-name
precedence, settled rename ownership, and release authorization. It found two
stale prompt assertions in `TestLaunchContextMultiplayer`; both were fixed.
The assessment receipt is `2026-12-18-llm-review-graduate-three-experimental`.

## Live trial after upgrading an existing installation

Not performed in this worktree. On the pilot, use an existing account that
left all three experiments off, plus a non-administrator account. Reload after
the upgrade and check that all three cards are gone. Find IPRally through
Settings search without first enabling anything; a previously connected user
should see the same account, and a disconnected user should see Connect. A
licensed pilot can sign in and run one read-only patent search.

Start a fresh conversation or continue one in a new Pi launch. Check the first
message fallback and then the agent's title; rename it by hand and check that
an agent title does not replace the chosen name. An already named history
should keep its name. For an administrator, check the Server settings status
and, if the installed version is behind a published release, the bell. For a
non-administrator, neither the release row nor its notice should appear. An
up-to-date installation should not show a new-release notification.
