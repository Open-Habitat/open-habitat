# glab 1.140.0

Raised the integrations pin from 1.130.0 for Linux amd64 and arm64. Both release archives matched GitLab's published checksums. The lock records the measured archive and `bin/glab` digests. Updated host qualification, fixtures, package assertions and the operator guide.

Regenerated notices from both binaries together and checked each against the result. The MIT licence and retained dependency licence texts are unchanged. The only changed file among retained notice entries was the GitLab client's `license_templates_test.go`, a test source file. No npm, Node, Rust or patch input changed.

All 16 profile builder tests passed. Focused Go checks passed under `umask 077` for `internal/host`, `internal/nativegitlab`, `internal/daemon/integrations` and `internal/cli`. The verified amd64 binary reported 1.140.0 and passed both shared-login tests with synthetic accounts. The project documentation check and Python syntax check also passed.

This was a native Go binary pin only. No full profile archive was built or tested here, and no arm64 execution or live GitLab login was attempted.
