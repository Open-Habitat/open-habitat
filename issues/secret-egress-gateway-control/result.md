# Personal companion status through the gateway

The typed status route checks the app origin, Settings session and CSRF, then reauthorizes the session's binding with the broker. The gateway contacts only that person's verified systemd Unix socket and rechecks admission before returning a fixed readiness value. The person's daemon and own-UID CLI socket are not involved. No credential adapter, site route, secret read, mutation or Settings UI was added.

The trusted Linux CLI uses the same HTTPS route with the caller's existing Settings session supplied on stdin. It performs no sign-in, follows no redirects and stores nothing. It cannot replace login at an ingress that requires browser-only authentication.

## Operator carry-over

No additions for this change: deploy the new release with the existing gateway origin, broker unit, companion service/socket templates and tmpfiles policy already required by the provisioning slice. No new unit, listener, ACL, group, certificate, ingress, host setting or credential migration. `scripts/verify-release.sh` and the operator template need no socket-policy update.

## Checks and review

Focused `./internal/gateway`, `./internal/secrets`, `./internal/cli`, `./internal/udssecure` and contracts checks passed. Synthetic sessions cover foreign selectors/bindings, withdrawal before and during the read, missing session/CSRF, wrong origin and opaque error output. The disposable distinct-UID run passed with the production client and companion: gateway status works and both person UIDs are refused; even widening filesystem permissions does not bypass the companion's kernel peer check. No real credentials, provider operations, deployed host or browser UI were tested. Evidence: `/var/tmp/agent-keep/secret-egress-gateway-control/`.

Critical independent review and findings assessment covered the authorization boundary. The changes cap competing status requests before broker exchange, verify the companion inode and root peer, distinguish a changed readiness sample from admission denial, and surface only a fixed operator diagnostic. Independent recheck found no concrete defects in those changes. No findings required intake.

## Decisions for later review

- **Parent decision:** For non-secret status only, ordinary Settings authentication with Origin and CSRF suffices; no extra approval or client certificate. Both the CLI and authenticated browser must run outside the managed agent account. The gateway does not attest the origin process's Unix UID over HTTPS. Future mutations still require separate one-shot approval. No timed-out default was used.
- Use a bodyless POST instead of GET so ordinary browser fetch supplies Origin and the same CSRF rule applies to the browser and CLI. Keep readiness separate from connection inventory or isolation claims.
- Accept existing authentication from a trusted client's stdin rather than add login, mint a CLI token or persist a session. No ambient local authority is added. Do not copy this session-input pattern to mutation commands.
- Limit this status route to two simultaneous requests per gateway rather than dedicate more broker capacity. If installation-wide binding counters change during the read, return temporary unavailability rather than transparently retry or claim access was lost.
