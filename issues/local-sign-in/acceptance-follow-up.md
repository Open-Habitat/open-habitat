# Local sign-in: first-owner acceptance follow-up

**Status (2026-12-07):** Published ARM64 package and manifest verified; fresh install of that package and first sign-in with a real platform passkey are still outstanding. Use a new disposable Ubuntu 24.04 ARM64 guest and a private, approved route. Do not repurpose the stopped manual-trial guest: even if it is still pristine, its installed build is not the published candidate.

## What the evidence covers

| Target | Evidence and limits |
| --- | --- |
| Private ARM64 build `b387fda1` | [Installed evidence](result.md#installed-first-owner-evidence): production prepare/apply/check on fresh Ubuntu 24.04, with the full first-owner flow on a second clean guest. The browser validated TLS against an isolated test CA. A Chromium **virtual** authenticator enrolled one key and signed in; recovery with old-key removal and sign-in after gateway restart also passed. No GitHub account or OAuth app. |
| Private ARM64 successor `bea8d5a09` (`0.0.0-local-owner`) | [Installed evidence](result.md#final-installed-arm64-qualification): upgrade on the already-claimed automated guest, not a fresh install. Key-file digest and session survived, and virtual passkey re-sign-in worked. Root revocation preserved the old Linux home, ended access/sessions and allowed a new owner. The separate manual guest was prepared on the **earlier** build and was recorded stopped, unclaimed and without a minted link or approved device route. No guests were queried to refresh that record. |
| Published prerelease `v0.1.13` (`015cdb4ab9207fafac65503024d9a117ef844e0a`) | Newest published entry in the GitHub release list on the check date, immutable and unsigned, published 2026-12-05 at 05:58 UTC. The tag contains `b387fda1`; `git range-diff` matches private preservation, operator-doc and revocation patches to `f24b9fb3b`, `b4d0d1eb2` and `7f04c90d4`. The release also includes first-login preferences and local-mode GitHub reconnect UI changes (`015cdb4ab`). The verified `release-gate.json` reports a passed clean gate for tag tree `4257215a163db96fb5bae1590ecb89b609dda750`. Neither source equivalence nor the gate transfers private installed results to the published bytes. |
| Published `main` (`1af2d49b1449163ef31793a06638bfaac65a8c62`) | No intervening changes in `internal/{cli,gateway,host,provision}`, the site example, or contracts. `f8aa2c5f5` fixes the opening of the operator guide, which at the tag still asks for GitHub details before the local-specific section. `2e280c7d2` fixes a deferred preferences start that could be cancelled by the first `/` → `/workspaces` navigation; it is **not** in `v0.1.13`. Do not count this separate preferences behavior as a passkey failure or expect the main-only fix from the tag. Already tracked in `agent-note-without-workspaces`. |

Release evidence: GitHub `releases/tags/v0.1.13` asset metadata and release notes, downloaded assets hashed locally, and the published tag/ref objects. Local SHA-256 matched GitHub for all three downloads:

| Asset | SHA-256 |
| --- | --- |
| `open-habitat-0.1.13-linux-arm64.tar.gz` | `3e46c067f35709606aa5af3c29ca663aae84ad342d1f2d0392ab13a998734fea` |
| `release-linux-arm64.json` | `1b04339e753fe0d46604056c4e1bc189ea372b4b08eefa404e781af45abe5d18` |
| `release-gate.json` | `dcd8e0559e28af8c4b07d50eba787821e136fa1f92deeaeddf6d84b288686166` |

The ARM64 manifest identifies `0.1.13` / `ubuntu-24.04-arm64`. Its `core-linux-arm64.tar.gz` from `v0.1.9` and `integrations-linux-arm64.tar.gz` from `v0.1.10` match those immutable releases' asset metadata for size and digest. Runtime archive **bytes** were not downloaded/verified in this pass. No binary was run, no guest was accessed, no link was minted, and no new issue was filed.

## Next acceptance run (not executed here)

### 1. Operator: install unclaimed on a new guest

- [ ] Approve the disposable guest, storage mode, private client route and certificate/trust arrangement. Use Ubuntu 24.04 ARM64 with systemd and `/home` on ext4. Keep root/SSH recovery access. For the one-owner test, recommend no per-user limits (omit `default_limit_bytes`); record the choice before prepare and get the real UUID with `findmnt -no UUID -T /home`.
- [ ] Pin `v0.1.13` for the published-artifact trial. Follow [the installation guide](../../docs/operations.md#supported-fresh-installation) at the tag and the package's `bin/open-habitat skill print operator`. Compare package and manifest bytes against GitHub's asset SHA-256 before extraction or execution. For `profiles: ["core", "integrations"]`, use each manifest entry's `archive_release`, verify source release immutability and check archive bytes against the chosen manifest's size and digest. Stage the manifest as `/var/lib/open-habitat/release/release.json` alongside the original archive names under protected root-owned paths. Do not mix in the private package or its runtime.
- [ ] Start with the packaged `site/example.json`. Set `site.release.version` to `0.1.13` and `site.release.manifest_sha256` to the verified ARM64 manifest digest above. Set `gateway.sign_in: "local"`; remove `gateway.oauth_callback`, `gateway.oauth_client_id` and `gateway.oauth_secret_file`. Set `identities.admission` and `identities.administrators` to `[]`. Supply a free gateway UID/GID and identity pool, storage UUID and mode, and protected PEM chain/key paths. Do not seed an owner, GitHub credentials or AI credentials.
- [ ] In a root shell, set `oh` to the verified extracted executable and `site=/etc/open-habitat/site.json`. Inspect `"$oh" host check --site "$site" --json`, then follow this sequence. Inspect each preview and obtain approval for **its own** plan ID; if inputs change or approval goes stale, re-preview. The documented not-yet-installed Chrome check can be non-ready before apply; use the apply preview to determine approvability. Do not bypass other refusals.

  ```sh
  "$oh" host prepare --site "$site" --dry-run --json
  "$oh" host prepare --site "$site" --approved-plan PREPARE_ID --approve-disruption --output=jsonl
  "$oh" host plan --site "$site" --json
  "$oh" host apply --site "$site" --dry-run --json
  "$oh" host apply --site "$site" --approved-plan APPLY_ID --output=jsonl
  "$oh" host check --site "$site" --json
  ```

- [ ] Require successful terminal prepare/apply records and ready post-apply checks. Confirm the installed version (`/opt/open-habitat/current/open-habitat version --json`), no link owner or grant in `host plan`'s `sign_in_link` state, and a root `host sign-in-link --dry-run --json` result of `kind: setup` with no link. Stop on existing owner/grant or unexpected input drift; do not reset state. This is the **unclaimed install** checkpoint, not browser acceptance.

### 2. Operator and tester: verify the exact browser origin before minting

- [ ] Arrange private-only reachability for the dedicated guest and approved tester. Use a stable lowercase DNS name with at least two labels (for example `habitat.example.org` as a placeholder), not the guest IP, a raw forwarded address or a single-label host. `gateway.origin` is the exact browser `https` origin, including any non-default port. Preserve it through the route: `internal/gateway/passkey.go` uses the hostname for RP ID and the full configured origin for validation. A hostname change would strand the test credential.
- [ ] From the intended client path, require normal certificate validation: the hostname matches the SAN, the chain is current and trusted by the intended browser/profile, and the sign-in page opens without a warning or interstitial. A private CA is fine only if its trust is explicitly approved on that client. Use CA-validating `curl --fail` for `/healthz` and `GET /api/v1/site/sign-in` (`source: "local"`), then check the *browser* too. No `-k`, browser exception or automation TLS override. Stop before minting if routing, trust, origin, or local mode is wrong.

### 3. Tester: create and reuse a real platform passkey

- [ ] Use a consenting tester's approved device/browser with an OS-managed platform authenticator and a synthetic identity. Use a normal browser profile with the intended passkey store; record OS/browser versions and authenticator class, not the tester's identity. Explicitly choose the device's platform credential and complete its OS verification (for example PIN or biometric); do not substitute a virtual authenticator, a roaming key, a phone QR handoff or a signed-in Habitat session. Product requests a discoverable credential and user verification; it does not attest platform hardware, so the tester must observe the choice.
- [ ] Only when the tester is present and the private route is verified, use the installed binary's root `host sign-in-link --json` in a private terminal. Require `kind: setup`. Treat the URL as a bearer secret, open it directly on the approved device within 30 minutes and never put it in chat, logs, screenshots or the acceptance record. Do not mint ahead of the session.
- [ ] Confirm the prefilled display name (use synthetic details), take the offered free alternative if the suggested account is occupied, and create one passkey. Require a fresh Linux account, not the operator's SSH account. Confirm the browser exits setup, the root-local owner is admitted (`admin access list --json` / `host plan`), and the signed-in browser gets `200` from `/auth/session` and one key from `/auth/passkeys` (or sees one in Settings → Sign-in if reachable). Keep only outcome/count, not raw response bodies. AI-account onboarding without AI configuration is expected after Habitat authentication; no provider login, preferences conversation or ability to launch an agent is required for this pass.
- [ ] Sign out through the UI and reopen the same HTTPS origin while signed out, without clearing the OS passkey. Confirm the local passkey button, complete the OS prompt again without the setup link, and verify the same owner/session identity and one stored key. A cached session or a different device alone is not evidence of re-sign-in.
- [ ] Save separate pass/fail/blocked outcomes for install, client trust, enrollment and re-sign-in. Record tag/commit, the artifact digest, architecture, synthetic device/browser/authenticator description and redacted check statuses only. Keep URLs with fragments, cookies, CSRF values, key IDs, real names, hostnames/addresses and raw screenshots out of Git/tracker. Remove the synthetic test credential and retire the new guest/private route under the trial owner's approval. Upgrade, recovery, owner replacement and synced/cross-device behavior are separate qualifications, not prerequisites for this smoke test.

## What does not require a personal device

- **Done here:** reconcile source and prior evidence; verify release package, manifest and gate digests and core/integrations metadata. No runtime or live host qualification was attempted.
- **After separate disposable-host approval:** verify the archive bytes, install to the unclaimed checkpoint, and validate HTTPS from an isolated automation client using a trusted test CA. An explicitly authorized virtual-authenticator run on a **different** throwaway instance can qualify the installed server/browser flow without consuming the manual trial's first-owner state. The repository's `web/tests/local-sign-in.spec.ts` uses fixture links, Chromium CDP and `ignoreHTTPSErrors`; its results are useful regression evidence, not proof of client certificate trust or OS passkey handling.
- **Human/device gate:** approve the private route and trust on the intended device, then personally observe enrollment and signed-out re-sign-in. A dedicated lab device with a real platform authenticator and a consenting operator can cover that device/browser combination without using anyone's personal account; headless automation cannot cover the target user's device, trust store or passkey chooser. Until then, report physical/platform acceptance as pending.
