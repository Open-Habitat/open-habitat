# Slice 1: preparation pending

No implementation or ADR change has landed. The issue asks for the existing site-key storage model and also says that the gateway cannot read the key. Those are different boundaries.

## Evidence

- ADR 0044, decisions 1 and 4, put the gateway on the write path and promise no read-back to the caller.
- `systemd/open-habitat-gateway.service` gives the gateway the `open-habitat-iron` supplementary group. `internal/ironproxy/ironproxy_linux.go` explicitly shares credential files as `0660` in a `02770` directory. `SetOwnChecked` reads the saved value so it can roll back a failed reload. Thus the current gateway process can read saved keys even though the browser cannot.
- Both prototypes show a test of the saved credential without re-entering it. That is compatible with either custody design, but if the gateway must not read the key, the test and save must be performed by an authority that holds it. Moving the code within the gateway would not change the process's access.

## Decisions for later review

Confirm whether “the gateway cannot read it” means no API read-back, or no OS-level access by the gateway process. Recommend retaining the existing ADR 0044 trust boundary for this slice and making the former guarantee explicit in the issue and ADR. If the latter is required, settle a separate credential intake and storage boundary before implementation.

`site-api-keys-limits` records the remaining limits, 429 enforcement, Limits table and Report work. It was filed unlaned and depends on this slice.

## Checks and live trial

This result is a source review only. No runtime, contracts, browser, release or implementation review checks apply yet; no live trial was attempted. The project-view validator reported four broken relative example links in the unchanged `issues/relative-file-link-404/result.md`; it reported none in the changed files.

After implementation, trial with a disposable credential and an operator-controlled HTTPS endpoint on a test installation: verify default-off, successful test followed by save, refusal to save a changed untested route, one real agent call through iron using only its placeholder, and the matching administrator and personal Usage views. Do not retain the credential or the upstream response in trial evidence.
