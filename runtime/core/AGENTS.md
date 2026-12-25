# Core runtime build inputs

The core runtime is what every installation gets from install and upgrade,
with no profile to select and nothing to set up per person. Node and Pi live
here, and so do Taskfleet, the workmux it creates worktrees with, Taskfleet's
bundled skills and the `pi` launcher in `agent-bin/` (Jari, 2026-11-05):
agents in every installation are told to delegate work through Taskfleet, and
a missing Taskfleet sent them to background workarounds that hold a
conversation and never reach the Workers panel. Keep them out of optional
profiles.

`runtime/agent-bin` in the payload is the directory the daemon puts last on
agents' `PATH`, so it holds only commands meant for agents and the release
closure refuses anything else there. A person's own tools are never replaced
or edited, and nothing writes their Pi settings. With isolated Taskfleet, the
daemon selects `runtime/taskfleet/bin/taskfleet` by absolute path and puts
only its guarded directory first for new agent commands. The raw router must
stay off PATH: before per-home qualification it can write to the old layout.
On first use of a canonical empty home the guard delegates initialization and
recovery to Taskfleet under its admission lock and requires the isolated policy
readback. Only the upgrade owner can supply a retained writer to the staged gate;
the guard must never guess that a home is empty or enroll a legacy executable.
The legacy shim in `agent-bin` exists for commands on pre-upgrade worker PATHs
and follows the owner-published retained writer link, never the isolated router.
This preserves existing work even in a pending home. For a home initialized
without a legacy writer, a stale selector PATH must not create legacy work. `pbcopy` and `pbpaste` there are for commands run in a Habitat
terminal and add no interface of their own (Jari, 2026-11-25): `pbcopy` goes
through the terminal's tmux and OSC 52 to the Copy action the browser terminal
already has, and `pbpaste` prints tmux's newest paste buffer, never the
browser's clipboard. Where no terminal is attached they fail at once instead of
reporting a copy nobody can receive. The skills reach Pi through
`taskfleet-skills.mjs`, an extension that offers them after Pi's own discovery, so a person's or repository's skill of
the same name wins; `--skill` flags would outrank both. Taskfleet's skills are
written by the pinned Taskfleet binary at build time, never copied from a
machine's installed skills.

Web search comes from the provider the person already uses (Jari,
2026-11-10): `Open-Habitat/pi-web-search` adds the provider's own search tool
to Pi's requests, and the build lets the Claude bridge's Claude Code run its own
WebSearch and WebFetch. A person's own search tool takes precedence, and no
keyless third-party search is turned on by default: it would send queries to a
company nobody chose, under one rate limit shared by the whole installation. The bridge change is
a source patch that must apply exactly once, so a bridge pin bump either
carries it forward or drops it on purpose once upstream offers the setting.
The same carried patch list patches `@aliou/pi-processes` so a Taskfleet wait
check-in or context-size exit reads as a success notice that wakes and says
the worker goes on; a process package pin bump re-applies it or fails loudly.
Provider-side search and the bridge's built-in tools bypass Pi's `tool_call`
hook, so they must stay off in text-only and per-call-approval turns. Any new
extension or provider operation outside Pi's dispatch must honour the
companion's turn mode before shipping; tests against the pinned runtime must
prove that bridge-served Pi tools still pass through the hook.

The bridge's subscription catalog follows Pi's built-in Anthropic catalog.
When carrying model rows ahead of Pi, keep the exact saved IDs selectable,
match the limits of the Claude Code actually shipped, and prefer Pi's rows
once it has them. Login and bridge turns must resolve the same Claude Agent SDK:
a nested SDK can silently keep the bridge on its older Claude Code binary.
Drop the scoped override once the bridge pins a compatible SDK itself.

A model without provider search gets the same extension's key-backed
`web_search` (Jari, 2026-11-23: the search key works like the speech key).
It is an ordinary Pi tool, so the companion's turn mode governs it at
dispatch like any other. A model that searches natively never gets it, so a
conversation never has two search tools. The extension reads the person's
key natively from `~/.config/web-search/key.json` and writes only its refusal
mark (`state.json`) beside it. The providers that search natively are listed
in the installed package's `native-search.json`. The daemon reads that file
rather than keeping a table of its own, so a provider the extension starts
covering reaches the person's view with the pin.

`runtime/web-search/extension.mjs` is the product's own loader
(`web-search-loader.mjs`), not the package: it passes the installed package's
`createExtension` a `fetch` that sends the search request through the
installation's iron-proxy while one publishes its address and CA
(`/run/open-habitat-iron`, ADR 0044), and plainly otherwise. Only that one
request goes through iron, never a proxy setting in the environment: iron
intercepts TLS, so `HTTPS_PROXY` would break `curl`, `git` and every other
tool an agent runs. The loader imports `undici` (a direct dependency of the
runtime package, at the version Pi needs) for its proxy agent; keep the two in
step when Pi's pin changes. The package itself stays in `node_modules` under
its own component.

`runtime/model-keys/extension.mjs` (`model-keys-loader.mjs`) is the same idea
for model-provider API keys (ADR 0044): Pi holds the person's proxy token as the
key, and the loader wraps the global `fetch` so that a request to a provider's
own host that carries a token in the provider's key header is sent through
iron's tunnel, and nothing else is. Both iron and the loader read the same
provider registry; test its host and header bindings against actual requests
from the pinned Pi runtime, not just against a second table. It is
loaded as an extension by the `pi` launcher and the daemon's Pi children, and
preloaded (`--import`) into the daemon's own Node helpers that call a model.
With no iron to send through (after waiting a few seconds for a restarting one)
it answers 424 and when the provider still refuses the key it answers 401 (for
Google 400 `API_KEY_INVALID`), each as an error body in the providers' own
shape with words that name the fix, and with a type and status that Pi does not
retry: a retry waits for nothing. The 424 text starts with `key_proxy_down:`,
which is how the daemon names that failure to the browser (`turn_failure`);
Pi's own error text is never shown to the person otherwise. Keep it in step with the search loader's copy of the
iron address and CA reading.

The web-search source and device tests live in the public
`Open-Habitat/pi-web-search` repository. Raise its release URL in `package.json`
and regenerate `package-lock.json` with npm's `--package-lock-only
--ignore-scripts`; review the version, integrity digest and MIT licence, and
raise the required version in `internal/host/release_closure_linux.go` and its
fixture. The builder uses the npm lock's digest-verified bytes and records the
package under the npm component, with the upstream LICENSE; the loader above is
an `agent-launcher` file. Run upstream tests and plain-Pi git-package
installation, then the product closure tests and core build. Pin changes
require new core archives; never reuse an old core for that release.

The page-reader source and device tests live in the public
`Open-Habitat/pi-page-reader` repository, released and pinned in the npm lock
like web search. Keep its own dependency layout: the product's
`page-reader-loader.mjs` imports the installed package and pins it to the
host Chrome executable, minimum version and sandbox guidance. The loader
remains an `agent-launcher` file; the implementation and its licence belong to
the npm component. Test both plain-Pi package discovery and the built core's
loader when changing the pin, and keep the reader's own Playwright pin aligned
with core so it does not load an older nested copy.

Page reads never use the person's signed-in Chrome profile. A fresh process
and temporary profile per read also ensure the next call picks up apt browser
updates. Never fall back to a different browser or an unsandboxed one: an
untrusted renderer would run with the person's credentials. Only the read's
page context has a forwarding proxy, which refuses addresses on the host and
private networks unless the agent named one itself. A page must not be able to steer
the person's browser at a service that trusts the network position (another
account's dev server, a router, cloud metadata). Chromium's own Local Network
Access check is not enough, because it leaves top-level navigation alone.
Pages are rendered on the host, never by a hosted renderer, which would see
every URL a person's agents read.

Taskfleet and workmux are upstream release binaries, locked with their
LICENSE, the Cargo.lock they were released from and every crate's SPDX
licence; `scripts/rust-tool-lock.py` writes that record. Raising a pin means
regenerating it, and the build refuses a crate licence outside the allowlist
in `scripts/rust-tools-runtime.py` rather than shipping it. The versions the
release verifier accepts are `CoreAgentTools` in `internal/host`.
