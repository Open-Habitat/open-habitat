# Microsoft folder sync: restart verification

## What changed

The existing, default-off Kortissa experiment is ready for a restricted live trial. This round adds catalog regression tests, not production behavior. Both Stop choices now have coverage across a catalog restart during verification. A separate case changes the cloud snapshot after staging begins and checks that a cold catalog reports why the copy stopped, offers Archive, and does not retry or publish the invalidated copy.

## Proof and limits

Tested source: `92758a46b` (tree `a7266d9c22f4a6f3bc64f7db05abcac075065f6b`).

- Focused Go with `umask 077` and bounded `timeout`: `./internal/daemon/integrations` passed normally and with `GOFLAGS=-race`; `./internal/msmcp` passed with `GOFLAGS=-race`. The catalog tests use a synthetic adapter and fresh catalogs on the same home. They check that the stopped bytes are still accessible at the original or detached path as selected, and that an invalidated initial selection neither publishes nor resumes on boot.
- `scripts/test-focused.sh --area contracts` passed, including generated bindings and host fixtures. `OH_BROWSER_WORKERS=2 OH_LAB_WORKERS=2 scripts/test-focused.sh --area browser --spec lab-microsoft-pin.spec.ts` passed both English desktop and Finnish phone cases, including keyboard interaction, accessibility, both Stop outcomes and archive recovery. These are synthetic browser journeys, separate from the catalog restart tests; they are not a single end-to-end live restart.
- Project View and `git diff --check` passed. `issuectl doctor --json` reported no schema violations; the existing unrelated broken relation, legacy note names and unknown metadata keys were unchanged.
- Prior kernel `EDQUOT` evidence is recorded in the item; it was not rerun here. No UI, production daemon state, host, schema, security headers, sockets, units or packaging changed in this round. No release verifier, independent review or installation-side change was required for this test-only diff.
- No Microsoft write was attempted. The approved live route was unavailable; that is not a stale-commit rejection or acceptance. Synthetic evidence cannot qualify existing-file replacement or empty-file creation. Obsolete empty-directory cleanup and bounded compaction of nonredundant recovery records remain unfinished.

## Decisions for later review

The conductor chose to finish synthetic verification without improvising a live credential or test location. Keep existing-cloud-file replacement and empty-file creation disabled until real OneDrive for Business and SharePoint commit and read-back proof exists. Keep the experiment opt-in; `testing` does not mean ready to graduate.

## Live trial for the conductor

On the approved write-capable Microsoft test connection, use only disposable folders. Turn on **Microsoft folder on the server** and **Add folder…** on the Microsoft account card. After some files stage, interrupt the copy and change a selected file in Microsoft before restarting the test daemon. Check that the card still explains the changed selection, offers Archive and does not publish the stale tree. Use fresh pins to try both Stop choices across restarts during verification: confirm that one leaves the copy in place and the other reports its detached path. Compare local and remote bytes and confirm that Stop never deletes anything in Microsoft. Close the browser while testing synchronization; verify a cloud-only edit comes down, a supported new nonempty local file goes up, and an edit to an existing cloud file is preserved locally rather than uploaded.

The replacement gate is a separate trial. On each service, use two independent writers and a no-contention control; change the target after session creation and before A's actual final commit. Require rejection at that commit and read back B's winning bytes. Test empty-file collision and lost-reply read-back separately, without replaying the write. Do not infer either gate from the copy/Stop trial.
