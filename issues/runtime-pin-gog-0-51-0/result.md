# Result: gog 0.51.0

An agent editing this and future occurrences of a repeating Google Calendar event no longer loses the later occurrences. This does not restore events already lost. A separately managed `gmail watch serve --verify-oidc` requires both `--oidc-email` and `--oidc-audience`; Habitat does not start that listener.

Both archive/member digests are locked and the Go third-party notice was regenerated against both delivered binaries. The packaged AMD64 gog printed `v0.51.0`. In a disposable home, the real commands accepted the daemon's credential and token JSON, listed the expected account/client/scopes for default and named clients, kept their token filenames, and exported the refresh field in the first JSON object as the reader expects. Gmail labels, calendars and contacts probes all returned successful JSON against a loopback fixture; the daemon checks their success status, not their data. No live credentials or services were used.

AMD64 `integrations` with only gog raised was 196,017,513 bytes compressed, up 154,999 bytes from 195,862,514; SHA-256 `aa81c6032a3278e4a5d8803b1ba618349375a08f557b8be5d6e4b265f00e534b`. ARM64's upstream archive matched published checksums and its arm64 executable matched the new lock; the release needs a native ARM64 `integrations` rebuild.

Post-rebase focused Google integration and host tool/closure checks passed. The AMD64 integrations archive passed the payload smoke test and combined manifest verification.

## Decisions for later review

- Use assessed 0.51.0, still GitHub's latest stable release at qualification. Keeping 0.50.1 would leave the Calendar loss in the installed command.
- Keep the existing Google calls and grants instead of using new commands: the real CLI still meets the host's reads and no additional Google authority is needed.
