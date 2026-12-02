Verdict: needs-work

# Himalaya 2.2.1 → 3.0.0

Assessed 2026-12-02 against product commit `a24792dbf8f507642d5c5383e1bb7f3f0acf66e3`. **Do not raise the pin mechanically.** Version 3 changes the JSON consumed by the mail connector: even a successful connection becomes unknown, and account creation/password changes fail. This is a demonstrated product adaptation requirement, not a reason to reject the upstream release permanently.

## 1. Installability and upstream changes

### Release, platform and trust

The GitHub release API reports publication on **2026-11-26 at 17:26:36 UTC**, approximately six days before this assessment. The latest-release endpoint still selects v3.0.0, neither draft nor prerelease. The crates.io sparse index lists 3.0.0 and 2.2.1 as not yanked. The crates.io REST version endpoint returned HTTP 403, so registry claims here use the sparse index and downloaded crate manifests instead. [U1, U2, U3]

This is a **native Rust executable**, not an npm dependency. Both manifests declare Rust **1.89**, edition 2024; those are source-build requirements, not prerequisites for running the release binary. The integrations lock pins Node **22.23.5**, which Himalaya does not use. npm registry signatures, npm provenance and npm lifecycle scripts are therefore not applicable to this component. The product fetches the archive and extracts one locked executable, not upstream `install.sh`, and does not compile its Cargo build scripts during installation. [U4; `runtime/profiles/integrations/artifact-lock.json`; `scripts/integrations-runtime-build.py:add_tools`]

The repository URL and package author metadata are unchanged between tags. GitHub displays verified signatures for the v3 tag and commit; this is not verification of the released binary's build provenance. Release automation delegates to `pimalaya/nix/.github/workflows/releases.yml@master`, a moving workflow reference. Release assets have GitHub SHA-256 digests, but the listed assets contain no detached signature/provenance files. No artifact attestation was independently verified; do not describe these downloads as attested. All four Linux archives were downloaded and hashed: old bytes matched the product lock, new bytes matched GitHub's asset digests. No repository transfer or unexplained git dependency appeared in the inspected manifest/lock comparison; this is not a historical maintainer-access audit. [U1, U2, U4, U5]

Both required architectures have official assets, and their executable member remains `himalaya`:

| Product target | Upstream archive | 2.2.1 compressed / binary bytes | 3.0.0 compressed / binary bytes |
| --- | --- | ---: | ---: |
| linux-amd64 | `himalaya.x86_64-linux.tgz` | 7,155,920 / 16,877,512 | 10,142,043 / 23,642,128 |
| linux-arm64 | `himalaya.aarch64-linux.tgz` | 6,685,201 / 14,813,224 | 9,424,130 / 20,559,856 |

Downloaded v3 archive SHA-256:

- amd64: `508514408465f03578b36d2c57e7ad5bbcfd023193931d7524a3a36664a2128b`
- arm64: `2045bb610f8c6829866a5f89f5e0e91606c3612c66533ff93c7eebbf36c1815f`

Extracted v3 executable SHA-256:

- amd64: `34c7652c17cea256874144ac203606509a800a720f6b59c7efe804f7be735804`
- arm64: `1ba93416c5887f870ca75d36d9c82a6cdd73cb7ab5f6f8b97fc6c8e1b5aafef8`

ELF inspection identifies static PIE x86-64 and static AArch64 respectively. The arm64 executable ran natively and reports a Linux musl build with the expected mail backends and rustls-ring. No Node native modules or per-install auxiliary download is required for these executables. The larger archives include schemas and a sample configuration; the current product builder copies only the executable and explicitly locked licence files, so it will not automatically ship those new documentation files. Sizes above are upstream inputs and executable payloads, **not measured final runtime archive sizes**. Native amd64 execution was not qualified. [U2; direct archive inspection; `scripts/integrations-runtime-build.py`]

### Breaking behavior that matters

The tagged migration guide and source diff agree on the following changes. The compare API reports 226 commits; this research examined manifests, both Cargo locks, migration instructions, release workflow and the account-check implementation rather than auditing every changed implementation. [U4, U6, U7]

- **`account check --json` changes from `{account, backends}` to `{accounts:[{account, backends}]}`. Failed backends now exit 3.** Backend entries add stable codes and TLS details. This directly breaks `himalaya.checkBackend`, which requires a top-level single-element `backends` list and rejects any process error before interpreting the output.
- JSON generally becomes camelCase, with explicit null values, normalized message/address/flag structures and write receipts. A send can have `sent:true` with errors and exit 3: retrying blindly can duplicate mail. Message reads no longer expose the old parser model; listings carry cursors and partial-item errors.
- Search uses predicate syntax (`from:…`, `subject:…`, `is:unread`) and `--sort`, rather than the old word grammar. Unsupported search clauses fail instead of being silently dropped. The generated product skill currently defers to command help rather than embedding old queries, but needs updated guidance on partial results and receipts.
- Configuration rejects unknown fields, multiple default accounts and removed presentation/wizard/m2dir options; `-c` is repeatable rather than colon-split, `HIMALAYA_CONFIG` is ignored, and default config discovery deep-merges all defaults. The product's explicit single `--config`/account path and generated IMAP/SMTP fields avoid those particular migration issues. Personal configurations may still need migration; do not rewrite them automatically.
- Output is plain records/rows rather than decorated tables. Attachment download excludes inline parts unless requested; message-id/mailbox scoping, page validation and capability refusals are stricter. These affect agent use even where the daemon does not parse the result.

### Dependencies and redistribution

The top-level `MIT OR Apache-2.0` declaration and both licence files are unchanged byte-for-byte. Cargo.lock shrinks from **328 to 280 package records** (including the root; not a linked-binary inventory). All dependency sources in these locks are registry sources, not git revisions. Direct changes replace `mail-parser`/`mail-builder` with `mime-rs`, remove discovery/wizard/display dependencies, add `base64-codec`, `simd-cpu`, time-zone support and MCP/REPL features, and move `io-pimdir` to 1.0.0. New crypto/OAuth packages in the lock include test-only dependencies: do not infer every lock entry is shipped. These changes have visible feature explanations, but are substantial native-code changes, not a dependency-free major bump. [U4, U6]

For **both complete lock graphs**, every registry crate was downloaded from the static crates registry, its bytes verified against the lock checksum, and its packaged Cargo manifest's licence expression read (327 old / 279 new registry entries; no failed retrievals). Of same-name packages, the expression changed for `unicode-normalization`: `MIT OR Apache-2.0` becomes `(MIT OR Apache-2.0) AND Unicode-3.0`. Newly introduced `mime-rs`, `simd-cpu`, `ical-rs` and `vcard-rs` declare `MIT OR Apache-2.0`. Existing special terms remain, including `option-ext` MPL-2.0, `webpki-root-certs` CDLA-Permissive-2.0, mixed ISC/Apache/MIT terms in native crypto, and an LGPL **alternative**, not mandatory LGPL, for `r-efi`. This is a manifest-declaration survey, not a complete legal or vendored-source audit. [U4, U8]

**Packaging follow-up:** the integrations lock currently records only Himalaya's own two licences. Unlike the core Rust-tool path, `scripts/integrations-runtime-build.py` does not generate/validate a Himalaya Cargo crate inventory. Preserve the actual linked dependency notices, the Unicode notice and any applicable MPL corresponding-source obligations before claiming complete redistribution closure. Determine the released feature graph instead of treating development/other-platform entries as runtime dependencies. No new mandatory strong-copyleft switch was found in the inspected declarations, but the current two-file inventory cannot establish the bundled dependency closure. [`runtime/profiles/integrations/artifact-lock.json`; `scripts/integrations-runtime-build.py`; comparison with `scripts/rust-tools-runtime.py`]

## 2. Required product work and qualification

### Adapt before updating locks

1. Update `internal/daemon/integrations/himalaya_linux.go:checkBackend` to select the requested account/backend from the v3 envelope. Handle exit 3 with a valid backend failure report, rather than discarding it as an unknown process failure. Classify supported stable error codes without exposing upstream error strings or credentials. Preserve cancellation and malformed/wrong-account output refusal.
2. Change the synthetic tool `test/fixtures/integrations/himalaya` and connector tests to the v3 contract. Add explicit successful IMAP/SMTP, rejected credentials, network/TLS failures, partial/nonzero output and wrong-account cases. The fake tool alone cannot prove compatibility.
3. Review the generated mail skill's receipts/search guidance and its snapshots in `internal/daemon/integrations/testdata/remote-mcp/full-skill.md` and `skill_full_linux_test.go`. Explain that an unsuccessful post-send save is not permission to resend. Personal user configuration remains outside migration ownership.
4. Complete and retain the dependency licence/notice closure described above, extending integrations packaging if necessary. This work is separate from changing the top-level licence URLs.

### Pin and generated records

- Update both target entries in `runtime/profiles/integrations/artifact-lock.json`: release URLs, archive SHA-256, tool version and extracted-executable SHA-256. Move both licence source URLs to v3.0.0; their digests remain valid because their bytes are unchanged.
- Raise the accepted Himalaya version in `internal/host/integrations_linux.go` and matching fixtures in `internal/host/integrations_linux_test.go`; update exact version checks in `scripts/test-integrations-runtime.py`.
- Rebuild integrations archives for each target, regenerating component/file digests, retained licences/notices, `artifact.json` and the release manifest. Both core and integrations must still form the normal target-matched release closure. Core inputs do not change because of Himalaya alone.
- **No npm package-lock, browser lock, web lock, Go module lock or core-agent version bump is implied.** Himalaya is not in those dependency graphs. There is no existing Himalaya source patch to port: the integrations builder's carried source patch concerns Microsoft scopes, not this binary. Do not gratuitously regenerate unrelated locks.
- There is currently no checked-in Himalaya crate record to simply regenerate. If adding one, derive it from the released Cargo.lock and feature graph, and integrate its verification/notices deliberately rather than editing the core Rust-tool records as if they owned this binary.

Sources: `scripts/integrations-runtime-build.py`, `scripts/test-integrations-runtime.py`, `internal/host/integrations_linux.go`, `internal/host/integrations_linux_test.go`, `runtime/profiles/integrations/artifact-lock.json`, `TESTING.md`, and the “Build and verify runtime archives” section of `docs/operations.md`.

### Focused checks

After adaptation, run:

- `OH_TEST_HIMALAYA=<native candidate executable> ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations` on each target architecture. This invokes the real TLS and Apple Mail synthetic fixtures as well as connector tests; without the variable those native cases skip.
- Focused host package tests for version acceptance/closure, and `python3 scripts/test-profile-runtime-build.py` for lock/target consistency. Run the integrations runtime smoke check against each freshly built output with `python3 scripts/test-integrations-runtime.py <build-output> <matching-core-runtime-directory>`.
- `./scripts/build-profile-runtime.sh --target linux-amd64 integrations <new-absolute-output>` and the corresponding arm64 build on native target builders, followed by the release manifest/closure verification with matching core archives as documented in `docs/operations.md`.
- The distinct-UID `scripts/test-pi-attempt-uids.sh` fixture if changing account installation or command authority; it proves separation, not the native upstream JSON. No new browser UI capability is required merely to adapt account-check parsing.

## 3. Product features affected

- **Generic IMAP/SMTP account connection, credential replacement and health:** `internal/daemon/integrations/himalaya_linux.go` (`install`, `Connect`, `ChangePassword`, `Check`, `checkBackend`). With the old parser, a healthy backend cannot become `StateOK`; staged accounts/password replacements are discarded and the API reports server-unreachable.
- **Apple/iCloud Mail setup:** `internal/daemon/integrations/apple_linux.go` uses the same mail connector, so its successful login path breaks too. CalDAV/CardDAV use their separate path and do not inherit a Himalaya JSON migration.
- **Agents reading/searching mail and composing drafts/sending:** `himalaya.Skill`, the personal-data skill snapshots and `web/src/text/integrations.tsx` command guidance expose the installed native CLI. Output/search/receipt changes affect agent instructions, not just package acceptance.
- **Runtime availability and release verification:** `internal/host/integrations_linux.go`, the integrations artifact lock and builder govern the binary exposed to each person's daemon/agents. There is no product mail-body browser renderer to migrate for this bump.

## 4. New capabilities — proposals, not bump scope

These are optional conductor decisions. They are not enabled by merely installing the new executable. [U6, U7, U9]

- **Read-only native mail MCP:** Himalaya now offers stdio MCP with writes/sends separately enabled. Product support would require deliberately registering per-account processes/config paths, enforcing turn-mode and send authorization, bounding attachments and testing tenant isolation. Do not silently replace the existing tool path or grant write/send flags.
- **Capability-aware mail guidance:** `account capability` and per-command JSON schemas could let the product explain unsupported backend operations rather than suggesting them. This needs a parser, display/instruction mapping and tests for partial/unsupported capabilities; it is not a new account store.
- **Long-lived REPL:** reusable connections can reduce repeated CLI connection overhead. A product-managed process would need per-person/account lifecycle, cancellation and credential-change invalidation. Retain the existing subprocess approach unless measured workloads justify that responsibility.
- **Richer agent operations:** unified mailbox creation/rename/delete, attachment streaming and parsing raw messages could be documented as supported recipes. Destructive mailbox operations need explicit authorization guidance; attachments need bounds and safe destinations. OAuth/provider onboarding is not added by these verbs.
- **Private-CA/mutual-TLS accounts:** inherited account TLS options and client certificates could support additional mail deployments. The product would need secure certificate/key inputs, native config generation/readback and failure tests; current forms do not collect these fields.

## 5. Evidence and limits

Executed against the unchanged product revision above, using checksum-verified official **arm64** binaries and synthetic credentials/servers only:

| Check | 2.2.1 | 3.0.0 |
| --- | --- | --- |
| Native synthetic Maildir `account check --backend maildir --json` | Exit 0; top-level `account` and `backends` | Exit 0; nested `accounts` array |
| Focused integrations Go package with `OH_TEST_HIMALAYA` set | **PASS**, 52.876 s | **FAIL**, 51.355 s |

Candidate failures: `TestRealHimalayaOverTLS` rejects the wrong-password classification as `server_unreachable`; `TestAppleMailRealHimalaya/name_part` and `/full_address` return 422 `server_unreachable` on the successful mail-connection path. The baseline passes the same tests. The native Maildir outputs independently isolate the successful-result schema change, and tagged `src/account/check.rs` constructs that new envelope. No product files were adapted during this experiment.

Both architecture archives were hashed and inspected; only arm64 was executed. No real mail service, installed-host isolation, complete rebuilt runtime, provider entitlement, artifact attestation or source-to-binary reproducibility was qualified. This report does not claim that all 226 commits were audited. `python3 scripts/validate-project-view.py` passed (14 pages), and `git diff --check` passed. Test failures above are the expected research finding, not a passing bump qualification.

## Sources

Upstream references (URLs are literal for reproducibility):

- **U1 — release/latest metadata:** `https://github.com/pimalaya/himalaya/releases/tag/v3.0.0`; `https://api.github.com/repos/pimalaya/himalaya/releases/latest`.
- **U2 — asset metadata and downloads:** `https://api.github.com/repos/pimalaya/himalaya/releases/tags/v3.0.0`; archives under `https://github.com/pimalaya/himalaya/releases/download/v3.0.0/` and `https://github.com/pimalaya/himalaya/releases/download/v2.2.1/` using the filenames in the table.
- **U3 — authoritative crates sparse index:** `https://index.crates.io/hi/ma/himalaya` (3.0.0 checksum `1327344fb66932bb9b3f56651b795cdcb40c1e41e1caab2527a48e81f4331232`, Rust 1.89, not yanked).
- **U4 — tagged manifests, lock and licences:** `https://github.com/pimalaya/himalaya/tree/v3.0.0` and `https://github.com/pimalaya/himalaya/tree/v2.2.1`, files `Cargo.toml`, `Cargo.lock`, `LICENSE-MIT`, `LICENSE-APACHE`. Both complete tag archives were downloaded for comparison.
- **U5 — release workflow:** `https://github.com/pimalaya/himalaya/blob/v3.0.0/.github/workflows/releases.yml`.
- **U6 — version comparison:** `https://github.com/pimalaya/himalaya/compare/v2.2.1...v3.0.0`; retrieved through `https://api.github.com/repos/pimalaya/himalaya/compare/v2.2.1...v3.0.0` and local tag-file comparison.
- **U7 — migration contract:** `https://github.com/pimalaya/himalaya/blob/v3.0.0/MIGRATION.md`; implementation `https://github.com/pimalaya/himalaya/blob/v3.0.0/src/account/check.rs`.
- **U8 — crate source/manifests:** checksum-verified archives at `https://static.crates.io/crates/<name>/<name>-<version>.crate`, with exact names, versions and checksums from each tagged Cargo.lock. Licence declarations were compared for the full old and new lock graphs, not inferred from npm metadata.
- **U9 — new capabilities:** `https://github.com/pimalaya/himalaya/blob/v3.0.0/CHANGELOG.md` and tagged `Cargo.toml`/CLI source.

Product source references throughout this report are repository-relative paths at the assessed commit. No pin, lock, fixture, source or issue metadata was changed by this research.
