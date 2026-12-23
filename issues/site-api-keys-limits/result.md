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

## Limits of what was done

- **Not built:** the Report (7 and 30 days, refusal days, outages), the
  person's own use in Settings › Usage, the cap notice in the conversation,
  and the administrator's bell for a key that stops working. The counts and
  refusals they need are already recorded per day, person and key; a key's
  health (401/403 from the service) is not recorded yet.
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
