# Result: the web search key behind one iron-proxy

Agents in ordinary work no longer see the web search key. The unpatched pinned
iron-proxy runs as `open-habitat-iron.service`; a saved key lives only in files
that service's account reads, and each person's `~/.config/web-search/key.json`
holds a random proxy token that iron swaps for the key on requests over TLS to
`api.search.brave.com`.

## What was built

- **`internal/ironproxy`**: the one place that renders iron's configuration and
  asks a running iron to reload. A route is one `secrets` swap per person:
  token to the person's own key file, else the site's key record (read through
  iron's `json_key`, so the key has one copy), `match_headers:
  [X-Subscription-Token]`, rule `host: api.search.brave.com`, `require_tls`.
  `Store` is the gateway's side (token, own key, revoke, apply); `Run` is
  `open-habitat iron exec` (state directory inside the gateway's, CA made by the
  pinned iron's own `generate-ca`, management token, loopback listen addresses
  chosen at each start, then it replaces itself with iron-proxy). It publishes
  `proxy` (tunnel address) and `ca.crt` in the unit's runtime directory.
- **`systemd/open-habitat-iron.service`**: gateway account, `PartOf` and
  `WantedBy` the gateway, the sandbox of the other product units, state
  directory shared with the gateway. Threaded through `policy.go`, the host
  policy list, `productUnitFragments`, `predecessorOptionalPolicies`, `host
  apply` (enable) and `verify-release.sh` (exact pin).
- **Gateway** (`web_search_iron_linux.go`, `site_search_key_linux.go`): a
  person's POST is tried by their own daemon (as before), filed with iron, and
  the daemon is given the token plus the key's last four characters; DELETE
  revokes after the daemon removed the file; the site key's gifts are tokens;
  a person's removal revokes their iron state.
- **Daemon** (`web_search_key_linux.go`): the key file can hold a token with a
  `suffix`; the gift route takes `source` own or site and refuses an own gift
  that is not a token.
- **Loader** (`runtime/core/web-search-loader.mjs`, now
  `runtime/web-search/extension.mjs`): sends the extension's one request
  through iron's tunnel, trusting iron's CA for that request, when iron has
  published its address; plainly otherwise. This is how Pi conversations and
  the Taskfleet worker launcher (the `pi` shim loads the same file) use it
  without any launcher or environment change.
- Docs: operator guide section, `internal/AGENTS.md`, `runtime/core/AGENTS.md`,
  `TESTING.md`, CHANGELOG, `host-context.md` (what the agent is told).

## Evidence

- `scripts/test-web-search-iron.sh --iron-proxy PATH`: real Pi from the
  installed core runtime (a conversation launch and the `pi` launcher a
  Taskfleet worker uses) searches through the token against the pinned iron
  run by a transient systemd user unit with the product's `iron exec`; the
  synthetic search service saw the real key, another person's token reached it
  as his own token, removal stopped searching, and the key was in no file of
  the person's home, no environment of Pi, no conversation request and not
  iron's log. A mutation (no key filed) fails it.
- `internal/ironproxy` with `OH_IRON_BINARY`: the pinned binary swaps only on
  the provider's host over TLS, never in the clear or elsewhere, own key before
  the site's, a revoked token not at all.
- Gateway tests: save/remove, site gifts as tokens, a set that decides once, no
  save while iron is down, removal revokes. Daemon tests for token gifts.
  Evidence files: `/var/tmp/agent-keep/iron-web-search-token/`.

## Review

Independent `/llm-review` at critical rigor (finder gpt-6-astra, then verifier
claude-fable-5-2 after the fixes) with `/assess-findings`: three must-fix
findings, all confirmed locally and fixed (a site set that could turn into
plaintext midway; iron state keyed by reusable Unix names; saves falling back
to the home while iron was merely down). Complexity question: no findings from
either model. Model-performance logging was not done (it pushes to a corpus on
another host).

## Decisions for later review

- **The proxy is in the extension's loader, not in the launchers' environment**
  (a departure from ADR 0044 rule 3, which says `HTTPS_PROXY` and the CA go in
  the launchers' environment). Why: iron intercepts TLS for every host it
  tunnels, so a proxy variable would make `curl`, `git`, `npm` and every other
  tool the agent runs fail on iron's CA; ADR 0044 assumed other hosts pass as
  an ordinary tunnel, which only the removed patches provided. The loader
  proxies the one request that carries the token, needs no launcher change
  (conversations, `pi` shim and recap all load the same file) and keeps iron's
  CA out of every other trust path. Alternatives: a CA bundle plus env for all
  tools (broad, every agent connection via iron); iron `sni-only` (cannot swap).
  The ADR text is unchanged; Jari may want rule 3 reworded.
- **Fallback to the old way only where no iron has ever run.** The brief wants
  search to keep working on an upgraded host; the old path (daemon writes the
  key) is kept for that. Once iron's state directory exists, a save while iron
  is down is refused instead (a reviewer showed the alternative turns a restart
  into keys in homes).
- **People are told apart by subject, not account name** (iron files and
  `tokens.json`); a removal revokes. Alternative: the Unix name (simpler, but a
  later person inheriting a name would inherit the token).
- **Token and suffix in the existing key file.** No new per-person store: the
  daemon already owns `key.json`; the extension ignores the extra `suffix`
  field. The suffix is the only part of a key shown again, as before.
- **Site key is read by iron from the gateway's own record** (`json_key`), not
  copied into iron's directory.
- **Shared state directory**: iron runs in the gateway's `StateDirectory`
  (gateway account, as the ADR defaults) so the gateway can write key files
  without a new account, group or ACL; iron's process can read the gateway's
  other state, which the same account could anyway.
- **Random loopback ports at every start** (tunnel, management), published in
  the state directory and the runtime directory, instead of fixed ports an
  operator would have to configure. iron's other listeners (http, https,
  metrics) are bound to unnamed loopback ports because iron has no switch.
- **No agent CLI command.** None exists for the ordinary key today, and a CLI
  that takes the key from the agent puts it in the agent's hands; people enter
  it in Settings.
- **Deleting the shared key ends searching with it** (people hold tokens, not
  copies). Settings words now claim only that agents search with the key.
- **`undici` is a direct dependency of the core runtime package** (same
  version Pi already needs) because the loader imports its `ProxyAgent`.
- **`RuntimeVerificationContract` bumped to `runtime-release-v2`**: the release
  closure now requires the loader and the package as separate components.
- **Unit lines the lab cannot apply**: a user manager rejects
  `CapabilityBoundingSet`, `PrivateDevices` and `ProtectKernelModules`; the lab
  runs the rest of the sandbox and `verify-release.sh` pins the full unit.
- **Taskfleet worker evidence is the `pi` launcher, not the Taskfleet
  binary**: the worker starts that launcher, which loads the same loader file.

## Also run

`./scripts/test-focused.sh --area go` (all of `internal/...`, with
`OH_IRON_BINARY` set), `--area web`, `--area contracts` (after regenerating the
two generated contract files whose schema comment changed), the browser spec
`web-search-key.spec.ts` (one run, not `--repeat-each 3`), and a packaged
`linux-amd64` archive through `verify-release.sh` and `test-package-socket.sh`
(the exact unit pin and file lists pass). Logs are in
`/var/tmp/agent-keep/iron-web-search-token/`.

## Not run

- Distinct-UID proof that another account cannot read iron's state directory
  (it is the gateway's existing 0700 StateDirectory; the lab is single-UID).
- A real core runtime build with the new loader (`core-runtime-build.py` needs
  the network and the builder image); the lab runs the loader against the
  installed runtime with the product's launcher copied in.
- Real Taskfleet, real Brave, real model providers, an installation upgrade on a
  live host with systemd as root, `arm64`.
