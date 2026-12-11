# First part: the companion serves one static key through supervised iron

The whole route does not fit one run. This part lands the holder side and
proves it with the real pinned iron under distinct UIDs. Nothing is
reachable from Settings, the CLI or a launcher yet, so nothing changes for
a person and no experimental switch is needed yet.

- **One compiled-in route** (`internal/secrets/egress_linux.go`): Brave
  Search, the service the core runtime's search extension calls. That is
  `api.search.brave.com`, port 443, `GET /res/v1/web/search`, with the key
  in `X-Subscription-Token` and the sentinel `OH_SENTINEL_brave_search_not_a_key`.
  There is no route administration; nothing on a listener names a host,
  header, binary or argument.
- **Key custody.** Gateway control gains `POST /v1/egress/brave-search/{status,key,disconnect}`.
  `key` takes `{"key": ...}`, bounded to 1 KiB and in the daemon's search-key
  shape. No reply carries anything but `absent`, `ready` or `unavailable`.
  `secrets.CallEgressControl` is the gateway's typed client; no gateway
  endpoint calls it yet. The key is stored as
  `/var/lib/oh-secrets/<person>/egress/key` (0600 in a 0700 directory),
  written by synced rename.
- **Supervised iron.** The companion runs `/opt/open-habitat/current/iron-proxy`
  only if it is root's alone (the same chain check as operator tools). It
  runs as the companion's own UID, in its own process group with a death
  signal and a scrubbed environment, and with `IRON_PROXY_UNIX_PEER_UIDS`
  set to the person's pinned UID. Its configuration is generated:
  - the tunnel listener `/run/oh-egress/<person>/proxy.sock`, opened to
    the person's group (0660) once iron binds it;
  - HTTP, HTTPS and metrics listeners in private state;
  - an allowlist of the CONNECT and the one inner request;
  - a required substitution with `require_tls`, in one header;
  - upstream denied to loopback, private, link-local and metadata
    networks;
  - normal system trust upstream.
  A crash restarts iron with growing backoff. Stale socket inodes of a
  reaped iron are removed, but only the companion's own.
- **Fencing.** Replacing a key stops and reaps the iron that held the old
  one before the new key is written and a new iron starts, so open streams
  close and nothing serves the old key after the call returns. Disconnect
  unpublishes, stops and reaps, then deletes the key, the route CA and the
  configuration.
- **Published route** `/run/oh-egress/<person>/egress.json` (companion's,
  0640, the person's group). It carries the route's authority, its
  sentinel and the route CA certificate. The CA is P-256 and
  name-constrained (critical) to the route's host, so the trust a launcher
  adds vouches for nothing else. The CA lives with the stored route: a key
  replacement keeps it, and disconnect removes it.
- **Broker.** The use directory now admits `proxy.sock` (companion's
  socket, ≤0770, one link) and `egress.json` (companion's regular file,
  ≤0640, one link) beside the existing two sockets. Retirement removes
  them. The same names owned by anyone else, with wider modes, or a fifth
  entry still refuse adoption and removal.

## What an operator installation must add

Nothing for this part. No unit, socket, tmpfiles, sysusers, group, ACL or
package change. The companion service already has write access to its use
directory (`ReadWritePaths=-/run/oh-egress/%i`), outbound IP, and its state
directory. The only template change is a comment in
`open-habitat-secrets@.service`. `scripts/verify-release.sh` and the
operator template are unchanged.

**iron-proxy does not reach installations in this part.** The companion
expects it beside the product binary, as `iron-proxy` in the release
archive (`/opt/open-habitat/current/iron-proxy`). Until the archive carries
it, a stored key reports `unavailable` and nothing is served. The
classification note in `runtime/iron-proxy/AGENTS.md` now states the rule:
iron reaches an installation only inside the verified product release, and
the companion refuses anything else.

## Checks

- Focused Go `./internal/secrets`, `./internal/provision`, `./internal/host`.
  The holder's unit tests use a fake iron and cover:
  - key shapes and the sentinel refused;
  - exact configuration (port, `require`, `require_tls`, header, path,
    deny list, private listeners) with no key in it;
  - file modes, and the published file holding no key;
  - a leaf the CA signs for another host does not verify;
  - replacement reaps the old generation first and keeps the CA;
  - a killed iron restarts;
  - disconnect removes everything, and a restart without a key starts
    nothing;
  - a foreign entry in the tunnel's place is left alone and the route
    stays unavailable;
  - an untrusted iron publishes and runs nothing;
  - control is write-only.
  The broker's root lifecycle test adds the new entries' owner, mode, link
  and count cases.
- `./scripts/test-secrets-companion-uids.sh` (networkless container,
  distinct UIDs; `OH_IRON_BUILD` set to a fresh `build-iron-runtime.sh`
  output whose receipt digest the script checks). The production companion
  `Run` supervises the real pinned iron against a synthetic TLS upstream
  named `api.search.brave.com`:
  - the person's sentinel reaches upstream as the key on the exact route;
  - `/echo`, another path, port 8443, another host, a mismatched Host and
    a port in Host carry no key;
  - another person and the gateway cannot read `egress.json` or reach the
    tunnel, and with the directory and socket widened by mistake iron
    still closes another UID;
  - the person cannot read the key, the CA key or the state, and cannot
    use control;
  - a stream open across replacement is closed, and afterwards only the
    new key reaches upstream;
  - a SIGKILLed iron comes back;
  - disconnect removes key, CA key and tunnel, and kills iron;
  - iron ends with the companion;
  - no key appears in any client output or the companion's log (including
    iron's audit).
  Evidence: `/var/tmp/agent-keep/secret-egress-static-key/companion-uids.log`.
- Not exercised: systemd running the companion with iron (the unit is
  unchanged), a real Brave endpoint, arm64 at runtime, boot start.

## Review

Critical rigor (secret custody, root broker deletion and adoption). Finder
gpt-6-astra raised one candidate. It was confirmed locally and by the
verifier claude-fable-5-2, which extended it to the disconnect path:

- A stop did not fence a crash restart still waiting out its backoff. A
  replacement or disconnect that failed after stopping iron could
  therefore be followed by the timer serving the old key again.
- Fixed: every stop now advances the serving generation.
- Regression test `TestEgressFailedReplacementCancelsPendingRestart`
  fails without the fix. The distinct-UID lab passed again on the final
  code.

No intake was needed.

## Remaining (next parts)

1. **Ship iron in the product release.** Add `bin/iron-proxy` and its
   licence, notice and linked-module licences to `package-release.sh`
   (from a `build-iron-runtime.sh` output, digest-checked against its
   receipt). Accept them in `scripts/verify-release.sh`, with a negative
   case in `test-package-socket.sh`. Copy and verify it in the host's
   generation install and upgrade authentication, the way
   `open-habitat-mcp-relay` is handled. Teach `successor-descriptors.py`
   and the cloud-qualification fixtures about it, and build it in
   `prepare-release.sh` for both architectures. Changelog: operators get
   one more binary in the archive and no other step.
2. **Boot start.** The companion is socket-activated on control only, so
   after a reboot iron runs only once the gateway first talks to the
   companion. The broker's boot pass already starts companions that hold
   a Microsoft connection; extend its holder check to a stored static key.
3. **Gateway, Settings and CLI** behind an experimental switch: typed
   gateway routes for status, write and replace (no read-back) and
   disconnect, with the existing admission, Origin, CSRF and binding
   checks; the Settings web-search key moving into protected storage;
   and the confirm-code CLI. Existing key handling stays until a person
   opts in, and then the home `key.json` holds the sentinel.
4. **Person's front and launchers**: the person-owned loopback HTTPS front
   (systemd-reserved socket, kernel owner check per connection, protected
   authorities only to `proxy.sock`, a blind tunnel otherwise), and Pi and
   Taskfleet launches getting `HTTPS_PROXY`, `NODE_USE_ENV_PROXY=1` and a
   CA bundle (public trust plus `egress.json`'s CA, verified as the
   companion's file) at exec. Then the end-to-end lab with real Pi and
   Taskfleet, and operator documentation.

## Decisions for later review

- **Brave Search is the one tool.** Alternatives: a provider API key for
  Pi itself. Chosen because Settings already handles this key, its
  extension calls exactly one endpoint with one header, and a mistake
  cannot disturb the agent's own model calls.
- **The route is compiled in**, not configured by an operator, because
  ADR 0042 excludes generic route administration in this slice.
- **The fixed sentinel.** It is a constant, not random, because it is a
  placeholder, not authorization: iron replaces it only for the person's
  UID on the route. A constant needs no distribution.
- **Fencing by restarting iron** on every key change, not by rewriting the
  file under a running iron. ADR 0042 forbids relying on the source file
  for invalidation, and a restart also closes open streams. The cost is a
  brief route outage during replacement.
- **The route description is a published file**, not a second use socket.
  The companion owns the directory, so a launcher that checks the file's
  owner knows it is the holder's, just as a socket's peer check would. It
  changes only when a route or its CA is created, and it is written in
  place with no staging name, so the broker sees no intermediate entry. A
  reader racing a write gets invalid JSON and leaves the route out.
  `O_TMPFILE` would avoid that window but is not available on every
  `/run`.
- **The route CA lives with the stored route** and survives key
  replacement, so a replacement does not require restarting managed
  processes. It is name-constrained to the route's host.
- **iron lives in the product archive**, beside the companion binary,
  rather than in the core runtime archive. It is a static Go binary we
  build ourselves for both architectures, and the companion already
  trusts its own release directory. Alternative: the core runtime, which
  is built per host architecture with npm and is the agents' runtime, not
  the companion's.
- **Packaging is deferred to its own part.** It touches the release
  pipeline in seven places, and ADR 0042 ties shipping iron to the route
  being usable.
- **A startup failure is not retried**; only a generation that was serving
  and died is restarted, with backoff from 2 s up to a minute, reset after
  a minute of life. This avoids a spinning failed iron; the next key write
  or companion start retries.
