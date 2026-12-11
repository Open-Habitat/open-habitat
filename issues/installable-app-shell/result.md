# Installable app shell: result

Built per the done criteria. Client plus two header lines in the gateway; no daemon or contract change.

## What it does

- `web/worker/shell-worker.js`, built into `/sw.js` by `web/scripts/shell-worker.mjs`, and `web/public/manifest.webmanifest` (standalone, scope `/`, the product mark as an SVG icon). `index.html` links the manifest; `src/app/shellWorker.ts` registers the worker after load in a production build only.
- The worker answers three things and nothing else: a navigation to a shell route (network first; the precached shell only when the fetch fails, takes more than 4 s, or the gateway answers 502 to 504), a content-hashed file under `/assets/` (cache first, fetched without credentials), and the two unhashed bootstrap scripts (network first). It never calls `respondWith` for `/api`, `/auth`, the event stream, writes, ranges, another origin (view and editor origins) or the page's own `bundleRelease` poll of `/` (an ordinary fetch, not a navigation).
- The precache list is read from the built `index.html` (entry script, preloads, stylesheets, icon, bootstrap scripts), and the worker's version hashes that list, the bootstrap scripts' bytes and the worker's own code. A hand-kept list would be the fragile part; this needed only a 70-line plugin, no new dependency. Install fails (and the previous worker stays) when any file is not a plain 200 from the host itself, is HTML where a build file belongs (a captive portal), or when the shell it fetches names a file outside the list (a newer deploy). A new worker takes over at once and deletes the previous build's caches.
- Newer bundle: the cached shell is served only when the host did not answer in time, and the page's `bundleRelease` check bypasses the worker, so a page opened from the cached shell still reports a newer bundle through the existing banner; there is no second prompt. The gateway serves `sw.js` and `manifest.webmanifest` with `Cache-Control: no-cache` (Go test added).
- Offline page: with no connection (or no snapshot) the failed landing now also lists, for the conversation in the address, the messages waiting in the outbox (with Edit, which moves the text to the draft, and Cancel) and the unfinished draft, from local storage under the identity last seen on the device (`src/app/lastSeen.ts`, `OfflineWork.tsx`). It recovers by itself through the existing landing retry (the `online` event and the countdown). "Last seen" is written when the host's session read names the identity, and wiped by `clearPerson` (sign-out, 401, session change); another identity replacing it also removes the previous person's outbox and tab drafts.
- `web/AGENTS.md` and `TESTING.md` state the rules.

## Verification

- `./scripts/test-focused.sh --area web`: 298 files, 2555 tests, biome and tsc clean (new: `shellWorker.test.ts` 16 tests of the worker's routing and install rules against a fake scope and of the build plugin; `lastSeen.test.ts`).
- `--area go --go-package ./internal/gateway`: passes (new `TestShellWorkerFilesRevalidate`).
- Browser, `OH_BROWSER_WORKERS` 2 to 3: new `app-shell.spec.ts` (7: offline reload shows waiting words and draft and recovers by itself with the message sent once; cancel and edit from the offline page; sign-out wipes last-seen and outbox; only static files in the cache and no `/api`, `/auth` or stream request from the worker; a newer bundle is still noticed with the worker in control; Chromium reports no installability errors; another person's last-seen words are gone once the session names who is signed in); `loading-landing`, `offline-outbox`, `connection-notice`, `server-version-reload`, `reconnect-recovery` pass.
- The new specs did not run against the code before the change, so "fails before" holds by construction only (no worker, no `/sw.js`, no offline landing content).
- Not run: the whole browser suite and the clean gate (not asked), a real phone or desktop install through the browser's own prompt (only Chromium's installability check), WebKit/Firefox, a lossy real network. A phone's home-screen icon may need a PNG (see decisions).

## Review

Level chosen: independent `/llm-review` at critical rigor, scoped to "can the worker serve stale or another person's content" and "does it intercept anything with authority", because the change adds a cache and a local record of a person's identity next to an authorization boundary. Finder `gpt-6-astra` (other provider than the author), local checks by me, verifier `claude-fable-5-2` on the revised diff; two model calls. `/assess-findings` was not run as the skill (no `history/` artifact); the axes applied inline. Raw output: `/var/tmp/agent-keep/installable-app-shell/`.

| Finding | Verdict | Outcome |
|---|---|---|
| Last-seen identity reconciled only after a successful snapshot, so a page whose session read names person B but whose next read fails shows A's waiting words | confirmed (reachable: `/link` and `/setup` sign in without the app mounted) | fixed; the verifier showed my first fix (in `bind`) still missed it when the Pi-status read fails, so it now runs on the session read itself; spec |
| Offline draft state survives a change of identity (state set once, no key) | confirmed as mechanism, narrow reach | fixed: keyed by identity and conversation |
| `/assets` entries stored from a credentialed fetch rely on the gateway giving the same bytes to everyone | accepted as a hardening that costs one option | fixed: fetched with `credentials: "omit"` |
| Worker comment claimed the shell is never served while the host answers; a host slower than 4 s gets it | confirmed (comment) | comment corrected; the page's own check still reports newer |
| Worker-only change reused the cache name | confirmed | worker source is part of the version |

No finding left open; nothing filed. Residual by design: with no answer from the host at all, the page shows whoever was last seen on the device even if that session has since expired (online it ends at the 401 path and is wiped). Nothing exercises the component key in a spec (the mechanism is trivial and reviewed).

## Decisions for later review

- **A hand-written worker, plus a small build plugin for the precache list.** Alternatives: a hand-kept list, workbox/vite-plugin-pwa. Why: the list must follow the hashed names of every build or an install breaks; reading it from `index.html` removes that, and a PWA library is a dependency for forty lines.
- **Precache the shell's own files only; hashed lazy chunks are cached when first used.** Alternative: precache all of `assets/` (about 14 MB, mostly PDF, diagram and editor chunks). Why: offline reload needs the shell and what the person has opened; the rest would be downloaded on every deploy for nobody.
- **The offline page is the failed landing with the person's waiting words and draft, not the conversation view.** Alternative: render the full conversation view without a snapshot. Why: that view depends on the snapshot, identity and stream throughout; building a snapshot-less mode is a much larger change, and the stated need (see my own words, recover by itself) is met. Edit and Cancel are offered because the person may want their text back.
- **Static caches are not cleared on sign-out.** The item's earlier investigation proposed it; they hold the same bytes for every person, so there is nothing to clear, while the local identity record and outbox are cleared.
- **A new worker activates at once (`skipWaiting`).** Alternative: wait for all tabs to close. Why: a single always-open tab (an installed app) would otherwise keep the old build's offline shell indefinitely; navigations are network-first anyway and the existing newer-bundle banner stays the way to the new bundle.
- **Fallback also on 502/503/504.** Alternative: only on network failure. Why: a gateway restarting behind a proxy is the same situation to the person, and the shell's own retry beats an error page.
- **4 s navigation wait.** In-flight Wi-Fi stalls rather than fails; the existing connection probe uses 5 s. A slow but working host (4 s to 10 s) gets the cached shell and the newer-bundle banner then names the difference.
- **Only routes the app opens alone get the offline shell.** `/link`, `/setup`, `/view`, `/offer`, `/new/…` and `/n/…` need the host (a code to redeem, an offer, a view origin) and keep the browser's own error.
- **The icon is the existing SVG mark (`sizes: any`), no PNGs and no maskable variant.** Alternative: generate PNG icons. Why: binary images were not to be committed; Chromium accepts the SVG for installability. A phone's home screen may show a plain tile (iOS ignores manifest icons without `apple-touch-icon`); a PNG set is a small follow-up if Jari wants it.
- **Automated browsers register the worker only on `nah:shell-worker=on`.** Alternative: Playwright's `serviceWorkers: "block"` (it logs a console error that other specs assert absent). Why: keeps the worker off for every other spec without touching them.
- **`app-shell.spec.ts` launches Chromium with `--ignore-certificate-errors`.** Chromium refuses a worker script over the synthetic host's self-signed certificate even with `ignoreHTTPSErrors`.
