# What a direct upgrade has to recognise

Source audit, not a live upgrade. Baseline `v0.1.5`; compared each adjacent
published tag through `v0.1.24`, then main at `6e3fa0250`. For each pair use
`git diff --name-status A B -- systemd sysusers.d tmpfiles.d internal/host internal/provision`
and `git diff A B -- internal/gateway internal/daemon runtime/core/artifact-lock.json`
with the readers below. Check the release sections of `CHANGELOG.md` and the
stopped-upgrade and native-session sections of `docs/operations.md`. Numbers
below are the patch part of 0.1.x, **not** tests for the installer to make.

Scope is existing state a later release has to interpret, change, preserve or
retire on upgrade, including work deferred to first use. Not every new feature's
first empty file, dependency bump, browser preference or unrelated native tool
format. A repeated row is safe **only** on the evidence specified; partial,
conflicting or unrecognised records are not absence. “Closed” refers to the
writers that must stop, not necessarily every process on the host. A recognised
shape is not proof of authenticity.

## Host and service state

| First relevant release; object and writer | Recognisable without Habitat version? | Who acts; when | Repeat and evidence |
|---|---|---|---|
| 5 baseline, every cut: operator's `/opt/open-habitat` generations, `release.json`, `product.json`, `site.json`, `unit-policies.json`, schema-2 manifest with protocol-1 upgrade fields, optional runtime verification contract (compare before reusing verification), executable, relay, web, profile archives and payloads; iron-proxy from 16 | Yes with external digest, inventory, architecture and verified closure, **not** from directory name alone | Root stages online, publishes `current`, `core`, `profiles/*` closed | Reuse exact bytes; compare links with recorded old/new endpoints. Keep live payloads. `apply_generation_linux.go`, `release_closure_linux.go`, `upgrade_selectors_linux.go` |
| 5 onward: operator's declared site, generated gateway config and secret references, `/opt/open-habitat/{pi-runtime,site-origin,editor}.json`, `integrations.json` tools and Chrome policy | Yes, strict shape + saved policy + actual native state. Optional link origin and schedules (11), sign-in and account names (13), multiplayer/provider (14/15), teams, session limits, extensions, sharing and rules (21), OIDC (22) | Root republishes derived files closed; preserve original settings, absent defaults and protected inputs; no login source conversion | Compare normalized meaning, including old omitted GitHub settings; do not infer admission from saved generation. `site.go`, `apply_native_linux.go`, `integrations_linux.go` |
| 5 onward: operator's host journal, operation/acceptance receipts, `.next`, live lease and cold fence; announcement/countdown and interrupted turns (7), structured preservation proof and recovery reason (12), Taskfleet plan/retry (22) | Shape yes; **completion no** without matching owner, proof and readback | Root under lock, before any new work. Old daemon records turn restart before exit | Continue recorded phase only. Never synthesize a lost turn mark. `operation_linux.go`, `upgrade_{linux,native_linux,recovery_linux}.go`, `f1c463e2c` |
| 7: broker's optional removals, due time, stage, account and UID; daemon instance slice drop-in under `user-UID.slice`; broker unit gains access to temporary/spool/journal files | Yes from broker state, unit and binding | Broker serializes deletion with host maintenance (12); root installs unit closed, broker reconciles slices before listeners | Never replay deletion as repair. Verify ledger and pending work; scheduled is not deleting. `98ffbb38d`, `28f4a8ed1`, `removal_linux.go` |
| 11: broker `bindings.json` gains `companion_uid`, `head.json` advances; `<person>-secrets` login-disabled account, `/var/lib/oh-secrets/<person>`, `open-habitat-secrets@.service` and `.socket`, `/run/open-habitat/users/<person>/secrets.sock` | Missing field visible; allocation safe only against complete bindings, NSS and state | Root installs templates and tmpfiles closed; **broker** allocates for admitted people on fenced start; systemd owns socket lifecycle | Keep existing UIDs, verify normalized baseline and exact head increment per addition. Split head/ledger is not “missing”. `companion_linux.go`, `upgrade_baseline_linux.go` |
| 13: broker `Type=notify`, 15-minute timeout, `binding@.service` ordering, per-person listeners; local grant, link and owner state | Yes from policy bytes, readiness and broker records | Root replaces managed units closed; broker verifies runtime dirs/drop-ins and starts sockets | Reload and await readiness, don't enable instances at boot or reissue grants. `6def63f9a`, `systemd/open-habitat-binding@.service` |
| 13, 21, 22: gateway `sessions.json`, `administration.json`, `local-identities.json`, `sign-in-identities.json`; broker links, team confirmations and OIDC admission | Yes, `github_at` retained; optional credential, confirmation, idle and source fields. Cannot infer a person from email | Gateway reads under own identity; root compares digests while closed; broker alone confirms binding | Preserve bytes through switch, no account relinking or resetting passkeys. Old sessions lack confirmation, not authorization. `session_store.go`, `f24b9fb3b`, `de4eb636e` |
| 14–15: gateway multiplayer runtime directory, shared inference configuration; ordinary conversation membership and pending invitations no longer authorize multiplayer | Yes from explicit kind and unit | Root installs gateway unit closed; gateway/systemd recreates `/run/open-habitat-multiplayer`; daemon reads membership online | No conversion or revival of shares; retain owner history. `membership_linux.go`, 14 changelog |
| 15–16, 21, main: broker and secrets unit changes, tmpfiles `/run/oh-egress`, per-person use dir and UID pin, retired `open-habitat-secrets-use@.socket`, `proxy.sock`, `egress.json`, `microsoft.sock`, later messaging and Microsoft use sockets; persistent `/var/lib/open-habitat-tmp` parent | Yes via exact inactive template, known entries, UID and type; old and current socket names can overlap | Root installs parents/units closed. Broker cleans only with companion stopped; companion creates live sockets. Never sweep agent scratch as migration | Missing retired template OK; unknown contents stop cleanup. `ae4a46929`, `d77880ab7`, `companion_use_linux.go`, `tmpfiles.d/open-habitat.conf` |
| 16: `open-habitat-iron.service`, gateway account's `iron/` under `/var/lib/open-habitat-gateway`, public runtime endpoint and CA; 21: dedicated `open-habitat-iron` user/group, gateway supplementary membership, `/var/lib/open-habitat-iron`, changed gateway ordering and write paths | Yes from NSS, unit, directory and ownership; both trees ambiguous | Root with gateway and iron down; install sysusers, copy `site-ai-key.json` and `site-search-key.json`, verify owner/mode, move tree last | Retry verified in-place work only; don't bless root-owned stray copies or merge trees. Verify new-only tree too. `apply_iron_linux.go:19–231`, `abf1d73dc`, `fb9d42310` |
| 20→21: selected browser profile without `browser/runtime` gains optional QA shell; `profiles/browser` may still point to older payload. Chrome managed policy, unattended origin, AppArmor shell policy | Yes from actual artifact inventory, not profile name. Authenticate any historical target | Root checks before closure, installs verified policy and selects runtime closed; post-check Chrome | Absent if never shipped, verified historical, or already correct are distinct from lost required payload. `3af891d07`, `chrome_updates_linux.go`, `apply_generation_linux.go` |
| 21: broker metadata-deny slice policy and verification of existing accounts, team/admission state and per-binding startup warnings | Yes from bound UID, slice policies and actual status | Broker reconciles on start; isolate failed bindings, root checks before entry | Recheck; no new UID or silent admission. `4115825e3`, `652373f5c`, `binding_warnings_linux.go` |
| 21, 22, main: broker private `site-rules.json`, pending file, `/opt/open-habitat/site-rules.json`, required marker, catalog additions, browser choices and site text | Yes by version, key set, revision and marker, not version alone | Broker publishes via **approved host apply** for catalog change, not silent upgrade; compatible readers online, report apply needed | Preserve choices and locks, never recreate lost required snapshot as defaults. `site_rules_linux.go`, `42762ccdf`, `3caed796a`, `afe24eaeb` |
| 21 onward: gateway `view-links.json` v2, `view-publications/` records, recipients, moved/following shares and expiry | Yes from publication commitment and address fields. v1 reset predates 5; do not conflate with 21 | Gateway UID only, stopped for explicit v1 reset; gateway reads v2 online and makes uncommitted publications private | Never freeze today's files as yesterday's grant. Preserve address and original start; re-publication by owner. `view_links_linux.go`, `public_link_impact_linux.go`, operations “Editor and agent view origins” |
| 23: gateway unit adds `/run/open-habitat-site-services` | Yes from unit and runtime ownership | Root installs closed; systemd recreates | Verify after start, not persistent data. `git diff v0.1.22 v0.1.23 -- systemd` |
| Main: iron `site-api-usage.db` and `site-api-usage.json`, gateway `microsoft-apps.json`, optional operator `taskfleet-pi-owner.json` | New stores, not alternate names for old keys or grants | Iron, gateway and operator respectively, no bulk conversion | Leave existing authorities intact, no fabricated usage or grants. `usage_linux.go`, `microsoft_apps_linux.go`, `taskfleet_owner_launch_linux.go` |

## Homes and long-lived writers

| Releases; object and writer | Recognition without Habitat version | Authority and closure | Repeat and evidence |
|---|---|---|---|
| 6: daemon temporary `oh-recap-<digits>` directories | Exact owned legacy names only | Daemon UID after previous children stop | Sweep once, reuse per-UID directory. `f3a64edc4` |
| 6 onward: Pi turn snapshots, restart notices, native history, follow-ups and scheduled work (`~/.local/state/open-habitat/{wakes,schedules}.json`), user timer; later wake and acknowledgement fields | Tagged entries, known missing fields, existing work IDs; absence cannot prove an interrupted turn | Daemon/Pi UID under normal locks, stop old daemon before restart | Preserve JSONL, don't replay effects or invent edits; use existing idempotency and startup readers. `rewind_linux.go`, `scheduled_wake_linux.go`, `schedules_linux.go`, `29d8dc33c` |
| 10: Microsoft address-only names become address plus tenant | MCP tenant and rclone tenant must agree | User daemon, while not served; no host outage | Rename MCP dir, pending/previous, bisync, rclone backups, refusal JSON, conf and Pi entries without overwrite; retry partial names, ask sign-in if ambiguous. `microsoft_name_migrate_linux.go:18–49` |
| 14: `gh` config and `hosts.yml` without multi-account version | Inspect both before invoking the native CLI; command startup can mutate them | User UID on deliberate connection, not doctor preview | Only initialise an unambiguous empty login, read back before consent; never replace another login. `internal/nativegh/codehost_linux.go:68–90` |
| 16 onward: Microsoft protected connection transfer and pin/cache records; Signal companion state (16) | Explicit transfer/consent and holder records, not missing home tokens | User and companion under existing transfer locks, never automatic root conversion | Interrupted transfer stays unavailable until reconciled; respect native forward-only store. `2f09102a2`, `internal/secrets/signal_adapter_linux.go` |
| 16 onward: personal search and Pi provider keys, site key copies, iron tokens | Literal vs token, provider and proxy readiness; absence is not consent | Gateway coordinates with iron and user daemon on save/authorised move, not wholesale home rewrite | Keep working route until verified; never fall back to plaintext after iron initialized. `pi_credentials_linux.go`, operations “Model-provider API keys and iron-proxy” |
| 21: Dropbox legacy slot `.conf` without an account ID | Missing ID visible, actual identity **not** known locally; use that connection's grant | User daemon serializes with catalog sync, retry on Settings read, no host outage | Recheck same token, atomic config replacement, preserve slot, bisync listings and backups. Duplicate or offline stays deferred. `dropbox_identity_linux.go:113–211` |
| 22: user-managed Tailscale service gains no-log flag | Exact generated old unit plus restart marker | User daemon, stop/restart that unit only | Leave custom unit alone; resume marker. `own_machines_linux.go:930ff` |
| 5–16: Taskfleet pins 0.20.0 (5–8), 0.21.0 (9–14), 0.26.0 (15–16); 17–20 0.28.0, 21 0.28.1, unpartitioned `~/.taskfleet/runs` | Native probe, store validation and **live writers**, not just files | Person drains pre-3 supervisors and tmux, stops new launches/resumes including outside Habitat before schema 3 | Verify no old writer can resume. New shells/conversations pick up resolver; never overwrite personal PATH. Operations “Runtime and native session policy” |
| 22: 0.29.1 `formats/4/records`, `continuation.json`, `.habitat-admitted`; 23–24: 0.32.0 `formats/5/records`, `policy.json`; main 0.34.0 still 5 | Probe contract and actual policy under gate; distinguish genuinely empty from provisioned-but-empty, active and pending | Root retains `taskfleet-legacy`, `taskfleet-schema-4` links and original launchers. User UID runs native upgrade lock; supported live workers continue | Verify policy, writer paths and hashes, not just exit. No router upgrade repoints links. Keep v2 writer for checkout-bound sessions. `upgrade_taskfleet_linux.go`, `runtime/core/taskfleet/bin/taskfleet` |
| 22 onward: `.worker-admission-inhibited`, `.habitat-taskfleet-callback` and `-5`, per-format admission marker, host operation Taskfleet plan and retry index | Exact marker version, device/inode/ctime, UID, policy, launcher hashes and matching operation | Original approved owner, user callback under native gate; block new launches for that home. No host outage for retry | Never remove inhibit to make progress. User evidence cannot select root executable. Lost proof requires reconciliation. `upgrade_taskfleet_home_linux.go:74–220`, `f5f2b85f9` |

8, 9, 18, 19, 20 and 24 introduce no separate host conversion found in the
pair diffs. Runtime tool changes still require authenticating and replacing the
closure. 8 changes an absent sound preference; 18 and 24 repair client/API
behaviour. Existing native files (including Pi credentials, Git clients,
Dropbox identities, code-server settings, exports, user quota overrides and
worktrees) are not installer templates. Cache rebuilds and native first-use
readers stay with the owner, not a list of files for root to edit.

## What actually stopped, and what the rule buys

| Evidence (incident unless qualified) | Direct install plus doctor |
|---|---|
| `cb11e77af`, `10cd5aa7c`: 10→11, two companions advanced head 3→5; raw broker token changed at verification. 12 understood the change but named 11, not 10. | **Prevents the forced bad stop** if the target has `d46062f4b`. A check after opening would be worse: require the exact normalized proof before entry. Does not rescue an already fenced 11. |
| 12: due removal could mutate the proof; slow broker and listener ordering, passkey proof coverage fixed by 13 (`98ffbb38d`, `6def63f9a`, `f24b9fb3b`; safeguards, not three claimed outages). | **No benefit from skipping alone.** Keep exclusion, readiness and all identity stores; even a clean install with several users can trigger these. |
| 17: browser rejected model replies, blocking conversation start and picker (18 changelog); independently, schema 3 required draining old writers (17 changelog). | **Easier** to skip 17 or take 18; no filesystem repair fixes a wire regression. Add real conversation-start smoke. **Worse** if direct install skips the drain: a still-running supervisor may write an incompatible record. |
| 20→21 `f6beb0268`: `current` switched then the browser selector needed a runtime never shipped. | **Preventable** by inventory-aware preview and resumable publication (`3af891d07`), not by relaxing identity checks. Never fabricate a directory. |
| 20→21 `6597f7467`: root created a site-key copy which the ownership check rejected in activation. | **Preventable** with the corrected writer and distinct-UID trial; a later root sweep would be worse because it cannot distinguish an unrelated root file. |
| 22 qualification `91cc47808`, `fc5548d1f`: legitimate null inactive policy, then null receipt on successful quiescent cutover. Empty homes also needed distinct handling (`7d63a6272`). | **Easier to diagnose**, not solved by newest. Check exact nullable fields and independent policy readback; use actual binary replies, never treat a null receipt as success. |
| 23 through main: populated unpartitioned home, pending admission, retained writer after pruning, nullable continuation, router-only change. Capability constraints, not all field incidents. | **Worse without a helper.** `upgrade_taskfleet_linux.go:140–155,439–447` requires isolated-4 for 5. Keep writer bytes and paths, use native gates, test pruning and recovery. No old Habitat binary is a conversion dependency for a clean home. |
| 22 and main: file offers after catalog growth, unpublished rules, moved public addresses, interrupted turns (`42762ccdf`, `afe24eaeb`, Unreleased changelog). | **Easier** with compatible readers and explicit apply warning. Missing restart mark through 24 cannot be fixed by the incoming daemon. A missing required rules snapshot must not re-enable legacy permissions. |

## Delete the destination's opinion about the source, not source evidence

Line numbers at the audit commit, inclusive; counts are the **affected spans**,
not promised net savings. Old manifest decoding remains strict. In particular,
a self-consistent `current` → site → manifest is not the independent old binary
pin now supplied by the successor.

| File | Change |
|---|---|
| `scripts/successor-descriptors.py` (131 lines) | 89–98 (10): remove old package extraction and predecessor fields, keep target architecture and product inventory. 108–122 (15): replace pair enumeration with target capabilities and helper pins. Keep archive reuse and provenance independent. |
| `internal/host/release.go` (490) | 51–52 (2), 74–86 (13), 96–110 (15), 465–470 (6): retire source fields and router mapping from **new** format, separate historical validation. Keep product checks, native contract validation and digest constraints. |
| `internal/host/upgrade_linux.go` (686) | 100–112 (13): replace pair match with verified observed source and declaration equality. Keep 117–201: preview, solver, shell, work, admission, machine and broker binding; add observed executable and repair inputs. |
| `internal/host/upgrade_native_linux.go` (1,096) | 187–189 (3), 259–265 (7), 702–707 (6): take source from immutable operation input even after `current` changes. Keep revalidation, census fallback, cold fence and adoption proof. |
| `internal/host/upgrade_taskfleet_linux.go` (597) | 39–67 (29) pair lookup and 239–265 (27) backward pin walk become direct checks of retained artifacts and actual gate. Rewrite owner setup 176–235 (60); keep home proof, locks, capability probes and retry. |
| `internal/host/upgrade_auth_linux.go` (216), `upgrade_selectors_linux.go` (292) | **Not deletion targets.** Product, source, immutable volume/UID/site, effective unit, package, readiness, runtime and historical-link checks survive. A failed health probe isn't authority to bypass proof. |

The first static refusal is earlier than the apparent equality check:
`upgrade_linux.go:105` calls `taskfleetEdge`, which rejects a different source
manifest at lines 40–42 even without a cutover. Removing only line 110 would
not reach the next check. No container result is inferred. `scripts/lab.sh`
is not the two-generation boot, quota and storage trial in `TESTING.md`.

## Replacement release gate (proposal)

- Every cut: ordinary tests with one small synthetic snapshot per shape above,
  plus unknown fields, wrong owner, missing required data, wrong platform,
  forged/missing archive, stale plan, disk exhaustion, concurrent removal,
  duplicate UID, split publication, missing writer and an edited unit. Check
  preview leaves state unchanged, inject stops before/after each publication,
  retry as the same owner, verify exact deltas and second-run no-op. Exercise
  real gated writer binaries and callback interruptions on both architectures.
- For each distinct shutdown behaviour, test notice availability, work census
  or list fallback, and a running turn with and without durable restart marking.
  Include a stop between native admissions, late binding after a rebuild,
  pruning with dormant homes, and rejection of an unresolved old inhibit
  **before** the release edit. `runtime_payload_linux.go:473–474` protects only
  single-target writer links: keep the original absolute paths, not just copies.
- Install published 21 and previous stable separately on disposable hosts per
  architecture, go **straight** to the same candidate bytes. Add 22 on first
  cut and when writer logic changes, plus a real affected release for a new
  repair. Include populated, idle, fresh and pending homes, retained workers,
  two UIDs, passkeys, site keys, browser, a prior rules catalog, shares and a
  local override negative control. Keep fresh install proof. Verify refusal
  while fenced across reboot, resume, ledger and quota equality, login,
  conversation start and picker, keys, listeners, old worker continuation,
  new run placement, final reboot and no-op. Record source and candidate
  digests, platform, cases and outcomes; missing or failed proof blocks cut.
- Budget, **not measured**: 4 upgrade hosts normally, 6 initially, 15–25 min
  each (operations quickstart measured about 7 min for fresh setup alone).
  About 60–100 host-minutes normally, 90–150 initially, 15–25 min parallel
  plus roughly 5–10 min for warm fixture/writer checks. Excludes artifact
  builds, fresh gate and queueing. Constant normal sample, not all pairs.
