# ADR 0050: Site rules limit what Habitat offers everyone

**Status:** Accepted. **Date:** 2026-12-17. **Decider:** Jari Mustonen.

## Decision

An operator can declare a rule in `site.json`. For everything the operator
leaves open, a site administrator can change one rule at a time in **Säännöt**
(Rules). Both paths publish the same facts. A rule can narrow what the host
provides, never install software, grant consent, expand a person's permissions
or turn on an experiment for them.

For example, a site can offer Microsoft 365 up to Read. Someone already using
Full still sees their account, why it is paused and how to sign in at Read.
Raising the ceiling lets them use the old grant again if it is still valid.
The administrator never gets to read or delete the grant.

## One writer for each source

`host apply` imports operator declarations. The **root broker** alone changes
browser choices. The gateway authenticates the administrator, checks the
session and CSRF, and relays a typed change, not a file, path or Unix identity.
The gateway rechecks current administrator authority at mutation time.
The broker checks its gateway peer, the expected revision, the lock on that
rule and the value under the host operation lock.
The gateway cannot write policy that another person's daemon trusts. Neither
the personal agent CLI nor a daemon gets a site mutation operation.

Example `site.json` fragment:

```json
{"rules":{"version":1,"entries":[
  {"for":"everyone","id":"microsoft.max_level","value":"read"},
  {"for":"everyone","id":"read_page","value":false}
]}}
```

Keep the applied declarations and a separate `browser` section in one
root-private broker record. A browser section looks like this (the broker
supplies the actor from the authenticated request and stamps UTC time):

```json
{"browser":{"version":1,"entries":[
  {"for":"everyone","id":"ai.providers","value":["openai"],
   "by":"local:admin","at":"2026-12-17T12:00:00Z"}
]}}
```

- Key by `(for,id)`. Only `everyone` exists in v1. A later version can add
  group selectors and their conflict rules without changing capability IDs.
  Reject unknown versions, scopes, fields, IDs, duplicate keys and invalid
  values. A typed catalog owns defaults and allowed values; never accept an
  unenforced rule. Omission is different from false, zero or an empty list.
- Resolve **declared → browser → default** per key, even when the file states
  the default. Reject edits and resets of declarations with
  `rule_declared_in_site`. Apply preserves the browser section byte for byte,
  including shadowed choices. Removing a declaration reveals the saved choice;
  resetting an unlocked choice removes it. Show that result in `host plan`.
  `admin rules list` reports effective values and sources. Only administrators
  see browser attribution; file values name the setting, not a guessed author.
- Existing `scheduled_runs`, `editor.extensions` and `views.link_max_days`
  declarations lock their corresponding rows. Normalize them before defaulting;
  reject two declarations for the same row. Do not maintain a second live
  limit in launch flags or startup configuration. Origins, installed profiles,
  app setup authority (`integrations.browser_setup`), admission and SSH login
  remain host settings, not browser overrides.

Publish a root-owned, world-readable `site-rules.json` beside `site-origin.json`:
version, monotonic revision and resolved `for`, `id`, `value`, `source` only.
No subjects, usage, credentials or account data. Both writers use the same
publisher under the lock. Stage the private update durably, atomically replace
the complete public snapshot as the activation point, then finalize the private
revision. Recover interrupted writes against the published revision before
accepting another edit. Never report success before publication. Initialize
on apply even without declarations. Missing, unsafe or invalid facts on a
rules-aware installation mean unavailable, not unrestricted; keep inspection,
removal and operator repair possible.

## One site text, separate from capability rules

An administrator can publish one short plain-text rule in **Settings ›
Onboarding**, immediately before Agent instructions. This is not the prompt
for the onboarding note conversation. The administrator's personal,
default-off experiment exposes the editor and enables its write; saving a
nonempty text applies to the site without asking other people to opt in.
Turning off the editor leaves the published text alone; saving an empty text
removes it. Do not declare the text in `site.json` in this slice.

The gateway relays a bounded text edit with the observed snapshot revision and
the authenticated administrator; the root broker writes it in the same private
record as the other site rules and publishes just the text in the root-owned
snapshot. The snapshot revision prevents stale writes; it is not a document
version. No person, daemon or agent has a text mutation operation. This is
public-to-the-installation guidance, not a place to store confidential material.

New people whose account-creating sign-in observes published text acknowledge
it once, after the AI account and before the note conversation. A person who
opens something shared with them before that, with or without an AI account,
acknowledges it first. The gateway
records the authenticated person and time in a durable acknowledgement in its
private audit store. The first-login receipt can say the onboarding step applies;
it does not store the text or the acknowledgement. People already joined see
current text above their own note in **Account › Agent instructions**, without
new acknowledgement. Versioned publication or re-acknowledgement on change
can be reconsidered if there is a concrete need.

The managed Pi launch reads the root-owned snapshot and puts the text after the
Habitat environment guide, before the person's own instructions and workspace
`AGENTS.md`. A subsequent launch or restart reads the new text. The guide's
hook does not run in Taskfleet workers, standalone terminal Pi or other
harnesses not launched through that hook. Do not claim those agents receive it.
The text guides people and agents. It does not detect or block material.
Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.

## Check where the work happens

The person's daemon reads the current snapshot before offering or starting
work and at the next turn, tool call, scheduled dispatch or sync pass. Check
again when completing a pending connection. Long-lived owners reconcile on
change and startup, including after missed notifications. The gateway reads
the same snapshot for its own operations (key distribution, editor relay,
sharing and public reads); a hidden button is never the check. A companion
checks its own mediated operations. No component trusts a browser's copy.

These are **product rules**, not a sandbox. An agent with a shell can still
run native clients. Do not promise to block network traffic or revoke upstream
tokens. For a firm Microsoft grant limit, register only permitted applications;
for AI traffic an operator needs separate egress controls. Registration and
actual grants can further restrict a rule, never raise it.

## What changes for existing use

Off pauses; it never deletes. Keep credentials, settings, local files and
history. Let an in-flight call finish unless the resource itself must stop.
Resume subject to ordinary expiry, access checks and the person's own choices.

| Rule and default | Effect of narrowing |
|---|---|
| `ai.providers`: `"all"` or distinct registry route IDs; `ai.own_keys`: true | Include subscriptions in the route check. Keep excluded credentials and site copies unused. Hide models; repair a missing personal default as for a removed model. Finish a turn, then refuse explicit turns, retries, background and scheduled work on that route; suggest an available alternative, never silently reroute. Own keys off leaves permitted site keys and subscriptions. |
| `microsoft.max_level`: full → nosend → drafts → read → off; `google.max_level`: full → read → off | Intersect permitted levels with usable registrations for that tenant, even without Full. Pause above-limit grants, tools and sync, including folder pins without a final upload. Offer explicit reauthorization, never relabel a token. Multi-tenant `microsoft_shared*` is not a shared-mailbox permission. This assumes today's separate apps, not the proposed ADR 0049. |
| `dropbox.max_level`: full, read, app_folder, off | Full allows all registered modes. Read allows only read; app_folder only that registration and isolated root. These two are alternatives, not nested: the folder allows writes and read covers the whole account. Pause incompatible accounts as above. |
| `mail_accounts`: true | Pause Habitat IMAP/SMTP, CalDAV and CardDAV including iCloud, and stop advertising them to agents. Native tools and saved passwords remain. |
| `server_browser`: full, nosave, off; `read_page`: true | Stop the managed browser and close control streams on off or profile change. Preserve the normal profile; nosave uses a fresh disposable profile per browser session. Independently check the isolated page reader on every invocation, even in a running agent. Neither switch disables Brave search. |
| `editor`: true where installed; `editor.extensions`: gallery or builtin | Off closes relays and stops the managed editor, not the workspace. Builtin excludes the gallery and personal extensions on next start without uninstalling them. |
| `own_machines`: true | Stop the person's managed Tailscale node and prevent automatic restart, ending sessions. Preserve node state and SSH key. The remote authorized key survives: show its removal command. Do not touch unrelated SSH configuration. |
| `scheduled_runs`: active limit 1–100 (default 20), zero off | Keep schedules listed. Off starts none; a lower cap limits new activations without deleting schedules. Running work finishes. |
| `public_links`: maximum days 1–365, zero off by default; `shared_conversations`: full, talk, off | Require configured views for public links. Off pauses publication and every public entry/content read. A positive maximum, whether declared in `site.json` or chosen in the browser, ends every publication at the earlier of its own expiry and the maximum counted from the start of its current term (address creation when no start was recorded). Restoring permits only still-valid publications. Limit guest actions and invitations, disconnect disallowed guests but retain membership and history; require normal admission, multiplayer setup and opt-in again on access. |
| `experiments`: `"all"` or a set of catalog IDs (empty means off) | Mask personal opt-ins, stop affected work at its next safe boundary and keep choices. Apply the underlying feature rule too. Never infer a safety tier from the catalog. |

The AI allow list is the outer limit. Keep *Mallien maailma* for ordering and
onboarding eligibility within it, not as a ban on existing connections. Refuse
browser changes in either direction that strand a configured site key or
onboarding offer. Serialize those checks with gateway settings changes. A file
apply cannot depend on reading gateway secrets: if it overrides a conflicting
choice, the file wins; suspend distribution and the invalid offer and report
the conflict for repair. Never broaden the list to satisfy a default.

## What people see

Use round 2 **Toimijoittain** in the production Settings shell, under
*Palvelimen ylläpito* after *Käyttäjät ja pääsy*. Group by what people connect,
what agents do, what can be shared and what the server provides. Show the
whole segmented choice in the row, off last, and chips for sets. Show
*Kaikilla* without a scope control, source, lock and enforcement limits. Link
to the existing key, live-limit and storage pages rather than duplicating
editors. Fixed prerequisites are facts. The prototype is not authority to
ship speculative controls such as shell limits or unimplemented sharing modes.

Save per row. Before narrowing, explain consequences inline and confirm. Use
aggregate affected counts only where existing trusted markers or the owning
service can support them. Otherwise say unknown, never zero by assumption;
no home scans, account lists or new usage registry. Show the remote SSH grant
warning even without a count.

People see paused cards with the site reason, allowed level changes and their
own removal controls. Omit unavailable offers from onboarding and pickers.
Return `capability_off` with a reason at use time, including stale clients;
for tools without settings, explain it in the conversation. Disabling a
feature must never look like the person's data disappeared.
