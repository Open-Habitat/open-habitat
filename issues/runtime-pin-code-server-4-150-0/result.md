# Result

Raised only `runtime/profiles/editor/artifact-lock.json` from code-server
4.146.0 to exactly 4.150.0: version and both target URL/prefix/SHA-256 triples.
No product code, source patch, npm/Node pin, Rust tool, or verifier constant
needed changing. Core/integrations locks and archives are outside this change.

The release API still identified v4.150.0 as latest, neither draft nor
prerelease. Its asset digests matched the research values and both actual
builder downloads passed digest verification. The existing builder regenerated
both editor archives, component/file records, modes, licence references and
retained lock from those bytes. Nested upstream notices remain in the payload;
the unchanged-licence comparison and existing redistribution qualification
limits in research.md still apply. No new licence decision is claimed.

## Verification

Tested base `8cc1998b7f43b3024fce2e7c48d5bc0eb1002f9b` plus the editor lock
change, with `umask 077` and fresh disposable build directories:

- `python3 scripts/test-profile-runtime-build.py`: 16 passed.
- `scripts/build-profile-runtime.sh --target linux-amd64 editor "$OUTPUT"`:
  passed, including upstream digest check and archive sealing.
- Equivalent `--target linux-arm64` build: passed (cross-target packaging,
  not native arm64 execution).
- `scripts/test-focused.sh --area go --go-package ./internal/host`: passed.
- Equivalent focused `./internal/daemon` and `./internal/gateway`: passed.
  These entrypoints run the race detector. The Pi fixture installation emitted
  existing optional-peer warnings but succeeded.
- With `BROWSER_HOST_CODE_SERVER` selecting the newly extracted amd64 archive,
  `OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser --spec
  workspace-editor.spec.ts --tag '@native-editor'`: both native tree and cache
  cases passed, none skipped. This exercises the actual workbench through the
  relay, external file creation/rename/removal, Markdown preview and resource
  freshness in synthetic same-UID hosts.
- `python3 scripts/validate-project-view.py` and `git diff --check`: passed.
- `issuectl doctor --json`: reported the unrelated existing `click-text-no-href`
  issue's missing `closed:` date; no schema violation or finding for this issue.
  The close command also warned that this intake chore has no Acceptance Criteria
  checklist (non-blocking). Neither unrelated metadata nor issue type was changed.

Normalized archive SHA-256 values:

- amd64: `10b7c620425daaf6b057bc6782a2c9db1e42388876c729c177e60f5756463eab`
- arm64: `3f57f9315117051667f221c63c7128623d5cc17803bddbe178e89599b99e6195`

## Limits and handoff

No production installation, push or release was performed. Full integrated
release-manifest/closure verification, native arm64 execution, mapped-user
isolation and provider/redistribution qualification remain the integrated
release/test-server work, not claims of these focused checks. No full clean
gate or whole browser suite ran. The focused native browser cases do not
establish integrated terminal/search or every extension workflow. Build outputs
are disposable and are not committed or substituted for the integrated release
build.

The tracker rejected `fixed` because the issue is a chore, for which it requires
`done`. After asking the conductor and reaching the answer deadline, used the
stated default: close `done` without reclassifying the issue, retaining the
requested `Fixes-Issue` commit trailer.
