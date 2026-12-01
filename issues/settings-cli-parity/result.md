# Inventory result

The [inventory](inventory.md) maps the Settings routes and rendered controls to
browser endpoints, their authority and today's CLI, then proposes six bounded
implementation groups. It records partial coverage (Apple service selection,
folder-skip), browser-only preferences, and the difference between root control
operations and ordinary administrator access. No product code changed; the parity
issue remains open.

## Decisions for later review

- **Authority planning only:** the parent explicitly approved finishing and
  merging this documentation while gating new administrator/session authority on
  a technical decision. The alternative was to preserve the inventory without
  merging. No new authorization protocol is approved by this result. The
  proposed path keeps gateway actor/role checks and the broker's existing
  authority, rather than letting a daemon assert administrator status or use
  root's socket. Taskfleet run `01m8snmpgbs3zd9p9ew32nd2q9`, ask 4.
- **Parity means the product CLI:** direct `git config`, key generators, `gh`
  and editing native files do not count as `open-habitat` commands. They can
  reach some of the same state but skip the browser operation's validation or
  lifecycle. Proposed wrappers reuse native operations, not a second store.
- **Local remains local:** recommend an explicit connected-browser target for
  theme, work display, mute and volume rather than changing them into account
  preferences implicitly. This needs a transport/target decision, not a quiet
  settings-schema addition. Unsigned or ambiguous browser targets are not an
  acceptable fallback.
- **Scope includes real controls absent from search:** GitHub workflow permission,
  worktree cleanup and the catalog-only experimental switch are included. Pure
  navigation/preview/copy controls are described separately, not mistaken for
  persistent host settings. Cleanup's unsent draft is not equated with sending
  an agent message.
- **Secrets:** proposed new entry flags use `--secret-file -`; output stays
  write-only/sanitized. Command identity survives companion migration, but
  write-only input alone cannot hide a credential already readable by the
  agent's UID. Native-consumer migration and legacy-copy handling belong to
  secret isolation.
- **Implementation sequencing:** personal preferences/search/integration gaps
  first; non-root authorization decision before server and session/device work.
  The alternative of simply exposing root commands to the daemon would violate
  the current security boundary. Existing commands' vocabulary and replacement
  semantics are recorded honestly; proposed commands follow selective noun-verb
  CRUD and explicit retry rules.

No decisions were taken by timeout default. No new issues were filed or laned.

## Review and verification

Source baseline: `e1593f85ef2e2b4ef5ec1ed9ea0755bb22eb1d10`.
Review level: focused self-review of this documentation against route mappings,
rendered Settings branches, transport helpers, daemon/gateway handlers and CLI
parser allowlists. This changes neither sessions, contracts, daemon state nor an
authorization boundary; independent model review is therefore not required.
Authorization implementation will require independent review and distinct-UID
acceptance, as the plan states.

Checks run under `umask 077`:

- `timeout 60 python3 scripts/validate-project-view.py` — passed (13 pages).
- `timeout 60 issuectl doctor --json` — passed, no findings or rewrites.
- `git diff --check` — passed; repeated on the staged files before commit.
- Source spot-checks confirmed preference writes are PUT, Google has one
  application section, worktrees have list/delete rather than show, and GitHub
  disconnect uses the account route. These details are reflected in the table.

No Go/browser/provider/live-server checks are required for these issue-only
files; none are claimed. No deployment, user-visible test-server change,
screenshot, notification or push is part of this run.
