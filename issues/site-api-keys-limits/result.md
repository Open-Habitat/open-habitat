# Daily limits: enforced, with the Limits table

A site API key can now have a daily request limit, a default per key and a
person's own where it differs. The 101st call of a person with a limit of 100
gets HTTP 429 from the server itself and never reaches the service. Everything
stays under the existing **Site API keys** experiment. No live trial was made;
the issue is in `testing` for that.

## What changed

- **Enforcement.** `open-habitat iron exec` answers iron about every request
  to a site API host before iron substitutes a key. A request that carries
  exactly one known placeholder, in its key's own header and form on one of
  its hosts over TLS, is counted for that person and key and let through, or
  refused with 429 and `Retry-After` to midnight when the limit is used up.
  Any other placeholder there is refused with 403. A request with no
  placeholder passes untouched. A limit of 0 removes the person's route and
  hides the service from their agents. Without the decision service a site
  key has no route at all.
- **Counts.** One admitted attempt is one count, on disk before the call is
  let through, per calendar day of the server, person and key, kept 30 days
  besides today, in a database only iron's account reads. The gateway reads a
  projection with totals and nothing of a request.
- **Limits table.** Settings › Server › Site API keys shows a Limits summary
  above the key list and opens the people by keys table: today's use over the
  limit, a default row per key, *own* and *full* marks, the Exceptions filter,
  reset to default, remove access, no limit, and one key at a time on narrow
  widths. A key's page opens the table at that key.
- **ADR 0044** is amended: admission before the swap, the trusted supervisor,
  strict placeholder matching, failure semantics, and who owns limits and
  counts.

## Proof

- [qualification.md](qualification.md): what the pinned iron v0.65.0 does,
  observed case by case, and the one hazard found.
- Pinned-binary tests in `internal/ironproxy` (exact admission under
  concurrent HTTP/2, 16 placeholder variants, stale rules, service failures in
  both calls, streaming, log canaries, the real `iron exec` with limits and
  the hold), gateway tests for the table and the confirmed write, a browser
  spec at desktop (Finnish) and phone width (English) with axe.
- `scripts/test-web-search-iron.sh` with the pinned binary passed: real Pi's
  search and model calls through the real `iron exec` under the service
  sandbox are unchanged.

- GPT-6 Astra reviewed the security-relevant Go as an independent finder.
  Three of its six candidates were confirmed and fixed: another swap could
  put a site placeholder into a header after the decision (a limit bypass on
  a shared host), a reload fails calls in flight after their upstream
  answered, and the administrator check ran before the body was read. Three
  were true of iron before this work or accepted in ADR 0044 and were left:
  iron journals request paths, a blocked journal blocks iron's log, and a
  service that echoes its credential discloses it. Review receipt:
  `2026-12-23-llm-review-site-api-key-daily-limits`.

## Second slice: Report, own use, cap notice and bell

Built on the enforcement above, under the same experiment. Nothing in the
decision service's admission or its counts was changed; one count was added
beside them.

- **Report.** Settings › Server › Site API keys has a Report summary under
  the Limits one (the week's requests and refusals, and a key that has not
  worked since when) and opens the report: 7 or 30 days, requests, refusals
  at the limit, users and keys not working, a Noteworthy list (a stopped key,
  who was refused at their limit on how many days, a key the service
  refused), then by key with daily bars and by person. *Change limit* on a
  refusal opens the Limits table with that person's cell in the editor. A
  key's page has a Usage and limits row with the week's figures and opens
  Limits and Report for that key alone.
- **Own use.** Settings › Usage › Server services shows each service the
  person may use: today's use over their limit, 7 and 30 days, a notice when
  the limit is reached (renews tonight at midnight, the site administrator
  decides it) or when the key does not work, and how many services are not
  theirs to use. There is no button: nothing to request. Usage is shown when
  either the subscription usage or the site API keys experiment is on.
- **Cap notice.** While the person is at a daily limit, the conversation has
  a row above the composer naming the service, the renewal and who decides,
  with *Show usage*. It goes when the limit is raised or the day turns, at
  the next read (once a minute, and at once in the browser that changed the
  limit). No raise-request button.
- **Bell.** An administrator's bell holds a serious server item for each key
  that has stopped working, with since when and how many agent calls were
  refused, and opens that key's page, which says the same and asks for a new
  key. Reaching a limit never rings it.
- **The added count.** `iron exec` already reads iron's own record of each
  request. From it the supervisor notes how the service answered a call in
  which iron swapped a site key: 401 and 403 per day and key, and the
  unbroken run of such answers (first, latest, how many), which any other
  answer below 500 ends. It is noted in memory and saved at the ledger's
  one-second tick, so no call and no log line waits for it. The projection
  gains `denied` and `denying` and still holds nothing of a request.
- **When a key has stopped working.** The gateway decides, not the count: a
  run of at least 3 refusals that has lasted a minute makes the gateway send
  the key's own bounded test (the stored key, its saved test path, as the
  administrator's test of an unchanged key). Only a test refused with 401 or
  403 makes the key "stopped". A passing test, a replaced key or an ended
  run clears it. One path-specific 403, a short burst or an unreachable
  service ring nothing.
- **Who sees what** is decided at the gateway: the report and the health
  read are administrator only; `/api/v1/account/site-api-usage` returns the
  session's own totals and limit and takes no parameter.

### Proof

- `internal/ironproxy`: `TestRealIronSupervisorRecordsAKeyTheServiceRefuses`
  (the real `iron exec` with the pinned v0.65.0: three 401s are a run, a 429
  made at the limit is not counted, an accepted call ends the run, nothing of
  the request in the projection or log), `TestKeyHealthCountsOnlyAnswersToASwappedSiteKey`
  (what counts and what does not, shared host and header, restart,
  retention), `TestSiteAPIUsageRejectsMalformedKeyHealth`.
- `internal/gateway`: `TestSiteAPIReportOwnUseAndKeyHealth` (totals, people
  who left and removed keys unnamed, own totals only, non-administrators
  refused, and every step of the confirmation rule).
- `web/tests/site-api-report.spec.ts`: Finnish and English at 1440 and
  390 px with axe, on a transport fixture with synthetic keys and people.
  Its screenshots of the notice, the own-use page and the report are kept
  outside git with the run's report.
- GPT-6 Astra reviewed the added count and the gateway's health code as an
  independent finder (call `363af0c2b8654657965d281918b390a3`). It found
  nothing in admission, its counts, privacy or authorization, and five
  defects in the new health code, all confirmed and fixed with regression
  tests: a person's read forgot the finding and the pause between tests for
  keys not theirs; the log's reader read state files; a test of an edited
  draft counted as the stored key's; a finding carried over to a new run;
  a restart brought back a run older than the retention. Review receipt:
  `2026-12-23-llm-review-site-api-key-health-count`.

### Limits of this slice

- A key is found stopped only while an administrator has Open Habitat open
  with the experiment on: the bell's read is what starts the test. The
  verdict is in the gateway's memory, so a gateway restart forgets it until
  the next read tests again (the run itself is on disk).
- Two keys with the same host and header cannot be told apart in iron's
  record. Their answers are counted for both, so a working key's traffic can
  end the broken one's run and delay the finding; the test still decides per
  key, so neither is ever wrongly called stopped.
- The report's past outages are the days a service answered 401 or 403,
  shown as struck bars and one Noteworthy row per key. A past outage's
  start time and confirmation are not kept once it is over.
- The cap notice and the own-use page appear only for a person who has
  turned the experiment on; the limit itself binds everyone.
- The person is told "the site administrator decides the limit", without a
  name (see decisions).
- Bars carry their figures in a `title` and the row in words; there is no
  per-day table for a screen reader beyond the row totals.
- No live trial, no ARM64 run, and no run against a real service that
  refuses a key.

## Limits of what was done

- Iron answers 502 for a call the service carried out when the answer has a
  header that is not valid UTF-8, and when iron reloads its configuration (a
  key, a person's first token, a suspension or a limit of 0 changed) while
  the call is with the service. The supervisor then holds that host's site key
  calls for 10 minutes, which stops a client that backs off before retrying
  but not one that repeats within the moment the supervisor needs to read
  iron's log. A request-only option in iron's `grpc` transform would remove
  this; qualification.md has the request to propose upstream.
- A site API key can no longer be saved for a host that model, search or
  Slack keys use (`api.openai.com`, for one). A key saved there before this
  keeps working, and model calls to that host then pass the decision service
  uncharged and share the hazard above.
- A day is the server's calendar day in the iron service's time zone. There
  is no site time zone setting.
- People are listed by the name the administration list uses. A person who
  has never signed in is not in the table.
- No ARM64 run, no distinct-UID run of the state directory's sharing, no
  live trial.

## What the installer must change

Nothing. No unit, account, group, tmpfiles or site setting changes, and
`scripts/verify-release.sh` was not needed for that reason. After the release
that carries this, `/var/lib/open-habitat-iron/` gains `site-api-usage.db`
(with its `-wal` file), `site-api-usage.json`, `site-api-limits.json` and
three `decision-*` certificate files that are made anew at every start. Iron's
log lines reach the journal through `iron exec`, unchanged. Existing site API
keys keep working with no limit until one is set.

The second slice needs nothing either. `site-api-usage.db` gains two tables
and `site-api-usage.json` two fields at the first start of the new
supervisor. The gateway's test of a key that keeps being refused is the same
outbound HTTPS request an administrator's test makes, from the gateway
account, at most every 15 minutes per key.

## Decisions for later review

- **Build despite the response-call hazard, with the supervisor-side hold.**
  Alternatives: stop at the qualification, or build with the daily limit as
  the only bound. Decided by this run's parent on 23 December 2026 after the
  finding; the hold makes a retried call fail before forwarding instead of
  being carried out again.
- **No gRPC dependency.** The decision service speaks iron's two unary
  methods over `net/http`'s own HTTP/2 with a hand-written reader for the few
  protobuf fields it needs. Alternative: `google.golang.org/grpc` with
  generated bindings, as the research assumed. The service only decides and
  never returns a modified message, so the hand-written wire is about 250
  lines, is exercised against iron's real client in every pinned-binary
  test, and adds no major dependency or generated code to the main binary.
- **The service reads the state files at each call instead of being told.**
  Alternative: a snapshot published with each reload and bound to iron's
  configuration generation. Reading the files means a limit, suspension or
  removal binds before iron reloads and there is no generation to get out of
  step; a placeholder iron still knows but the files do not is refused.
- **A placeholder anywhere but alone in its key's header is refused**, also
  where iron would not have substituted it. Alternative: pass what iron
  leaves alone. Refusing is the simpler rule to hold against iron's substring
  matching and costs only requests that were mistakes.
- **Built-in hosts are reserved.** Alternative: allow a site key on a model
  provider's host, as the first slice did. Every call to a site API host
  passes the decision service in both of iron's calls, so sharing would make
  existing model calls depend on it and on the response-call hazard; the
  brief requires those calls to stay provably unchanged. This removes the
  use "one shared OpenAI key as a site API key" until iron can ask on
  requests only.
- **Refusals are counted only at the limit**, not for unrecognized
  placeholders or a removed service: those cannot always be attributed.
- **Absent limit means no limit**, so keys saved before this keep working.
  Alternative: require a default when a key is saved.
- **The hold is per host, for 10 minutes**, and covers every site key on
  that host. Alternative: per key, which needs a request correlation iron's
  protocol does not give.
- **A person's own "no limit" is stored as -1** in the limits file and is
  `null` with `own: true` on the wire.
- **The projection is a file the gateway reads**, at most a second old.
  Alternative: a query endpoint on the decision service, which would give the
  gateway a channel into the supervisor.
- **Key health is counted per service from iron's log, not per request in
  the response call.** Alternative: read the status in the decision
  service's second call, where the service is known exactly. That call must
  not parse or write (a failure there costs a carried-out call), so the
  record iron writes afterwards is used and the ambiguity of a shared host
  and header is accepted.
- **The count is a reason to test, and the test is the finding.**
  Alternative: ring the bell from the run alone (N refusals). A key that is
  only forbidden one path would then ring for ever; the brief asks for
  confirmation by the bounded key test.
- **The threshold is 3 refusals over at least a minute, retested every 15
  minutes.** Judgment, not measured: long enough to pass a burst from one
  agent turn, short enough to be told within minutes.
- **The test is started by an administrator's read (the bell's poll), not by
  a timer in the gateway.** Alternative: a background loop. Nobody is there
  to be told when no administrator has the page open, and the gateway gains
  no new goroutine with a lifecycle; the cost is the first limit above.
- **The verdict lives in gateway memory.** Alternative: a file of outages
  with start and end. That is a new store whose truth could drift from the
  counts; the report's history is the per-day count instead.
- **People are not told an administrator's name.** The prototype says
  "Rajasta päättää Aino Virtanen". No existing read gives a non-administrator
  the administrators' identities, and adding that disclosure is a boundary
  outside this issue; the text says "the site administrator".
- **One notice above the composer, not also a row in the timeline.** The
  prototype shows both. The timeline is the conversation's journal and a
  browser-made row there would be a second source of what happened; the
  agent's own answer already reports the 429.
- **Usage appears with either experiment.** Alternative: require the
  subscription usage experiment as well. Server services has nothing to do
  with subscriptions.
- **The bell opens the key's page through a browser-side hand-over**, not a
  URL for a key. A deep link per key would be a new route to allow at the
  gateway.
- **Former people and removed keys are summed without a name** in the
  report, so that totals stay true to what was spent.
