Verdict: needs-work

# @aliou/pi-processes 0.10.9 → 0.13.9

Assessed 2026-12-02 against product commit `a24792dbf8f507642d5c5383e1bb7f3f0acf66e3`. **Do not auto-bump.** The candidate appears installable, but its immediate-exit contract breaks Habitat's reconstruction of unfinished processes. Update both history readers before adopting it, and replace the old shell-parser override. No upstream supply-chain or licence reason to reject the release was found in the checks below; this is a product-adaptation verdict, not a claim that upstream is defective.

## 1. Installability and upstream changes

### Requirements and dependency closure

The published candidate still requires Node `>=22.19.0`; core actually pins **22.23.5** for both targets in `runtime/core/artifact-lock.json`. The optional Pi coding-agent peer changes from `*` to `>=1.4.0`; Habitat's `1.5.2` satisfies it. Other optional peers remain host-provided Pi AI/TUI and typebox. There are no package-level OS/CPU restrictions, bundledDependencies, or optionalDependencies. [U1, U2; product: `runtime/core/package.json`, `runtime/core/artifact-lock.json`]

The three direct dependency names are unchanged, but their ranges advance:

| Dependency | Existing core lock | Candidate requirement | Scratch resolution |
| --- | --- | --- | --- |
| `@aliou/sh` | 0.3.4, forced override | `^0.4.0` | 0.4.0, explicitly pinned for the probe |
| `@aliou/pi-utils-ui` | 0.5.1 | `^0.6.0` | 0.6.1 |
| `@aliou/pi-utils-settings` | nested 0.19.2 | `^0.24.0` | 0.24.2, hoisted |

A scratch copy of `internal/daemon/pi-device-test/{package.json,package-lock.json}`, changing only the process version and parser override, successfully resolved with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`. Its lock changed only these four packages and removed the old nested settings package. This establishes dependency resolution, **not installation or execution of the candidate**. UI 0.6.1 requires optional Pi TUI `>=1.5.0 <2`; settings 0.24.2 requires optional Pi coding-agent `>=1.4.0 <2`; the pinned Pi satisfies both. The changed helpers introduce no runtime dependencies of their own. Re-resolve the complete core lock separately rather than copying the smaller fixture lock. [U1, U2, U5; product: both existing locks]

**The 0.3.4 override must not be carried blindly.** It forces a version outside the candidate's declared parser range. Upstream 0.13.6 specifically adapts word conversion to the 0.4.0 AST's `AnsiC` and `LocaleStr` nodes and throws for unknown parts. Recommend raising the exact override to 0.4.0 in both manifests and testing shell quoting/background interception, rather than silently retaining the unsupported combination. The closure verifier separately hard-codes 0.3.4 today. [U3, U4: `src/utils/shell-utils.ts`; product: `runtime/core/package.json`, `internal/daemon/pi-device-test/package.json`, `internal/host/release_closure_linux.go`]

### Behaviour changes that matter

The changelog and extracted published-source diff show these material changes, beyond terminal rendering fixes:

- **0.13.5 introduces a 150 ms start grace window.** An already-successful process is returned as an ended `action: "start"` result; an immediate failure throws a tool error. A lifecycle end already reported by start no longer emits a separate end notification. 0.13.9 also catches startup-window log matches and fixes stop's clean-exit handling. This is the blocking Habitat mismatch described below.
- Notification delivery changed across 0.11.2–0.13.4. The final candidate persists non-turn notifications at Pi's safe tool boundary, holds notifications through compaction (including failure), and uses steer for turn notifications, including idle wakes. Intermediate versions' user-message wake workaround is gone. Test the final candidate with Pi 1.5.2, not those intermediate implementations.
- Project settings now require Pi project trust. An untrusted project's shell override and background-command interception settings are ignored, and its settings file is not modified. This is intentional upstream behaviour that must be covered in Habitat's runtime startup tests; do not restore untrusted configuration access.
- Structured tool output, child adoption, session `PI_*` environment propagation, configurable tool exposure, additive `wake` list metadata and `sessionIdle` notification details were added. Renames now emit changed reason `updated`, not `cleared`. Habitat's changed-event listener ignores the reason, so that rename correction itself needs no adaptation.
- Internal module paths moved (`src/protocol` → `extensions/shared/protocol`; `src/get-manager.ts` removed). Habitat loads the unchanged `extensions/processes/index.ts` entry and uses event channels rather than those deep imports. No affected product deep import was found. [U3, U4; product: `internal/daemon/recap_linux.go`, `process-extension.mjs`, `pi_rpc_linux.go`]

### Supply chain, licensing and age

Registry observation on December 2: `latest` is **0.13.9**, published **2026-11-26T17:32:10.405Z**, approximately six days old; neither inspected version is marked deprecated. The older 0.10.9 was published August 12. Repository identity and the two versions' maintainer lists match. This compares published metadata, not a complete account-access or ownership audit. [U1, U2]

Both tarballs' bytes matched their published SHA-512 SRI. Both registry signatures verified cryptographically with the matching key from npm's key endpoint. The candidate integrity is:

```text
sha512-hPTWmgDGs2K71j1z9jzPen+RzWItvXeGBfCoUu3bb2dxH+8zDsmlnAVR3TLbTuOCKOrM/Qb2J16kBbmCS9xw1g==
```

Both versions advertise SLSA v1 provenance. The candidate attestation endpoint returned publish and provenance statements; their subject digest matches the downloaded archive. The provenance names the same repository, `.github/workflows/publish.yml` on `main`, GitHub-hosted Actions, and commit `27e981ed7ae8b69824776cc2e555c955371dd0fa` (also registry `gitHead`). **The Sigstore certificate/transparency chain was not independently verified**; decoded matching provenance is not that verification. No maintainer/repository switch or unexplained dependency addition appeared in this comparison. [U1, U2, U6, U7]

The package's scripts are unchanged: no preinstall/install/postinstall; `prepare` remains the Git-only Husky setup. The changed helper packages have development scripts but no install lifecycle scripts. Core's builder runs `npm ci --omit=dev --ignore-scripts`; do not enable scripts to perform this bump. [U1, U2, U5; product: `scripts/build-core-runtime.sh`]

Licence declarations remain MIT for pi-processes and its UI/settings helpers, and `MIT AND BSD-3-Clause` for the parser. The parser tarball includes both licence texts, including the ported parser's BSD notice; retain the complete file. UI/settings tarballs contain no standalone licence file; the existing builder retains their package metadata as the SPDX licence record. No new bundled npm dependency or native binary was found in these tarballs. This is a closure/declaration review, not a legal opinion or a vulnerability audit of the unchanged full Pi graph. [U1, U2, U5; product: `scripts/core-runtime-build.py`]

### Both archive targets and sizes

The changed packages contain TypeScript/JavaScript/data, no `.node`, `.so` or `.wasm` payloads, and no per-target downloader or CPU/OS selection. Thus this delta introduces no additional architecture-specific binary requirement for either **linux-amd64** or **linux-arm64**; existing Pi native optional packages and Chromium still require the normal target-specific build verification. [Published tarballs U2/U5; product: `scripts/build-core-runtime.sh`, `TESTING.md`]

| Download | Compressed bytes | Unpacked bytes (registry) |
| --- | ---: | ---: |
| pi-processes 0.10.9 | 111,021 | 436,345 |
| pi-processes 0.13.9 | 137,867 | 513,863 |
| sh 0.4.0 | 106,805 | 425,280 |
| pi-utils-ui 0.6.1 | 20,678 | 86,608 |
| pi-utils-settings 0.24.2 | 68,588 | 281,252 |

The main package grows 26,846 compressed / 77,518 unpacked bytes, from 119 to 123 files (including the newly shipped changelog). These are measured npm downloads and registry unpacked sizes, **not an estimate of final core archive growth**: deduplication, helper replacements and archive compression must be measured by rebuilding each target. Neither target archive was built in this research run. [U1, U2, U5]

## 2. Required product work and verification

### Confirmed blocker: completed starts become phantom interrupted work

`internal/daemon/process-extension.mjs:branchFacts` and `internal/daemon/process_interrupted_linux.go:scanBranch` treat every `details.action == "start"` with an ID/start time as open until a separate end notification or successful stop appears. Neither checks the returned process status. Candidate `executeStart` returns the ended process on clean immediate exit and calls `markStartReported`; the notifications service suppresses that separate end. Consequently an already-finished `true`/fast check can later be described as interrupted when Pi stops, and the stored waking intent can feed inappropriate restart catch-up/wake decisions. [U4: `extensions/processes/tools/start/index.ts`, `notifications/registry.ts`, `notifications/service.ts`; product: the two history readers and `internal/daemon/wake_linux.go`]

A dependency-free Node probe imported the production `branchFacts` and supplied this synthetic candidate-shaped tool-result detail:

```json
{"action":"start","process":{"id":"proc_ab12","name":"quick","command":"true","startTime":1,"status":"exited","success":true,"exitCode":0},"notify":{"onSuccess":"turn","onFailure":"turn"}}
```

**Observed:** `branchFacts(...).open` still contains `proc_ab12` with `wakes: true`. This confirms the consumer bug for the new shape; it is not a native execution of upstream's startup grace window. The Go reader has the same missing status branch by inspection. Adapt both readers to retire/ignore an already-terminal start while preserving live starts, reused-ID handling and old histories. Add native fast-success, fast-failure, delayed-success and restart cases; assert that a completed start is never resurrected as interrupted or as a lost wait.

### Records to change when implementation is scheduled

1. Raise `runtime/core/package.json` and `internal/daemon/pi-device-test/package.json`, align the parser override, and regenerate both adjacent `package-lock.json` files with scripts disabled. Inspect changed package versions, peers, integrity and licence records; avoid unrelated dependency churn.
2. Change accepted pi-processes **and parser** versions in `internal/host/release_closure_linux.go` and its fixture `release_closure_linux_test.go`. Update any deliberately version-specific process-settings fixture only if its assertion needs the new version; a historic package spec used to test duplicate detection is not a runtime pin.
3. There is **no pi-processes source patch** in the core builder. Preserve `runtime/core/bridge-patch.json`: it patches the unchanged Claude bridge and must still apply exactly once. No reason to modify it for this bump was found.
4. **Do not regenerate unrelated artifact-lock SHA-256s.** `runtime/core/artifact-lock.json` pins Node and Rust tools, not this npm package; Node/tool URLs, tool Cargo.lock/crate/SPDX records, profile locks and `browser-lock.json` stay unchanged. `web/package-lock.json` is likewise unrelated. The npm lock's SHA-512 is the package download pin.
5. Rebuild core archives for both native targets. `scripts/core-runtime-build.py` regenerates package/notice ownership, component and file SHA-256s, archive size/digest and `artifact.json`; retain parser notices and helper SPDX metadata. Regenerate the release manifest/digest against the new archives. Do not hand-edit old inventory records or reuse an old core archive. [Product: build scripts, host closure verifier; `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”]

### Focused acceptance after adaptation (not run here)

- Run Node device tests for `process-extension.test.mjs` and `wait-reminder.test.mjs`, extending them with terminal-start history cases, plus relevant turn-mode/approval cases. Ensure a process call through codemode still reaches approval/text-only enforcement; keep exposure at its default unless separately designed.
- Run `scripts/test-focused.sh --area go --go-package ./internal/daemon` with the newly pinned fixture dependencies. In particular retain `TestProcessPinnedPiBridgeAndWake`, `TestProcessResumeCatchUpAcrossDaemonRestart`, interrupted-history tests, stop/reused-ID fencing and notification projection coverage. Add explicit context-message/tool-boundary, compaction, idle-wake prompt, startup-watch and trusted/untrusted-project cases where existing tests do not distinguish these changes.
- Run `scripts/test-focused.sh --area go --go-package ./internal/host`, including `TestReleaseClosure`, and `python3 scripts/test-profile-runtime-build.py`. Build core on each native target; run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` and complete manifest verification. These establish archive closure; they do not prove installed-user isolation.
- Run the focused browser `process-tray.spec.ts` through `scripts/test-focused.sh --area browser --spec process-tray.spec.ts` plus HistoryView's process-notification unit cases. Require stopped/completed rows and notifications to remain accurate. For changes to process authority, also use the existing distinct-UID process fixture rather than treating browser mocks as isolation evidence. [Product: `TESTING.md`, named test files]

## 3. Product features touched

| Feature | Product paths |
| --- | --- |
| Loading native background-process tools and preventing duplicate user extensions | `internal/daemon/recap_linux.go`, `pi_rpc_linux.go` |
| Process list, output, stop/clear, live hints and Taskfleet wait associations | `internal/daemon/process-extension.mjs`, `processes_linux.go`, `web/src/components/ProcessTray.tsx` |
| Restart catch-up, interrupted-process reconstruction, waiting/wake decisions | `internal/daemon/process_interrupted_linux.go`, `wake_linux.go`, `process-extension.mjs` |
| Persisted process notices and safe history rendering | `internal/daemon/processes_linux.go`, `web/src/app/HistoryView.tsx` |
| Approval/text-only dispatch for process actions, including indirect calls | `internal/daemon/process-extension.mjs` |
| Runtime acceptance and redistribution inventory | `internal/host/release_closure_linux.go`, `scripts/core-runtime-build.py` |

These are product source references, not claims that upstream terminal panels become browser features automatically.

## 4. New capabilities — proposals, not bump scope

1. **More accurate “will wake the agent” state.** Upstream list replies now include resolved exit attentions and watches with fired state; persisted notifications identify idle delivery. Habitat's `wakes()` still reconstructs exit policy from history and explicitly returns unknown for unobservable watches. A follow-up could consume `wake` metadata and `sessionIdle`, retain an old-history fallback and add typed projection/browser tests. This is the most directly useful follow-up. [U3/U4; product: `process-extension.mjs:wakes`, `processes_linux.go`, `ProcessTray.tsx`]
2. **Move a long-running foreground command into the process manager.** Upstream's `processes:command:adopt` can accept a detached child with piped stdio and initial output. Habitat would need an explicitly designed bash handover, preserving output, cancellation, approval and process ownership; the API does not automatically implement a browser “background this” action. [U3/U4: `handlers/commands.ts`, `src/manager/index.ts`]
3. **Typed codemode process results and selective tool exposure.** Structured output can eliminate parsing of text previews; output selection arrays are bounded and do not persist in history. Deferred/codemode exposure can reduce declaration cost but needs tool discovery, permission and history coverage before changing defaults. No browser contract change is needed merely to retain today's direct exposure. [U3/U4: tool schemas and registration]
4. **Browser log-view improvements.** Upstream adds soft wrapping, page/half-page scrolling and mouse interactions to its TUI. Browser equivalents require separate `ProcessTray` UI work; shipping the npm package alone does not provide them. [U3; product: `ProcessTray.tsx`]

## 5. Evidence and limits

Completed: registry metadata comparison; extraction and recursive diff of both integrity-verified published tarballs; registry-signature verification; candidate provenance payload/digest inspection; changed-helper tarball and licence inspection; isolated fixture lock resolution; production `branchFacts` synthetic regression probe. No pins, locks or production code were changed. No native candidate session, complete core install, arm64/amd64 archive build, Sigstore-chain verification or complete dependency vulnerability audit was performed. `python3 scripts/validate-project-view.py` passed (14 pages); `git diff --check` passed. These validate the report, not candidate runtime compatibility.

The recommendation is **needs-work**, specifically for the confirmed terminal-start history mismatch and the incompatible retained parser override. Additive capabilities are not prerequisites and should remain separate proposals. No parent decision was needed to classify this research result.

## Sources

Registry and published artifacts were fetched directly with bounded network requests. Versioned upstream source links below identify the candidate's published commit; registry tarballs, not current main, supplied the actual diff.

- **U1:** [Full npm metadata and release times](https://registry.npmjs.org/@aliou%2fpi-processes), [0.10.9 metadata](https://registry.npmjs.org/@aliou%2fpi-processes/0.10.9).
- **U2:** [0.13.9 metadata](https://registry.npmjs.org/@aliou%2fpi-processes/0.13.9), [old tarball](https://registry.npmjs.org/@aliou/pi-processes/-/pi-processes-0.10.9.tgz), [candidate tarball](https://registry.npmjs.org/@aliou/pi-processes/-/pi-processes-0.13.9.tgz).
- **U3:** [Candidate changelog](https://github.com/aliou/pi-processes/blob/27e981ed7ae8b69824776cc2e555c955371dd0fa/CHANGELOG.md). Summarized above; the full changelog ships in the candidate tarball.
- **U4:** [Candidate source tree](https://github.com/aliou/pi-processes/tree/27e981ed7ae8b69824776cc2e555c955371dd0fa), [published-commit comparison](https://github.com/aliou/pi-processes/compare/550b2e9fe0a5e9ebb77612dfc2f672d4038161b4...27e981ed7ae8b69824776cc2e555c955371dd0fa). Specific source-relative paths accompany findings above.
- **U5:** Dependency metadata, including tarball URLs: [sh 0.4.0](https://registry.npmjs.org/@aliou%2fsh/0.4.0), [UI 0.6.1](https://registry.npmjs.org/@aliou%2fpi-utils-ui/0.6.1), [settings 0.24.2](https://registry.npmjs.org/@aliou%2fpi-utils-settings/0.24.2).
- **U6:** [Candidate npm attestations](https://registry.npmjs.org/-/npm/v1/attestations/@aliou%2fpi-processes@0.13.9).
- **U7:** [npm registry signature keys](https://registry.npmjs.org/-/npm/v1/keys).
