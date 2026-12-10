# Messaging Settings — fixture-only, landed

Settings › Tiedot agenteille › Viestisovellukset has Signal and WhatsApp tiles and a short dialog with these parts: linked-device and unofficial-client disclosure, delegation to the person's UID, QR code with a server-relative countdown, New code, Cancel, and the second-screen instruction. After linking, chat selection starts empty and group chats are disabled with a reason. Disconnect needs confirmation. The pairing code goes only to the initiating session, in no-store link/pairing responses. Apps the installation does not offer (`disabled`) stay hidden. No provider runtime is shipped, so production shows nothing. The browser spec runs the fake adapter behind the real gateway session and CSRF checks.

## What this finish run added

- Logout and the pending link, as decided: the gateway's session-end notice to the companion cancels a pending pairing, best-effort. A link that commits in the race window stays visible in Settings and can be disconnected. ADR 0043 now says this. Tests: a gateway logout notice for exactly the signed-out session, a host test of a committed link surviving session-end, and logout racing commit in the cancel-race test. The existing browser spec still covers the pending attempt being discarded.
- Revocation when status cannot be read: a tile stays, with Retry and Disconnect, for apps this browser has seen offered. Apps never seen offered, and disabled ones, stay hidden. A device still restoring after a companion restart reads `unavailable`, not `unlinked`, so Disconnect stays available. A failed write ends on "done" only when the read-back shows `unlinked`.
- `disabled` (not offered) is a separate state from `runtime_unavailable` (offered, but runtime or native state unusable). An unusable state directory now answers `runtime_unavailable` and refuses every change. Before, every read failed.
- Chats and picks are read fresh when the selection dialog opens.
- The contract carries `expires_in` instead of `expires_at`. The countdown runs on the monotonic clock, anchored at request start, and a repeat of the same code never extends it.
- Explain cards MG01–MG09. Saving and confirming Disconnect wait in Explain mode.
- Messaging Settings now use the shared control buttons.
- Ordering regression coverage: a stale tab cannot undo a saved revocation (Go and browser). An automatic revocation, where the provider stops listing a chat, now rotates the generation, so an older view cannot grant it again. The review found this; the test failed before the fix.

## Checks

These all passed on the final tree: focused Go for `internal/secrets` and `internal/gateway`, `--area contracts`, `--area web` (2,505 tests), and `messaging-settings.spec.ts` (8 tests) three times with `OH_BROWSER_WORKERS=2`. Logs and screenshots (desktop tile, intro, QR, chats, linked, unreadable status, narrow disconnect) are in `/var/tmp/agent-keep/messaging-settings-link-flow/final/`. The Explain coverage lab spec was not run.

Review: critical rigor, because the change crosses a session boundary and grants read/send. One model found the issues and a second, from another provider, checked them. Three findings, all confirmed and fixed in this branch; none dropped, nothing filed.

## Decisions for later review

- Revocation when status cannot be read uses a browser-local hint (`localStorage`, app names only) of which apps were seen offered. Alternatives: always show tiles on failure, which exposes disabled apps to everyone when the companion is down; or add a server flag, which is a second source of truth. The hint keeps disabled apps hidden. A new browser that has never seen the app gets no tile during an outage.
- `expires_in` replaced `expires_at` in the contract rather than adding a second field. Formats change freely in pre-release, and one field cannot disagree with itself.
- A device restoring after a restart is reported as `unavailable`, not as a new state. Settings shows "Tilapäisesti poissa käytöstä" with Disconnect. A separate `restoring` state would add a contract value with no extra action for the person.
- An unusable messaging state directory refuses Disconnect: nothing is running, and deleting state the companion could not open is an operator task. Settings shows "operator action required".
- Signal gets a second-screen instruction. No phone-number action appears until an adapter exposes a qualified pairing code (unchanged from the earlier run).
- A successful selection or an automatic revocation rotates the existing Settings generation. Chat ids stay stable within the device (unchanged from the earlier run).
