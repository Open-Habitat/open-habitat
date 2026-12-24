# Result: Microsoft 365 access limit

**Rules › Microsoft 365 access limit** offers Full (the default), No message sending, Drafts, Read and Off. `microsoft.max_level` in `site.json` locks that choice. Without a declaration or browser choice, Full applies. The change preview describes the impact and does not guess the number of affected accounts.

Habitat offers a level only if that organisation has an eligible application at or below the limit. A Read application works without Full. A legacy connection above the limit stays visible, with its sign-in and local files kept. Its managed tools and folder sync pause without a final upload. The person can remove it or explicitly sign in at a permitted level in the same organisation. Restoring the limit resumes an otherwise valid grant; it does not rename or widen it. If the person instead reconnects at a level whose old two-way folder becomes read-only, the first mirror backs up differing local files and Settings names the backup location.

Protected connections keep their confidential login in the companion. Read pauses drafts but leaves already-allowed reads usable; Off stops all agent operations and new sign-ins, not inspection or removal. Personal choices are kept. The rule does not turn on the protected experiment, add organisations, grant scopes, or touch personal files.

## Evidence

- Synthetic Go cases exercise the full ladder, defaults, strict validation, preview and declaration shadow/removal; per-tenant and allowed shared registrations, read-only and missing registrations; pending device code and commit, and an excessive actual grant; a running relay, folder sync and pins, no final upload, retained files and grant, explicit Read reauthorization and restoration. Companion tests exercise rediscovery, permitted reads versus paused drafts, denial before Graph dispatch, a pending login stopped by Off, and resumed use with the same choices. Go race checks passed for integrations, rules, provision, gateway, host, the secrets companion and both relays; Microsoft-focused daemon and CLI checks also passed. The contract check passed, including Chinese catalog coverage.
- Browser cases cover the complete Rules row with preview, Off and reset; a paused native legacy card with explicit Read available; and the protected card remaining visible and removable while Off. The focused web checks passed (313 tests covering Rules, the integration cards, protected settings and locale catalogs). A broader web run timed out in landing-language tests under load; those tests passed in the focused run. The selected browser specs are queued behind the shared browser lock.
- Independent defensive review by GPT-6 Astra and Claude Fable 5.2 verified the boundary. Findings on replaced applications, writable legacy roots without recorded scopes, mirror backup visibility, unknown sign-in levels and stale reconciliation were fixed. Model review receipt: `2026-12-24-llm-review-site-rules-microsoft`.

## Limits and trial

No live tenant, user account, installer or pilot was touched. An operator can try the Settings flow on an authorised synthetic or dedicated test tenant: register Read without Full, then compare an existing Full account and a protected one as the rule moves through Read, Off and back to Full. Confirm the old grants and local files remain and no last upload ran. Independent clients and upstream permissions are not controlled by Habitat: register only permitted legacy apps and retire old broader grants at Microsoft for a firm provider-side limit.

## Decisions for later review

- **Pause a legacy per-level connection whole; narrow protected operations individually.** Relabeling or trimming a legacy login would misrepresent its real grant. Pausing an entire protected connection at every non-Full value would unnecessarily remove already-authorized reads; its existing companion already controls the effects without exposing the token. Neither path takes a new authority.
- **Retain the normal mirror when a person explicitly chooses a permitted read-only sign-in.** Keeping the previous two-way login active for one last upload defeats the rule. Silently dropping sync would leave a local copy looking current. The first mirror instead uses the existing local backup and explains it before the person confirms the sign-in.
- **Check managed operations immediately and reconcile background owners without a new watcher service.** Reuse the catalog's existing rule reconciliation for stopping live sync and updating agent guidance. Per-pass and per-call checks do not depend on that reconciliation running first.
- **Show the affected count as unknown.** There is no trusted per-level inventory. Scanning homes or creating a usage registry is not warranted for a preview.
