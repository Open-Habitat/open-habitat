# Qualification: daily limits through iron's decision hook

**Verdict: the pinned iron v0.65.0 qualifies for pre-swap admission, with one
hazard in its response call that iron's configuration cannot switch off.**
No uncharged substitution and no key leak was found. The hazard is bounded
outside iron, by the supervisor, as the parent of this run decided on
23 December 2026 (option B below). A small upstream change would remove it.

Everything here was run against the unpatched binary whose digest
`runtime/iron-proxy/artifacts.sha256` pins (linux-amd64), with synthetic keys,
two synthetic people and a local TLS upstream behind a CONNECT forwarder. No
real provider, key or installation was involved.

## The hazard

Iron calls the decision service twice for each matching request: before it
substitutes, and again when the upstream has answered. The second call cannot
be configured away, and it fails in a way the service has no part in.

**Observed.** When the upstream's answer has a header value that is not valid
UTF-8 (one Latin-1 byte is enough), iron cannot marshal its own response call.
The client gets `502 bad gateway` although the upstream carried the request
out, and the same happens on every repeat. The same 502 follows when the
service breaks the response call off or disappears while the upstream works,
and when iron reloads its configuration while the upstream works: a reload
closes the old rules' connection to the service at once, also for calls
already forwarded (found by the review, then observed).
A response call that hangs leaves the client waiting until its own timeout.

**Inferred.** An SDK that retries a 502 repeats a paid, possibly
non-idempotent call. Modern JSON APIs rarely send such headers, so the case is
unlikely, but it is deterministic for an endpoint that does. A model call on a
host that a site API shares takes the same path, because the rule is the host.

**What bounds it.**

- Every repeat must pass the request call again, where it is charged or
  refused: a daily limit bounds repeats, a key without one does not.
- A service that is gone refuses the repeat before forwarding (observed: 502
  with no upstream traffic), so an outage cannot multiply calls.
- Iron is reloaded when a key, a person's token, a suspension or a limit of
  0 changes, not for other limit changes, so reloads are occasional.
- A site API key cannot be saved for a host that model, search or Slack keys
  use, so those calls never pass the decision service and stay as they were.
- The production service does nothing in the response call that can fail: it
  does not parse, wait or write. It runs in the supervisor that iron dies
  with, so "the service is gone while iron lives" is not a production state.
- For the header case, the supervisor reads iron's own record of a
  response-call failure and holds site key calls to that host for a while
  (option B). The first affected call is still carried out once and reported
  as 502; repeats are refused before forwarding. Observed in
  `TestRealIronSupervisorLimitsAndHoldsAfterAnUnrelayedAnswer` with the real
  `iron exec`: a repeat half a second later was refused with no upstream
  traffic, while a repeat sent at once, within the moment the supervisor
  needs to read iron's record, was still carried out. The hold therefore
  stops a client that backs off before retrying, as SDKs do, and not one that
  repeats immediately.

The options put to the parent were A, stop and land only this report; B, the
supervisor-side hold; C, enforcement with the limit as the only bound. The
parent chose B.

**Upstream request worth proposing.** Either would close the hazard at its
source: an option on the `grpc` transform to ask on requests only
(`phases: [request]` or similar), or carrying header values as bytes so that a
non-UTF-8 value cannot fail the call. The research's wider wish, a pre-swap
authorization hook on a resolved route without raw headers, stands apart from
this and is not needed for limits.

## Observed

Each line names the pinned-binary test that keeps it
(`OH_IRON_BINARY=… ./scripts/test-focused.sh --area go --go-package ./internal/ironproxy`).

| Case | Result | Test |
|---|---|---|
| 80 concurrent calls over HTTP/2 against a limit of 25, alternating between a service's two hosts | exactly 25 answered 200 and reached the upstream with the key; 55 answered 429 with `Retry-After`; the upstream saw nothing of the 55 | `TestRealIronAdmitsExactlyTheDailyLimit` |
| Two people | each has their own count; one at the limit does not affect the other | same |
| Restart of the counting process | the count is read from disk; the person at the limit stays refused | same |
| Rotated secret | the count is unchanged; others get the new secret | same |
| Midnight | the count starts again at the next calendar midnight; a 25-hour day ends at midnight, not after 24 hours | same, `TestUsageLedgerCountsByCalendarDayAndKeepsThirtyDays` |
| Two services sharing a host and header; a service with two hosts; a bearer service | a placeholder is charged to its own service and person; the upstream gets that service's key | `TestRealIronChargesOrRefusesEveryPlaceholder` |
| 16 malformed, duplicate, embedded and misplaced placeholders (text before or after, wrong scheme, header twice, two placeholders, inside a Basic credential, another header, unknown placeholder, wrong host, another service's form) | all refused with 403 before forwarding, none charged, none reached the upstream | same |
| Plain HTTP inside the tunnel | not substituted, not charged | same |
| A site API key for a model, search or Slack host | cannot be saved | `TestRealIronLeavesCallsWithoutPlaceholderAlone` |
| Model call on a host that an earlier site API key shares; search call on its own host | the first passes the service uncharged and gets its model key; the second never reaches the service | same |
| A person's own model key that is itself their site placeholder, on such a shared host | the site key is not swapped in: site swaps are rendered before all others, so no other swap can put a placeholder into a header after the service looked at it | same |
| No site API at all | iron's configuration is byte for byte what it is without the feature | `TestRenderAsksTheDecisionServiceOnlyForSiteAPIHosts` |
| Limit 0, suspension and a removed service while iron still runs its old rules | refused at once, before forwarding; unreadable limits refuse with 503 | `TestRealIronStaleRulesGiveNoFreeRoute` |
| Request call hung, slow, broken off, service gone; request header not UTF-8 | hung: client times out; slow: answered late; the rest: 502. No upstream traffic in any of them | `TestRealIronDecisionServiceFailures` |
| Response call slow, broken off, hung, service gone or iron reloaded during the upstream's work; response header not UTF-8 | slow: answered. The rest: 502 or client timeout **after the upstream carried the call out** | same |
| Counts that cannot be written; a second writer | nobody is admitted; the second cannot open the counts | `TestUsageLedgerFailsClosed` |
| Event stream; 24 MB download; 24 MB upload, HTTP/2 and HTTP/1.1 | the first event arrives while the upstream holds the second; bodies arrive unchanged | `TestRealIronStreamsPastTheDecisionService` |
| Canaries in request header, query, answer header and answer body, and an echoing upstream; admitted, refused and failed calls | iron's log, its rendered configuration and the projection hold no key, placeholder or canary | `TestRealIronLogsAndStateCarryNoCredential` |

Also observed while building the lab, not kept as separate tests:

- The tunnel's CONNECT reaches the service as a request with the method
  `CONNECT` and no response call. It carries no placeholder and is never
  counted.
- A reject answer reaches the client as given: status, headers and body.
- Iron dials the service on loopback directly, also when `HTTPS_PROXY` is set
  for its upstream traffic.
- Iron's audit record names the path of every request (not the query), the
  file a swapped secret came from, and the error text of a failed call, which
  held no header value. A secret someone puts in a URL path is therefore
  journaled, with or without this feature.

**Latency** (`TestRealIronDecisionLatency`, 400 calls each, everything in one
process under the race detector on a shared VM, so read the difference, not
the absolute numbers): one call at a time, median 11.5 ms with the decision
service and 2.7 ms without (p95 61 ms and 20 ms); sixteen at a time, median
146 ms and 112 ms (p95 369 ms and 248 ms). The difference is two loopback
calls and one synchronous disk commit per admitted call; concurrent calls
share a commit.

## Inferred, not observed

- The supervisor and iron were not run under the service's systemd sandbox
  here. Part 2's test runs the real `iron exec`; the unit's own restrictions
  are what `scripts/verify-release.sh` and the service lab cover.
- Disk failure was exercised by closing the database under the ledger and by
  an unopenable database, not by a full or failing disk.
- Redirects and the authority mismatches were not repeated with the service
  in place; `TestRealIronKeyReachesOnlyItsOwnHost` and
  `TestRealIronSiteAPIExactHostAndPerson` pin them, and iron validates
  authority before any transform runs (source, `internal/proxy/proxy.go` at
  the pin).
- No ARM64 run.

## What the service must do, from the above

1. Mark a header by the placeholder's shape, not by the list of current
   placeholders, and read a Basic credential exactly as iron does: iron
   substitutes substrings, and an iron running older rules may know a
   placeholder the files no longer do.
2. Charge only a request that is exactly one known placeholder, in the
   service's header and form, on one of its hosts over TLS; refuse every other
   marked request; pass every unmarked one untouched.
3. Decide from the files at call time, not from what iron last loaded.
4. Admit only after the count is on disk; refuse when it cannot be.
5. Never parse, wait or write in the response call.
6. Bind its listener before iron's ports are chosen.
7. Render the site swaps before every other swap, and reload iron as seldom
   as the routes allow.
