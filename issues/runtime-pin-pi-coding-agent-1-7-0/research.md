Verdict: needs-work

# Pi 1.5.2 → 1.7.0 runtime assessment

Assessed 2026-12-02 against product commit `fffc687e1a7d27e78ce0a4e79a6b877d2d607a40`.

**Recommendation:** take 1.7.0 in a small compatibility change, not the automatic mechanical bump. The new `--agent-dir` option needs integration with the runtime launcher's project-trust handling. Package availability, engines and the examined supply-chain evidence do not justify holding the upstream release. No product pins or locks were changed for this assessment.

## Sources and method

Primary upstream sources:

- **U1:** [npm registry metadata](https://registry.npmjs.org/@earendil-works%2fpi-coding-agent), including version records, publication times, dependencies, signatures and dist-tags.
- **U2:** Published npm tarballs [1.5.2](https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.5.2.tgz) and [1.7.0](https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.7.0.tgz). Both downloaded archives matched their registry SHA-512 integrity values. Their manifests, distributed code and changelog were examined.
- **U3:** [Upstream comparison](https://github.com/earendil-works/pi/compare/v1.5.2...v1.7.0), supplemented by full source archives for both tags: the GitHub compare API returned only 300 files, so it was not treated as the complete diff. Relevant source paths below are relative to that repository.
- **U4:** [1.7.0 changelog](https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/CHANGELOG.md), covering 1.6.0, 1.6.1 and 1.7.0.
- **U5:** [1.7.0 attestations](https://registry.npmjs.org/-/npm/v1/attestations/@earendil-works%2fpi-coding-agent@1.7.0) and [registry signing keys](https://registry.npmjs.org/-/npm/v1/keys).
- **U6:** [1.7.0 source](https://github.com/earendil-works/pi/tree/v1.7.0), specifically `packages/*/package.json`, `package-lock.json`, `LICENSE`, `scripts/build-coding-agent-bundle.mjs` and coding-agent files identified below.

Product sources are repository-relative paths at the assessed commit. A disposable copy of `runtime/core/package.json` and `package-lock.json` was changed to 1.7.0 and resolved with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`. It was then installed with scripts disabled and checked with `npm audit signatures`. This was investigation outside the repository, not a proposed checked-in lock.

## 1. Installability, compatibility and supply chain

### Availability and runtime requirements

The candidate was published **2026-11-27 16:58:41 UTC**, approximately five days before this assessment. The registry still identifies 1.7.0 as `latest`; its version record is available and has no deprecation marker. The previous pin was published November 10. Repository coordinates and the three-entry maintainer set are unchanged between the two version records. These observations are not an assertion that the publisher's accounts cannot be compromised. [U1]

Both coding-agent versions require Node `>=22.19.0`. The actual runtime lock pins **22.23.5**, for both architectures, not the 22.23.2 development prerequisite still mentioned in `TESTING.md`. All changed packages in the scratch resolution accept the runtime's Node. Candidate installation with scripts disabled and `dist/bundle/cli.js --version` succeeded on the available Node 22.23.2, printing `1.7.0`; this is not a native archive qualification on 22.23.5. Sources: U1/U2; `runtime/core/artifact-lock.json`, `scripts/build-core-runtime.sh`.

### Breaking and behavior changes

The declared upstream breaking changes are:

| Release | Change | Product consequence |
| --- | --- | --- |
| 1.6.0 | TUI component `render()` returns a readonly, potentially cached array | Extensions that mutate rendered arrays must copy them. No such use was found in the product's shipped companion extensions; user-installed extensions remain an upstream compatibility consideration. |
| 1.6.1 | `showCacheMissNotices` and its SettingsManager getters/setters replaced by per-notice settings | Upstream migrates the existing value. No product calls to the removed methods were found. Do not rewrite people's settings during the bump. |
| 1.7.0 | Install-report telemetry and its setting/API/environment switch removed | No product dependency on those removed APIs was found. This does not mean all analytics code disappeared: `pi-telemetry` remains a transitive package. |

Source: U4, checked against U6 settings-manager and extension type diffs and `internal/daemon/*.mjs`.

**Required adaptation:** upstream now recognizes `--agent-dir <dir>` before ordinary argument parsing and uses it to select Pi configuration. The product launcher has a separate pre-launch project-trust decision. Its handling must be aligned with the candidate's effective configuration selection, or conservatively defer that choice to Pi when the new option is present. Add synthetic compatibility coverage for alternate profiles, repeated options, missing values and the `--` boundary, preserving saved trust decisions. This is product behavior work rather than a version-constant replacement. Sources: U6 `packages/coding-agent/src/cli/agent-dir-arg.ts`, `src/main.ts`; product `runtime/core/agent-bin/pi`, `internal/daemon/project_trust_linux_test.go`. No cross-user boundary failure is asserted here.

Other relevant changes do not currently demonstrate a required wire-schema migration:

- `rpc-types.ts` is byte-identical across the source tags, but RPC session replacement now binds once and subscribes before `session_start`. Clients can consequently receive extension-generated entries that were previously lost. Diagnostics after replacement now reach stderr. Check event ordering and deduplication, not just TypeScript shapes.
- Bash output gains `fullOutputError`/`full_output_error`; full-output write failures preserve truncated output instead of crashing. `pi.exec` now returns shell-style signal exit codes. Abort produces results for not-yet-started calls.
- Find patterns containing `/` now match relative to the search directory; this is a native tool semantic change, not a product-side search implementation.
- Provider defaults/catalogs, retry classification, thinking levels, reasoning retention and prompt caching change. Existing explicit model choices should remain explicit; exercise model restoration and missing-model diagnostics rather than assuming old catalog snapshots.
- Session-manager changes fix large context construction and streamed JSONL reading. Its `_persist` implementation is unchanged in the examined diff, so the existing product persistence workaround is not made obsolete by this upgrade.

Sources: U3/U4/U6 `src/modes/rpc/rpc-mode.ts`, `src/core/session-manager.ts`, `src/core/tools/*`, `src/core/exec.ts`; product `internal/daemon/process-extension.mjs`, `pi_rpc_linux.go`, `pi_diagnostics_linux.go`.

### Dependencies, scripts and licences

Coding-agent adds no new direct dependency names: its Pi packages move together to 1.7.0 and `undici` moves 8.12.3 → 8.12.4. The upstream changelog attributes the latter to security fixes. The broader resolved graph also changes:

| Package/group | Scratch lock result | Declared licence |
| --- | --- | --- |
| Eight Pi packages, including schema and telemetry | 1.5.2 → 1.7.0 | MIT |
| `@google/genai` | 2.21.0 → 3.6.1 | Apache-2.0 |
| `openai` | 7.19.0 → 7.59.0 | Apache-2.0 |
| Nested `@aws-sdk/credential-provider-node` under pi-ai | Newly required, 3.972.82 | Apache-2.0 |
| `undici` | 8.12.3 → 8.12.4 | MIT |
| `@types/node`, `ws` | Resolution drift to 26.6.11 and 8.23.1 | MIT |

The AWS addition is visible in pi-ai's manifest and accompanies its provider/authentication work; it is not an unexplained installer payload. Review incidental lock drift instead of treating it as intrinsic to the Pi release. No packages were removed in this resolution. No newly changed package has an install-script flag or platform restriction. `protobufjs` retains its existing install script; the builder continues to disable scripts. Coding-agent has build/prepublish scripts, but no install lifecycle script. Sources: U1/U6 manifests and the scratch lock comparison; `scripts/build-core-runtime.sh`.

The top-level licence remains MIT. Upstream's root licence changes its copyright year and holder to the publishing company, not its permission terms. There are no changed licence declarations for common package paths between the two upstream lockfiles; newly added external packages in that source lock use permissive declarations. The examined changed installed dependencies retain MIT/Apache-2.0 declarations and, for the non-Pi packages, licence files. This is evidence against a newly introduced restrictive licence, not a legal opinion or a complete redistribution certification. [U2/U3/U6]

**Bundled-code caveat:** the CLI bundler inlines dependencies, leaves photon external and suppresses legal comments. The published Pi package roots do not contain standalone LICENSE/NOTICE files; the product currently records their manifest SPDX declarations as its fallback. That pre-existing treatment must not be mistaken for proof that every embedded dependency's notice obligation is fulfilled. Retain the actual upstream and dependency notices in the rebuilt closure and review the new Google/OpenAI/AWS bytes in particular. A full embedded-code notice audit was not performed. Sources: U2/U6 `scripts/build-coding-agent-bundle.mjs`; product `scripts/core-runtime-build.py`.

### Authenticity evidence

Both versions' registry signatures verified cryptographically against the fetched npm public key, and both tarballs matched registry SRI. For the scratch installed graph, `npm audit signatures` exited zero: **222 packages with verified registry signatures; 52 with verified attestations**. This does not imply that every dependency supplies provenance. [U1/U2/U5; executed npm audit]

The candidate's SLSA statement names `earendil-works/pi`, tag `v1.7.0`, workflow `.github/workflows/build-binaries.yml`, GitHub-hosted Actions and source commit **`fb0fe823539f6d04850f6e34748c01f01f212e1f`**. Its subject SHA-512 matches the downloaded package. Candidate SRI:

```text
sha512-opRelA1oqV/o+cByICMYU87oiHuICeCkghHMqsZsDwDz9F6qo8HFhoH4J/wZkr6tBeFor7ryOSwEmpZsusYrbA==
```

These checks authenticate the published artifact and its stated build origin, not absence of malicious or defective source. [U5]

### linux-amd64 and linux-arm64

The same architecture-neutral coding-agent npm tarball serves both targets. Compressed bytes increase **7,899,382 → 8,016,090** (+116,708); registry unpacked size increases **24,401,012 → 25,006,804** (+605,792). These are Pi-package sizes, not whole-runtime archive estimates. [U1/U2]

No new native addon, platform-specific package or target download appeared among the changed lock entries. Photon and QuickJS WASM dependencies remain at their previous versions. Existing Claude SDK per-platform optional binaries remain 0.3.321. Node, Chromium and Rust tool downloads retain their independent per-target pins. Both Linux runtime archives still require native builds on their respective architecture because the builder runs locked Node/npm. Their final sizes, executable startup and closure verification remain **unmeasured**, particularly arm64; do not infer them from an amd64 npm install. Sources: scratch lock diff; `runtime/core/artifact-lock.json`, `browser-lock.json`, `scripts/build-core-runtime.sh`, `docs/operations.md` runtime archive section.

## 2. What the bump must change and prove

### Inputs and generated records

1. Raise `runtime/core/package.json` and regenerate its `package-lock.json` with scripts disabled. Inspect all version/integrity/licence/engine changes. Raise the SDK fixture in `internal/daemon/pi-device-test/package.json` and regenerate that lock too, so tests exercise the shipped candidate.
2. Update the exact accepted Pi version in `internal/host/release_closure_linux.go` and its fixture, `internal/daemon/pi_runtime_linux.go` and its tests, and the six version-checking helpers: `pi_device_helper.mjs`, `pi_credentials_helper.mjs`, `pi_models_helper.mjs`, `recap_settings_helper.mjs`, `session_name_helper.mjs`, `context_detail_helper.mjs`. These are mechanical acceptance updates, not reasons by themselves for `needs-work`.
3. Adapt and test `runtime/core/agent-bin/pi` as described above. Review version-specific comments on parser/model behavior rather than replacing every occurrence of `1.5.2` blindly.
4. Rebuild both core archives. The builder regenerates retained package notices, component/file SHA-256 inventories, modes, sizes and `artifact.json`; generate a fresh release manifest and digest. An old core archive cannot represent the new npm closure.
5. **Do not regenerate unrelated inputs merely because Pi moved:** `artifact-lock.json` contains Node/Rust artifacts and their SHA-256s, not the Pi tarball; its Rust Cargo/licence records remain unchanged unless those tools change. `browser-lock.json`, optional-profile locks and `web/package-lock.json` need no Pi-only update. The web lock has no Pi package; its `^11.5.2` occurrence is an unrelated dependency range.
6. Carry `runtime/core/bridge-patch.json` unchanged unless independent evidence warrants a change. It patches `pi-claude-bridge` 0.12.0, not Pi. The core build must still apply it exactly once. Preserve page-reader/web-search loaders and the companion's turn-mode enforcement. Do not remove the session persistence workaround without its own native proof.

Sources: the named product files; `scripts/core-runtime-build.py`, `scripts/rust-tools-runtime.py`, `scripts/browser-runtime-build.py`, `TESTING.md`.

### Focused acceptance after implementation

- Run the pinned fixture suite: `node --test internal/daemon/pi-device-test/*.test.mjs` after installing the updated fixture. Pay particular attention to `turn-modes`, `bridge-tools`, `permission`, `session-write`, `rewind`, `turn-snapshots`, `notices`, `models`, `recap-settings`, and `process-extension` tests.
- Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and the corresponding `./internal/host` run. These cover startup version acceptance, credentials/catalog helpers, RPC/events, diagnostics, project trust and release closure. Extend `TestLauncherAppliesDaemonTrustRule` and `TestLauncherPinnedPiTrustsWorkspaceSkills` for candidate profile selection rather than relying on old cases alone.
- Build with `scripts/build-core-runtime.sh --target linux-amd64` and `--target linux-arm64`, each with a fresh absolute output directory on a native builder. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` for each output, then the documented complete manifest verification with its integration archive.
- Use `OH_PI_ARTIFACT_DIR=<archive-directory> ./scripts/test-real-pi-controller.sh` for native pinned-controller evidence. Exercise session startup/replacement, cancellation and extension lifecycle with the candidate. A fixture-only pass is not mapped-user runtime evidence.
- `python3 scripts/test-profile-runtime-build.py` checks target-lock consistency; it does not replace either native build. The integrated clean gate belongs to the conductor/release, not this report-only worker.

No candidate product test pass or archive qualification is claimed here. The repository's version guards deliberately still reject 1.7.0 until the compatibility change is made.

## 3. Product features affected

| Product feature | Product paths and upstream interaction |
| --- | --- |
| Browser conversations, cancel/retry and live tool events | `internal/daemon/pi_rpc_linux.go`, `pi_events_linux.go`, `pi_diagnostics_linux.go`, `process-extension.mjs`: changed lifecycle ordering, diagnostics, abort results and provider retries |
| Credentials, login and model selection | `pi_credentials_helper.mjs`, `pi_device_helper.mjs`, `pi_models_helper.mjs`, `model_observations_linux.go`: stored command-key status, provider catalog/defaults, thinking and cache behavior |
| History, rewind, recap and context display | `rewind-extension.mjs`, `recap-extension.mjs`, `context_detail_helper.mjs`, `session_name_helper.mjs`: JSONL/session behavior and SettingsManager/SDK compatibility |
| Approval and text-only turns, search and page reading | `process-extension.mjs`, `runtime/core/bridge-patch.json`, `page-reader-loader.mjs`: extensions and provider-side operations must continue to respect the product turn mode |
| Terminal Pi and worker launches | `runtime/core/agent-bin/pi`, `taskfleet-skills.mjs`, `internal/daemon/project_trust_linux.go`: CLI parsing, alternate configuration, project trust, extension discovery and upstream terminal changes |
| Installation and runtime acceptance | `internal/host/release_closure_linux.go`, `internal/daemon/pi_runtime_linux.go`, core builders: exact version and complete runtime closure |

The browser does not directly consume Pi's TUI rendering API. Most provider and tool fixes arrive through the native runtime, not a browser dependency bump. Sources: U3/U4 and the named paths.

## 4. New capabilities — proposals, not bump scope

1. **Typed dialog status:** upstream adds `blockedKind` for permission/question/login dialogs. Consider carrying that distinction through the companion, `contracts/v1/` and browser dialog rendering, with compatibility tests. Do not invent a new authority or approval policy from a presentation hint. [U4; U6 extension types]
2. **More actionable diagnostics and output-loss notices:** show newly available model/configuration diagnostics and `fullOutputError` where the existing native event projection does not already expose them. First trace current `pi_diagnostics_linux.go` and tool-result rendering; add a contract only for genuinely missing information. [U4; U6 RPC and bash diffs]
3. **Codemode decision/image models:** Radius image generation, image aspect/size arguments and decision-model response IDs could support image-generation workflows and better usage display. Before product support, specify credential handling, output delivery and approval/text-only enforcement: provider operations outside ordinary tool dispatch cannot silently inherit permission. [U4; `runtime/core/AGENTS.md`]
4. **Terminal program resume:** OSC 7577 could restore a terminal's native Pi session with its original restrictions. This is not browser conversation restoration. Any terminal integration needs explicit command validation, profile preservation and a decision about which terminal sessions are resumable; do not enable it as a side effect of the pin. [U4; U6 terminal setup documentation]

## 5. Verdict and evidence limits

**needs-work**, specifically launcher compatibility with the new profile-selection option plus the ordinary pin/lock/version-guard updates and validation. No evidence found warrants rejecting 1.7.0 as yanked, superseded or a new licence/supply-chain regression. The broader provider and RPC fixes make it worth pursuing, but they do not justify skipping native acceptance.

Executed for this assessment: registry/tarball/source comparisons; SHA-512 and registry-signature verification; disposable lock resolution and scripts-disabled install; npm signature/provenance audit (222/52); isolated CLI version smoke test. Both-target archive builds, complete bundled-notice certification, product fixture tests against adapted code and live provider requests were not run. Report validation: `python3 scripts/validate-project-view.py` passed (14 pages); `git diff --check` passed. No issue was filed and no scheduling change was made.
