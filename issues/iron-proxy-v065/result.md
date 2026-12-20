# iron-proxy v0.65.0 qualification

Reviewed the upstream release notes for v0.62.0 through v0.65.0 and compared the tagged sources against v0.61.0. The v0.65.0 runtime now checks the inner request’s effective host and port against the CONNECT destination. The existing destination regression now expects refusal in the three affected cases, including a port-only mismatch. The allowed-request and redirect checks still verify which synthetic server received the key. Optional `ports` rules and the new Google Cloud secret and authentication options are not needed by Habitat. The command, existing policy fields and reload API used by Habitat still work; no production configuration, state format or service unit changed.

## Verification

- Fetched the v0.65.0 tag at `296bde861b9431940d6945ef15b91bd284d97d52` and verified the source archive digest. The upstream module locks and license were unchanged. Two clean `scripts/build-iron-runtime.sh` runs produced byte-identical binaries for linux-amd64 and linux-arm64. Both digests matched `artifacts.sha256`; `scripts/test-iron-runtime.sh` passed on the build outputs. Regenerating the third-party notice from both binaries changed only the upstream version references.

- Focused Go packages passed under `umask 077`: `internal/ironproxy` against the new binary (including the destination regression), `internal/gateway`, `internal/daemon`, and `internal/host`. The focused contract check also passed.
- The synthetic amd64 restart test started the digest-verified v0.61.0 binary through Habitat's Iron wrapper, created a person token and a file-backed key, and verified a normal proxied request. Restarting the wrapper with v0.65.0 reused the same state directory, preserved the CA certificate and key byte-for-byte, and served the existing token without reseeding. A subsequent key change took effect through the normal management reload.
- `scripts/verify-release.sh` accepted disposable release archives for linux-amd64 and linux-arm64. The verifier could not execute the arm64 archive's embedded identity check on amd64.
- Independent diff review found one test case whose bracket check was masked by a separate host mismatch. The revised case isolates brackets, and the three changed CONNECT refusals now assert HTTP 400 before any dial. The regression passed and independent follow-up found no remaining blocker. Upstream's new tunnel timeout applies to negotiation and the TLS handshake, not to an established stream.

## Limits

The separate, opt-in `TestRealIronDefaultMetadataDeny` check did not qualify the metadata policy on this test host. In the networkless namespace its positive control timed out before the deny assertion, with both the verified v0.61.0 and v0.65.0 binaries. This is not a pin-specific regression, but the result gives no evidence that the deny policy works on an installation.

No live host was upgraded. The arm64 binary was cross-built, not executed. This qualification does not replace the clean release gate or an installation smoke test.

## Decisions for later review

No boundary decision is needed. Keep the existing rules and state format: the upstream behavior change enforces authority agreement without changing which component owns policy or credentials. Verify the normal service restart on a test host before deploying the release. Repeat the opt-in metadata check where its positive control can be established; do not treat the timeout as a passing deny check.
