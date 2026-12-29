# Result

## What the report exposed

The published v0.3.0 installation selected `core`, `integrations`, `uv` and
`documents`. The release manifest's `requires` graph is:

- `uv` requires `native-build`
- `python` requires `uv`, and therefore `native-build`
- `browser` requires `python`, and therefore `uv` and `native-build`
- `documents` requires `media`
- `core`, `integrations`, `editor`, `containers`, `operations`, `php`,
  `native-build` and `media` require nothing

`AuthenticatedRelease.Select` includes transitive dependencies, so apply
expects the dependency archives even when `site.json` lists only the dependent
profile. The guide's "Download and verify a release" block downloads only the
names in its `profiles` array and did not state the dependency step (only the
browser section mentioned its own chain). `site.json` validation accepts
implicit dependencies, and `finishGeneration` publishes selectors only for
profiles explicitly listed in the site.

## Current behaviour before the fix (disposable container trial)

A synthetic release had `uv` requiring `native-build` and `documents` requiring
`media`, while `/var/lib/open-habitat/release` held only the archives for
`core`, `integrations`, `uv` and `documents`. `site.json` listed those four
profiles.

- `host check --json`: `release.manifest` passed; `release.runtime` was
  `unavailable / runtime_verification_required`; no release warning appeared.
  Human output printed only the generic `host checks failed...` error and the
  unrelated Chrome warning.
- `host plan --json`: `host_plan_blocked`, `approvable: false`, with the same
  generic `release.runtime` check and `warnings: []`.
- `host apply --dry-run --json`: `host_apply_blocked` with the same check and
  `warnings: []`; human stderr printed only the generic error.
- Live `host apply` with a placeholder plan returned `stale_plan`; its JSONL
  result had the same generic check and no warnings.
- `doctor --host --json` had no release runtime finding at all: doctor does not
  inspect the release archive set.
- The guide promised only that missing runtime-profile inputs block
  installation; the operator skill did not name the dependency profiles.

## Repair

- `internal/host/runtime_release_linux.go` checks every selected artifact
  (including manifest `requires`) before package solving, distinguishing
  missing, untrusted, wrong-size, unreadable and inventory-missing archives.
  Profile/archive names and direct dependents come from the authenticated
  manifest, never from raw site input.
- `nativeInspection` now reports `release.runtime: fail /
  runtime_profile_archive_missing` (`runtime_profile_archives_incomplete` when
  causes mix) and one `release.profile.<profile>: fail / archive_missing` (or
  the specific problem) per missing piece. An `ErrReleaseProfile` load failure
  reports `release.runtime` and `runtime.taskfleet` with
  `release_profile_unavailable` instead of leaving the generic placeholder.
- Each missing archive produces a warning naming the profile, archive and
  requiring profile, with the fix naming the "Download and verify a release"
  step in `docs/operations.md`. Blocked check, plan and apply envelopes carry
  those warnings at top level; human error output prints the fix, and the apply
  result carries them in JSONL data. Also fixed `inspectGitHubExpiry` replacing
  earlier inspection warnings with its own (nil) result.
- `doctor --host` now reports blocked findings for missing release archives and
  `release_profile_unavailable`.
- `docs/operations.md` ("Download and verify a release") and
  `internal/cli/operator/SKILL.md` now state the dependency profiles, require
  listing them in `profiles`, and describe the new diagnostic and way out.

No profile requirement or download mechanism changed. The download block still
downloads only the names in `profiles`.

## Verification

Container trial after the fix, on the same fixture:

- `host check --json`, `host plan --json` and `host apply --dry-run --json`
  report `release.runtime: fail / runtime_profile_archive_missing`,
  `release.profile.media: fail / archive_missing` and
  `release.profile.native-build: fail / archive_missing`.
- Top-level warnings name `media-linux-amd64.tar.gz` (required by `documents`)
  and `native-build-linux-amd64.tar.gz` (required by `uv`), and point to the
  guide step. Human stderr prints the same messages and fixes.
- Live `host apply` with a placeholder plan prints the same warnings and
  includes them in the JSONL apply result.
- Doctor finding construction is covered by a focused test that names the
  profile, archive, dependent and guide step.

Focused tests run and passing:

- `go test ./internal/host -run 'Test(InspectReleaseArchives|Inspect|Doctor|Apply|Release|VerificationContractSource|GitHubExpiry|InspectGitHubExpiry|ReferenceCodes|PlanAdmission|HomeObservation)'`
- `go test ./internal/cli -run 'Test(Host|Guide|Doctor|SkillPrint|Ubuntu|Apt|SharedPosture|EnglishGuides|HandoffGuide|ScheduleGuide|WakeHelp)'`
- `python3 scripts/test-release-download.py`
- `python3 scripts/test-profile-runtime-build.py`
- `python3 scripts/test-project-scripts.py`

Not run: whole suites, a live host apply/install, or browser tests (no UI or
browser code changed). The trial was a synthetic root filesystem in a
networkless Ubuntu 24.04 container; it did not install packages or change a
real host.

## Proposals not in scope

- Have the guide's download block expand the selected profiles' transitive
  `requires` from the authenticated manifest automatically, so operators do
  not have to mirror the dependency list by hand. This would be a new
  download behaviour, not part of this repair.
- Have site validation reject a profile list that omits a manifest dependency,
  or publish selectors for implicit dependency profiles. Either changes what is
  required or how installations are published and needs a decision.

## Changelog

- `host check`, `host plan`, `host apply` and `doctor --host` now name a missing
  runtime profile archive by profile, archive and required-by dependency, and
  point to the download step that provides it; the operations guide and
  operator skill document profile dependencies.
