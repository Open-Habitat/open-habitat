# Build and qualification result

Pinned iron-proxy v0.61.0 at `0250cd313d24e45a8f244aed14679cab2bf9c6ce`, with upstream and patch digests, frozen Go module inputs and Apache-2.0 licence/notice inputs under `runtime/iron-proxy/`. The builder produces both Linux artifacts and a receipt per target. Nothing is installed, activated or published in this part. The next release needs rebuilt runtime archives because the runtime input set changed; adding iron to the verified payload remains part of shipping the first route.

The runtime builder produced static amd64 and arm64 binaries. On amd64 the networkless distinct-UID proof passed: admitted UID reaches the synthetic HTTPS endpoint; another kernel UID reaches the socket but is refused; audit names both UIDs; origin and path mismatches do not reach upstream; a duplicate listener fails nonzero without replacing a live or pending bind; clean shutdown removes the owned path; three OAuth exchanges succeed after earlier requests end. Modified pin and patch inputs fail before building. arm64 was cross-built, not executed. No live service or provider was used. Receipts and logs: `/var/tmp/agent-keep/secret-egress-pin-iron/`.

## Review

Critical review for the credential-egress and build-integrity boundaries, followed by findings assessment. The independent review found gaps in the proof and build wrapper: qualification now distinguishes origin binding from downstream allowlisting, asserts the specific listener collision, uses portable scratch handling, verifies the built binary against its receipt, and refuses drift before using the pin. The builder publishes output only after both targets succeed. The focused build and proof passed again. No remaining confirmed findings required filing.

## Decisions for later review

- Refuse all existing socket inodes at bind, not only live listeners. A probe cannot distinguish a stale inode from an owner that has bound but not begun listening. Prior-generation recovery belongs to the supervisor in the later lifecycle slice.
- Put strict HTTPS CONNECT handling on the Unix tunnel listener. Keep upstream TCP behavior outside the protected route and require other listeners to be private. This qualifies the intended use listener without treating the whole upstream proxy as an approved egress configuration.
- Cross-build both release targets with a digest-pinned Go toolchain; execute the synthetic qualification on the available native target rather than interpreting a cross-build as a runtime proof.
- Give cached OAuth token sources a dedicated bounded HTTP client instead of extending the lifetime of an incoming request. This does not add durable OAuth rotation or authorize built-in OAuth for personal credentials.
