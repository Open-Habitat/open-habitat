# Pi 1.9.0 is the pinned runtime

`@earendil-works/pi-coding-agent` goes from 1.5.2 to 1.9.0 in `runtime/core` (package and lock), the device-test fixture (package and lock), the release closure and its fixture, the daemon's runtime check and the six native helpers' exact-version guards. The assessment is in `research.md`; the 1.6.0 and 1.8.0 pin issues are closed as obsolete. The issue is closed `done`, not `fixed`: the schema allows `fixed` for bugs only.

## Verification

Under `umask 077`, with Go through `scripts/test-focused.sh`:

- `node --test internal/daemon/pi-device-test/*.test.mjs` against the 1.9.0 install: **170/170 passed** (session persistence, turn modes, bridge tool dispatch with the production bridge patch, rewind, process extension).
- `./scripts/test-focused.sh --area go --go-package ./internal/host` and `./internal/daemon`, run from a clean checkout of the pin commits (before any Google work).
- `python3 scripts/test-profile-runtime-build.py` (16 tests) and `scripts/check-generated.sh` (clean).
- `npm ci --ignore-scripts` of the new core lock installs 224 packages; `npm audit signatures` verified 222 registry signatures and 53 attestations; the tarball's SHA-512 equals the registry integrity value and the SLSA attestation subject.

Two follow-ups the bump made necessary: Pi 1.9.0's native default for the ChatGPT subscription and the OpenAI key is `gpt-6.2-sol` (two daemon credential tests expected `gpt-6.1-sol`), and the host source tripwire digest moved because the accepted Pi version literal in `release_closure_linux.go` changed; `RuntimeVerificationContract` is unchanged, since release verification accepts the same kinds of input.

## Not run, for the release conductor

- **Native core archives for both architectures** (`./scripts/build-core-runtime.sh <new-dir>` on each target, or the release's `--runtime-cache` build): the Pi pin changes the runtime input hash, so no existing core archive may be reused. Then `OH_CORE_ARTIFACT_DIR=<dir> go test ./internal/host -run TestReleaseClosureBuiltCore` and `OH_PI_ARTIFACT_DIR=<archive-dir> ./scripts/test-real-pi-controller.sh` for the real controller on the new runtime.
- arm64 execution and complete archive sizes remain unmeasured.
- The full browser suite and the clean gate.

## Decisions for later review

- **Raised the exact-version guards to 1.9.0 only.** Alternative: accept a range, rejected because a guard is exactly the tripwire that makes a runtime bump a reviewed change.
- **Kept the `1.3.0 through 1.5.2` note on Pi RPC delta serialization in `internal/AGENTS.md` and the 1.5.2 wording in the launcher and companion comments.** They describe what was observed on those versions; the 1.9.0 RPC type declarations and JSON event module are unchanged from 1.8.0, and the real-Pi controller check that would extend the claim waits for the native archives.
