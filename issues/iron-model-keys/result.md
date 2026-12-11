# Result: model-provider API keys behind the iron-proxy

Agents in ordinary work no longer see an OpenAI, Anthropic, DeepSeek or Google
API key, or the site AI key, on an installation that runs
`open-habitat-iron.service`. Pi holds the person's proxy token as the
provider's key; iron swaps it for the key only on that provider's own host,
over TLS. ChatGPT, Claude and Google AI Ultra sign-ins are untouched.

## What was built (the first route, widened)

- **`internal/ironproxy`**: one token per person (the token store did not
  change), one swap per person *and service*: web search plus the four
  providers (`Services`), each on its own host and header. Own key before the
  site's; the site AI key record (`site-ai-key.json`) is read in place. `SetOwn`
  and `RemoveOwn` are per service; `Revoke` removes a person.
- **Daemon**: credentials helper actions `save_token` (token, last four
  characters, source; optional `expect` so a move replaces exactly the key that
  was filed) and `export` (the literal key, for the gateway to file), served on
  a gateway-only route (`/internal/v1/pi/key`). Site seeds and gives accept a
  token.
- **Gateway** (`model_keys_iron_linux.go`): a save in Settings is filed with
  iron and the daemon gets the token; the same save moves the person's other
  literal keys; a removal removes iron's side; `open-habitat admin ai-key move
  --github-id ID [--dry-run]` is the explicit move. The site AI key is given
  as the person's token (first sign-in seed, `admin ai-key seed`, rotation),
  and a real copy from before iron, current or earlier, is replaced by it.
  Where iron has run but does not answer, nothing is saved or given.
- **Pi side** (`runtime/core/model-keys-loader.mjs`, shipped as
  `runtime/model-keys/extension.mjs`): wraps global `fetch` so exactly the
  requests to a provider's host that carry a token go through iron's tunnel,
  trusting iron's CA for them only. Loaded as a Pi extension by the daemon's Pi
  children and the `pi` launcher (Taskfleet workers, terminal), and preloaded
  (`--import`) into the title and icon helpers. No environment variable is set.
  With no iron it waits up to 15 s (a gateway restart), then answers 424
  `key_proxy_down: …`, which the daemon names in the browser as a new
  `turn_failure` value; a provider that refuses the key (401, Google's 400
  `API_KEY_INVALID`) is answered with words that tell the person to save it
  again. Neither status nor error type is one Pi retries.
- Release closure requires the new file (`RuntimeVerificationContract` v3).
- Docs: operator guide section, `internal/AGENTS.md`, `runtime/core/AGENTS.md`,
  `TESTING.md`, CHANGELOG, CONFORMANCE, `admin ai-key move` help.

## Evidence

- `scripts/test-web-search-iron.sh --iron-proxy PATH` (logs in
  `/var/tmp/agent-keep/iron-model-keys/lab-3.log`): real Pi from the installed
  core runtime, as a conversation launch and through the `pi` launcher a worker
  uses, takes a turn on **Anthropic and on OpenAI** against synthetic
  providers, with only a token in the person's home, through the pinned iron
  run by a transient systemd user unit with the product's `iron exec`. The
  providers saw the real key; the key is in no file of the home and not in
  iron's log; a key moved out of a home still works and the home copy is gone;
  a token with no key behind it and a missing iron each end the turn with words
  that name the fix; a turn that meets a short gap in iron's files waits and
  goes through; removing one key ends only its route. The web search part of the
  same lab still passes.
- `internal/ironproxy` against the pinned iron (`OH_IRON_BINARY`): the swap
  works per provider, host and header (Bearer inside `Authorization`, `X-Api-Key`,
  `X-Goog-Api-Key`), never in the wrong header, on another host or over plain
  HTTP.
- Gateway tests (fake daemon and iron): save, delete, move (and dry run), down,
  no-iron, site key as token (first sign-in, give, replace, kept, down). Daemon
  tests run the helper against the pinned Pi SDK, Google included.
- Focused runs, logs in `/var/tmp/agent-keep/iron-model-keys/`: contracts,
  `go` for `./internal/{gateway,cli,transport,ironproxy,daemon,host}`, `web`.

## Review

Independent `/llm-review` at **critical** rigor (credential handling and
every conversation depend on it): finder gpt-6-astra, verifier claude-fable-5-2,
two model calls, scoped to "does the real key reach anything the person's
account can read" and "can this break a conversation without a clear message".
`/assess-findings`-style table in
`/var/tmp/agent-keep/iron-model-keys/review-assessment.md`: eight findings, none
about a real key reaching the home; the rest were fixed (Google actions missing
in the helper, a refused token kept for a retry, the stopped-proxy message
never reaching a browser conversation, the restart gap, Google's 400), one is
a known limit (below), two are dropped or not filed. Model-performance logging
was not done (it pushes to a corpus on another host).

## Decisions for later review

- **One token per person for all services** (not one per service): iron
  swaps the token per route, so the token store, `ohp_` shape and the first
  route's flows stay as they were. A token is useless anywhere a person has no
  key behind it.
- **A fetch wrapper in a Pi extension, not `HTTPS_PROXY` or a base URL.** ADR
  0044 rule 3 (as reworded): iron intercepts TLS for every host it tunnels, so
  a process-wide proxy would break `curl`, `git` and `npm`. Pi's providers call
  global `fetch` (read at Pi 1.9.0), so wrapping it covers conversations,
  workers, compaction and web search without any provider configuration;
  alternatives were a per-provider `baseUrl` to a local forwarder (needs a
  listener per person) or CA bundles for every tool.
- **The agent CLI `credential update` is refused while iron serves model
  keys** (conductor's decision, "as simple as the need allows"). The daemon has
  no channel to the gateway and building one would move authority between
  components, so the daemon's agent route answers 409 `key_kept_by_proxy` and
  writes nothing; the CLI says to save the key in Settings › AI, with the full
  link when the site origin is known. "Iron serves" is read the way Pi's route
  extension reads it: iron's `proxy` and `ca.crt` in its runtime directory,
  which exist only while it runs and which a person can read (the state
  directory is not). All four providers go through iron, so all four are
  refused; `delete` and the browser's route are unchanged. Alternative: a
  gateway channel for the CLI; not built. Known gap: with iron stopped the
  daemon cannot tell it from no iron, so the CLI still writes the key and the
  next Settings save or `admin ai-key move` takes it behind iron.
- **A person's own Pi earlier on `PATH` cannot use a key kept behind iron**: it
  shares `~/.pi/agent/auth.json` but loads no route extension, so it shows the
  provider's raw 401. The only cures write the person's own Pi settings, which
  `runtime/core/AGENTS.md` forbids. Documented in the operator guide.
- **Existing keys move at the next save or with `admin ai-key move`, one person
  at a time** (`--github-id`, like `seed`); not at sign-in. A real copy of the
  site key is replaced by the token, not filed as the person's own key.
- **Site key deletion ends its use for everyone** (people hold tokens, not
  copies); their Pi keeps a dead token entry until they save a key, and their
  turns say the provider refused the key. Rotation moves nobody.
- **A token given to a person who keeps their own key** (site give, outcome
  `kept`) is created and routed anyway; it costs nothing.
- **Search's own-key file moved** to `keys/own-search-<subject>` with the other
  services (no compatibility code): a search key a person saved with the first
  route must be saved again. `tokens.json` did not change and stays valid, and
  the administrator's shared search key is unaffected.
- **15 s wait for iron** before the stopped-proxy message, and `OH_IRON_WAIT_MS`
  for tests; a gateway restart stops iron (`PartOf`).
- **New contract value** `turn_failure: key_proxy_down` with Finnish and English
  text; Pi's own error text still never reaches the browser.
- **`RuntimeVerificationContract` v3**: the runtime closure now requires the
  route extension.
- **Taskfleet worker evidence is the `pi` launcher**, as in the first route.
- Not done on purpose: title/icon helpers say only that no model answered when
  the proxy is down (background helpers; the conversation names it), and Settings
  shows its ordinary failure when a save is refused because iron is down.

## Not run

- A distinct-UID proof of the state directory's mode (the lab is single UID).
- The real Taskfleet binary, real providers, a core runtime built with the new
  loader (`core-runtime-build.py` needs the network and builder image; the lab
  copies the loader into the installed runtime), an upgrade on a live host,
  `arm64`, Google and DeepSeek end to end through Pi (only through the pinned
  iron's swap and the daemon helper).
- Browser specs: no UI behaviour was added beyond one failure text; not run.
