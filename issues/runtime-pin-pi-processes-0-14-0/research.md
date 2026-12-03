Verdict: needs-work

# @aliou/pi-processes 0.10.9 → 0.14.0

Assessed 2026-12-03 against product revision `928a7ba0e22a893d82fc454ac8a3c3befe35d477`. Do not automatically raise this pin: the candidate is obtainable and its declared runtime requirements fit, but notification projection and interrupted-process reconstruction need adaptation. The existing shell-parser override also needs realignment. No pin or lock was changed by this research.

## 1. Installability, provenance and archive effects

### Runtime and dependency closure

Both versions require Node `>=22.19.0`; the actual core artifact lock pins **22.23.5** for both targets. The candidate requires Pi `>=1.4.0`; core pins **1.5.2**, whose bundled TUI **1.5.2** also meets the resolved UI helper's `>=1.5.0 <2` peer range. Typebox and the other Pi peers remain host-provided. This is compatible at the declared-engine/peer level, not proof of working integration. [U1, U2, U5; `runtime/core/{package.json,package-lock.json,artifact-lock.json}`]

The three direct dependency names are unchanged, but their ranges move:

| Dependency | 0.10.9 declaration | 0.14.0 declaration | Candidate scratch resolution |
| --- | --- | --- | --- |
| `@aliou/sh` | `^0.2.2` | `^0.4.0` | existing product override forces **0.3.4**; explicitly aligning it selects **0.4.0** |
| `@aliou/pi-utils-ui` | `^0.5.0` | `^0.6.0` | **0.6.1** |
| `@aliou/pi-utils-settings` | `^0.19.1` | `^0.24.0` | **0.24.2** |

A scratch copy of the core manifests successfully ran `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`. Merely changing the process pin **silently retains 0.3.4**. A second scratch resolution with the override set to 0.4.0 changed only the process package and these three helpers (settings moves from a nested package to the root). npm success therefore does not establish parser compatibility. The candidate's `src/utils/shell-utils.ts` explicitly understands the 0.4 AST's `AnsiC` and `LocaleStr` nodes, and the 0.13.6 release repairs stringification for that AST. Align both the core and device-fixture overrides rather than accepting an older parser outside the requested range. [U2, U3, U5; `runtime/core/package.json`; `internal/daemon/pi-device-test/package.json`]

### Behaviour changes relevant to this product

The published-source diff is not a mechanical maintenance update:

* **Notification identity changes:** 0.14.0 emits a visible `pi-processes:notification` plus a hidden `ad-process:notification` compatibility copy. Only the new message triggers the requested turn. This is not a simple rename with no legacy delivery. Habitat recognises only the old type; its saved-history projector deliberately suppresses messages with `display: false`. Consequently, the new visible message misses the structured process-card projection while the legacy copy cannot supply the visible saved-history card. Live event processing still sees the legacy copy, so live and reloaded views need explicit regression coverage. [U3, U6; `internal/daemon/{process_notification_linux.go,pi_events_linux.go,history_blocks_linux.go,history_block_read_linux.go}`]
* **Immediate completion is now a start result:** since 0.13.5, start waits up to 150 ms, returns a clean immediate exit as an already-finished process, and throws for an immediate failure. It suppresses the lifecycle notification for an outcome already reported at start. Habitat's JS `branchFacts` and Go branch scanner currently treat every qualifying successful start detail as an open process regardless of final status, awaiting a later notification. A synthetic completed-at-start result passed to the actual `branchFacts` returned `proc_abcd` in `open`; no notification will close it under the new upstream contract. Adapt both readers so a completed start does not become false interruption/catch-up evidence. [U3, U7; `internal/daemon/{process-extension.mjs,process_interrupted_linux.go}`]
* **Notification timing and shutdown:** context/ignore notifications persist without waking, turn notifications use Pi's steer path, and compaction buffers notifications until completion/failure. Shutdown records still-live processes and a subsequent start displays a non-waking `pi-processes:stopped` notice. These must coexist with Habitat's own restart/catch-up notices, without duplicate conclusions or extra wakes. [U3, U6, U8; `internal/daemon/{process_resume_native_linux_test.go,wake_linux.go,restart_linux.go}`]
* Other changes include project-settings trust enforcement, `PI_*` child environment injection, structured tool output, configurable tool exposure, process adoption, asynchronous bounded log writing, startup-watch capture, more accurate stop results, and change events for termination states/renames. Terminal log wrapping, paging and notification styling do not directly update the browser UI. [U3; published source diff U9]

### Licence and supply-chain observations

* Both process manifests declare **MIT**. Neither inspected process tarball supplies a root `LICENSE`; the builder already permits the package's SPDX metadata to serve as its licence record. UI/settings helpers remain MIT. The parser is **MIT AND BSD-3-Clause** both at the current overridden 0.3.4 and proposed 0.4.0; the latter's shipped `LICENSE` includes the upstream parser's BSD terms. No new licence family was found in the changed closure. No `bundledDependencies` or extra dependency packages were found for these helpers. This is a package-content check, not a legal opinion. [U1, U2, U5; `scripts/core-runtime-build.py`]
* Registry metadata reports the same maintainer list and repository for both versions; no identity details need copying into this report. 0.14.0 was published **2026-12-03 10:41:58.920 UTC**, so it is a same-day release with little soak time. `latest` was 0.14.0 when queried; neither inspected version is marked deprecated. No yanking or supersession was observed. [U1]
* Both downloaded tarballs matched their registry SHA-512 integrity values. Both registry ECDSA signatures were cryptographically verified using the matching public key from npm's key endpoint; both use key id `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. This authenticates registry metadata, not upstream correctness. [U1, U2, U10]
* Both versions advertise SLSA provenance. The candidate's fetched attestation contains an npm publish statement and a SLSA v1 statement, with the downloaded tarball's SHA-512 as subject. It names the expected repository, `.github/workflows/publish.yml`, GitHub-hosted Actions and commit **`0bf01bf99e511c472bf029f7c90c7a18b9cf3767`**, matching registry `gitHead`. The attestation envelope/certificate/transparency proof was **not independently cryptographically verified**; metadata presence and decoded subject matching must not be reported as full provenance verification. [U2, U11]
* The process package retains its conditional Husky `prepare` script; there is no new install/preinstall/postinstall hook. The resolved helpers have no such install hooks. The production builder runs `npm ci --ignore-scripts`, and research used the same restriction. No unexpected direct dependency, native addon, WASM file or per-target downloader was found in the four inspected candidate package archives. [U2, U5; `scripts/build-core-runtime.sh`]

### linux-amd64 and linux-arm64

The changed packages contain architecture-neutral JS/TS and metadata, not native modules or target-selected optional packages. Both targets use the same npm tarball bytes; the change introduces no target-specific download. This does **not** make the entire core architecture-neutral: its existing Node, browser, native tools and other npm platform packages still require separate native builds. [U2, U5; `scripts/build-core-runtime.sh`]

Measured process tarball sizes are **111,021 → 140,654 bytes** compressed (+29,633); registry unpacked sizes are **436,345 → 526,571 bytes** (+90,226), with **119 → 126 files**. With the aligned parser, the changed four-package unpacked-size sum grows by **267,305 bytes**: parser +110,556, UI +12,978, settings +53,545, processes +90,226. These are package measurements, **not** a measured core archive delta; archive compression, filesystem records and package placement affect the final result. No amd64 or arm64 core archive was built in this research. [U1, U2, U5]

## 2. Required bump work and proof

### Inputs and generated records

1. Update `runtime/core/package.json` and regenerate its `package-lock.json` with scripts disabled; align the parser override deliberately. Update **both** manifests in `internal/daemon/pi-device-test/` as well, so tests exercise the shipped candidate rather than 0.10.9.
2. Update the exact accepted versions for processes and the chosen parser in `internal/host/release_closure_linux.go` and the matching fixture in `release_closure_linux_test.go`. They currently enforce 0.10.9 and 0.3.4. Leaving them unchanged rejects an otherwise valid new archive.
3. Rebuild core archives for both architectures and regenerate their `artifact.json` component/file inventories, licence-file references, file/component SHA-256s, compressed/expanded sizes and archive digest. Generate fresh release manifests and their digest pins. Never reuse old core bytes after changing this npm input. [Product sources: `scripts/{core-runtime-build.py,build-core-runtime.sh}`, `docs/operations.md`, `TESTING.md`]
4. **Do not gratuitously regenerate unrelated locks.** `runtime/core/artifact-lock.json` contains Node and Rust tools, not this npm package; its existing upstream artifact SHA-256s remain unchanged. Rust Cargo/crate licence records, Go-tool notices and integration/profile pins do not change for this bump. `runtime/core/browser-lock.json` and `web/package-lock.json` have no dependency on this server-side extension. New core output digests are different from those unchanged input locks. [Same builder sources; `runtime/core/artifact-lock.json`]
5. The builder carries a fail-closed **Claude bridge** source patch (`runtime/core/bridge-patch.json`, `patch_bridge` in `scripts/core-runtime-build.py`), not a process-extension patch. Preserve its exact-once application. Adapt Habitat's own process consumers rather than silently patching upstream to disguise the new protocol. [Builder and companion sources]

### Focused acceptance after adaptation

* Add paired old/new notification fixtures: one visible card after reload, matching live events, correct completion identity, and no double processing of the hidden legacy mirror. Cover the existing bounded process projection/block-read path, not just displayed text.
* Add already-exited start fixtures to **both** branch readers; prove success and failure inside the startup window do not become interrupted-process evidence. Include running starts, reused IDs and explicit stop as counterexamples.
* Exercise real candidate Pi/processes through `TestProcessPinnedPiBridgeAndWake` and `TestProcessResumeCatchUpAcrossDaemonRestart`, including idle wake, compaction, shutdown notice, immediate exit, startup watch, high-output draining and termination timeout. Run the existing device tests (`node --test internal/daemon/pi-device-test/*.test.mjs`) after regenerating/installing the candidate fixture lock. A helper-only synthetic probe cannot replace these native checks.
* Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and the host area. Host coverage must include `TestReleaseClosure`, `TestReleasePlatformPackages`, `TestReleaseExecutableArchitecture` and `TestReleaseNPMLockCPU`. Run `python3 scripts/test-profile-runtime-build.py` for shared builder/target invariants.
* Build core separately with `scripts/build-core-runtime.sh --target linux-amd64 ...` and `--target linux-arm64 ...` on matching native builders, then run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` against each native build. Check generated licence membership and release-manifest closure.
* Run the focused browser `process-tray.spec.ts` and relevant `HistoryView` tests after notification adaptation. If a browser/wire addition is chosen, start with `contracts/v1/`, regenerate its readers and run contract drift checks. The integrated release still needs the ordinary clean gate; none of these research checks qualifies installation or distinct-UID operation. [Commands and scope: `TESTING.md`; named source/test paths above]

## 3. Product features touched

| Feature | Product paths and coupling |
| --- | --- |
| Agent background execution, process inventory, output, stop/clear and waiting indicators | `internal/daemon/recap_linux.go` loads the extension; `pi_rpc_linux.go` preserves its launch arguments; `process-extension.mjs` bridges `processes:*`; `processes_linux.go` projects inventory; `web/src/components/ProcessTray.tsx` renders it. |
| Process completion cards and stored conversation history | `process_notification_linux.go`, `pi_events_linux.go`, `history_blocks_linux.go`, `history_block_read_linux.go`; `web/src/app/HistoryView.tsx`. New notification identity must reach this projection. |
| Resume/catch-up, interrupted work and automatic wake | `process-extension.mjs` (`branchFacts`), `process_interrupted_linux.go`, `wake_linux.go`, `restart_linux.go`; completed-at-start changes the evidence these readers infer. |
| Turn restrictions and process settings | Companion tool-call enforcement in `process-extension.mjs`; upstream trusted project settings and exposure selection affect discovery/dispatch, so text-only and approval-mode checks must remain effective. |
| Runtime supply and acceptance | Core/fixture npm manifests, `scripts/core-runtime-build.py`, and `internal/host/release_closure_linux.go`. |

## 4. Optional capabilities — separate proposals, not bump scope

* **Move a foreground command into managed background execution.** Upstream 0.12 adds `ProcessManager.adopt` and `processes:command:adopt`. A Habitat action would need ownership-safe handoff of the actual detached child and its initial output, retained tool-result semantics and cancellation/approval tests. Do not create a second process registry. [U3, U9]
* **Smaller tool declarations and structured automation.** The candidate supplies `outputSchema`/`structuredContent` and configurable `direct`, `model-only`, `codemode`, `deferred` or `hidden` exposure. A product setting would need discoverability, session-restart semantics and checks that codemode/deferred invocation still obeys turn restrictions. Keep the upstream default `direct` in a compatibility bump. [U3, candidate `extensions/processes/{tools/index.ts,tools/schema.ts,config/types.ts}`]
* **More precise waiting UI.** The list protocol now includes remaining wake conditions and notifications include `sessionIdle`. Habitat could replace conservative inference with validated upstream facts, updating the browser contract/projection and testing watch exhaustion, context-only outcomes and idle-versus-active delivery. [U3, candidate `handlers/requests.ts` and notification handlers]
* **Structured stopped-process notice after restart.** Upstream stores names/commands and displays a non-waking notice on the next branch start. Decide whether to integrate this with the existing catch-up UI or retain a generic notice; any new projection must use the product's bounded command-preview treatment and avoid duplicate restart notices. [U8; companion and history paths above]

## 5. Conclusion and evidence limits

**needs-work**, not `hold`: no demonstrated registry, licence or platform blocker; the concrete blockers are product contract/behaviour adaptation and the parser override. Do the notification and branch-reader changes together with the pin, then prove the integrated candidate. Do not label a manifest-only change safe merely because npm resolves it.

Performed: registry/tarball/attestation retrieval with bounded network calls; full published-tree diff generation and focused source review; SHA-512 and registry-signature verification; two scratch-only lock resolutions; dependency metadata/archive inspection; synthetic execution of the actual `branchFacts` showing completed-at-start retained as open. The latter establishes a reader mismatch, not a full native restart reproduction. Full attestation verification, candidate native process tests, cross-architecture builds and browser checks remain unperformed. `python3 scripts/validate-project-view.py` passed (14 pages); `git diff --check` passed. No issue metadata was changed.

## Upstream source index

Sources were retrieved on 2026-12-03. Registry metadata and tarballs, rather than a moving README, determine the package contents.

* **U1:** [npm full registry metadata](https://registry.npmjs.org/@aliou%2fpi-processes), including both versions, release times and dist-tags.
* **U2:** Published archives: [0.10.9](https://registry.npmjs.org/@aliou/pi-processes/-/pi-processes-0.10.9.tgz), [0.14.0](https://registry.npmjs.org/@aliou/pi-processes/-/pi-processes-0.14.0.tgz); `package.json` in each.
* **U3:** [Candidate CHANGELOG.md](https://github.com/aliou/pi-processes/blob/0bf01bf99e511c472bf029f7c90c7a18b9cf3767/CHANGELOG.md), also included in the candidate archive.
* **U5:** Versioned npm metadata: [parser 0.3.4](https://registry.npmjs.org/@aliou%2fsh/0.3.4), [parser 0.4.0](https://registry.npmjs.org/@aliou%2fsh/0.4.0), [UI 0.5.1](https://registry.npmjs.org/@aliou%2fpi-utils-ui/0.5.1), [UI 0.6.1](https://registry.npmjs.org/@aliou%2fpi-utils-ui/0.6.1), [settings 0.19.2](https://registry.npmjs.org/@aliou%2fpi-utils-settings/0.19.2), [settings 0.24.2](https://registry.npmjs.org/@aliou%2fpi-utils-settings/0.24.2), and candidate tarballs linked by their `dist.tarball` fields.
* **U6:** [Candidate notification sender](https://github.com/aliou/pi-processes/blob/0bf01bf99e511c472bf029f7c90c7a18b9cf3767/extensions/processes/notification-sender.ts).
* **U7:** [Candidate start implementation](https://github.com/aliou/pi-processes/blob/0bf01bf99e511c472bf029f7c90c7a18b9cf3767/extensions/processes/tools/start/index.ts).
* **U8:** [Candidate stopped-notice implementation](https://github.com/aliou/pi-processes/blob/0bf01bf99e511c472bf029f7c90c7a18b9cf3767/extensions/processes/hooks/stopped-notice.ts).
* **U9:** [Source comparison](https://github.com/aliou/pi-processes/compare/550b2e9fe0a5e9ebb77612dfc2f672d4038161b4...0bf01bf99e511c472bf029f7c90c7a18b9cf3767); local recursive diff of U2 was used to inspect shipped files.
* **U10:** [npm registry signature keys](https://registry.npmjs.org/-/npm/v1/keys).
* **U11:** [Candidate npm attestations](https://registry.npmjs.org/-/npm/v1/attestations/@aliou%2fpi-processes@0.14.0).
