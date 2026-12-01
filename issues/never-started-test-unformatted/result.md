# never_started_linux_test.go formatted

`gofmt -w internal/daemon/never_started_linux_test.go`; `gofmt -l .` over the
repository (outside `node_modules`) now lists nothing, so the gate's
`go fmt ./...` leaves a clean tree.

## Decisions for later review

- **No gofmt check was added to `scripts/test-focused.sh --area go`.** The
  issue suggested considering one. The runner's own tests drive it with a
  fake `go`, so the check needs its own fixture work; it is a separate small
  change, not part of unblocking the release.
