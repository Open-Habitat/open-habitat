# Agent guide: Apple Notes and Reminders

## Delivered

Added **Apple Notes and Reminders on a Mac** under **The person's own
machines** in `internal/cli/agent/SKILL.md`, the embedded agent guide printed
and installed by the product (including the Pi skill).

The guide covers the existing SSH/AppleScript route: attended per-app
Automation consent naming `sshd-keygen-wrapper`, the account-wide grant,
awake/logged-in prerequisites, bounded calls and uncertain-write readback.
It includes folder/note creation, listing, selected-note reads and scoped
search, plus reminder list/read, all-day and timed creation with notification
time, and completion by ID. It distinguishes HTML encoding from plain-text
content, and records the recurrence, EventKit-over-SSH and JXA limitations.
No new component, dependency, credential, permission mechanism or probe was
added. Full Disk Access is not requested.

## Validation and review

On the final guide content, with `umask 077`:

- `timeout 240s ./scripts/test-focused.sh --area go --go-package ./internal/cli`
  passed. This includes `TestHelpDrilldownAndAgentSkill`, which prints the
  embedded guide, installs it into Claude/Pi/Codex layouts and checks that
  their bytes match. No wording snapshot was added.
- `timeout 45s python3 scripts/validate-project-view.py` passed (13 pages).
- `issuectl --root . doctor --json` passed without findings.
- `git diff --check` passed.

Focused self-review was chosen: this is instruction text only, with no
changes to sessions, contracts, daemon state or authorization boundaries.
Reviewed the examples against the trial's successful operations and the
approved scope, checking consent before first call, IDs for completion,
plain-text/HTML escaping, date-only versus timed dates, timeout ambiguity,
and absence of helper installation or permission bypasses.

The examples express the operations recorded in the attended trial, rather
than claiming a new live execution. The exact new snippets were not compiled
or executed on a Mac in this worker; the original Notes trial used the MCP
server's AppleScript core. A fresh installed-agent/Mac check remains the
acceptance step below. Browser suites, the full clean gate and deployment
were not part of this guide-only change.

## How to confirm

After the test server has the updated guide, Jari asks its agent to read one
chosen note on his Mac through the existing Omat koneet connection. Keep the
Mac awake, logged in and unlocked for first consent. The agent should name
the Mac and explain the sshd-keygen-wrapper → Notes dialog **before** raising
it, then return only the requested note. An existing grant need not prompt
again.

Optionally ask for a new plain-text note and a non-repeating reminder in a
chosen folder/list; verify the text, local due date/time and notification in
the Mac apps, then ask to complete that reminder. A recurrence request should
explain the limitation rather than install anything. Phone sync is a separate
observation, not established by a Mac readback.

## Decisions for later review

- Kept examples inline in the existing shipped guide rather than adding a
  separate skill/reference: the existing installer carries this one file,
  so no installer or runtime changes are needed.
- Kept consent checks on demand rather than automatic connection probes:
  the person should expect the dialog, and only the requested app needs it.
- Used locale-independent date components and explicit ID placeholders rather
  than ambiguous date strings or first-name matches, so agents retain the
  chosen target and local date semantics.

No parent decision or timeout default was needed. The issue is **testing**
pending the installed-agent check above.
