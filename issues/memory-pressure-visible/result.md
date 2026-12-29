# Server state · implementation handoff

The choice is round 3 **Yksi sivu**, not the earlier recommendations below.
One `/server` visit, gauges above the process list, no second monitor view.
See [ADR 0060](../../docs/decisions/adr-0060-server-state.md) (proposed).
This work changes no running product.

## Server half of slice 5 · implemented

Server half only. The browser half (range and gap detail on `/server`) follows
later; nothing visible was added to the Server page and `server-history` is
catalogued `landed: false` (withheld), so this release offers no history
control. The issue stays as it is.

- **Contract first, in its own commit**:
  `contracts/v1/server-resources-history.schema.json`, hour and day examples,
  scenario `CT-063`, closed-shape and negative checks, and both generated
  clients. The site-rules contract gains `server_history` as a boolean rule
  (17 rows).
- **Administrator route** `GET /api/v1/server/resources/history?range=hour|day`
  is registered in `administratorRoutes` and checks the same boundaries as the
  other administrator routes: exact TLS host, literal path, one canonical
  query spelling, GET only (others 405 with `Allow: GET`), no body, transfer
  encoding or upgrade, healthy administration state, current administrator,
  site experiment permission for both `server-resources` and `server-history`,
  and release withholding. Before writing a reply it rechecks the live session,
  the current administrator role and the feature permission, so revocation or
  a site mask during a read refuses the reply. All replies are `no-store`;
  errors use the gateway `safe` envelope; replies are bounded to 2 MiB.
  Unauthenticated, expired, denied and revoked sessions are 401; a signed-in
  non-administrator is 403 `admin_required`; withheld or site-masked feature is
  403 `experiment_disabled`; broker/state failures are 503.
- **Hour in memory, day in a private file.** The sampler keeps an hour ring of
  at most 1800 two-second samples (machine readings with their source times)
  in memory. Completed minutes become rolling day summaries with last/min/max,
  sample count and last source time for memory available, CPU busy, memory
  pressure and CPU pressure, plus last memory total and disk capacity and free
  space summary; at most 1440 minute buckets survive. The day is stored as
  `server-history.json` beside the gateway session file, mode `0600`, with a
  strict closed JSON version, validated ranges/order and timestamps, written
  through a private temp file, `fsync`, atomic rename and directory sync.
  Nothing but machine figures, timestamps, fixed warning reasons and gap
  reasons is written or returned; no account, process, conversation or path
  exists on disk or in the answer.
- **Gaps and warnings.** Uncovered time is explicit in the reply and never
  interpolated: `missed` (a skipped/late sample), `stopped` (no sampler or a
  restart/collection stop) and `clock` (a wall-clock jump; a backward jump
  discards the repeated interval and marks a clock gap). Buckets are
  timestamped and say `complete` or `partial` with their observed sample
  count; missing metric sources are null, never zero. Warning edges carry the
  state in force at `from` when active, then every change with its `at`,
  episode `since` and ordered reasons; warnings keep their times across a
  restart through the day file.
- **Broken, foreign and unwritable state.** An unreadable, wrong-mode,
  foreign-owned, oversized or invalid day file is set aside as
  `server-history.json.rejected`, logged with a fixed reason and never trusted
  or allowed to stop `NewAuth` or the gateway. If it cannot be renamed aside,
  writes stay off for that process rather than clobbering it. A failed minute
  write (for example a full disk) is logged with a fixed reason and retried on
  the next minute; sampling and replies continue from memory. Old minutes,
  gaps and warning edges are pruned after 24 hours on load, on a reply and on
  the minute write, even when collection is disabled.
- **Unattended collection decision.** The existing site-rules mechanism carries
  the switch: `server_history`, boolean, **off by default**, declared in
  `site.json` or set by an administrator on Rules. Unattended sampling runs
  only when that rule is true **and** the site's `experiments` rule allows
  both `server-resources` and `server-history` **and** the release is not
  withheld. It starts at gateway startup or when an administrator turns the
  rule on, keeps sampling with no browser present (and no permitted caller),
  and stops on the next tick when disabled or masked. On-demand live sampling
  still records history when the feature is permitted, so an administrator
  sees what somebody measured; with the rule off and nobody looking, nothing
  is sampled. The unattended disk probe uses the new fixed subjectless broker
  operation `quota_filesystem`, which reuses `internal/storagequota.Capacity`
  and returns only the home filesystem's capacity and free bytes; the gateway
  broker never sends or replays a person's subject for it. The production broker
  path uses this fixed read for the disk probe, falling back only for brokers
  without it.
- **Measured cost** (development container, AMD EPYC-Genoa, Go `-race`
  benchmarks `BenchmarkSRHistoryTick` / `BenchmarkSRHistoryDayWrite`):
  a sampler tick including history took about `0.141 ms`, `13.7 kB` and 62
  allocations (`0.141 ms` every 2 s is about 0.007 % of one core); a full
  day state was about `400 kB`; atomically replacing it once a minute took
  about `31 ms` under the race detector and writes about `400 kB` per minute,
  roughly `576 MB` per day at steady state. That write cost is why
  unattended collection is off by default.
- **Lab states.** `test/browser-host/server-resources-history.go` wires
  `AuthOptions.ServerResourcesHistoryFixture` and
  `/fixture/server-resources-history?state=…` (204, 400 on unknown) with
  synthetic closed-shape bodies for both ranges: `ordinary_day`,
  `slowdown_gap` (memory falling from about 12.40 with a `memory_low` warning
  episode and an 11-minute stopped gap), `nothing_measured` (empty collection
  on) and `collection_off` (empty, collection off). The fixture broker includes
  `server_history` in its site-rule snapshot. The route keeps real session,
  administrator and experiment checks; because `server-history` is withheld
  until the browser half lands, the fixture is prepared for that half.

### What the browser half can rely on

- `GET /api/v1/server/resources/history?range=hour` and `?range=day` return
  exactly `contracts/v1/server-resources-history.schema.json`: closed objects,
  `resolution_seconds` 2 for hour and 60 for day, `from` and `to` exact
  millisecond UTC, `collection` `on`/`off`. Buckets are ascending, at most
  1800 hourly samples or 1440 daily minutes, and each daily minute has
  `complete` (all 30 samples) or `partial` coverage, sample count and
  nullable per-metric summaries with source `observed_at`; hourly buckets
  carry nullable live-shaped readings without per-core arrays. Memory `null`
  and CPU/PSI/disk `null` mean missing, never zero.
- `gaps` are sorted, non-overlapping intervals inside the window with reason
  `missed`, `stopped` or `clock`; absent buckets inside the window are covered
  by a gap (or by a partial minute's stated coverage), and hour/minute drawing
  must break the line there. An empty `buckets` with empty `gaps` is the
  nothing-measured state; `collection: "off"` says unattended collection is
  off now and does not erase recorded history.
- `warnings` starts with the active state at `from` (its `at` is `from`, its
  `since` may be earlier), then each transition with `at`, nullable `since`
  and ordered subset of `memory_low`, `disk_low`, `cpu_wait`. The live route
  remains the source for the current warning; browser contact gaps stay a
  separate local track.
- Only administrators can read it; polls every 2 s are not rate-limited here,
  and the route never renews an idle session differently from other
  administrator GETs. The catalog gate `server-history` and the site rule
  `server_history` must both be turned on (in addition to site experiment
  permission) for the browser half to expose it; sample at the lab with
  `ordinary_day`, `slowdown_gap`, `nothing_measured` and `collection_off`.

### Checks run

- `./scripts/test-focused.sh --area contracts` passed (155 schemas, 253
  fixtures, 59 scenarios).
- `./scripts/test-focused.sh --area go --go-package ./internal/siterules`,
  `./internal/provision`, `./internal/host`, `./internal/gateway` (includes the
  new `TestSRHistory*` tests and race detector) and `./internal/cli` passed;
  `go test -race ./test/browser-host -run TestServerResourcesHistoryLabStates`
  passed.
- `./scripts/test-web-fast.sh` passed (360 files, 3205 tests, biome, tsc, UI
  reference); focused browser specs `settings-experimental.spec.ts`,
  `site-rules.spec.ts` and `site-rules-experiments.spec.ts` passed (50/50
  together, then `settings-experimental.spec.ts` 6/6 after the catalog list
  update); catalog staleness checks report 0 untranslated and 0 changed for ja,
  zh-CN and zh-TW.
- Benchmarks `BenchmarkSRHistoryTick` and `BenchmarkSRHistoryDayWrite` measured
  the cost above through the focused Go runner with `GOFLAGS` selecting the
  benchmarks.
- **Independent review:** one finder (`gpt-6-astra`, call ID
  `452a4128a9704caaa7c2080229484587`, receipt
  `2026-12-29-llm-review-server-state-history-server`) reviewed file handling
  and the administrator check. Four must-fix findings were confirmed locally
  and fixed with regression tests: (F1) no policy I/O after the final
  session/administrator recheck; (F2) independent 24-hour retention timer even
  while collection/reads are stopped and a dirty write retried until it
  succeeds; (F3) monotonic readings stripped from the history timeline so a
  backward wall-clock step is detected; (F4) day response capped to 1440
  combined buckets. Local report: `history/review-server-state-history-server.md`.

### Changelog

Server state experiment (withheld history): added the administrator-only
machine history contract and server route, an hour in gateway memory, a
private atomic rolling-day file with explicit gaps, warning times and expiry,
and the off-by-default `server_history` site rule. The browser history view
follows later; nothing visible changes until then.

## Slice 3 · revised scope: stop the job (not implemented)

The parent declined to land the single-process candidate below: stopping
its shell can leave the actual work running. Stop must apply to the managed
process group, from any of its rows, on Ubuntu 24.04's Linux 6.8. The issue
is in progress again. The existing commits are an unlanded starting point,
not approval to ship the single-process action.

The reaping check is narrower than a live-member check followed by a group
signal in a helper. Node's synchronous subprocess loop does not reap the
main loop's children, but the Pi parent could die while the helper runs.
Verify the pinned leader's identity and issue the native group signal
synchronously **in the spawning Pi process** instead. A leader already
reaped before the press leaves the job read-only on 6.8. ADR 0060 records
the upstream kernel and pinned Node source reasoning.

A small `job-reaping-proof.mjs` ran three times with the pinned Node
v22.24.0 on Linux 6.8, using only its own disposable children. It proved
that `spawnSync` does not reap the zombie leader, then stopped the shell,
child and grandchild with one parent-context group signal. It also checked
a member that ignored the request and a reaped leader whose child stayed
up. This proves the primitive, not its product integration. To repeat,
pass the script a fresh directory made by `mktemp -d` below
`/var/tmp/agent-scratch`.

Remaining: use the primitive in the native manager; attach one Stop target
to the verified group's rows and recheck all Taskfleet membership; confirm
the group is gone or name proven survivors, and notify the agent once.
Show the job names, explain unmanaged work's conversation Stop, and redo
the focused proofs and the confirmation and remaining-work pictures before
asking to land again. The pictures below show the earlier single-process
candidate, not this revised scope.

### Release packaging

The carried patch in `runtime/core/bridge-patch.json` changes the bundled
native process owner. Build new core runtime archives for **amd64 and
arm64** at the next release that includes the change. No archive or
installation was updated in this run.

## Slice 3 · original single-process candidate (preserved, not approved)

- On **Palvelin**, open a process row for its program, elapsed time, last
  readings and conversation. **Pysäytä…** asks before sending, names what
  can be left unfinished, and says that children may keep running. The
  result distinguishes an observed exit after the request, an earlier
  exit, a pending request, refusal and an unknown outcome. The grouped
  table says the conversation's title once; child rows show the program.
- Stop is part of the existing off-by-default `server-resources` switch.
  The app holds onto the exact row selected before confirmation. It makes
  one CSRF-protected write and only reads the result if that write's reply
  is lost. Workers have no Stop here; their row explains Taskfleet's role
  and links to the existing worker view when the conversation is known.
  Other read-only rows say why there is no Stop.
- The native spawner holds its child's `/proc` directory from launch.
  The adapter opens a pidfd and proves it against the pinned directory,
  launch ticks, UID and direct parent before sending a single SIGTERM.
  No group signal, escalation or raw-PID fallback. Reading through the
  pinned launch directory protects against reuse even within the same tick.
  The native child's `exit` event, not the signal reply, confirms exit and adds a
  private context notice to the same agent with no new turn. Losing the
  daemon's receipt gives unknown, never permission to send again.
- The independent Astra review found no supported defects. The same
  reviewer received the full patched native source to settle the only
  open question, whether capture could yield to child reaping (it cannot).
  Calls `d5339367094e4a45b12a127f1a62b7d6` and
  `fb6c52d72bb44f2a9136528a0b974674`; verified receipt
  `2026-12-28-llm-review-server-state-3-stop`. Local proofs use harmless
  test-owned children, no installation.
- Contracts and generated schema checks passed; the focused daemon and
  gateway tests passed with `-race`, including eight repeats of the new
  Stop cases and three repeats with the real pinned Pi and process owner.
  They cover process identity reuse, a child that ignores SIGTERM, a live
  descendant left alone, Taskfleet, guest and login-session refusal, lost
  acknowledgement, concurrent presses and loss of the daemon receipt.
  `scripts/test-web-fast.sh` passed (360 files, 3205 tests), including
  catalog checks; the generated UI reference is current. Focused browser
  checks passed: 19 ordinary Server/Settings cases, 11 affected lab cases
  and 10 Stop lab cases. The six Stop behaviour cases passed three times
  with `OH_CPU_THROTTLE=4`, `OH_REPLY_DELAY_MS=250` and
  `OH_REPLY_SEED=server-stop`, without changing test timeouts.
- Visual evidence: `~/.local/state/oh-conductor/proto/server-state-3/`
  has 36 synthetic PNGs and their inert HTML twins, at device scale 2 in
  both themes at 1280 and 390 CSS pixels. It includes the opened row,
  confirmation, all five outcomes, a read-only worker and grouped rows.

### Changelog (provisional for the revised scope)

Server state: inspect your processes and stop a managed job, with
confirmation and a result even when the initial reply is lost.

## Browser half of slice 2 · implemented

Both halves of slice 2 are now on the branch. Nothing from slice 3 (Stop and
its kernel handles), slice 4 (administrator census) or slice 5 (history) is
included.

- **One switch.** `server-resources` and `server-work` are one page to the
  person, and neither had been released, so they were joined rather than
  shown as two switches: `server-resources` is available but off, and owns
  both the gauges and the own-work table. `server-work` was removed from the
  catalog, settings cards/search and every catalog language; the route and
  browser use `server-resources`. The feature description now names the
  person's own work below the gauges.
- **Server correction.** Own rows carry the kernel's short `comm`, bounded
  to 64 bytes and made safe text (control characters and `/` dropped, invalid
  UTF-8 replaced); the contract's program property is now a bounded safe
  string instead of a fixed enum, the gateway validates the same shape, the
  daemon no longer substitutes a fixed dictionary or `pi` label, the ADR
  says the fixed dictionary is for other people's census rows, and the
  contract, daemon and gateway tests cover non-dictionary and unsafe names.
  No command line, arguments, environment or path is read or sent.
- **Table on `/server`** right below the machine gauges and before the
  personal quota: conversation, program, number, age, processor with a
  short curve from the open page's samples, memory, processor cores and
  disk; plain processes or grouped by conversation; sortable column
  headings; search; `Muu käyttö` as the last line. Conversation titles come
  from the browser's snapshot; a worker stands under its conversation when
  the owner is known; everything else stands under `Ilman keskustelua`.
  Rows for known conversations lead to the conversation. On the phone the
  rows are the chosen round's two-line rows when the page fits the narrow
  container. Missing figures are a dash with accessible `Ei tietoa`; a
  program whose name is unknown is `Ei tiedossa`; partial coverage says
  `Kaikkia töitä ei saatu luettua. Puuttuvat luvut näkyvät viivana.` with
  the time; missing/partial states are never zero. `Muu käyttö` shows only
  those words and its figure in the same form as other figures; its
  explanation is said once below the table on desktop and phone:
  `Muu käyttö sisältää välimuistin, järjestelmän ja muiden työt.` Ages use
  the product's short language form (Finnish hours are `t`). The small
  curves share one scale from zero (a zero process is a line at the bottom)
  and draw nothing until a second sample exists. `cpu_bp` is 10000 per busy
  core — proved by a daemon test that runs one busy child and reads about
  1.0, and the lab fixtures keep total own cores within four threads and
  total own memory within the machine's memory in use. The machine gauges
  have their own poller and keep working when the table cannot be read.
- **Reading lifecycle.** A separate `AccountResourcesPoller` runs only while
  `/server` is actually in front and the document is visible; it pauses
  when the tab is hidden or Settings covers the place, resumes immediately,
  aborts after 5 s, stops and clears on 401/403, respects 429 `Retry-After`,
  treats 503 and a timed-out body as unavailable while keeping the last
  known table, and restarts a disabled reader only after a fresh confirmed
  preference read. Order is frozen across numeric updates, including rows
  that first appear later; only an explicit sort/grouping change or a new
  process lifetime (disappearance or age reset) changes the ranking, while
  displayed measurements and group totals keep moving. Ranking and CPU
  history are keyed by process incarnation as far as the contract allows
  (pid+program plus disappearance and age-reset checks).
- **`Avaa btop` at the foot.** Opens a fixed own-account `btop=1` terminal
  WebSocket through the existing mapped-daemon terminal relay, creating or
  reusing one fixed session in the person's home as their own Unix user.
  When the daemon finds no executable it closes with `btop_missing` and the
  page says `btop ei ole asennettuna`; nothing is installed or elevated.
- **Phone header fault of slice 1 fixed.** The Palvelin page's own menu
  button now carries the waiting-conversation count badge and its accessible
  label from the shell, as the other phone headers do.
- **No Stop, history button, administrator view or placeholders** were
  added: the table reads only.
- **Tests and evidence.** `web/tests/lab-server-own-work.spec.ts` covers
  ordinary and phone table states, grouping/sorting/search/stability,
  incomplete and daemon-missing states, btop missing, Settings pause,
  transient 403 recovery, keyboard/screen-reader roles and an axe audit.
  `server-resources.spec.ts` adds open/visible/lifecycle checks and extends
  the lab spec; `settings-experimental.spec.ts` reflects the joined switch.
  Screenshots at device scale 2 (ordinary day, memory-low two jobs,
  grouped/plain, search, unassociated, incomplete, daemon not answering,
  hundreds, phone; 1280 and 390, light and dark) and their inert HTML twins
  were recaptured after the picture-review corrections into
  `~/.local/state/oh-conductor/proto/server-state-2/`; capture script
  `web/lab/capture-server-state-2.mjs`. Likeness measurement
  `web/lab/measure-server-state-2.mjs` compares the chosen round's
  `v:1, at: normal` state and the product at 1280, 900 and 390 in light and
  dark; 0 unresolved differences, with the documented content/harness gaps
  in `~/.local/state/oh-conductor/proto/server-state-2/likeness.md`.
- **Checks run:** `./scripts/test-focused.sh --area contracts` passed;
  targeted Go tests with race (`internal/daemon` account/CPU-unit/btop
  terminal, `internal/gateway` account/terminal, `test/browser-host`)
  passed; `./scripts/test-web-fast.sh` passed (360 files, 3205 tests);
  `lab-server-own-work.spec.ts` passed 7/7 under
  `OH_CPU_THROTTLE=4 OH_TIMEOUT_SCALE=4`, 21/21 with `--repeat-each 3`
  under `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=ownwork2`,
  and passed again after the picture-review corrections; ordinary
  `server-resources.spec.ts` + `settings-experimental.spec.ts` passed 19/19
  and `lab-server-resources.spec.ts` 4/4 under the same CPU throttle;
  catalog/reference and `typeScale` checks passed.
- **Independent review:** one finder (`gpt-6-astra`, call ID
  `8cb0e762413b40c78e1037d06a301f87`, receipt
  `2026-12-28-llm-review-server-own-work-browser`) on polling, stale answers
  after account change/session loss and moving rows. All seven candidates
  were confirmed locally and fixed: frozen rank for new rows (F1), live
  group totals (F2), transient 403 recovery on fresh permission (F3),
  pausing beneath Settings (F4), pid-reuse invalidation (F5), worker-only
  search (F6) and response-body timeout state (F7). Local report:
  `history/review-server-own-work-browser.md`.

### Changelog

Server state experiment: the own-work table now appears below the server
gauges for the person's own conversations, workers and processes, with
stable sorting, search, links to conversations, one rounded `Muu käyttö`
remainder, honest unknown states and `Avaa btop`; the experiment is the one
`server-resources` switch (available, off by default). Own rows show the
real short process name instead of `unknown` for unrecognised programs.

## Server half of slice 2 · implemented

Server half only: slice 3 (Stop and its kernel handles) is untouched, as are
slices 4–5 (census reader, history). The issue stays `in-progress` because
the browser half of slice 2 follows.

- **Contract first, in its own commit** `b23fc75ff`:
  `contracts/v1/account-resources.schema.json` with both generated clients,
  complete and partial examples (`account-resources.json`,
  `account-resources-partial.json`), scenario `CT-062`, and negative checks
  for closed shapes, nullable measurements, pid/program/age/CPU/disk bounds,
  ���64 MiB remainder, group kind/identity consistency and forbidden fields.
- **Experiment** was first catalogued as separate `server-work` with
  `landed: false` while the server half was in progress. The browser half
  joined it into `server-resources` (available but off by default) and
  removed the unreleased `server-work` switch from the catalog, settings and
  catalog texts; the route therefore checks `server-resources`.
- **Route** `GET /api/v1/account/resources` is registered directly in
  `internal/gateway/server.go`, like `server-resources`: exact TLS host and
  literal path, no query/fragment/body/transfer encoding/aliases/CORS, GET
  only (others 405 `Allow: GET`), no-renewing session check, withheld/site
  ceiling/person's own saved choice before any daemon call (403
  `experiment_disabled`), per-session token bucket (429 with `Retry-After:
  2`), 4 s request bound and 256 KiB response bound, all replies
  `Cache-Control: no-store`, and JSON errors through the gateway `safe`
  envelope. A failure to read preferences, reach the person's mapped daemon,
  validate its reply or fit the response is 503 `resources_unavailable`.
  The route dials only `session.identity.Socket` through the existing
  mapped-daemon transport and peer check; it never uses another socket,
  proxy path or browser-supplied routing hint. The daemon's private reply is
  strictly decoded and projected into the closed public shape, so internal
  fields (`own_pss_bytes`, `pss_complete`) never reach the browser.
- **The one remainder, at the gateway**: `MemTotal - MemFree` from the
  gateway's own `/proc/meminfo` (including cache) less the daemon's summed
  PSS for every distinct own process, including unassociated ones. It is
  `null` (unknown) unless the sweep coverage is complete, PSS is complete,
  the daemon sample is within the 2 s same-window interval, both meminfo
  fields are valid and the subtraction is consistent; then rounded to the
  nearest 64 MiB (half up). No foreign account is enumerated or counted,
  and no foreign number, name, count or identifier exists in the reply,
  errors, headers or logs.
- **Daemon sweep** `internal/daemon/account_resources_linux.go` on the
  mapped daemon route only (not the agent/guest listeners). It reads only
  the caller's effective UID, with bounded proc files (status, stat, comm,
  smaps_rollup, io, cgroup), 2048 scanned PIDs and 500 returned rows; one
  sweep at a time per daemon account (singleflight plus a 1 s shared
  snapshot), so any number of tabs shares a sweep, and nothing is read while
  the experiment is off. PSS is read once per distinct process; CPU
  (non-child user+system ticks) and disk (`read_bytes + write_bytes`) rates
  come from a short in-memory baseline keyed by pid + start ticks, reset on
  identity change or counter regression, and null on the first observation.
  Program is the kernel's short process name (`comm`), bounded and made safe
  as text for the person's own rows; command line, arguments, environment
  and paths never cross. (The server half first used a fixed dictionary;
  the browser-half correction changed the contract, daemon, gateway and ADR
  to the real short comm.) A partial
  measurement, read race, bound hit or missing PSS makes coverage `partial`,
  PSS incomplete and the remainder unknown. Row truncation sets
  `truncated: true` while the total PSS still covers all scanned own
  processes; a scan-cap hit is partial.
- **Attribution**: a process is tied to a conversation only by verified live
  lineage from a live daemon Pi (kernel start ticks captured at launch) or a
  pi-processes managed group whose launch start ticks were captured at spawn
  and whose leader identity and group match, with parent/leader birth
  ordering so a reused PID cannot inherit old children. A worker is tied to
  Taskfleet's own per-node record under its run root (`agent_pid` plus
  `agent_pid_start_identity` `linux:<ticks>`), never by a bare supervisor
  PID, age window or tmux coordinates. Everything not proven is
  `unassociated`, and a reused process number stays unassociated.
- **Visibility under hidepid**: when `/proc` is mounted with `hidepid`, the
  sweep checks the person's user-slice cgroup files against the visible own
  processes; a hidden, unreadable or missing own process (or an unprovable
  cgroup state) makes coverage partial, so the remainder is unknown rather
  than moving a non-dumpable process's memory into other use.
- **Smaller choices than the ADR's fuller wording**, as allowed:
  - No snapshot cursors: the response is bounded to 500 process rows and
    says `truncated: true` ("more not shown"), with the same 256 KiB reply
    cap. A normal tab sees all rows; a larger account sees the bound.
  - The warning's *own runaway job* reason is **left out**. It needs a
    five-minute per-UID growth history and a background summary read while
    the table is closed, plus a new server-resources warning reason/contract
    and browser text/advice. That is a separate bounded increment; until
    then the slice-1 warning keeps its three machine reasons.
  - `program` is the fixed dictionary/`unknown`, not a raw executable or
    comm name, so the same dictionary rule covers own and future census rows.
- **Lab for the browser half**: `test/browser-host/account_resources.go`
  wires `AccountResourcesFixture` and `/fixture/account-resources?state=…`.
  States are `normal` (two conversations, a worker and an unassociated
  program), `unassociated`, `incomplete_sweep` (partial coverage, missing
  measurements, remainder null), `daemon_not_answering` (503
  `resources_unavailable`) and `hundreds` (300 rows). The fixture is
  consulted only after the real session, route and experiment checks, so it
  becomes usable for the browser now that `server-resources` is available
  and on.
- **Measured sweep cost**: with 300 synthetic mock proc processes
  (`BenchmarkAccountResourcesSweep300`, mock root, no live host data),
  `23.3 ms/sweep`, `2.10 MB` and `19.7k` allocations per sweep on the
  development container; one real sweep also reads the Pi companion's
  bounded identities and Taskfleet's cached run list/node records when live
  workers exist. Tests use a synthetic proc tree and one small harmless
  `sleep` child of the test process.
- **Checks run**: `./scripts/test-focused.sh --area contracts` passed;
  `./scripts/test-focused.sh --area go --go-package ./internal/gateway`
  passed (120.7 s); targeted daemon tests with race and the native Pi
  process bridge/spawner test passed (5.3 s); the focused daemon tests for
  this change passed; `node --test
  internal/daemon/pi-device-test/process-extension.test.mjs` passed (14
  tests); `./scripts/test-web-fast.sh` passed (360 files, 3205 tests); the
  focused browser spec `settings-experimental.spec.ts` passed (6 tests);
  the lab fixture tests passed; catalog/reference checks passed. The whole
  `./internal/daemon` package was not completed within 15 minutes under
  `-race`, so only the affected daemon tests and the native Pi spawner test
  were run; the conductor runs the full suite after the round.
- **Independent review**: one finder (`gpt-6-astra`, call ID
  `5f7d5b58f4d94b2a9ec0f7b868937c63`, receipt
  `2026-12-28-llm-review-server-work-slice2-own-work`) reviewed between-
  account leaks and wrong attribution. Four must-fix findings were checked
  locally and fixed in commit `88ac1ed97`: (F1) supervisor PID age/reuse
  replaced by Taskfleet node launch identity; (F2) tmux coordinates no
  longer used as worker proof; (F3) lineage/pgrp edges now require birth
  ordering and verified group leaders; (F4) hidepid visibility proof via
  the person's user-slice cgroup, else incomplete/unknown remainder.
- **Slice 3 must add**: own-only `POST /api/v1/account/resources/stop` and
  operation status GET; a pidfd (or equivalent kernel process handle)
  captured at creation/before reaping and bound to boot, UID, PID, start
  ticks, conversation owner generation and managed process instance; the
  extended signal owner in pi-processes (not only `process-extension.mjs`);
  confirmation naming scope, unfinished output and possible lost changes;
  owner-only CSRF-protected single-use target with idempotency key;
  lifecycle/authority/generation/live-handle rechecks under the owner's lock;
  signal of the original pidfd only; Taskfleet-only worker cancellation;
  person and agent result once (no duplicate turn), reconcile-after-loss as
  unknown, and the ordinary own-account `Avaa btop` terminal shortcut with
  its missing-executable state. None of these routes or handles belong in
  slice 2.

### Changelog

Own work experiment (withheld): added the server-side sweep and contract for
the person's own processes by conversation, Taskfleet worker and unassociated
program, with one rounded remainder and `GET /api/v1/account/resources`. The
browser half follows; nothing visible changes until it lands and the
experiment is enabled.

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
