---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: report from a person who installed the published v0.3.0
source_ref: taskfleet:01mb00grt6j5h66y8f0e2c73v4/report:profile-dependency-archives
originating_run: 01mb00grt6j5h66y8f0e2c73v4
originating_run_kind: spinoff
assignee: agent
---

# Missing profile dependency archives leave apply at runtime_verification_required

## Description

A person installing the published v0.3.0 on a new Ubuntu cloud server reported that when they selected the `uv` profile without its `native-build` dependency, and the `documents` profile without its `media` dependency, `apply` stopped at `runtime_verification_required` without saying which profile or archive was missing.

The site selected `core`, `integrations`, `uv` and `documents`, and the download step was followed with those profiles. The manifest marks `uv` as requiring `native-build` and `documents` as requiring `media`, so `open-habitat` selects those dependencies too and expects their archives in `/var/lib/open-habitat/release`. The archives for the implicitly selected dependency profiles were not downloaded because the guide's download block downloads only the profiles listed in its `profiles` array and does not say that optional profiles have dependency profiles to add there.

## Reproduction (from the code and a disposable container trial)

1. A release manifest has `core`, `integrations`, `uv` requiring `native-build`, and `documents` requiring `media`.
2. `/var/lib/open-habitat/release` contains `release.json` and the archives for `core`, `integrations`, `uv` and `documents`, but not `native-build` or `media`.
3. `site.json` lists `profiles: ["core", "integrations", "uv", "documents"]`.
4. `host check --json`, `host plan --json` and `host apply --dry-run --json` report only `release.runtime` as `{"status":"unavailable","reason":"runtime_verification_required"}` (the human output says only `host checks failed or are unavailable; inspect error.result.data.checks`).

`host apply --dry-run` fails as `host_apply_blocked` with the same generic check. `doctor --host` does not inspect release archives at all, so it gives no runtime finding.

## Cause

- `internal/host/apply_native_linux.go` (`nativeInspection`) ignores the error from `loadRelease`, and while checking selected archives sets a local `valid = false` without setting any check or reason. It leaves the initial placeholder `release.runtime: unavailable / runtime_verification_required`.
- `docs/operations.md` ("Download and verify a release") downloads only the names in `profiles`, and only mentions dependencies for the optional `browser` profile elsewhere. It does not state that `uv` requires `native-build`, `python` requires `uv`, or `documents` requires `media`.
- `internal/cli/operator/SKILL.md` says missing runtime-profile inputs block installation but names no dependency rule.

## Expected

Preview (`host check`/`host plan`) and apply (`host apply`) should name the selected profile, the missing dependency/archive, and the guide section or command that provides it, as early as the archive set is observed. The guide and operator skill should state the profile dependency step. Changing what is required or adding a new download mechanism is out of scope for this fix and is recorded as a proposal in the issue result.
