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

# Second part: iron in the release, and boot start

- **The product archive ships `bin/iron-proxy`** for both architectures.
  - Its licence, notice and linked-module notices ship under
    `licenses/iron-proxy/`.
  - `runtime/iron-proxy/artifacts.sha256` pins the exact binary per target.
    The build is reproducible: a fresh `build-iron-runtime.sh` gave the
    amd64 digest of the part-one qualification build byte for byte.
  - `package-release.sh --iron-build DIR` refuses a different binary,
    licence or notice. It also checks
    `runtime/iron-proxy/THIRD-PARTY-NOTICES` against the binary's embedded
    module list.
  - `verify-release.sh` accepts `bin/iron-proxy` (0755, target ELF) and the
    three licence files, and refuses any bytes other than the pinned ones.
  - The notice comes from `go-binary-notices.py generate --main-version
    v0.61.0`. The patched build records its main module as `(devel)`;
    `--main-version` names the upstream tag that supplies the main licence.
- **Where the build comes from.** `scripts/iron-build.sh CACHE` finds or
  builds the pinned output in a cache. The packager re-checks the pins, so
  the cache is never trusted.
  - `prepare-release.sh` takes `--iron-cache` (or uses private staging).
  - `ci-local.sh` and the `jit-concurrent` guest cache it in the git common
    directory.
  - A cache miss builds in rootless Podman with network (about 2 minutes).
- **Host.** `host apply` stages `iron-proxy` into the generation beside the
  product binary, and `host upgrade` authenticates it from the successor
  manifest the same way as `open-habitat-mcp-relay` (`productCompanions`).
  The product input check and plan inputs include its digest. Upgrade
  manifests accept it at 0755. `successor-descriptors.py` requires it in a
  successor. The cloud-qualification fixtures carry it.
- **Boot start.** The broker's start pass now also starts the companion
  *service* when the companion holds a stored static key, after any
  Microsoft use socket, so the service receives every socket. Without this,
  iron would run only after the gateway's first control connection.
  - "Holds a key" means `/var/lib/oh-secrets/<person>/egress/key` is a
    private regular file of the companion's, in companion-owned directories
    below a root-only parent. The check walks by descriptor, follows no
    link and opens nothing, the same way as the Microsoft holder check.
  - The service is started only while the control socket is active, and the
    start must leave it active.

## What an operator installation must add

Nothing. The archive carries one more executable and its licences, and
`host apply`/`host upgrade` install it. No unit, account, group, path or
configuration changes. A manually maintained installation keeps
`iron-proxy` beside `open-habitat`, root-owned 0755 (operator guide).

## Checks (second part)

- Focused Go: `./internal/host`, `./internal/secrets` and
  `./internal/provision` (new holder-key, service sequence and start-order
  tests).
  `TestVerificationContractSource` golden refreshed without a contract bump:
  only the upgrade product membership in `release.go` changed, as when the
  relay was added.
- `./scripts/test-host-initialization-uids.sh` (root container):
  `TestUpgradeProductCompanions`, 28 cases (missing, tampered, symlink,
  foreign owner, private mode, unlisted, for both companions in the archive
  and generation layouts).
- `./scripts/test-secrets-companion-uids.sh` with the pinned build,
  including the root holder test (a key the person placed does not count).
- Packaging, built locally:
  - amd64 packaged and verified twice; the two archives are byte-identical;
  - arm64 packaged and verified (cross-built, embedded identity
    unverified);
  - `test-package-socket.sh`, including the new iron cases;
  - `test-package-fixture-guard.sh`;
  - packager refusals for an altered binary, an altered NOTICE and a
    missing `--iron-build`.
- Offline script tests: `test-prepare-release.py`, `test-ui-reference.py`,
  `test-gate-storage.py`, `test-cloud-qualify.py`,
  `test-profile-runtime-build.py`, `vm-test.sh self-test`,
  `validate-project-view.py`.
- Not run: the clean gate, the `jit-concurrent` guest, a live host apply
  or upgrade with the new archive, and boot start under real systemd.

## Review (second part)

Critical rigor (release integrity, root broker authority). Finder gpt-6-astra
raised one candidate, confirmed: the packaging commit changed `pin.sh`
without its `inputs.sha256` entry, so every uncached iron build failed (a
warm cache hid it). Verifier claude-fable-5-2, asked one focused
false-negative question, confirmed a second: a cache hit never checked the
inputs, because the cache key names `inputs.sha256`, not the files. Both are
fixed: the entry is re-pinned and checked by a cold build, and `iron-build.sh`
and `package-release.sh` check the inputs first. The verifier found no defect
in the broker's service start. Residuals left as they are:

- an existing generation staged by an older product is reused without the
  companion executables; this predates the change, also applies to the
  relay, and fails closed;
- the start/stop race the socket starts already have.

No intake.

## Remaining (next parts)

1. **Gateway, Settings and CLI** behind an experimental switch: typed
   gateway routes for status, write and replace (no read-back) and
   disconnect, with the existing admission, Origin, CSRF and binding
   checks; the Settings web-search key moving into protected storage;
   and the confirm-code CLI. Existing key handling stays until a person
   opts in, and then the home `key.json` holds the sentinel.
2. **Person's front and launchers**: the person-owned loopback HTTPS front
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
- **A startup failure is not retried**; only a generation that was serving
  and died is restarted, with backoff from 2 s up to a minute, reset after
  a minute of life. This avoids a spinning failed iron; the next key write
  or companion start retries.
- **Pinned output digests, not a build receipt.** The packager and
  verifier compare iron against digests committed in
  `runtime/iron-proxy/artifacts.sha256`, not against the build's own
  receipt. A receipt sits beside the binary it describes, so it
  authenticates nothing. Alternative: always rebuild inside the release
  run. Pinning instead lets any cache or host supply the build, and a
  non-reproducible rebuild fails loudly. Cost: a re-pin also updates
  `artifacts.sha256` and regenerates the notice.
- **The binary ships unstripped** (about 70 MB, about 25 MB compressed),
  exactly as qualified. Stripping would change the pinned and qualified
  bytes.
- **Licences stay in the archive**, under `licenses/iron-proxy/`, and are
  not copied into the generation, like `licenses/DEPENDENCIES.md`.
- **Boot start starts the service**, not just the control socket, for a key
  holder. A socket-activated companion would otherwise serve nothing until
  the gateway first connects. Alternative: a dedicated socket for iron.
  Rejected because the companion supervises iron and is the only thing that
  may run it.
- **`go-binary-notices.py` gains `--main-version`** rather than iron getting
  a separate notice script. That script is a runtime-archive input, so the
  change counts as a runtime input change. Runtime inputs had already
  changed since the last release, so this adds no rebuild.
- **iron ships before the route is reachable.** ADR 0042 says to ship iron
  "when the first route lands". This part ships it while only the holder
  side exists: nothing can store a key yet, so the companion never runs
  it, and the binary in the generation is inert. Alternative: hold
  packaging until the Settings and launcher parts. Chosen so that the
  release pipeline change (seven places, the cut and the gate) is reviewed
  and exercised on its own, and the later parts change no packaging. The
  ADR's "runtime payload" became the product archive (decision above).
