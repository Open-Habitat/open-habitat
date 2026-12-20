# Verification: file offer size and quota

`file_offers.max_bytes` is an operator-declared site rule: 512 MiB by default, or 1, 2 or 5 GiB. A binary upgrade needs no separate apply: the daemon uses 512 MiB with the predecessor catalog or when no rules snapshot has been published. An invalid or untrusted snapshot still refuses new offers. Apply publishes an explicit limit, which a running daemon reads on each new offer. The gateway does not read the rule; it serves frozen offers independently of the current limit. The limit is per offer, not per file, and does not change attachment or shared-address limits.

The CLI keeps the daemon's `file_offer_too_large` and `file_offer_storage_full` message and details. A metadata-only plan gives the total, largest file and file count even when the offer is too large. Insufficient hard quota or free home filesystem space refuses the offer before staging when the native figures are available. The estimate does not reserve blocks: other writers or filesystem overhead can still make a copy fail. A native quota or disk-space refusal during export leaves no published offer and uses the storage error. `details.storage` is null if native user quota figures are unavailable.

## Original implementation: proof and limits

- Race-enabled `scripts/test-focused.sh --area go` under `umask 077`: site rules, provision, host, CLI and gateway passed. The first whole-daemon package run found fixture and validator wiring errors; after fixing them, the rerun of all failed cases plus the offer/view cases passed (51 top-level cases). The whole-daemon package was not rerun without a selector. The focused contracts check passed, including generated fingerprints and the structured refusal fixtures.
- Synthetic Go tests cover live limit changes, size-first refusal, quota figures and refusal without a staging directory, the old-catalog migration (including a staged but unpublished revision), and exact structured CLI forwarding. A sparse 5 GiB frozen offer proves that idempotent inspection, high-offset reads and removal do not depend on the new limit. ZIP64 streaming omits Content-Length rather than estimating classic ZIP overhead; ordinary ZIPs keep their known length.
- `agent-file-offers.spec.ts`: 33 Chromium cases passed with two workers and `--repeat-each 3`. The suite covers the existing cards, previews and downloads; there is no new person-facing UI. It does not copy or download 5 GiB, and preflight uses synthetic quota and capacity readbacks rather than filling a real filesystem.
- Independent `/llm-review` of the original implementation checked snapshot recovery, the daemon/CLI wire path and the frozen read path. It surfaced a test using the wrong route, the post-upgrade dependency on apply, and the space check for sites without hard quotas. The model assessment receipt was verified. The follow-up removed the post-upgrade dependency rather than documenting it as required.

## Upgrade regression

- Regression tests accept the exact predecessor catalog at runtime without changing its other values, reject a catalog missing another fact, and keep an explicit published override. The daemon creates a new small offer and refuses one byte over 512 MiB both before the catalog is republished and when no snapshot has been published.
- Race-enabled `scripts/test-focused.sh --area go` under `umask 077` passed for the full site rules, provision, host, daemon and gateway packages. `agent-file-offers.spec.ts` passed all 11 Chromium cases with `OH_BROWSER_WORKERS=2`.

## Live trial for the conductor

On a disposable native-quota installation, upgrade the binary without running `host apply`. Create and download a small offer. Then dry-run a package of two synthetic files of about 300 MiB each: the daemon should report the 512 MiB limit, that both files fit alone, the measured free quota, and that nothing was copied. Apply the 1 GiB rule and try again with sufficient quota; freeze once, restore the default with apply, then verify the old offer still downloads and remove it. Only on a disposable account, repeat the raised-limit dry run with less quota free than the total and check the storage refusal. No live installation was changed by this worktree.

## Decisions for later review

- The conductor decided to land operator configuration and daemon/CLI enforcement first. The Säännöt row under **Mitä voi jakaa** and its one-line comparison with a person's storage quota follow the site-rules-admin/settings prerequisites. Until then the site administrator changes the option through `site.json` and approved apply; the CLI says Rules is the place where available.
- The site cap and individual quota remain independent. Raising one never raises the other. The Rules row should distinguish the default quota from per-person exceptions, without inventing account-level usage or counts.
