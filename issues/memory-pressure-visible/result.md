# Server state · implementation handoff

The choice is round 3 **Yksi sivu**, not the earlier recommendations below.
One `/server` visit, gauges above the process list, no second monitor view.
See [ADR 0060](../../docs/decisions/adr-0060-server-state.md) (proposed).
This work changes no running product.

## Server half of slice 1 · implemented

Server half only: slices 2–5 are untouched (no process list, no foreign
process reader, no history, no new authority, unit or broker right).

- `server-resources` is catalogued in `internal/experimental/catalog.json`
  with `landed: false`, so this release withholds it; the browser half flips
  that flag when both halves land. The person's own choice is still required
  after landing, administrators included, and the site experiment rule masks
  it.
- `contracts/v1/server-resources.schema.json` with both generated clients,
  examples, closed-shape negative checks, and `/server` in `internal/uiroutes/pages.json`
  (and the sign-in return allowlist).
- `GET /api/v1/server/resources` is registered directly in
  `internal/gateway/server.go`: exact TLS host and literal path, no query even
  empty, no fragment, body, transfer encoding, path aliases or CORS; GET only
  (HEAD and other methods are 405 with `Allow: GET`), with the statuses and
  error codes of the contract. All replies are `Cache-Control: no-store`.
  Polling uses a no-renew session check, so it never extends idle expiry.
  Permission is the withheld catalog flag, the site experiment ceiling and
  the authenticated person's saved choice; rechecked before committing.
  Preference checks are shared only between concurrent checks of the same
  binding, never authorizations.
- One sampler per gateway: immediate first tick then every 2 s monotonic,
  overlap/missed ticks skipped, stops after 30 s without a permitted read or
  on site disable, keeps warning latches across runs but resets streaks and
  baselines across gaps. `/proc/stat`, `/proc/meminfo` and both PSI files are
  parsed with the contract caps and null-on-failure; CPU aggregates from the
  `cpu` line, re-primes on counter decrease/zero delta/topology/missed tick.
  Memory, disk and CPU PSI use the ADR table's exact thresholds and durations;
  missing readings are null, never zero, and never clear a latch.
- One asynchronous volume read through `BrokerQuota.ReadQuota` on a currently
  permitted caller at most once each 60 s with a 3 s deadline; only validated
  `QuotaFilesystem` is kept (also for `ErrQuotaNotInUse`), personal quota
  values are discarded, it publishes on the next tick, null after failure or
  age over 65 s, and nothing lists quotas or awaits a probe to answer.
- Per-session token bucket burst 12, refill 6/s, 429
  `rate_limited` with `Retry-After: 2`; request bound 4 s including preference
  check; response bound 8 KiB uncompressed; no tick older than 5 s served
  again.

### What the browser half can rely on

- The 200 body is exactly `contracts/v1/server-resources.schema.json`: closed
  objects at every level, `sampled_at` is the completed tick (never request
  time), source times are read completion times, all five metric objects may
  independently be `null` and a valid all-null tick is still 200. Cache hits
  keep the same timestamps; a tick older than 5 s is never served again.
- `warning` is always present; `reasons` is ordered
  `memory_low`, `disk_low`, `cpu_wait`; `since` is null iff empty and is the
  first transition from empty, unchanged until every reason clears. A missing
  source leaves an active reason in place (the UI marks it unconfirmed when
  its object is null).
- Polling every 2 s is safe within the rate budget and never renews the
  session's idle deadline. Stop on 401/403; respect 429 and `Retry-After`;
  503 is a reply (`resources_unavailable`), not silence.
- After both halves land, set `landed: true` for `server-resources` in the
  catalog; the route stays off until the person saves the experiment choice.

### Lab switch: putting the browser lab gateway into each state

`test/browser-host/server_resources.go` provides the synthetic fixture wired
through `gateway.AuthOptions.ServerResourcesFixture`; `test/browser-host`
serves `/fixture/server-resources?state=<name>` (204 on success, 400 on an
unknown name). The fixture replaces only the sampled readings; route session,
permission, rate limiting, commit checks and error envelopes are real. Its
default state is `normal`.

States:

| `state=` | Gateway reply / reading |
|---|---|
| `normal` | healthy synthetic readings, no warning |
| `falling_memory` | memory available 12 % of 16 GiB, `warning.reasons: ["memory_low"]` |
| `full_disk` | disk free 3 % of 100 GiB, `warning.reasons: ["disk_low"]` |
| `waiting_processor` | CPU busy 8500 bp, CPU PSI 2800 bp, `warning.reasons: ["cpu_wait"]` |
| `missing_memory` | `memory: null`, others present |
| `missing_cpu` | `cpu: null`, others present |
| `missing_memory_pressure` | `memory_pressure: null`, others present |
| `missing_cpu_pressure` | `cpu_pressure: null`, others present |
| `missing_disk` | `disk: null`, others present |
| `all_missing` | every metric null, warning empty |
| `unconfirmed_memory` | `memory: null` with `warning.reasons: ["memory_low"]` |
| `unavailable` | 503 `resources_unavailable` |
| `silence` | no reply until the client aborts/5 min (browser silence test) |

All warning replies keep one `since` per episode while the reasons stay the
same, and all timestamps come from the gateway clock with exact millisecond
`Z` format. To use the switch in the lab: the experiment must have
`landed: true` (the browser half's change) and the signed-in person's
`server-resources` preference must be on (Settings, or `PUT
/api/v1/account/preferences` with the session CSRF; `/fixture/agent-experimental`
also works once landed). Withheld or off, the route correctly answers 403
before the fixture is consulted. Then `GET /fixture/server-resources?state=…`
as the signed-in page/origin and read `/api/v1/server/resources` (its browser
polls are every 2 s).

### Checks run

- `./scripts/test-focused.sh --area go --go-package ./internal/gateway`
  (includes `server_resources_test.go`, race detector): passed. The
  targeted `TestServerResources` set also passed after the review fixes.
- `./scripts/test-focused.sh --area contracts`: passed (153 schemas, 249
  fixtures, 57 scenarios; 0 untranslated catalog messages in further
  languages).
- `./scripts/test-web-fast.sh`: passed (360 files, 3204 tests; UI reference
  regenerated with `scripts/generate-ui-reference.py`).
- Focused browser spec `settings-experimental.spec.ts`: 6 passed.
- Targeted Go checks for catalog/rules consumers: `internal/siterules`
  passed; `internal/daemon` experiment/preference tests passed;
  `internal/cli` agent-experimental tests passed; `test/browser-host` passed.
- Independent `/llm-review` with one finder (`gpt-6-astra`, call ID
  `f90ba64f8b9846548ef9585c7f2137a5`) on session, permission and polling:
  two must-fix findings (cached disk recovery streak; permission expiring
  during the preference wait), both confirmed locally, fixed with regression
  tests, and logged in the model-performance receipt
  `2026-12-28-llm-review-server-resources-session-permission-polling`.

### Changelog

Server state experiment: added the server-side machine readings, warning
thresholds, 3 s disk probe and `GET /api/v1/server/resources`, and the browser
half: the Palvelin entry in the rail and phone menu with its warning dot and
accessible reason, the `/server` page with its gauges (memory, processor
threads and server disk, plus the person's own quota when the account has
one), plain advice beside the message field, the 15-second silence / 503 /
missing reading states and one administrator notice per episode. The
experiment is now available but off by default; with it off nothing is polled
and the interface is unchanged.

## Browser half of slice 1 · implemented

Browser half only; slices 2–5 are untouched (no process list, no foreign
process reader, no machine history, no new authority or routes).

- `server-resources` is now `landed: true` in `internal/experimental/catalog.json`,
  so the experiment is available but off by default (the person's own choice,
  and the site experiment rule still masks it). With it off, no timer or
  request starts and the interface is unchanged; `/server` as a deep link
  explains the switch and polls nothing.
- **Palvelin** is last in the desktop rail, the collapsed rail and the phone
  menu (after Haku), matching the chosen round. A red dot and localized
  accessible warning reason appear in the rail only while the accepted
  reading's `warning.reasons` is non-empty; a 503 or silence alone never lights
  the rail dot. Pressing it opens `/server` in the main content as a place (no
  dialog or floating panel). Pressing it again, the page's back control or the
  browser's Back returns to the underlying conversation with its unsent draft
  intact; `/server` closes the rail to 76 px at ≤1100 px as the chosen
  prototype does, with the rail toggle still available to widen it. On the
  phone the page carries the one header — menu, Palvelin, time and
  Keskusteluun — and the toolbar row is omitted.
- **`/server`** follows the chosen round 3 *Yksi sivu* page: the plain sentence
  of how things are, then the processor with its threads (four bars share the
  full row, as sixteen do in the round) and the two dials (memory, server
  disk), using the prototype's markup proportions and shared tokens. The
  process list, footer and totals are absent with no placeholder. Missing
  readings are shown as "no reading", never zero; an active warning reason
  whose source is null is marked unconfirmed. Missing readings and 503 use a
  neutral notice without a dot; silence uses the warning box with the red dot
  and the header "Viimeksi …", and the requested plain texts. The account's
  own storage quota, when the installation enforces one, is a separate section
  below the machine and says it is separate from the server disk. Finnish uses
  Gt throughout the page; advice never shows a percentage or PSI figure. The
  page heading and container show no programmatic focus outline while real
  controls keep theirs.
- **Advice beside the message field** appears for warning reasons, missing
  readings, 503, unreadable replies and silence, in plain words without
  percentages, followed by the visible link "Katso palvelimen tila", and opens
  the same `/server` place.
- **Polling and contact** live in one `ServerResourcesPoller` per signed-in
  shell, started only after preferences are loaded and the landed experiment
  is on and unmasked: one 2 s request at a time (5 s abort), paused while the
  tab is hidden and resumed immediately. Contact time is monotonic active time;
  after 15 s without a reply the page shows last contact and last known state
  with no cause, while 503 immediately shows service unavailable and resets
  only the contact timer. A 503 or silence keeps the last reading; 401/403
  stop and clear (401 also calls the shell's login fence; 403 restarts only
  after a fresh preference confirmation); 429 is respected with `Retry-After`
  and ends a silent state without inventing health. Malformed or stale 200
  replies never establish health; CPU lights use timestamped two-second slots
  and expire hidden gaps. Same-session tabs poll independently so every tab
  checks its own authorization and no readings are broadcast between tabs.
- **Administrator notice:** the existing status bell carries one server item
  keyed by the machine episode's `warning.since`, so reasons or polls within an
  episode do not duplicate it; it is built from the current administrator
  observation only. The non-administrator shell shows no server item.
- Texts are in Finnish, US/UK English, Japanese, Simplified and Traditional
  Chinese; Explain cards were added for the rail entry, the page, its back,
  advice, retry and settings links; the UI reference is regenerated.

### Likeness and screenshots

- Measurement: `~/.local/state/oh-conductor/proto/server-state-1/likeness.md`
  (generated by `web/lab/measure-server-state-1.mjs`) compares the chosen
  prototype state and product `/server` at 1280, 900 and 390 px in light and
  dark: 0 unresolved differences; the report records the content/harness gaps
  (prototype review bar and page height, absent slice-5 history row, four
  prototype dials vs two contract dials). Its extra checks confirm no container
  focus outline with solid control outline, four thread bars spanning 100 % of
  the row at 101/101/101/101 (1280), 97.8 each (900) and 89.3 each (390) px,
  and one phone header with menu, title and no toolbar row.
- Device-scale-2 screenshots for ordinary day, memory low, disk low, waiting
  processor, missing reading, 503, silence, advice at the message field and the
  phone menu, at 1280 and 390 px in light and dark, are in
  `~/.local/state/oh-conductor/proto/server-state-1/`. Capture script:
  `web/lab/capture-server-resources.mjs`.

### Checks run

- `./scripts/test-web-fast.sh`: passed (360 files, 3205 tests; UI reference
  regenerated with `scripts/generate-ui-reference.py`).
- `./scripts/test-focused.sh --area contracts`: passed (153 schemas, 249
  fixture files, 57 scenarios).
- Focused Go checks: `internal/daemon` experiment/preference tests passed;
  `internal/gateway` targeted `TestServerResources` passed.
- Browser ordinary `server-resources.spec.ts` (12 tests, including off/deep
  link, rail dot/reason, advice/Back/draft, missing/503/silence, 401 and 403
  stop/clear, transient 403 recovery, 429 after silence, hidden history gap,
  quota, administrator bell, phone menu, two tabs and hidden tab): passed,
  including under `OH_CPU_THROTTLE=4 OH_TIMEOUT_SCALE=4`.
- Browser lab `lab-server-resources.spec.ts` (4 tests): passed, including under
  `OH_CPU_THROTTLE=4 OH_TIMEOUT_SCALE=4`.
- Touched existing specs under `OH_CPU_THROTTLE=4 OH_TIMEOUT_SCALE=4`:
  ordinary `settings-experimental`, `rail-place-toggle`, `status-bell`,
  `composer-geometry`, and lab `lab-phone-rail-lists`, `lab-place-close`,
  `lab-composer-stack-gaps`, `lab-composer-area`, `lab-rail-head`: passed.
- Independent `/llm-review` with one finder (`gpt-6-astra`, call ID
  `815279fd280a445cac0b16c987f72193`) on polling, session expiry and lost
  replies: four findings confirmed locally and fixed in `07a43e48d` (401
  shell login fence, recovery after transient 403 on fresh confirmation, 429
  ending silence, expiring CPU history across hidden gaps); no duplicate-send
  or draft-loss path found in this slice. Report:
  `history/review-server-resources-browser.md`; model-performance receipt
  `2026-12-28-llm-review-server-resources-browser`.

## Decision for the maintainer

Approve the separate, operator-enabled proc reader and the narrow daemon
reports in ADR 0060 before slice 4? **I recommend yes**, with the disclosure
at sign-in and the explicit operator switch. Even without titles, the chosen
grouping reveals how many distinct active conversations the reader can
associate with each account. Without approval, ship 1–3 and machine
history, not a partial list advertised as everyone. Even a dedicated reader
could see raw command lines if compromised; the alternative of letting the
whole gateway see them exposes far more code. Do not trade stronger rights
for complete disk or memory sums. The day of aggregate history should survive
a restart: it is most useful just after recovery. Keep the high-resolution
hour volatile and never persist a process list.

## Slice 1 contract · current machine, no new authority

**Switch.** Add `server-resources` to `internal/experimental/catalog.json`;
withhold until both halves land, then available but off per person. Require
the effective site experiment ceiling **and** the current person's choice,
including for administrators. Use `experiments()` and `accountExperimentEnabled`
for the authenticated identity only. Never infer enablement from a URL or
from site permission alone. No collector before first permitted read. Share
only concurrent preference checks for the same binding, not authorizations.

**Routes.** Add `/server` to `internal/uiroutes/pages.json` as an app route,
not a standalone page. Reload and deep link use normal shell authentication;
if disabled, show experiment unavailable, no polling. No URL state for sort
or expansion. The only new data route is `GET /api/v1/server/resources`,
registered directly in `internal/gateway/server.go`, **not** in the admin
list. Exact canonical TLS host and literal path, no query (even empty),
fragment, body, transfer encoding or path aliases. No subject, role, time
range, filesystem, subscription or paging input. No CORS. Use the existing
account storage route for personal quota only; never repurpose the admin
conversation limits endpoint. No write, push or history route in 1.

**200 application/json** (`contracts/v1/server-resources.schema.json`). This
example is the full closed shape, all keys required at every level:

```json
{
  "schema_version": 1,
  "sampled_at": "2026-01-01T10:00:02.000Z",
  "memory": {"observed_at":"2026-01-01T10:00:02.000Z","total_bytes":8589934592,"available_bytes":1073741824},
  "cpu": {"observed_at":"2026-01-01T10:00:02.000Z","busy_bp":7250,"logical_cpus":2,"per_cpu_bp":[5000,9500]},
  "memory_pressure": {"observed_at":"2026-01-01T10:00:02.000Z","some_avg10_bp":30},
  "cpu_pressure": {"observed_at":"2026-01-01T10:00:02.000Z","some_avg10_bp":400},
  "disk": {"observed_at":"2026-01-01T10:00:00.000Z","capacity_bytes":107374182400,"free_bytes":53687091200},
  "warning": {"since":"2026-01-01T10:00:02.000Z","reasons":["memory_low"]}
}
```

- UTC RFC3339 with exactly millisecond precision and `Z`. `sampled_at` is
  the completed sampler tick, not request time. Source timestamps are read
  completion times, never later than the tick. Each of the five metric
  objects independently allows `null` (unavailable, stale, invalid, initial
  delta or overflow). No old timestamp refreshed on a cache hit. No optional
  diagnostics. Closed numeric ranges: integers only; bytes 0…9007199254740991,
  positive totals/capacity, available/free ≤ respective total. Basis points
  0…10000 (100 = 1%), rounded nearest, half up. PSI `some avg10` in percent
  ×100. Never display PSI or percentages as the advice.
- `/proc/stat`: sum user, nice, system, idle, iowait, irq, softirq, steal
  once (exclude guest fields); busy = delta total less delta idle and
  iowait, divided by delta total. Aggregate from `cpu`, not mean of rounded
  cores. `logical_cpus` 1…65536; `per_cpu_bp` in ascending online CPU number,
  length exactly that count up to 256, otherwise `null` (also null for a
  bad per-core delta). A counter decrease, zero total delta, topology change
  or missed tick invalidates the affected baseline; re-prime. Cap stat input
  at 8 MiB, meminfo at 64 KiB, each PSI file at 4 KiB; reject truncation.
- `warning` always present. `reasons` is a unique ordered subset of
  `[memory_low, disk_low, cpu_wait]` per ADR thresholds, max 3. `since` is
  null iff empty, otherwise the first transition from empty, unchanged until
  all clear. No job or account signal. Missing sources do not clear a latch;
  mark the reason unconfirmed in the UI when its object is null. A valid
  tick with every source null is still 200, not an all-clear.
- One sampler per gateway: start immediately, then every 2 s monotonic,
  skip overlaps, stop after 30 s without permitted reads or on site disable.
  Keep latches for the next run, not qualifying streaks across a gap. On
  process restart start unknown. One async volume read immediately and at
  most once each 60 s using `BrokerQuota.ReadQuota` on a current permitted
  caller, 3 s deadline. Keep **only** validated `QuotaFilesystem` (also on
  `ErrQuotaNotInUse`), discard personal values. Publish on the next tick;
  null after failure or age >65 s. Never list quotas. Other sources read
  each tick, null on failed read. Never refresh a tick older than 5 s by
  serving it again. Bound response to 8 KiB uncompressed, request to 4 s
  including preference check. Never await a disk probe to answer.

**Failures.** JSON `error.schema.json` via gateway `safe`, no details,
`retryable:false`; `Cache-Control: no-store` on all replies. Validate as in
`session.go` but polling must **not renew idle expiry**. Recheck session and
site permission before committing. For requests reaching the handler:

| Status | Code and condition |
|---|---|
| 401 | `authentication_required` missing, expired, denied or revoked session |
| 400 | `invalid_request` noncanonical request or forbidden input |
| 405 | `method_not_allowed` non-GET including HEAD; `Allow: GET` |
| 403 | `experiment_disabled` withheld, masked or off |
| 429 | `rate_limited` per session token bucket, burst 12, refill 6/s; `Retry-After: 2` |
| 503 | `resources_unavailable` cannot check preferences, no fresh tick within deadline, or response bound exceeded |

**Browser timing.** One request at a time per visible shell, every 2 s, abort
at 5 s, pause when hidden, resume immediately. Coalesce same-session tabs
where possible; every tab still checks its own authorization, never broadcast
privileged data. Stop and clear on 401/403; respect 429. Use monotonic time
since last actual reply (or first attempt), independent of fetch retries.
At 15 s of silence show last contact and last machine state; a 503 immediately
shows service unavailable and resets the contact timer, not the reading time.
A stale/malformed 200 cannot establish health. No warnings from connectivity
alone. On return refresh state and reconcile pending sends, never repeat a
write. Deduplicate administrator notices by machine episode `since` using
current admin state, not one toast per reason or tab.

## Delivery order

Each number is a usable increment. Keep a new switch withheld until its
server and browser halves agree; a site mask or unreadable preferences must
stop new work. Start every wire change in `contracts/v1/`, regenerate both
clients, run contract checks and `scripts/check-generated.sh`. For each UI
half include all catalog languages, Explain cards, UI reference and catalog
checks, `scripts/test-web-fast.sh` and focused browser specs with a synthetic
clock and identities.

1. **Machine and warning** (`server-resources`). Server: implement the
   contract above in `internal/gateway/server_resources*.go`, sharing
   `live_limits.go` parsing, `quota.go` and the session checks. Test closed
   shape, disabled/direct access and revocation, expired idle, first/missing
   deltas, no-quota disk, concurrent tabs and one sweep, exact thresholds,
   interrupted recovery and busy-but-not-waiting. Browser: `pageRoutes.tsx`,
   `BrowserShell.tsx`, `WorkspaceRailView.tsx`, `AdaptiveRailPlaces.tsx`,
   new `ServerResources.tsx` and composer advice under `web/src/app/`.
   Exercise desktop and phone, keyboard/accessible reason, one admin notice,
   Back and second press with unsent draft, lost reply versus 503 and no
   duplicate send. **Try:** replay the falling-memory fixture, open Palvelin
   and return to your draft; compare full disk and personal quota.
2. **Own work** (`server-resources` + `server-work`, off). Server: new
   `GET /api/v1/account/resources` through the caller's mapped socket only;
   extend `internal/daemon/process-extension.mjs`, `process_bridge_linux.go`,
   `processes_linux.go` and the Pi tool spawner for verified launch handles,
   groups, partial measurements and unassociated rows. Read worker ownership
   via `taskfleet_owner_launch_linux.go` without changing Taskfleet records.
   Compute the ADR remainder at the gateway using same-window internal
   `MemFree`, never send raw foreign data. Use bounded snapshot cursors.
   Collect own growth for the warning even with the table closed, via a
   summary read on the same own route, shared per UID. Browser: add grouped
   rows right below the gauges, stable sorting, own growth advice, ordinary
   terminal shortcut via `internal/gateway/terminal_linux.go`. Test distinct
   UIDs, forged guest/worker links, orphan and PID reuse, shared pages,
   incomplete sweep and missing btop. **Try:** compare two conversations,
   a worker and an unrelated program; inspect the ordinary response bytes.
3. **Confirmed Stop** (also `server-work-stop`, off). Server: own-only
   `POST /api/v1/account/resources/stop` and operation status GET; bind the
   confirmation to the launch, not its PID. Reuse lifecycle control in
   `internal/daemon/archive_processes_linux.go` and notification projection
   in `process_notification_linux.go`. Browser: confirmation and pending/
   final result in the own rows. Test CSRF, other UID, generation change,
   handoff, worker rows without Stop, missing original handle, exit/reuse
   between confirmation and signal, timeout, lost reply,
   retry and single agent delivery. **Try:** stop a synthetic managed job;
   another job stays up and both person and agent learn the result.
4. **Administrator census** (`server-resources` + `server-census`, off,
   plus separate root opt-in; requires authority approval). Server: new
   `internal/procreader/`, socket/service in `systemd/`, `sysusers.d/`,
   `internal/host/prepare_{group,session}_linux.go`, effective boot/doctor
   checks, reporting in `internal/daemon/`, `internal/gateway/confirm.go`
   and audited `GET /api/v1/server/processes`. Browser: notice at sign-in
   and on page, update `docs/operations.md`, add account/service groups,
   conversation and process modes, search and stable independent sorting by
   account, memory, CPU and disk. No foreign controls. Extend
   `scripts/test-proc-hidepid-uids.sh` in a disposable guest with actual
   hardened units: negative socket peers, drift, spoofed reports, disappearing
   processes, no Unix names or UIDs on the wire, secret canaries in names
   and arguments, non-admin denial before
   lookup, revocation mid-read and between pages. **Try:** compare two
   synthetic accounts and a service, revoke admin in another tab.
5. **Machine history** (`server-resources` + `server-history`, off).
   Server: add administrator-only `GET /api/v1/server/resources/history`
   with `range=hour|day`, bounded timestamped buckets, coverage and warning
   edges; gateway ring and private atomic day file. For unattended sampling
   require explicit site collection opt-in as well as site permission;
   use a fixed filesystem-only broker read reusing `internal/storagequota/`
   capacity, never replay a person's identity. Stop on disable and expire
   old data even when disabled. Browser: range and gap detail on the same
   page with separate local contact track. Test rollover, corrupt file,
   clock jumps, restart, expiry, no identifiers on disk and non-admin denial.
   **Try:** revisit a warning after a synthetic restart; distinguish a missing
   minute from a browser-only interruption.

## Authority review

One independent review and a clarification, checked against the selected
prototype, `internal/AGENTS.md`, the Pi bridge and the systemd units. The
prototype does group other accounts' active work; this requires the explicit
disclosure above. The browser gets no Unix names or UIDs. The reader checks
the connecting gateway; the gateway verifies the systemd socket on disk.
`pi-processes` must retain the original child handle: the current bridge's
ID/time check alone cannot authorize resource-table Stop. Taskfleet workers
remain read-only. No live host measurements or isolation claims were made.

## Earlier prototypes (superseded choices)

### Palvelin pääsisällössä · kierros 3

Paina **Palvelin** kesken viestin. Myös kentän varoitus vie samaan paikkaan. Palaa painamalla Palvelin uudestaan tai selaimen Takaisin. Luonnos säilyy.

1. **Yksi sivu** näyttää heti myös prosessit. Vertailu käy nopeasti, mutta pelkkää varoitusta selvittävä saa paljon luettavaa.
2. **Kasvava kortti** näyttää ensin keskustelut tai tilit. **Avaa seuranta** levittää taulukon samalle sivulle. Suosittelen tätä: työn tunnistaa keskustelun nimestä jo ennen ohjelman valintaa, myös puhelimessa.
3. **Rinnakkain** jättää keskustelun käyttöön. Kokeile vetää jakajaa vasemmalle. Kun tilaa ei riitä, esimerkiksi 900 pikselin ikkunassa, palvelin vie koko pääsisällön.

Valittavana on tietojen paikka. Kokeile vielä ylläpitäjänä *Kuorma muualla* ja avaa tilin alta ohjelma. Käyttäjä saa koneen lukemat, omat työt ja yhden muun käytön summan. Ylläpito tarvitsee rajatun lukulähteen tilien yli. Omaan työhön tarvitaan turvallinen tunnistus ja vahvistus pysäytyksestä. Tuote ei vielä mittaa eikä pysäytä mitään tämän kokeilun perusteella.

[Muistiinpanot](../../design-system/prototypes/rounds/2026-12-28-server-resources-3/NOTES.md) kuvaavat osoitteet, lukuoikeudet, säilytyksen, videon ohjauksen ja tarkistukset. Kierros käyttää toisen kierroksen mittausmallia ja tuotteen omaa keskustelua ja jaettavaa paneelia. Kuvat syntyvät hakemistoihin `$OUT/round` ja `$OUT/view`.

## Palvelimen tila · kierros 2

Palvelin on nyt omana kohtanaan vasemmassa reunassa. Mikä siitä aukeaa?

- **Kortti** näyttää samassa tilassa koneen, keskustelut ja niiden käytön. Prosessiin pääsee avaamalla keskustelun. Suosittelen tätä: syy ja mahdollinen apu löytyvät lähtemättä keskustelusta.
- **Työpuu** näyttää heti myös ohjelmat ja niiden lapset. Etenkin ylläpitäjällä muut tilit jäävät helposti ensimmäisen puun alle.
- **Seuranta** antaa haulle, lajittelulle ja vertailulle koko sivun. Reunasta sinne pääsee pienen yhteenvedon kautta.

Odota ensin 20 sekuntia. Avaa *Kuvien käsittely* ja `magick`, kokeile pysäytystä. Valitse sitten *Kuorma muualla* ja vaihda käyttäjästä ylläpitäjäksi. Avaa `havu`. Paina **Mt/s** nähdäksesi levyn käytön, **Tili** nimen mukaan. Vertaa vielä *Katko klo 13.46*.

Ylläpitäjä näkee tilit ja prosessit, muut vain omat työnsä ja muun käytön summan. Kokeilun yläpalkista voi verrata kahta väljempää rajaa: muiden komennot ja otsikot ylläpitäjälle tai tilisummat kaikille. En suosita kumpaakaan. Päättäkää myös, riittääkö vuorokausi koneen historiaa ja säilyykö se käynnistyksen yli.

Kierros tarvitsee yhteiset mittaukset, tilin ja prosessin turvallisen kohdistuksen sekä oman työn päättymisen kuittauksen. Se ei anna oikeuksia, käynnistä päätettä tai muuta tuotetta. [Kierroksen muistiinpanot](../../design-system/prototypes/rounds/2026-12-28-server-resources-2/NOTES.md) kuvaavat tietorajat, pisteen syttymisen ja poistumisen, videon ohjauksen ja kuvien tuottamisen (`$OUT/round`, `$OUT/view`). Kokeiltu molemmissa teemoissa eristetyssä näkymässä leveyksillä 390, 760, 900, 1280 ja 1600, myös liike vähennettynä.

## Kierros 1 · aiemmat vaihtoehdot ennen päätöstä paikasta ja ylläpidon näkyvyydestä

Missä muistin vähenemisen huomaa ja mistä katkon löytää myöhemmin?

- **Sivu** näyttää ylläpitäjälle tunnin ja vuorokauden. Käyttäjä saa ohjeen kirjoittaessaan. Lukujen tutkiminen vie pois keskustelusta.
- **Reuna** pitää tilanteen ja oman työn saatavilla, mutta vie tilaa myös tavallisena päivänä.
- **Keskustelu** säilyttää varoituksen työn kohdalla. Ylläpitäjä ei voi katsoa tilannetta ennakkoon.

Suosittelen Sivua ilman tilikohtaisia lukuja. Valitse ensin suunta ja sitten, saako ylläpitäjä nähdä tilien käytön. **Tileittäin** auttaa kysymään apua oikealta ihmiseltä, mutta kertoo samalla, milloin hän käyttää konetta. Kokeile käyttäjänä oman työn pysäytystä ja yhteyden paluuta. Ylläpitäjänä valitse *Mitä tapahtui klo 13.46?* ja paina kuvaajien alta **Katko**.

Kierros olettaa ajoitetut palvelimen lukemat, selaimen oman yhteyshavainnon ja vahvistuksen omasta työstä. Muistin loppumista ei päätellä katkosta. Tietorajat, säilytys, rakennus ja videon ohjaus ovat [kierroksen muistiinpanoissa](../../design-system/prototypes/rounds/2026-12-28-server-resources-1/NOTES.md).

Sulje ylläpito rastista nähdäksesi ylläpitäjän varoituksen keskustelussa. Takaisin pääsee varoituksesta tai tilivalikosta. Reunassa pieni merkki on tilin vieressä, puhelimessa valikon alalaidassa. Se avaa ikkunan siirtämättä keskusteluja.

Tarkistus: vertasin kaikkia kolmea suuntaa synteettisen labin ylläpitoon ja keskusteluun. Käytössä ovat tuotannon sovelluskehys, sivupalkki, keskustelun yläpalkki, viestit ja kirjoituskenttä. Ylläpidon valikko käyttää tuotannon osioita ja tyylejä; vain uusi sivu on kokeiltavissa. Lisäksi yhteinen kierrostesti sekä eristetty näkymä molemmissa teemoissa leveyksillä 390, 760, 900 ja 1280. Kuvat voi tuottaa uudelleen muistiinpanojen komennoilla hakemistoihin `$OUT/round` ja `$OUT/view`. Testit käyttävät keksittyjä tietoja. Tuote ei vielä mittaa eikä varoita tämän kierroksen perusteella.
