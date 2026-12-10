# Google AI Ultra plan sign-in: implemented, waiting for a real sign-in

Pi 1.9.0's `/login google-ai-ultra` is offered where Habitat offers the other subscriptions: a **Google AI Ultra -tilaus** row in Settings › Tekoäly › Tilaukset, the sign-in window over a conversation whose Google sign-in Google ended, and `agent google-login create|show|update|delete`. The plan's four Gemini models (Hydrogen, Neon, Carbon, 3.5 Flash-Lite) appear in the default-model chooser, the composer's picker and `agent model`/`agent conversation` as provider `google-ai-ultra`, in the picker's subscription group. Nothing was signed in with a real Google account; the maintainer does that.

## How it works

Pi owns the OAuth flow and its credential (`~/.pi/agent/auth.json`, DPoP-bound, refreshed by Pi). Its callback server listens on the server's own loopback, which the person's browser cannot reach, so Pi's manual-paste path is used: the row shows Google's authorization link; after signing in, the browser tries `http://127.0.0.1:<port>/oauth2callback?code=…` and shows an error page, and the person pastes that address back. The daemon (`internal/daemon/google_login_linux.go`, with the static helper `pi_google_login_helper.mjs`) holds an expiring per-session lease as the Claude sign-in does, checks that the authorization URL is Google's and that the pasted address is this attempt's own loopback address and state, and relays it on the helper's stdin. Tokens never reach the daemon, gateway or browser. A stored plan sign-in also counts as a usable AI account for the onboarding gate and as the default's fallback after a key is removed.

Google ends the sign-in after 7 days; Pi then words the failure "…sign-in is no longer valid", which is recognised as a refusal the person can repair (row state, composer warning, sign-in window). The row also says that Google may log and review requests on the plan (Unpaid Services terms).

## Verification

- Pi's **real** Google login runs offline in tests against a synthetic token endpoint (`internal/daemon/pi-device-test/google-fetch-stub.mjs`, preloaded with `node --import`): `TestGoogleLoginRelaysRedirectAndPiStoresCredential` drives start, ownership (foreign session, stale attempt), refusal of a wrong host, port, path, state, scheme and newline, a single accepted paste, completion, the credential Pi stored (mode, shape, absent from every reply), the four Gemini models in the catalog, Pi status `usable`, sign-out re-read, cancel and a symlinked store. `TestGoogleAuthorizationURLRejectsRedirects` covers the authorization URL.
- Playwright `@account-settings Google AI Ultra plan sign-in through Pi brings the Gemini models` runs the same through the browser host and gateway: the link, rejection of a non-loopback address in the field, the paste, `completed`, no tokens in the read, the provider segment and four model radios. The existing sign-in, picker and layout specs ran alongside; one expectation changed for the new connect link.
- Vitest: whole web suite (289 files, 2,482 tests), biome and tsc clean; `GoogleSignIn.test.tsx` covers the paste, erasure of the address, rejection, window start and the refused row.
- Contracts (`google-login.schema.json`, `google-login-code.schema.json`, the provider enums) validated and regenerated; CLI parsing and gateway routing tests extended.
- `scripts/test-focused.sh` on the final tree: `--area go` for `./internal/daemon`, `./internal/gateway` and `./internal/cli` and `--area contracts` all passed; the browser run above was 37/37 (`--spec account-settings`, `settings-model-picker`, `model-picker-one-list`, `ai-sign-in-window`, `provider-login-layout`, `OH_BROWSER_WORKERS=2`). `go vet ./internal/... ./test/... ./cmd/...` and `gofmt` are clean.

Evidence logs are outside the repository in `/var/tmp/agent-keep/google-ai-subscription/`.

### Review

The change touches credential handling and the browser/daemon contract, so it had an independent `/llm-review` (critical rigor, one finder, `claude-fable-5-2`; both GPT models were unavailable through Codex on the host). Of four should-fix candidates, all four held against the code and were fixed: a refused paste left the field gone behind a waiting spinner; the lease stayed owned by a cancelled or failed attempt (blocking another browser and hiding a stored sign-in) for 10 minutes; `Pdeathsig` on the helper can fire when Go retires the thread that forked it; and the paste schema rejected the unencoded `/` and `:` Google leaves in a real redirect. Ownership races, stale goroutines, stdin injection, loopback exposure, secret leakage and the three older helper changes were checked and came out clean. No verifier second model was called (no must-fix candidates survived). The triage was done inline on the assess-findings axes; the skill's JSON artifact was not produced.

## Not verified

A real Google sign-in, a real model reply on a Gemini model, quota exhaustion and the 7-day end; a conversation on a Gemini model through the real Pi controller (`scripts/test-real-pi-controller.sh` needs the native archives); Pro plans (Pi supports only the Ultra plan); the sign-in window variant end to end in a browser (it is unit-tested; the browser spec covers the Settings row).

## Decisions for later review

- **Provider id `google-ai-ultra`, Pi's own, in every provider enum** (contracts, CLI, picker). Alternative: a Habitat name; rejected, every other provider uses Pi's id.
- **The person pastes the redirect address.** Alternatives: expose Pi's loopback callback through the gateway (a listener per attempt reachable from outside the user's boundary, rejected), or run Antigravity/ACP as research.md recommended (replaced by the maintainer's decision). The cost is a visible extra step; the text explains the expected error page.
- **No default model is set at sign-in.** The Claude sign-in initializes a default because Pi has none for extension providers; Pi has native defaults for `google-ai-ultra` (Hydrogen) and falls back to it when it is the only available provider. Alternative: set Hydrogen as the default when the person has none.
- **The row is a Settings/window option only.** The onboarding AI step and the administrator's `ai_account.offer` choices still list only ChatGPT, Claude and keys; a new person signs in to Google from Settings afterwards. Alternative: an onboarding offer, which also changes the site-onboarding contract.
- **A plan sign-in counts as a usable AI account** for the onboarding gate, as a key does. Alternative: not counting it, which would keep a Google-only person in onboarding.
- **Row text states the Unpaid Services logging.** Pi shows the same notice during its own login; omitting it would hide it from a person who never sees Pi's terminal.
- **`Pdeathsig` is not set on the helper** (it is on the Claude CLI child, which has the same exposure; left alone as outside this change).
- **Closed the Pi pin issues as `done`/`obsolete`**, see the pin issue's result.
