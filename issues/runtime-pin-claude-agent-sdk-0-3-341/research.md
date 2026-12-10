Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.341

Research date: 2026-12-10. Repository baseline: `39c12d45e`.

**Do not apply a root-only SDK bump.** The shipped `pi-claude-bridge@0.12.0` requires exactly `0.3.321`. A scratch regeneration of the actual core lock with only the root SDK pin changed installs `0.3.341` at the root and **another SDK at `pi-claude-bridge/node_modules`, still at `0.3.321`**. The bridge therefore keeps using the old SDK and executable, while the product's login path uses the new root executable. This is a demonstrated dependency-resolution problem, not an upstream regression allegation. Resolve the bridge dependency deliberately and qualify the resulting single SDK before scheduling the bump. [P1, P3, U3]

## 1. Installability and upstream changes

### Runtime and dependency requirements

Both package manifests require Node `>=18.14.0`; core actually pins **22.23.5** in `runtime/core/artifact-lock.json`, so no Node change is required. Both have no ordinary dependencies or lifecycle scripts. Peer requirements remain `@anthropic-ai/sdk >=0.93.0`, `@modelcontextprotocol/sdk ^1.29.0`, and `zod ^4.0.0`. The same eight optional platform packages advance in lockstep. The SDK's TypeScript declarations require TypeScript 5.0+; this is not a new requirement. The main package now has 31 rather than 21 files, mostly because its split `core-*.mjs` chunks grew from four to fourteen; this is not ten new npm dependencies. [U1, U2, P1]

An isolated `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` against copies of the repository's manifests completed with npm 10.9.8 / Node 22.23.2. Outside SDK entries and the root dependency record, the lock did not change. This proves resolution, **not installation or execution on the pinned Node**. The nested old SDK is why successful resolution is insufficient. [P1, U3; experiment above]

### Compatibility review

Published declarations were diffed directly between both registry-integrity-verified SDK tarballs, alongside all changelog entries 0.3.322–0.3.341. Important changes are:

- `mcpServersDelivery` now defaults to `initialize`; external Claude Code older than 2.1.326 needs `argv` or an upgrade. The candidate bundles 2.1.341. The bridge supports a user-selected executable but supplies no delivery override. Its normal bundled path is compatible; an older external executable needs a compatibility policy. [U2, U3, U4]
- Launch options must be serializable, hook collections must be arrays, and malformed JSON settings now throw. `Query.setPermissionMode()` no longer returns `Promise<void>`. No call to that method was found in the pinned bridge; its normal query uses an object for settings and top-level SDK MCP servers. [U2, U3]
- SDK MCP instances inside an agent definition are deprecated; top-level instances remain supported. MCP v1 is deprecated, **not removed in this candidate**. A later 0.3.x release will replace that peer and change the server instance type; do not preemptively migrate it in this bump. [U2, U4]
- Sandbox permission defaults, `acceptEdits` handling of `mv`, and auto-mode unchecked-action outcomes changed. The bridge uses `bypassPermissions`, so these are not reasons to replace Habitat's Pi-level approval boundary. [U3, U4]
- Auto-compaction defaults changed for some large-context models. New warning/startup-result variants and broader plugin errors require preserving diagnostics rather than assuming an exhaustive old set. These are behavior changes to exercise in bridge qualification, not evidence that the SDK is inherently unusable. [U2, U4]

Other declaration changes include new hook events, additional message/result fields, removal of unused `ClaudeDesignInput`/`ClaudeDesignOutput`, and replacing `ProposeGoal` with `SetGoal` in the built-in tool-name tuple. Habitat's carried patch explicitly enables only WebSearch/WebFetch; it does not enumerate that tuple. SDK MCP reconnect, session/fork and interrupted-stream fixes are useful, but a package/type diff cannot prove their runtime implementation correct. [U2, P2]

### Licence and supply chain

- Root metadata remains `SEE LICENSE IN README.md`; its README's terms section is byte-for-byte unchanged (the only README diff describes `/core` exports). Each inspected Linux native package still says `SEE LICENSE IN LICENSE.md`. All four native LICENSE files are identical, SHA-256 `8ce94b9478bb9868f9641f818e06cd722fbe55d4c22e2d2ed11971b20146173a`. These are Anthropic terms, **not MIT**. [U1, U2, U5]
- No declared peer or dependency-family licence change was found. The root entry bundles peer code; the native executable is opaque, and the Linux tarballs contain no separate third-party inventory beyond their licence pointer. Thus this review cannot certify a complete embedded-dependency licence diff. Preserve every supplied licence, README and embedded notice; do not interpret unchanged npm peer ranges as proof of identical bundled code. [U2, U5]
- The current upstream legal page addresses preinstalled, unmodified Claude Code, direct end-user authentication/billing and the platform's commercial terms obligations. This review does not grant redistribution rights or establish a change in those externally linked terms between the two releases. The product already warns that its runtime inventory is not a blanket permissive licence. [U6, P5]
- Root repository and maintainer metadata are unchanged. Linux x64/arm64 maintainer and publisher metadata are unchanged. Root and both Linux packages at both versions carry registry signatures under key ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. Both listed signatures for each of those six records verified with Node crypto against the registry public key over `name@version:integrity`; all six downloaded tarballs matched their SHA-512 SRI. This establishes registry integrity, not trustworthy source-to-binary construction. [U1, U5, U7]
- None of those six version records advertises `dist.attestations`; no provenance attestation was verified. Do not equate the registry signatures with build provenance. No install scripts or new dependency families were found in the inspected root/Linux manifests. [U1, U5]
- Registry `latest` and `next` both resolved to 0.3.341 when checked. Publication was **2026-12-09 18:21:44.667 UTC**, versus 2026-11-09 for 0.3.321: only about a day of exposure at research time. The candidate was retrievable, not marked deprecated, and not superseded in the observed registry metadata. No broad regression-free claim follows from its age. [U1]

### Both archive targets

The Ubuntu targets select the glibc `linux-x64` and `linux-arm64` optional packages, not their musl counterparts. Each contains four files: a native `claude` executable, package metadata, README and LICENSE. The candidate ELF headers identify machines 62 (x86-64) and 183 (AArch64) respectively. There is no node-gyp compilation or native-addon installation script in these packages; the executable arrives in the digest-locked npm tarball. Native execution and shared-library compatibility were not tested. [U5, P2]

Measured bytes (compressed download / registry unpacked size):

| Package | 0.3.321 | 0.3.341 |
| --- | ---: | ---: |
| SDK root, both targets | 1,507,185 / 5,182,471 | 1,537,891 / 5,204,937 |
| linux-x64 | 159,254,839 / 341,910,621 | 152,620,365 / 300,529,077 |
| linux-arm64 | 160,278,961 / 341,501,965 | 156,638,644 / 321,907,029 |

A correctly deduplicated upgrade reduces unpacked SDK-plus-native content by 41,359,078 bytes on amd64 and 19,572,470 on arm64. These are package measurements, not complete core archive sizes. A naive root bump retains the old bridge subtree and instead adds roughly 306 MB / 327 MB of unpacked candidate SDK/native content, before any other platform filtering. Full archive compression and inventories must be measured by the builders. [U1, U5; scratch lock experiment]

## 2. What the product must change or verify

### Required decision before a bump

Recommend an explicitly reviewed **bridge-scoped SDK override**, applied consistently to core and the device-test fixture, if a compatible upstream bridge release is not being taken separately. This changes what the bridge's exact dependency declaration promises, so it is not an incidental lock refresh. First prove the bridge actually resolves 0.3.341 and has no nested 0.3.321. Alternatively research a bridge release that declares the candidate. This report does not select or implement either dependency change. [P1, U3]

Also decide whether older user-selected Claude executables remain supported: qualify the new initialization delivery or deliberately provide the old `argv` behavior for such executables. Do not silently change a person's bridge configuration. [U2, U3]

### Inputs and generated output

- Update `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with scripts disabled, reviewing every SDK platform integrity entry and nested package path. Align `internal/daemon/pi-device-test/package.json` and its lock: that fixture currently obtains 0.3.321 through the bridge alone and otherwise would test the wrong SDK. [P1, P4]
- Update the SDK version accepted by `internal/host/release_closure_linux.go` and its fixture in `release_closure_linux_test.go`. Acceptance of the root version alone must not substitute for checking bridge resolution. [P3]
- Keep `runtime/core/bridge-patch.json`: its old text matches exactly once in the published 0.12.0 bridge source. `scripts/core-runtime-build.py` must continue applying it. It gates provider-owned web tools by Habitat turn mode; an SDK bump is not permission to remove it. [P2]
- **No SDK SHA-256 entry exists in `artifact-lock.json` to regenerate.** SDK download integrity belongs to npm's lock. Node/tool artifact SHA-256s, Rust Cargo/crate licence records, Ubuntu requirements, `browser-lock.json`, profile locks and `web/package-lock.json` do not need changes for this SDK-only operation. Revisit only if the selected solution actually changes those inputs. [P1, P2, P5]
- Build fresh core archives for both native targets. The builder regenerates component/file hashes, licence references, `artifact.json`, archive SHA-256/size, and the release manifest. It retains package README/licence bytes as files; do not relabel these components as MIT. Existing core archives cannot represent the new npm closure. Unchanged integration inputs need not be repinned, but the final release still requires its complete core/integrations closure. [P2, P5]

### Focused acceptance after implementing the dependency decision

1. Inspect the regenerated lock and resolve the SDK from the bridge's own module location. Assert candidate version and matching native package; reject any unintended old SDK subtree. Repeat in the fixture and both built archives. [P1, P4]
2. With the candidate installed in the fixture, run `node --test internal/daemon/pi-device-test/bridge-tools.test.mjs` and the affected turn-mode/model fixtures. This exercises the patched bridge through Pi: served tools must still pass through `tool_call`, participant/text-only turns must not execute them, and built-in web tools must be disabled there. Add coverage for the changed external-executable MCP delivery if retaining that compatibility. A fake Claude process cannot qualify the real binary. [P2, P4]
3. Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and the corresponding host area, including release-closure tests; this prepares the pinned Pi fixture and schema prerequisites. Exercise login/refusal diagnostics and the new startup failures with synthetic inputs. [P3–P5]
4. Run `python3 scripts/test-profile-runtime-build.py`, build core using `scripts/build-core-runtime.sh --target linux-amd64|linux-arm64` on each matching native architecture, then `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`. Run the shipped SDK/native executable in a disposable home on each architecture. Verify the complete manifest with `runtime-release`, not only npm installation. [P5]

None of those future runtime acceptance checks is claimed as passed by this research. The integrated release still follows `TESTING.md`'s clean-gate policy. [P5]

## 3. Product features touched

- **Claude subscription conversations, streaming, session continuation and tools:** `runtime/core/agent-bin/pi` loads the bridge; upstream `src/index.ts`, `mcp-server.ts`, `prompt-stream.ts` and session code use the SDK. `internal/daemon/process-extension.mjs` enforces turn permissions around the bridge-served Pi tools. [P2, U3]
- **Claude sign-in/status:** `internal/daemon/claude_login_linux.go` directly locates the root platform package's `claude` binary. This makes the old-bridge/new-login split particularly undesirable. [P3]
- **Provider/model discovery and startup:** `internal/daemon/pi_device_linux.go` and `pi_models_helper.mjs` load the bridge and its models. [P3]
- **Background model work:** `title-helper.mjs`, `icon-helper.mjs`, and the recap/background-model path can use `claude-bridge`; errors, context/compaction changes and session behavior reach these features too. [P3]
- **Distribution and installation validation:** core builders and `internal/host/release_closure_linux.go` inventory and verify the npm/native closure. The SDK's browser entry is not the Habitat browser application; its upstream transport changes do not imply changing `web/` dependencies or contracts. [P1–P3]

## 4. Optional capabilities for the conductor

These are proposals, **not part of the bump**:

- Surface structured sandbox/settings/plugin warnings and startup failure reasons through the bridge and daemon's existing diagnostics, with redaction and synthetic failure tests. Do not imply that Claude's sandbox establishes Habitat's Unix-user isolation. [U2, P3]
- Consider SDK-native archive/unarchive and richer session information only if the bridge's native history integration needs them. Preserve Pi as the conversation authority; do not build a parallel browser-side session registry. [U2, U3, root `AGENTS.md`]
- Consider richer progress information (hook waits, task descriptions/durations, unfinished resumed tasks) through bridge event translation and existing conversation UI contracts. Additional fields alone do not automatically appear in Habitat. [U2, P3]
- Assess `Interrupt`/`PreSkillShellCommand` hooks and managed-policy model/effort information for explicit product use cases. Keep authorization in the existing companion flow rather than adding a second permissive execution path. `customHeadersHelper` is an executable setting and deserves a separate credentials/authority review before exposing it as a product control. [U2, P2, P3]

## 5. Verdict and evidence boundary

**needs-work**, principally because a mechanical root pin change demonstrably leaves the actual bridge on 0.3.321 and ships duplicate native SDK payloads. The recommendation is to settle the bridge dependency and external-executable compatibility, then run candidate-backed checks. There is no observed registry-integrity failure or package licence-text change requiring an outright hold. Embedded dependency licensing and actual native behavior remain limited by the evidence described above.

Completed research checks: registry/package metadata comparison; six SRI verifications; twelve registry-signature verifications; SDK manifest/README/declaration and file-set comparison; four native licence comparisons; candidate ELF-header checks; exact-once carried-patch match; isolated core lock regeneration demonstrating the nested old SDK. No live credentials, provider calls, runtime deployment, product pin or lock changes were made.

Documentation validation: `python3 scripts/validate-project-view.py` passed (15 pages); the staged report also passes `git diff --cached --check`. Native archive builds, candidate-backed Pi tests, full embedded-binary licence inventory and real-provider acceptance were not run.

## Sources

Upstream sources were retrieved on 2026-12-10. Versioned npm tarballs are the source for package diffs, not an assumed source-repository comparison of the closed native binary.

- **U1 — Registry metadata:** <https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk>, including version records 0.3.321/0.3.341, publication times, tags, integrity, signatures and dependency declarations.
- **U2 — Published SDK bytes:** <https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.321.tgz> and <https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.341.tgz>; especially `package.json`, `README.md`, `sdk.d.ts`, `sdk-tools.d.ts` and `/core` exports.
- **U3 — Pinned bridge bytes:** <https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz>; `package.json`, `src/index.ts` (query options and executable override), `src/config.ts`, and `src/mcp-server.ts`.
- **U4 — Official changelog:** <https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md>, sections 0.3.322–0.3.341.
- **U5 — Native package metadata and bytes:** <https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64/0.3.341> and <https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64/0.3.341>, plus their 0.3.321 records and the `dist.tarball` URLs in all four records.
- **U6 — Upstream terms pointer:** <https://code.claude.com/docs/en/legal-and-compliance>.
- **U7 — Registry signing keys:** <https://registry.npmjs.org/-/npm/v1/keys>.
- **P1 — Local dependency inputs:** `runtime/core/package.json`, `runtime/core/package-lock.json`, `runtime/core/artifact-lock.json`.
- **P2 — Build and execution boundary:** `scripts/core-runtime-build.py`, `scripts/build-core-runtime.sh`, `runtime/core/bridge-patch.json`, `runtime/core/agent-bin/pi`, `internal/daemon/process-extension.mjs`, `runtime/core/AGENTS.md`.
- **P3 — Product integration:** `internal/host/release_closure_linux{,_test}.go`, `internal/daemon/claude_login_linux.go`, `pi_device_linux.go`, `pi_models_helper.mjs`, `title-helper.mjs`, `icon-helper.mjs`, `background-model.mjs`, and recap integration under `internal/daemon/`.
- **P4 — Native Pi fixture:** `internal/daemon/pi-device-test/package{,-lock}.json`, `bridge-tools.test.mjs`, `models.test.mjs`, and `fixtures/turn-modes/fake-claude.mjs`.
- **P5 — Qualification/redistribution requirements:** `TESTING.md`, `docs/operations.md` (Build and verify runtime archives), `runtime/profiles/AGENTS.md`.
