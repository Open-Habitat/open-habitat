# Result

New Anthropic site AI and multiplayer keys are checked against the Models endpoint without making an inference request. A confirmed organization-scope refusal says to choose a workspace-scoped key; no workspace setting was added. If a conversation hits the refusal through multiplayer or iron, it gets a fixed explanation without upstream text. The gateway journal names the scope problem for multiplayer turns and for an already stored site AI key found at startup.

## Decisions for later review

- Treat only the explicit scope refusal as conclusive. Blocking on every probe failure would make well-formed key changes depend on Anthropic and would confuse outages with a scope problem.
- Probe before a new apply publishes intent, never during same-input continuation, an accepted upgrade's recovery, or a verified no-op. A scope mismatch must not stop recovery; the running proxy still diagnoses it.
- Use one typed browser failure for both proxies without adding credential-source metadata. The message directs a person who supplied the key for that conversation to replace it; a person using the server's key is directed to their administrator.

## Review

Focused self-review plus an independent finder and verifier, because the patch handles site credentials, host preflight, and conversation error contracts. The review led to separating prospective probes from recovery checks and clarifying personal-key guidance. No review finding needed a new issue.

## Verification

- Race-enabled Go checks passed for `anthropickey`, `gateway`, `cli`, `host`, and `daemon`. The multiplayer test sent the refusal through the pinned Pi runtime. Credential tests use an isolated iron runtime directory so the test host's running proxy cannot change their behavior.
- Contract drift and validation, web static and unit checks, and product package build and verification passed. A synthetic iron-loader check on the pinned Node runtime verified replacement of the scope error and passthrough of unrelated responses. No live provider key or deployed instance was used.
- Both new browser cases passed three focused runs with two workers. The two full spec files had 93 passes and one failure in an unchanged jump-to-latest case. The same case failed on `main` with the same jitter seed; it was filed separately, unlaned, as @excessively-unkempt-hydrant.
- After rebasing and regenerating the combined contracts, the affected Go cases, contract and web checks, product package verification, and three more focused browser runs all passed.
