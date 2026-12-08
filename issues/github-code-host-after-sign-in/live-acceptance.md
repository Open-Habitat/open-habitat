# Native GitHub CLI live acceptance attempt

2026-12-08 · checkout `542bc492a` · **Incomplete: the device code expired before browser consent.** This does not pass the live enablement gate. The [loopback results](runtime-verification.md) are unchanged.

| Step | Result |
| --- | --- |
| Provision the allowed fixture | The approved account's existing host CLI created one private GitHub repository. The host CLI verified its visibility and that its only file was `README.md`. The fixture remains in place. The host credential was never exported or used inside the test environment. |
| Prepare the runtime and clean home | Installed Ubuntu 24.04 amd64 `gh` `2.45.0-1ubuntu0.3` in a disposable rootless container; its executable matched the installed host package byte for byte. Git was `1:2.43.0-1ubuntu7.5`, one Ubuntu revision ahead of the lock. The test ran under a non-root fixture UID with `umask 077`, a private tmpfs home (mode `0700`), empty Git config, no inherited credentials or keyring session, no system Git config and no terminal prompts. A second unprivileged UID was provisioned but not used to test credential denial. This was the native package environment, not a running Habitat daemon with a mapped user. |
| Check clean-start behavior and connectivity | Auth status, authenticated `/user`, and helper setup failed as expected in the empty home. Trusted HTTPS to `github.com` and `api.github.com` succeeded. |
| Start real device login | The pinned CLI emitted the GitHub verification URL and a one-time code with no TTY and stdin closed. The code was handed off via the approved private channel. The CLI reported expiration; no consent reply arrived before the three-hour deadline, so the run took its abort default. |
| Confirm account, scopes, and credential isolation | Not run. Login did not complete locally, so there was no credential to inspect or test from the second UID. |
| List and look up the allowed private repository; clone with and without the native helper | Not run with a fresh credential. Host-side fixture provisioning is not evidence that these steps passed. The separate denied-repository case was not provisioned. |
| Verify targeted logout and compare the GitHub-side grant before and after | Not run. The empty test home had no authenticated login or stored token marker at cleanup, and there was no clone to fetch or retain. Browser grant visibility and server-side token state were not observed. |
| Clean up | Removed the disposable container and tmpfs home. No remote revocation was attempted. The conductor chose local-only cleanup because the approved account already uses the same GitHub CLI app for its host login. With this package, local logout after a successful login would not revoke the server-side authorization; this attempt observed no newly issued credential. |
| Remaining qualification | Provider-side credential expiration and renewal, Secret Service behavior, and Habitat browser-session continuity and isolation were not tested. Device-code expiry does not establish credential expiry behavior. |

## December 8 retry

The installed Ubuntu amd64 package matched the `gh` lock (`2.45.0-1ubuntu0.3`). In a disposable home with no inherited token or keyring session, the native CLI issued a new device code. This retry used a terminal and the worker's Unix UID, not the daemon or a second UID. The code was handed off privately as soon as it appeared. The login ended without writing a local credential. The handoff remained open after the code expired, so no replacement code could be sent while that question was pending. No answer arrived before the handoff deadline, so the retry took its abort default.

Account and scope readback, storage and second-UID checks, live private-repository lookup, list and clone, browser grant comparison, and post-logout checks were not run. No denied fixture was provisioned. The disposable home was deleted; there was no stored login to log out. No remote revocation was attempted. GitHub-side grant and token state were not observed; if a later retry issues a token, local logout and home deletion are the agreed cleanup, and the residual server-side token is accepted.

Reuse the private fixture on the next attempt. Coordinate the browser handoff so the tester can answer before the code expires or promptly release the stale question for a fresh code. The first implementation slice still awaits maintainer approval; do not enable the connector before live acceptance passes.
