# Independent first-run acceptance

**December 6, 2026: passed on a fresh isolated host-backed browser fixture. Installed-host acceptance was not run.** No separately authorized, disposable corrected installation or operator-supplied target was available for this run. The fixture did not use an existing installation, VM, listener on 8444 or 8445, or any real credential or session.

## Build and method

Built the Go browser host (`go build -o .cache/browser-host ./test/browser-host`) and the production web assets (`npm ci --prefix web`, `npm run build --prefix web`) from commit `3c72486620ef0874177784dbbe73ca865b73dc27`, tree `34ab23d5d02e663bf51562940f913af79d60e57d`. Verified that `2e280c7d2dad3197dae197f769331ad226b47c35` is an ancestor. Used Go 1.27.1, Node 22.23.2, and the locked Pi SDK fixture dependencies (`npm ci --prefix internal/daemon/pi-device-test`).

Ran a separate, one-off Playwright journey in headless Chrome 158.0.8127.107 under `scripts/browser-suite-lock.py`, with `umask 077`, a fresh browser context, a CDP virtual WebAuthn authenticator, and a fresh TLS loopback host in local-sign-in mode. The fixture supplied a synthetic enrollment link and simulated successful Pi device authorization. The browser drove passkey enrollment and the onboarding controls through the application; the workspace, conversation, and message responses came from the real gateway and daemon handlers, not mocked browser replies. No production code or test suite changes were made.

## Observed

1. Opened `/` signed out, followed the synthetic setup link, and registered one resident passkey for a new synthetic account. Enrollment returned to `/`. The authenticated snapshot and conversation list showed zero workspaces and zero conversations. No GitHub account was connected (the native status reported `unknown`, not `connected`; the browser sent no GitHub auth requests).
2. Started Pi setup, saw the device code, and let the fixture complete authorization. The instructions step appeared while the browser was still on `/`. No workspace, conversation, or message write had occurred. Clicked **Start conversation** once, directly from onboarding without visiting Settings.
3. The browser opened the new workspace's conversation URL with a visible composer. The gateway returned HTTP 200 for exactly one workspace creation, one conversation creation, and one send of a nonempty starter message to that conversation. The snapshot contained exactly one workspace, `personal`, of kind `directory`; the create request had `git: false` and no remote. The conversation list contained exactly one session, matching both the open URL and the workspace ID.
4. Reloaded the open page. The same conversation and composer reopened, the catalog still showed one workspace and one conversation, and none of the three writes repeated. No instruction note had been saved.

This confirms the root-route handoff in the same-UID fixture. It does not confirm installed first-login provisioning, systemd or separate Unix UID behavior, physical passkeys, or live model authorization or response. The fixture logged `model_unavailable` for automatic titling; model output and titling were not acceptance criteria.
